---
name: schedule
description: 'Use when planning a rollout (parallel or serial) of Obsidian tasks under one project — produces a thin rollout note that `/thread:execute` runs as a queue. Reads tasks from ~/repos/obsidian/Work/Tasks/, orders the queue (dependencies in frontmatter, Solo for sweeping changes), folds affine same-file clusters into one unit, refuses a second unfinished parallel rollout per repo and project (joins this project''s running or lead-held one; --regenerate supersedes its paused or unstarted one, carrying its unlanded tasks), writes one `shape: serial` note per serial chain, and always dates <project-slug>-rollout-<YYYY-MM-DD>.md, with `protocol_version: 5`. Scope: Obsidian, plus § 0''s clone setup.'
---

# /thread:schedule — turn a backlog of Obsidian tasks into a rollout note

A **rollout** orders a backlog of related Obsidian tasks into a queue that one Claude Code session runs across worktree-isolated subagents.

This skill is the **planner**. The rollout note it produces is a data artefact — the dispatch + convergence contract lives in the sibling **`/thread:execute`** skill (`${CLAUDE_PLUGIN_ROOT}/skills/execute/SKILL.md`).

**Plugin root.** A command taken from text read as a file (a plugin file this skill sends you to, or this SKILL.md itself when a router or `sed` reads it instead of the Skill tool rendering it) runs by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

## Scope

**Obsidian only**, plus the Engine snapshot (ADR 0043: the first step's `engine-snapshot.py cut` runs `default-branch.sh`'s `git ls-remote`, one `git fetch` of origin's default branch into the Primary checkout's remote-tracking ref, then `green-tip.py`'s read of the Green tip (ADR 0084 d1): one `git fetch` of `refs/thread/green` by name into `refs/thread/fetched/green`, at most one `git ls-remote` of it, at most one read-only `gh api` GET of a commit's check-runs, and a write of its record `green-tip.json` under `~/.local/state/thread/`, outside the vault and the repo; and `git worktree add --detach` plus `git worktree lock` of a snapshot under `<primary>-snapshots/`, then its best-effort retire sweep's `git worktree unlock`, `remove` and `prune` of unneeded snapshots; never the Primary's HEAD, branch or working tree; and step 6's and S5's `adopt` writes only the two stamps, `engine_snapshot:` and `engine_sha:`, on the note this run wrote), plus § 0's rollout-clone setup (ADR 0042) and its remote, landing-register, self-rollout and pushed-base probes of the target repo; § 0's `unfinished-rollout.py clone` reads rollout notes and runs read-only `git rev-parse`, `git remote get-url` and `self-rollout-check.sh --in-place`/`--resolve` calls, writing nothing (ADR 0064); the self-rollout probe's `--resolve` makes read-only `git rev-parse`, `git check-ignore` and `git remote get-url` calls in the repo and its rollout clone (`<toplevel>-rollout`, or this project's own `<toplevel>-<slug>-rollout`) and reads the plugin marketplace registry; step 5's `unfinished-rollout.py branches` reads notes and runs read-only `git remote get-url` calls; its `--ensure` writes only that clone, after Lachy's yes when it is new or, under the Backlog orient, without asking (ADR 0071): an empty-directory probe with `git check-ignore` (removed again when the parent work tree would track it) when it would sit inside another work tree, one `git clone` of the repo's origin into it, and on every run a `git fetch` of its default branch and, with that branch checked out, a `git merge --ff-only --no-autostash`; a clone it made stays when a later step stops; the pushed-base probe runs `git fetch --prune` of `origin/<default>` and `origin/close/*` in the target repo and its known clones, moving or pruning only remote-tracking refs; § 0's unfinished-rollout check, and step 6's second read of it (`--after-none`), read `git remote get-url` in each rollout note's Project root, writing nothing; a supersede's `reconcile-rollout.py resume` makes read-only `gh pr view`/`gh repo view` calls; a supersede's `git-env-canary.py check-all` and `retire` (steps 1 and 6) read the prior's Project root with read-only git calls and write only the prior note's `## Git-env log` and the canary's own records, kept outside the repo; § 4.7 reads the operator's ladder file through `ladder.py` (a local file, no network); step 2.5's `merge-gate.py` makes two read-only `gh api` GETs (`repos/<o>/<n>/branches/<b>`, `repos/<o>/<n>/rules/branches/<b>`), runs `land.sh --origin-slug` (a read-only `git remote get-url origin`) and read-only `git rev-parse`, `git ls-tree` and `git show` of `origin/<default>`, and writes nothing, and step 2.5 also reads the verifier's recipe with read-only `git show origin/<default>:<path>`; step 2.6's `baseline-capture.py` runs one `git fetch` of origin's default branch (its remote-tracking ref only) and the verifier once in a detached worktree of `origin/<default>` that `lead-integrate.py verify` adds under `<repo>/.claude/baseline/`, locks and removes, holding one of the machine's verify slots, and, on a red that names no test, up to 5 failed test files once more alone in that tree and slot, and writes only that verify's log, rc and `main-<pid>.alone.json` record beside it, removing earlier captures' `main-<pid>` log, rc and alone-record files there once they are a day old; step 6's `reconcile-rollout.py record-baseline`, run only after a `flake` capture, writes only the `## Flake log` of each held file's follow-up task, files that follow-up when none is open, and runs one read-only `git remote get-url origin` in the Project root; step 6's *Repo check* runs `merge-settings.py check`, which reads `git config --get remote.origin.url` and every task note and rollout note under `Work/Tasks/`, `Archive/` included, read-only, and makes read-only `gh api` GETs of the repo, its default branch's protection and rules and its recent workflow runs and their jobs, and, only for a required check no runner will take (ADR 0080 d6), takes the per-origin merge-settings lock, reads ownership, the runners registered to the repo (and to its organisation, when one owns it) and the protection's required checks and changes that one merge setting through the script's one writer, writing its rows on the note this run wrote (`## Merge settings`) and its lines in this rollout's Run record; step 2.8 reads the operator's `~/.config/thread/rollouts.toml` through `rollout-settings.py` (a local file, no network), which runs `land.sh --origin-slug` and so a read-only `git remote get-url origin` in the Project root when the file holds a repo table; step 6's *Check the stamped commands* runs `reconcile-rollout.py verify-timeout`, which reads the note just written and `rollouts.toml` and writes nothing; § 3.6 runs `gated_inputs.py sweep`, which reads task notes and, only when a `credential:` gate line naming a Login needs the declaration, `[defaults] test_logins` from `~/.config/thread/rollouts.toml` through `rollout-settings.py`'s resolve(repo=None) (a local file, read-only: no git, no network, no bytecode); on a standalone `--tasks` run, step 1.2's `unfinished-rollout.py pickups` reads task notes and runs one read-only `git remote get-url origin` for § 0's path and one per distinct `## Launch` repo path, writing nothing; step 7.5 (and § 0's `file` finish) runs `close-score.py` on the prior (ADR 0037 d4), which reads the prior note, the Run record, `reviews.jsonl` and `tunings.jsonl` under the events directory, `rollouts.toml` through `rollout-settings.py`, every note under `Work/Tasks/` (Archive included) for `fixes:`/`merged_into:`, and the Project root's git (or its in-place checkout's when fresher, ADR 0042), read-only and never fetched (land.sh's `git remote get-url origin`, escapes.py's read-only rev-parse/symbolic-ref/log/show/rev-list/merge-base/cat-file/diff-tree/blame reads, and `git remote get-url origin` in each clone `reviews.jsonl` names), and writes only fold-journals' `call-journal` lines to the prior's Run record and tune.py's one `tunings.jsonl` line, both under the events directory, outside the vault and the repo (its scratch dir is removed on exit); and step 7.5 moves a superseded rollout note with a plain `mv`; § Serial path's `serial-chains.py` (S2) reads task notes, project notes under `Work/Projects/`, `launch-folders.json` and the plugin's `.claude-plugin/plugin.json`, with a read-only `git rev-parse --show-toplevel`, `git rev-parse --path-format=absolute --git-common-dir` (a checkout's key) and `git remote get-url origin` per path it claims, its S3 check reads notes and runs a read-only `git rev-parse --show-toplevel` for the nested-checkout rule and each launch folder's checkout, and its S4 runs `rollout-settings.py` as step 2.8 does and, for a chain's one `checkouts` entry `<entry>`, a read-only `git -C <entry> rev-parse --show-toplevel` and a read of that checkout's `CLAUDE.md` `Completion verifier:`, `Release:` and `Env bootstrap:` lines, and its S5 runs `reconcile-rollout.py verify-timeout` on a note it stamped `completion_verifier:` or `release:` on (it reads the note and `rollouts.toml`, and writes nothing), and S5's `leg.py copies` writes each chain's Chain copies (ADR 0067 d2): per checkout the chain writes, one `git worktree add` of `chain/<note>` (its existing branch, else a new one from the local default branch) and a `git worktree prune` in that checkout, the copy under `~/.local/state/thread/chains/` (never the checkout's HEAD, branch or working tree), read-only `git rev-parse`, `show-ref`, `symbolic-ref`, `worktree list`, `remote get-url` and `check-ignore` calls, a symlink of each gitignored `.mcp.json` and `.claude/settings.local.json` into the copy, and the note's `chain_copies:` line; step 2.9's `inert-paths.py` reads the repo with read-only git calls (`ls-tree`, `cat-file --batch`, `rev-parse`, `worktree list`, `remote get-url`), reads the Run record's lines for its drop rule, and writes only `~/.config/thread/rollouts.toml` (`record` on Lachy's yes, `drop` by the drop rule). § 3.6's `rollout-settings.py declare`, run only when his answer in the confirm batch rules on a declaration in words (ADR 0063's 2026-11-24 amendment), writes one line of that file and one line of `rollouts.declarations.jsonl` beside it, after each live rollout's engine root has read the edited file: on every write the reader check (`inert-paths.py`'s `reader_check()`, through `engine-snapshot.py`'s `engine_root()`, `git_primary()` and `snapshot_problem()`) runs read-only `git rev-parse` (`--local-env-vars`, `--show-toplevel`, `--path-format=absolute --git-common-dir`, `--verify -q HEAD`), `git symbolic-ref -q HEAD` and `git status --porcelain --untracked-files=no` calls, in the plugin root, its Primary checkout and each live rollout's snapshot, and writes nothing; with `--repo` it also runs `land.sh --origin-slug` and so a read-only `git remote get-url origin` in the Project root. § 1.5's Pre-flight (and S3.5): `estate-scan.py --deadline 0` reads the vault and starts no subprocess; `slices` writes only under a `mktemp` dir; step 3's `next-action.py mend` writes only the frontmatter of the task notes `slices` named as not parsing (a quoted value, re-parsed before the save); the grading agents are read-only (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/readiness-grade.md` § The grading agents); `rank` and `preflight` write nothing (`rank` also reads the CONTEXT.md at the root of each repo a graded task's home project declares, a plain file read, each graded task's note but a Drop's, and, for a cut build whose probe has left the scan, the probe's note found by name, Archive/ included); on every run but an orient-all fork, `log` writes one `grade` line per graded task to `grades.jsonl` under the events directory; `record` writes each answer's bullet into its task note's `## Decisions (asked ahead <date>)`, and with a fork the `orient ruling:` line; with `--ask-gates`, `preflight` also reads the note of each candidate whose grade names a credential or irreversible gate, through `gated_inputs.py`'s `sweep` (no settings file is read), and § 1.5's round writes a signed gate's bullet into that task's `## Approved gates`; with or without that flag (p79-1) `preflight` reads each candidate's note for the credential gates it declares and, only when a declared class could record one, `rollouts.toml` through `rollout-settings.py`'s resolve() (a local file, read-only, no bytecode; with `--repo`, on a parallel run, one read-only `git remote get-url origin` when the file holds a repo table), § 1.5's yes also removes the pending bullet it signs and an emptied `## Gated inputs (awaiting sign-off)` section, and a run that puts no round writes a held task's `## Left out at schedule` line; § 1.5's `unfinished-rollout.py spend-ahead` reads the rank file, the named task notes (a join's `--rollout` note too), every dated rollout note directly in the tasks dir, `Archive/` and `Archive/Rollouts/` (without the standing-spend lock), and `rollouts.toml` through `rollout-settings.py`, whose `land.sh --origin-slug` runs a read-only `git remote get-url origin` only when the file holds a repo table, and writes nothing: his month-line answer is written only at step 7, S6 or Join, as the `spend_approval_usd:` stamp and `- Month line:` bullet of each task it names; and step 6's `reconcile-rollout.py defer`, from the prior's root, writes only the carried queued tasks § 1.5 or step 5's cycle rule left out (`status: open`, with `rollout:`, `owner:`, the run stamps and the automatic-retry markers cleared); step 6's carry also copies the prior's `hold_until` lines (`_shared/vault-grammar.md` § Hold until) and its `security_checks:` line (execute § 3) into the note this run wrote, and never writes the prior note. Step 7's, S6's and § 1.5's empty-queue `waits-on.py write` reads every task note and writes only the `## Waits on` section, on every live rollout note, this project's and every other's (through `Note.save`'s lock and journal, so a running rollout's note keeps its other writers' lines). Under the chain (§ 0's **Under the chain.**) step 8's `reconcile-rollout.py stamp-start` writes only `start: unattended` on the note this run wrote; on Lachy's words naming the PR its start waits on, step 8's `reconcile-rollout.py approve-queue` writes that note's `hold_until`, `on_merge: regenerate` and `start: unattended` (`_shared/vault-grammar.md` § Approved queue). Under the Stops pass (§ 0's **Under the Stops pass.**, ADR 0090 § p72-4) step 8's `reconcile-rollout.py stamp-start --stops` writes only `start: unattended` on the note this run wrote, and § Serial path S7's, when its prompt line reads `Stage: on`, on each serial note this run wrote. On a standalone run on the Chorus Stage, § Serial path S7's `reconcile-rollout.py stamp-start` writes only `start: unattended` on each serial note this run wrote (ADR 0076 d4: the chain waits on the Waiting list); off the Stage it writes none. On a standalone run, step 8's **Execute handoff.** runs `${CLAUDE_PLUGIN_ROOT}/skills/handoff/SKILL.md` through its **Rollout launch.**: its doc's landing through land.sh, and `create_thread`, are handoff § Commit it and its § Success contract, as under orient § 9 (ADR 0057). § Serial path's S3.7 (sign-ins, ADR 0074 d2) makes ToolSearch loads and one read-only authenticated call per namespace from this session, reads this session's own command line with `ps -o args=`, runs a fresh-shell probe (`env -u CLAUDECODE -u CLAUDE_ACCOUNT_PINNED -u CLAUDE_CONFIG_DIR zsh -c …`, which reads `~/.zshenv` and `~/.claude/state/active-account` and writes nothing) and, in that shell, `claude mcp list` once per distinct launch folder, which health-checks the configured servers (starting stdio ones) and writes no vault note or repo file, and raises the Stage's `hands_steps` list; S3.7's re-run of S2, and any later S4 re-run, then writes one `## Left out at schedule` line on each row its `leftOut` names, so every row in the final S2 JSON's `leftOut` carries one (p48-1: `unfinished-rollout.py needs-you` reads it), and S6 removes that section from each member it stamps. S2's `serial-chains.py` also reads each member's `## Approved gates`, `## Gated inputs (awaiting sign-off)` and `## Left out at schedule` sections; S2.5 (p56-3) writes the `## Left out at schedule` line of every row the first S2 JSON's `leftOut` names, except a direct row whose record already holds every gate, and, on a standalone run and on his answer only, writes an `## Approved gates` bullet before any note is written, removes the pending bullet it signs and an emptied `## Gated inputs (awaiting sign-off)` section, and, on his word that the act no longer applies, removes that gate from the row's records; § 1.5's **A hands-on step** and S2.5's (p67-2) run `gated_inputs.py hands-on`, which reads only the named task notes (no settings file, no git, no network), and write the `## Left out at schedule` line of each task a step holds and of each dependant out through it, S2's `serial-chains.py` also reads each member's `## Hands-on steps done`, and step 7, its **Join** and S6 remove the `## Left out at schedule` section from each task they stamp, leaving `## Hands-on steps done` in place; S4 writes each sign-off of its batch into `## Approved gates` at once. A join (§ 0's `join`, step 7's **Join**, ADR 0078 d6) runs `reconcile-rollout.py join` from this run's root: it writes only the running rollout note's `## Queue` rows and `## File-sets` lines and each joined task's `rollout:` stamp, through Note.save's lock and journal, and runs no git and no gh; with a Speed fix hold (step 5's **Speed fix hold**, p54-13) it also writes that note's `## Speed fix holds` lines and the hold's `depends-on:` entries on the rollout's queued tasks (adding, moving and dropping them). Step 7's `reconcile-rollout.py speed-hold apply` writes the same two forms on this run's note and its tasks, step 1's `speed-hold lift` (a supersede) removes the prior's hold entries from its tasks, and § 0's Put back's `speed-hold apply` restores them, each through the same lock. Reads from and writes to `~/repos/obsidian/Work/Tasks/`. Not for Linear, GitHub issues, or any other backlog source.

## Invocation forms

```
/thread:schedule GifLab                       # default: all open tasks linked to [[GifLab]]
/thread:schedule [[GifLab]]                   # explicit wikilink form
/thread:schedule GifLab --regenerate          # supersede this project's unfinished rollout on the repo (paused, or never started with no lead holding it), carrying its unlanded tasks
/thread:schedule --tasks task-a,task-b,task-c # explicit set instead of project filter
```

The argument resolves to a project-note slug (the thing the task's `projects:` frontmatter list contains). Strip `[[...]]` wrappers and case-fold for comparison.

## Skill flow

### Cut the Engine snapshot, first (ADR 0043)

Before § 0, cut this run's **Engine snapshot**: a frozen copy of the plugin at the Green tip of its default branch (ADR 0084 d1; origin's freshly fetched tip in a repo that publishes none), never the Primary checkout's own state, which each note this run writes names and runs on (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/engine-snapshot.md`, the one copy of the rules). This text's prose id: `$Id$` (git `ident`, engine-snapshot.md): pass its hex as `--prose-id`; when it shows no hex, pass none. Run, with the Bash tool's `timeout: 600000`:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py cut --verb schedule --prose-id <id>
```

- **Exit 0** prints one JSON line; its `snapshot` is this run's engine root. The hand-over: when `prose.identical` is true, keep following this text with `<snapshot>` in place of the rendered root in every command and file read from here on; when it is false, read `<snapshot>/skills/schedule/SKILL.md` as a file and follow it from § 0 (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`), skipping its cut: this one stands. So the note, its queue and its task stamps are written by the snapshot's own scripts, the version that will read them, and step 6 and § Serial path S5 stamp each note with it (`adopt`).
- **Exit 4** (no git Primary: a version-cache install) → run on from the session's root, stamp nothing (no `adopt`), and name its stderr reason in step 8's `Engine:` line.
- **Any other exit** stops the run before anything is written: print its stderr line verbatim (exit 2: origin's default branch, the fetch or the snapshots-home lock failed; exit 3: origin's tip predates snapshots, the snapshots home would sit inside a work tree that tracks it, a directory squats at its path, or there is no Green tip to cut at (a hold with no verified commit recorded: never origin's tip; `cut --at <sha>` makes a commit live by hand, on Lachy's word only, ADR 0084 Decided for you 8), each with its remedy).

### 0. Execution-fit gate

Run the execution-fit test (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/execution-fit.md` — the
canonical definition, three-way since ADR 0040). This run writes a **parallel rollout** for
**parallel-shaped** work, or, for an all-serial set, serial rollouts (§ Serial path). Parallel-shaped
work is tasks that converge on ONE code repo, land as a PR each, and verify machine-checkably inside
the run (tests / build / greps), with no external publish and no tool or launch profile the lead
lacks. Before computing anything, scan the candidate set for misfits of two kinds. **Session-lane misfits**: tasks that are conversation-gated, whose ordering constraint
is a measurement window or calendar date rather than file overlap, or whose verification only
arrives days later (impact measures). **Serial-shaped members**: tasks with no PR per task (vault
notes, several repos) or no machine check inside the run, whose core action is an external
publish (CMS / live site / DNS / config console), or that need an external tool or launch profile
the lead lacks. In a mixed set each is named in the gate as serial-shaped and left unstamped; a
serial-shaped member is never routed to the session lane, save ruling (c)'s plugin-repo work (the fit
doc's **Rulings**). Orient § 6 applies ruling (c) before it calls schedule, and schedule's serial path
enforces it (`serial-chains.py`).

When no member is parallel-shaped and any is serial-shaped, this run takes **## Serial path** below
and skips the rest of § 0: no `Local:` read, no probe, no fetch. Any session-lane misfit is named as
such and left unstamped there (S1).

If session-lane misfits dominate, **stop and route the set to the session lane** (`defer` for
`scheduled:`-date dispatch, `open` via the task's `## Launch` block), its serial-shaped members
excepted, instead of forcing a rollout: the engine's parallelism is forbidden by isolation
windows, and the queue sees no window constraint beyond a start date. A task whose only
constraint is that it cannot start before a date is no misfit: the queue sees its `scheduled:`
date and holds it until then (p60-5: `scheduled <date>` in `leg.py next` and a parallel `next`,
never set aside; `skills/execute/legs.md` § The task loop, execute § 4.5 step 1.6), so the
session lane's date-bound routing applies only to work no queue may run at all. A mixed set is fine if the
parallel-shaped subset can roll out while the misfits stay unstamped — name each misfit in the gate
with its outcome (serial-shaped or session lane), and end the gate with the serial-shaped members'
follow-up line, `/thread:schedule --tasks <serial members>`, which takes them down the serial path once
this run is done. A run writes one shape.

**Under orient-all.** A fork of `/thread:orient-all` runs this skill with `--tasks` and asks nothing: the
decision round there authorised the member set. Each question below takes orient-all § 6's answer, and step 6
names the note with the slug its prompt gives. It routes nothing: § 0's session-lane routing and the follow-up
`/thread:schedule --tasks <serial members>` line are returned to orient-all, never run. Step 8 (or S7) reports
them. § 1.5 takes the estate pass's grades and answers from the prompt's Pre-flight line and asks no second round.
At `join` (§ 0's, or step 6's second read's), the fork follows step 7's **Join** and writes no note.

**Under the chain.** A run whose prompt carries the line `Under the chain: [[<prior>]], <pr> merged` is an approved
queue's regenerate (execute § 4.5's **Approved queue** route; `_shared/vault-grammar.md` § Approved queue): Lachy
approved the queue and its start when he named its gating PR, so the run asks nothing. Each question below takes its
answer here, listed in step 8's Decided for you:
1. § 0's clone question (exit 4): the run takes the No and stops before step 1, with nothing written; its stop line
   names the would-be clone. § 0's `clone` refusal (exit 3) stops it the same way, its stderr verbatim.
2. § 0's misfits: when session-lane misfits dominate, the run stops before writing. In a mixed set the misfits are
   left unstamped and named. An all-serial set stops: the chain writes one parallel note.
3. § 0's unfinished-rollout check: its `file` and `interrupted` finishes run as written. The run goes on only at
   `supersede <the prior>`, or at `supersede <N>` after `interrupted <the prior> <N>`; any other final line stops it.
   The check, and step 6's carry, read an approved queue whose only marks are the Stage's room stops, each one ended,
   as never started (`approved_unrun`, vault-grammar § Approved queue), so the chain neither pauses the prior nor asks.
4. § 1.5: no round and no `record`. Grading, `log` and `decided-for-you --by schedule` run as usual, and the final
   `preflight` passes no `--decided`, so a One call or a Grill leaves with its Dependent closure, named. The run passes
   no `--ask-gates`, so a gate only the grade names is still first seen mid-run. A task whose note declares a
   credential nothing signs or records leaves as `unsigned` the same way, its line written at once (§ 1.5's **A
   credential the note declares**).
5. § 2.9's Inert-paths question: nothing is recorded; `drop` still runs.
6. § 3.5: a match that a recorded `## Decisions` answer settles is dismissed. Any other match drops a non-carried task
   from this rollout, named and unstamped; a carried task stays, with its gate in step 8's checklist.
7. § 3.6: an undismissed credential or irreversible hit on a `queued` task is stamped `plan_approval: required` and
   listed in step 8, with no ask-ahead; a spend hit, or a credential hit § 3.6 records in the repo's test-credential
   class or as a declared test Login, gets its Planner line as on every run, and so does one § 3.6 records as a
   declared metered key (with the spend Planner line when its note holds none) or as a declared read key; a carried
   task that has started gets nothing. A credential the note declares was settled at § 1.5: held, signed or recorded by
   its class (§ 3.6's **A credential the note declares**).
8. Step 6's name: the prior's own slug (its name before `-rollout-`), never a scope slug; a taken name advances.
9. Step 8: no To-execute block, no handoff and no `start when ready` line. After step 7.5, run
   `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py stamp-start --rollout ~/repos/obsidian/Work/Tasks/<this-slug>.md`
   from this run's root, and print its undo line last. A non-zero exit prints its ERROR line and stops.

**Under the Backlog orient.** A run whose prompt carries the line `Under the Backlog orient: <area>; …` is a fork of
`/thread:orient <area> --backlog` (ADR 0071): its batch was decided there, so the run asks nothing. Each question
below takes its answer in `skills/orient/backlog.md` § B6, step 6 names the note with the slug its prompt gives, and
step 8 starts nothing: the orient stamps or starts each note it wrote, then puts his questions to him. At `join`
(§ 0's, or step 6's second read's), it writes no note and step 8 starts nothing for it (step 7's **Join**).

**Under the Stops pass.** A run whose prompt carries the line `Under the Stops pass: owed [[<home>]] <key> place
'<place>'; wait [[<on>]] for [[<row>]] of [[<rollout>]]; …; Stage: on` is a fork of the Stops pass's S6
(`skills/repair/stops.md`, ADR 0090 § p72-4): it places what the pass rerouted (rule 1) and the open task a wait it
named waits on (rule 2, and route `felt`'s task an agent makes a Felt check in, p72-9), with nobody watching,
so the run asks nothing. The line holds one `owed` item per owed row and one `wait` item per wait (a Felt check's may
lack its ` of [[<rollout>]]`, its task in none), then exactly one `Stage: on` or `Stage: off`, the pass's own reading of whether
Chorus's `list_sessions` answers ToolSearch; its `--tasks` are each owed row's tasks and each wait's `on`, each slug
once. `<home>`, `<key>`, `<on>`, `<row>` and `<rollout>` are copied verbatim from `stops`' JSON, and `<place>` is in
single quotes, each `'` inside written `'\''`, as the pass types every value: a `;` inside the quotes belongs to the
place, never ends its item. Each question below takes its answer here, listed in step 8's Decided for you, and the
fork returns its summary, each note's path or `joined [[<X>]]`, its stop line, its undo line, its WARNs and its
leavers, each named with its why, for S6 to print:
1. § 0's clone question (exit 4): the run takes the No and stops before step 1, with nothing written, its stop line
   naming the would-be clone. A `clone` refusal (exit 3) stops it the same way, its stderr verbatim.
2. § 0's misfits: when session-lane misfits dominate, the run stops before writing. In a mixed set the misfits are
   named and left unstamped, and the serial members' follow-up line is returned: the pass runs it next in the same S6,
   its prompt line narrowed to those items. An all-serial set takes § Serial path (answer 22).
3. § 0's target repo: an owed item whose place names a checkout path (`~/…`) takes that checkout as the target repo,
   as the Backlog orient takes its `root`; the project note's `Local:` is read only when it names that repo, otherwise
   `<localPath>` is empty. Every other item takes the project's `Local:` as written.
4. § 0's unfinished-rollout check: it runs without `--regenerate`, so the run never supersedes a note. `none` goes on;
   `join <X>` runs step 7's **Join** and stamps nothing; `file` finishes as written; any other final line (`refuse`
   beside the project's own unstarted note among them) stops the run, its stderr returned.
5. § 0's remote, landing-register and pushed-base checks: as written. A stop is returned.
6. § 1.2: not run (the line names its members on purpose).
7. § 1.5 (and S3.5): as under the chain (§ 0's **Under the chain.**, its answer 4), with no round, no `record`, no
   `--decided` and no `--ask-gates`. A One call, a Grill or an ungraded member leaves with its Dependent closure,
   named, and stays owed or unbuilt, and so does one whose note declares a credential nothing signs or records, its line
   written (§ 1.5's **A credential the note declares**; on § Serial path, S3.5's `--unsigned`).
8. Step 2.5's verifier and merge gate: stated, never asked. With no verifier, the run stops before writing.
9. Step 2.6's baseline: as written, waited for inside the turn. A non-null `stop` stops the run before writing.
10. Step 2.7's env bootstrap: CLAUDE.md detection only.
11. Step 2.8's settings: as written.
12. Step 2.9's Inert-paths question: nothing is recorded; `drop` still runs.
13. § 3's body dependencies: as written. A dependency outside the candidates is named.
14. § 3.5: a match a recorded `## Decisions` answer settles is dismissed. Any other match drops its task from this
    run, named and unstamped, and it stays owed or unbuilt.
15. § 3.6: as under the chain (§ 0's **Under the chain.**, its answer 7), with no ask-ahead: a credential the note
    declares was held, signed or recorded at § 1.5.
16. § 4.5's merge question: no merge is made; its candidates are named.
17. § 4.7's rungs: none is set; the hard tasks are named.
18. Step 5: its order, Solo and Branch check as written; the confirm batch is printed and puts no question. A cycle or
    a collision drops its tasks, named and unstamped, and they stay owed or unbuilt.
19. Step 6's name: the project's slug.
20. Steps 7 and 7.5: as written.
21. Step 8: no To-execute block, no execute handoff and no Start when ready. After step 7, run
    `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py stamp-start --stops --rollout ~/repos/obsidian/Work/Tasks/<this-slug>.md`
    from this run's root, and print its undo line last. A non-zero exit prints its ERROR line and stops. At `join`
    nothing is stamped.
22. § Serial path:
    - S1 and S4 ask nothing. S2's `sessionLane` members are returned as answer 2 returns the misfits.
    - Before S5, each owed member whose S2 `works` is not the checkout its `place` names, or whose place names no
      checkout, leaves `--tasks` with its dependants, named `not scheduled: [[<task>]]: S2 puts it in <works>, not
      its place '<place>'`, and stays owed: S2 plans from the member's own `## Launch`, which the pass never writes
      and which usually set it aside, so most rerouted chain members leave here.
    - S2.5 puts no question.
    - S3's `is this project's live chain` WARN: the run goes on and writes the second chain, the WARN carried to S7
      and returned; dropping either chain is never this run's.
    - S3.5 takes answer 7.
    - S3.7 checks each pair, raises no list and puts no question: every pair not read as signed in goes as
      `--signed-out`, returned with S2's `leftOut` (a `cx-*` launch and the browser extension are no pair: S3.7).
    - S4's gates take answers 14 and 15: every unsigned credential or irreversible hit goes as `--unsigned`.
    - S7 takes the prompt line's `Stage:` part, never its own reading: at `Stage: on` it runs `stamp-start --stops`;
      at `Stage: off` nothing is stamped and Leg 1's paste line is returned.

After the misfit scan, resolve the target repo and the Project root the rollout note will carry, and
check the dispatch blockers. Every parallel rollout runs from its **rollout clone** (ADR 0042): a second
full clone of the repository beside its toplevel, `<toplevel>-rollout`, never nested inside it, so a
peer session's commit in the in-place checkout never moves the tree a rollout integrates in. Two
projects' parallel rollouts on one repo each run from their own (ADR 0064: one clone per (repo,
project)): the default `<toplevel>-rollout`, and a second project's `<toplevel>-<project-slug>-rollout`;
their Integrations land one at a time per origin (execute § 4.5's origin lane). **§ 0's project** is the
project whose `Local:` line § 0 reads: `--project X`'s X; under orient-all, the project the fork prompt's
`projectSlug` names; on a standalone `--tasks` run, the first project, in the first named task's
`projects:` order, whose project note carries a `Local:` line. Step 6 names a project-named note after
it. In order:

1. Read § 0's project note's `Local:` line. With none, stop before step 1 with `no Local: line on [[<project>]]: add one, then re-run`.
2. Run the remote check in `${CLAUDE_PLUGIN_ROOT}/skills/_shared/execution-fit.md` § Dispatch blockers
   against the `Local:` path (a pointer, never a copy), followed by its `gh repo view` confirmation. Then
   run the landing register check from the same § Dispatch blockers against the same path (again a
   pointer, never a copy): a rollout never pushes to or merges into a repo on the landing register
   (ADR 0028 § Decision). All three key on the GitHub origin, which a usable clone shares, so they answer
   the same for the toplevel as for its clone, and a repo they refuse is never cloned.
3. First the clone this project takes (ADR 0064):
   `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py clone --repo <the Local: path> --project <§ 0's project> [--tasks <this run's --tasks list>]`.
   Its one stdout line names it: `default` (the default clone, `<clone-slug>` empty) or `project <slug>`
   (this project's own clone, `<clone-slug>` that slug). It reuses the clone this project's own unfinished
   rollout already runs from, takes the default clone unless another project's rollout holds it, else this
   project's own, and refuses (exit 3, `refuse <slugs>`) when every clone it may take is held, its slug
   names none (it ends in `-rollout`), or `<toplevel>-<slug>` is a checkout of its own. Exit 3 or 2 stops
   before step 1 with its stderr verbatim (each taker and the remedy). `WARN:` lines go to step 8's
   checklist. Then run the self-rollout check from the same § Dispatch blockers (point at it; never copy
   the snippet here) on the `Local:` path, with `<mode>` set to `--resolve` and `<clone-slug>` from that
   line: read-only, it names the Project root, the clone, keeping a sub-path `Local:` as the same sub-path
   of the clone.
4. Act on its exit. **Exit 4** (no clone yet; its stdout line is the would-be root, its stderr the origin
   URL): ask one AskUserQuestion, "Create the rollout clone `<C>`, a full `git clone` of `<origin URL>`?";
   when its stderr has a `nested in <P>` line, the question adds "<P> must ignore it: the clone step checks
   that first and creates nothing if <P> would track it". Yes → run the same snippet with `<mode>` set to
   `--ensure` (the same `<clone-slug>`), with the Bash tool's `timeout: 600000`; No → stop before step 1, with nothing written. That question
   is Owner *technical*, kept a question by ADR 0042 until p30-10 decides it, and is put in the Framing of
   `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`. Under the Backlog orient the run takes the Yes without the
   question (ADR 0071; `skills/orient/backlog.md` § B6).
   **Exit 0** (the clone exists) → run the snippet with `<mode>` set to `--ensure` directly, even when its
   stderr has a `note:` that the clone has no `<sub>` yet: `--resolve` never fetches, so a stale clone is no
   stop, and `--ensure` refuses only when the clone still lacks it after its fast-forward. Either
   `--ensure` takes the `<clone-slug>` step 3 read. `--ensure`
   makes the clone when it is missing (an empty-directory ignore probe first when it would sit inside
   another work tree, then one `git clone`), re-checks it, fast-forwards it (`git fetch` and a
   `merge --ff-only` of its default branch) and notes the gitignored local state the in-place checkout
   has and the clone lacks; nothing is copied. Its one stdout line is the resolved path: every check
   below runs against it, and step 6 writes it as `{{REPO_PATH}}`. Say in one line that the rollout runs
   from the clone, naming both paths, and carry its `note:` and `WARN:` lines to step 8's "Checklist —
   rollout clone". Only the Project root moves: `<localPath>` below and step 6's Thread line keep the
   `Local:` path, where the thread lives. Exit 3 (no usable clone: outside git, a linked worktree,
   `~/Projects` itself, an unusable clone, a parent that would track it, or, from `--ensure` alone, a
   sub-path the clone still lacks after its fast-forward), exit 5 (no GitHub origin), exit 2 or any other
   non-zero exit of either mode is a stop, below.
5. Then run the pushed-base check from the same § Dispatch blockers (a pointer, never a copy) with the
   resolved path, `<localPath>` set to the project note's `Local:` path (empty if the user gave the
   path), and no cited paths: rollout worktrees branch from `origin/<default>`, so a local default branch
   ahead of it hides those commits from the agents. The clone's own ahead commits block; another clone of
   the set (the in-place checkout) blocks only on a path a task cites, which the re-run after step 2
   passes. An exit 3 whose stderr ends in `pushed-base: chain-only:` lines (only finished serial chains' own commits
   are ahead) is held, not yet a stop: go on to 6., whose final line decides. On `none` or `supersede <prior>` this run
   goes on; on `join <rollout>` it stops there, with the join's stop line; any other final line stops it for its own
   reason (**A finished chain's commits.** below).
6. Last, run the unfinished-rollout check against the same resolved path, passing `--regenerate` exactly
   when this run has it:
   `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py check --shape parallel --repo <resolved path> (--project <target> | --tasks <this run's --tasks list>) [--regenerate]`.

Pushed-base and unfinished-rollout run after `--ensure` because both need the real root: the
unfinished-rollout check compares `repo:<realpath>` literally (and exits 2 on a missing path), and a
toplevel standing in for it would hold the rollout to the in-place checkout's own commits. A repo holds
at most one unfinished parallel rollout per project (one directly in `Work/Tasks/`, neither `done` nor
`dropped`, with a task not yet merged; ADR 0064), each in its own clone: another project's unfinished
rollout in its own clone gives a `WARN: … is another project's unfinished rollout on this repo, in its own
clone …` line (both run, and Integration takes one merge at a time per origin), and one on this run's
checkout (its clone, or that clone's in-place twin, a rollout rooted in place before ADR 0042 among them) is
refused: its remedy is this run's own `/thread:schedule`, whose `clone` resolves this project's own clone.
This project's own running one (it has run, is not paused, is at `protocol_version: 5` and is not draining a
`pause_requested`) is joined, never refused (ADR 0078 d6): this run adds its tasks to that queue in place.
So is its never-started one that a lead holds (p74-4: a Run record `lead-entry`, or a valued `started_unattended:`;
never `start: unattended` alone, an approved queue or an incomplete note), with a `has not started, but a lead holds
it` WARN.
A rollout note not at `protocol_version: 5` is refused, never superseded, joined or finished as `interrupted`: the
migration is retired (ADR 0030, amended 2026-12-01), and its line names `status: dropped`, which frees its open tasks.
A `--tasks` run whose tasks share no project keeps the old rule, one per repo. None runs on a place a live
serial chain holds: the check refuses a
parallel run whose root overlaps what an unfinished serial chain holds, or a checkout where its unlanded rows are
launched, since the two would share that checkout's index and HEAD in place (ADR 0042, ADR 0067 d4),
and a supersede never crosses shapes. A chain holds its whole `surfaces:`, but a stuck one (every
unlanded row set aside, or held behind one) holds only its unlanded rows' surfaces (ADR 0060): a root
that overlaps only a place a stuck chain released gives a `WARN: … released …` line instead of a
refusal, and that chain reclaims the place on resume and then waits its turn while this rollout holds it.
A clone root never overlaps a chain on the in-place checkout, so the
two coexist as peers (ADR 0042, intended); the refusal still fires for a chain that claims
`repo:<clone>`, and for a rollout rooted in place before ADR 0042. Nor does a checkout nested inside
another by path (a separate repo with its own index) overlap a chain on the outer one (p33-3).
A rollout awaiting sign-off (`paused_for: sign-off`, execute § 4.5 step 5's form: only gates wait on Lachy) is unfinished too: the refusal names its waiting tasks and the
sign-off path (sign off, then `/thread:execute`, or `/thread:repair` to defer them), and `--regenerate` on
this project's rollout carries them forward still gate-pending. The check prints exactly one stdout line:

- `none` → go on. Step 6 reads this check again just before it writes the note (step 6's **Before the Write**,
  p65-3).
- `supersede <prior>` → this run supersedes `<prior>`: run the **Supersede prep** below.
- `join <rollout>` (ADR 0078 d6) → this project's rollout is running, or has not started but a lead holds it (p74-4),
  so this run adds its tasks to that queue
  (step 7's **Join**), writes no rollout note and asks nothing more. A join skips steps 2.5, 2.6, 2.7 and 2.9, § 4.5,
  step 6 and step 7.5: the running rollout keeps its own verifier, baseline, env bootstrap and Inert paths, and a join
  folds nothing. Step 2.8 still resolves, since § 3.6 reads its standing approval, test credentials, metered keys and read keys; step 1.2,
  § 1.5, steps 2, 3, 3.5, 3.6, 4, 4.7 and 5 (its Branch check included) run as usual. With `--regenerate` the check
  also prints a `WARN: --regenerate not applied: …` line: the rollout is joined, never superseded (pause it
  first to supersede it). Its stderr WARNs go to step 8. A chain-only exit 3 of the pushed-base check stops a join
  (**A finished chain's commits.** below).
- `file <slug> <path>` → an earlier supersede stamped `<slug>` but died before its move. Run step
  7.5's score and move for it now: first
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/close-score.py --rollout ~/repos/obsidian/Work/Tasks/<path> --close supersede`
  from that note's root (*The prior's root*, below) with the Bash tool's `timeout: 600000` (report its line; a non-zero exit is a `WARN:` for step 8,
  never a stop), then `mkdir -p` `~/repos/obsidian/Work/Tasks/Archive/Rollouts/`, then a plain
  `mv` of `~/repos/obsidian/Work/Tasks/<path>` into it. Report it, then re-run only the check. A
  failed `mv` stops the run with its error.
- `interrupted <prior> <new>` (printed only with `--regenerate`, and only when those two notes are
  the repo's whole unfinished set) → an earlier supersede wrote `<new>` and died before step 7.5
  closed out `<prior>`, so `<new>`'s tasks may be unstamped. Finish that supersede:
  1. Stamp `incomplete: true` in `<new>`'s frontmatter, just below its `status:` line. It is usually
     still there: `<new>` was born with it (step 6), and only the end of its own run's step 7 removes
     it. This run never removes it (step 7 clears only the note this run writes), so only a later
     supersede of `<new>` ends it, by closing the note out (step 7.5). Until then
     `reconcile-rollout.py next` refuses `<new>`, so a run that stops never leaves it runnable once
     `<prior>` is closed.
  2. Step 6's carry, from `<prior>`'s root (*The prior's root*, below): `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py carry --from ~/repos/obsidian/Work/Tasks/<prior>.md --to ~/repos/obsidian/Work/Tasks/<new>.md`.
     A non-zero exit stops the run with its stderr. It also prints `order` lines (step 1)
     for `<prior>`'s prose: keep them for step 1's report and step 3, since this is the only run that
     reads that prose (the re-check's `supersede <new>` previews from `<new>`). With `<prior>` still open,
     carry reads that prose against the tasks already on `<new>` too, so the lines print even when the
     dying run's own carry had moved every task.
  3. Step 7.5's close-out of `<prior>`: the score, the stamps, then the move.
  4. Print the pinned report: "**[[<new>]] is incomplete**: the run that wrote it died before closing out [[<prior>]], so its tasks may be unstamped and its queue can name tasks `next` and `status` never see; it must be superseded with `--regenerate` (this run goes on to do that; a run that stops leaves it stamped `incomplete: true`, which `next` refuses, for the next `--regenerate`), never `/thread:execute`d as written."
  5. Re-run only the check. It prints `supersede <new>`.
- **Loop guard.** Each finish removes the note it names from the next check, so a second `file`
  or `interrupted` line naming the same note stops the run with that line.
- `refuse …` (exit 3) or exit 2 → a failure, below.
- `WARN:` lines (stderr, on any exit) → carry them to step 8's checklist.

On any failure **stop before step 1**: no task stamped, no rollout note, no heartbeat, with two
exceptions: a `file` move or an `interrupted` finish that § 0 made before a later refusal stays,
since it completes a supersede an earlier run started; and a rollout clone `--ensure` made stays.
Any § 0 stop after that clone was made, or any stop before step 6, prints
`rollout clone <C> was created by this run and stays: the next /thread:schedule reuses it`. Print the
snippet's remedy line verbatim (or gh's error); for a listed repo that is the `listed <owner/name>: <reason>` line with its remedy,
since unlisting is Lachy's call, for § 0's `clone` refusal or exit 2 it is the whole stderr (each taker, the remedy, ADR 0064, and the `this run would
have taken:` line that names the tasks the refusal stops, ADR 0078 d7), for the self-rollout check's `--resolve` or `--ensure` it is the whole
stderr (it names the fix), for the pushed-base check's exit 3 it is the whole stderr (the
ahead commits and the land-by-PR or wait-for-the-landing-PR remedy), and for the unfinished-rollout
check's refusal or exit 2 it is the whole stderr (each unfinished rollout with its remedy, and its `this run would
have taken:` line, which a caller reports as left out, never drops). The
cluster is still parallel-shaped; don't re-route it to the session lane or a serial rollout.

**A finished chain's commits.** A pushed-base exit 3 whose stderr ends in `pushed-base: chain-only:` lines says that
only finished serial chains' own commits are ahead of `origin/<default>` (execution-fit.md § Pushed base). What it does
here depends on whether this run writes a note:

- **A run that will write a note** (§ 0's check printed `none` or `supersede <prior>`): it is no stop, and it drops no
  pickup. The note's lead enters execute at § 1, so its § 2.7 lands those commits before any task starts.
- **A run that joins** (`join <rollout>`): no exception. That lead is past its own § 2.7 and starts a joined task the
  moment its `rollout:` lands, so the exit is a stop, and step 2's pickup drop applies. **The join's stop line** is
  printed under the stderr, with one `land` command per `chain-only:` line, its `<c>` and `<b>` as printed there:
  `this run would join [[<rollout>]], whose lead is past its own base check, so nothing would land these first: run python3 <this run's root>/skills/execute/scripts/land-chain.py land --repo <c> --branch <b> (again while it exits 4), then re-run this /thread:schedule`.

Schedule itself lands nothing: it never runs that command, sets no `PUSHED_BASE_ROLLOUT` and writes no owed mark.

**The prior's root (ADR 0043).** Every command this run runs on a prior rollout runs from that rollout's own
engine root, never this run's snapshot: the `root` that
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <the prior note where it sits>`
prints (its Engine snapshot, or the Primary for an unstamped prior), exported as `CLAUDE_PLUGIN_ROOT` for that Bash
call (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md` rule 2). Those are the twelve commands that name it: the
Supersede prep's `resume`, step 1's canary `check-all`, carry preview and `speed-hold lift`, step 6's `check-all`,
`defer` (of § 1.5's leavers), carry and canary `retire`, step 7.5's `close-score.py`, § 0's `file` finish's
`close-score.py`, the `interrupted` finish's carry (with its step 7.5) and **Put back**'s `speed-hold apply`. Each passes only flags every snapshot a live prior can name already
has (ADR 0047 § Build rulings): a new flag would exit 2 on an older prior, so new work on a prior's tasks takes an
existing verb, as step 6's `defer` does, or runs from this run's root, as § 1.5's unguarded estate scripts do.
Resolve once per prior, before its first such command; an exit 3 (its snapshot is unusable)
stops the run before anything is written, with its stderr line and remedy. `join` (step 7's **Join**) names no prior:
it runs from this run's root, a new verb a running rollout's snapshot lacks, and is guard-exempt (engine-snapshot.md
§ The refusal rule). A guarded script run from another root
refuses with an `engine-snapshot:` line and writes nothing: re-run it once from the root that line names.

**Supersede prep.** Only once every § 0 check has passed and the unfinished-rollout check printed
`supersede <prior>` (directly, or on the re-run after an `interrupted` finish), run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py resume --rollout ~/repos/obsidian/Work/Tasks/<prior>.md`
before step 1 (an unfinished note always sits directly in `Work/Tasks/`, so the path is exact). It
flips done any prior task whose PR already merged, so step 1's preview and step 6's carry never take
a landed task. Exit 3 (an undecided RACE or UNVERIFIED on the prior) is a stop: before step 1 and
before this run writes anything, print its `HOLD:` lines and point at `/thread:repair [[<prior>]]`,
which records Lachy's decision (step 6's carry would refuse the prior anyway). Any other non-zero exit
(a gh failure) is no stop: carry its `ERROR:` lines into step 1's report and go on. A task it could
not resolve carries at its recorded status, and execute's resume asks GitHub again.
When `<prior>` carries `start: unattended` (*Start when ready*, `_shared/vault-grammar.md` § Rollout
start stamp), remove that line before step 1 too, after `resume` (whose exit 3 stops the run first,
the line untouched), and keep the exact line and its place: the Chorus Stage must never start a lead
on a note this run supersedes, which would make step 6's carry refuse a running prior. Step 1's
report names the clear: `cleared [[<prior>]]'s start when ready: a stop before step 6 puts it back`.
**Put back.** A run that stops before step 6 writes its note (a stop at step 1, or any
stop from step 1 to step 5) puts that exact line back at its place in `<prior>`'s frontmatter, just
below `status:` when that place is gone, and prints `restored [[<prior>]]'s start when ready: this run
stopped before writing its note`. Once step 6 has written the note, the line is never put back: the
prior's unlanded tasks are on their way to it, and a stop before step 7.5's close-out is the next
`--regenerate`'s `interrupted` finish. The prior's other stamps, `superseded_by:` and the move stay
step 7.5's. Report the clear in step 8 as `cleared [[<prior>]]'s start when ready: superseded here`.
A run that stops before step 6 writes its note after step 1 lifted the prior's Speed fix hold (step 1) puts it back
too, from the prior's root: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py speed-hold apply --rollout ~/repos/obsidian/Work/Tasks/<prior>.md`,
which re-stamps each recorded task still queued and in reach (its `speed-hold restamp [[<R>]] on [[<t>]]` lines,
then `[written: N]` or `[no-change]`). Once it exits 0, the run reports `restored [[<prior>]]'s Speed fix hold`.

There is no minimum size: shape decides, not count. A parallel-shaped cluster of one still rolls
out — the plan gate, verifier retry, master review, and auto-merge are the point. For N ≤ 2,
note that the ceremony is thin and proceed.

### 1. Discover tasks

Walk `~/repos/obsidian/Work/Tasks/*.md`. Filter:

- `status: open` (default — `--include-done` to override)
- `projects:` contains the target wikilink
- `tags:` **contains** `task` — phase notes (`tags: [phase]`, see ADR 0005) and any other non-task
  note linked to the project are never dispatched
- `tags:` does **not** contain `rollout` (rollouts aren't tasks)
- `tags:` does **not** contain `decisions` (the weekly Reflection's decision task, ADR 0037 d5: Lachy decides it at the Reflection Routine, never during a run), with or without `--tasks`. Name each skipped decision task in the count report.
- Skip a task whose `rollout:` links a rollout note directly in `Work/Tasks/` that is neither `done` nor `dropped`: it belongs to that rollout, and only a supersede may take it. Name each skipped task and its rollout in the count report.
- Skip tasks with `status: merged` — step 4.5 folded these into a combined note; their `merged_into:` target carries the work and gets dispatched in their place
- A task he filed himself (`filed_by: lachy`) joins the set, but nothing starts it until he agrees to its place: **A task he filed**, below.
- Skip a task carrying `taken_out_next:` (ADR 0070 d6), with or without `--tasks`: `rewrite` (taken out twice) waits for a Shaping session's rewrite, which removes the marker (orient reshuffle R2), and `you` (taken out three times) waits on Lachy's needs-you row. Name each skipped task and its marker in the count report. § 1.2's Pickup sweep leaves them too.

**A task he filed (p83-1; Chorus ADR 0129, rulings 27 to 30).** A task whose `filed_by` reads `lachy` is one he asked for himself, and it waits until he agrees to its place. When he named that task for this run in his own words (a `--tasks` he typed, "schedule that one", his "start it" to a held wait at close or `next`), those words are his agreement: before § 1.5's Pre-flight, whose scan would otherwise put its question to him again, run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py place --task <slug> --by schedule`, which takes the marker off. A `--tasks` an agent composed is not his words: a fork's, the Stops pass's, close's or `next`'s own start of a task a wait names, a queue's, or an orient's (its own gate has already placed what he agreed to there). When you are unsure whose words they are, do not place it: § 1.5 then asks him one question, where a wrong `place` starts work he never said to start. A refusal goes in the count report, and the task stays unplaced.

On `supersede <prior>` (§ 0), first run the git-env canary's `check-all` on the prior (execute § 4.5 *Git-env canary*), from the prior's root (§ 0's *The prior's root*), as is the carry preview below: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/git-env-canary.py check-all --rollout ~/repos/obsidian/Work/Tasks/<prior>.md`. It compares the prior's windows left open (a hard pause's TaskStop'd calls) before its tasks move. A non-zero exit stops the run before this run writes a rollout note or a task stamp: print its stderr verbatim (exit 3, a bare checkout's whole-rollout hold, or 9, a lane hold, ADR 0046: both stop the supersede → `/thread:repair [[<prior>]]`, which shows the evidence and records Lachy's ack). This preview may append a trip line to the prior rollout note's `## Git-env log` before step 1 reports. That write is intended: it records evidence that a window changed. The decision to accept it stays with `/thread:repair`. Then preview the carry: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py carry --from ~/repos/obsidian/Work/Tasks/<prior>.md --dry-run`. It writes nothing and prints one line per task linked to the prior rollout. Its `carry <slug> <state>` lines join the candidate set (deduplicated, whatever their status: a carried `review`, `in_progress` or set-aside task keeps its place in the queue). Its `keep <slug> <state>` lines (merged, folded, or another status such as `dropped` or `parked`) stay with the prior rollout. After the carry and keep lines it prints `order <slug-a>,<slug-b>[,…]: <clause>` for each clause of the prior note's own prose (its lead's rules, its queue rationale; never fenced code) that names two or more carried tasks, at least one `queued`, beside an ordering word ("after", "needs", "→" and the like). An order kept only in that prose never reached `depends-on:`, so the carry alone drops it: step 3 reads each `order` line's clause. When the prior carries a rollout-scope `hold_until` (vault-grammar § Hold until), the preview prints one `hold_until pr=<pr> merged=<value>` line, or `hold_until unreadable: <why>`, after the carry and keep lines and before the `order` lines: step 6's carry copies that hold into the new note, verbatim. When the prior sets `security_checks:` to anything but false (execute § 3), the preview prints one `security_checks <value>` line, after the `hold_until` line (or after the carry and keep lines when there is none) and before the `order` lines: step 6's carry copies it into the new note, verbatim. When the prior records a Speed fix hold (step 5's **Speed fix hold**), the preview prints one `speed_hold [[<R>]] (p<N>) standing, <K> recorded` (or `released`, or `ended (landed)`) line per hold, after the `security_checks` line. After a `standing` line, take the hold's entries off the prior's tasks before anything else reads them, from the prior's root: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py speed-hold lift --rollout ~/repos/obsidian/Work/Tasks/<prior>.md`. It prints one `speed-hold lifted [[<R>]] (p<N>): <K> entries` line per standing hold for this report. A non-zero exit stops the run with its stderr, under § 0's **Put back** (which re-applies the hold); step 7's `speed-hold apply` puts the hold back on the new note.

**Re-root guard.** When the prior's `Project root` differs from § 0's resolved path (both `~/` expanded and compared by real path: § 0's rollout clone, or a changed `Local:` line) and any task on a `carry` line has started (its note carries `started:`, whatever its state), stop before this run writes a rollout note or a task stamp, and never re-root those tasks silently: their worktrees, branches and PRs were made under the prior root, and no step moves them. Print each such task, both roots and the remedy: defer those tasks through `/thread:repair [[<prior>]]` (`/thread:repair` § 5's clean defer), then run `--regenerate` again. A carry with no started task takes the new root.

A non-zero preview exit stops the run before this run writes a rollout note or a task stamp: print its stderr verbatim. Exit 2 is a refusal, for one of two causes: an undecided RACE or UNVERIFIED on the prior (`/thread:repair [[<prior>]]` records Lachy's decision), or an unacked Lane hold on the prior (`ERROR: carry: --from <prior> holds an unacked Lane hold: …`, ADR 0048: the carry strips `integrating:` and never copies the `## Lane log`, so `/thread:repair [[<prior>]]`, its lane-hold step 3g, records Lachy's ack first).

**An older prior's carry.** The preview above, step 6's carry and § 0's `interrupted` finish's carry run from the prior's root (§ 0), so a prior whose Engine snapshot was cut before the legacy mapping retired (p58-10; ADR 0029, amended 2026-12-01) runs a carry that still maps a carried task's legacy stamps. Its preview may print a `restamp <slug> rung=<name|kept|-> drop=<keys|->` line after that task's `carry` line and a `WARN: carry: <slug>: <key>: <value> unrecognised, left in place` line; its step 6 run writes that rung and removes those keys; and it has a third refusal (exit 2), `ERROR: carry: ladder file refused: <path>:<line>: <reason>`, when a carried task needs the top rung, whose remedy is Lachy's edit to `~/.config/thread/ladder.toml` at the line named, then `--regenerate` again. Print each such line verbatim in the report below; no step reads them.

Report the count and go on: nothing waits. The report lists the candidates, each skipped task with its rollout, each skipped decision task and, on a supersede, both the carried and the kept lists, the `order` lines (this preview's and, after an `interrupted` finish, § 0's carry's) with the dependencies step 3 takes from them, the `hold_until` line when the preview printed one (the new rollout starts held until that PR merges; to drop it, remove the line from the new note after the run), the `security_checks` line when the preview printed one (the new rollout keeps the operator's opt-in, so its agents scan their commits before each PR; to drop it, remove the line from the new note after the run), any `ERROR:` lines from § 0's `resume`, § 0's `cleared [[<prior>]]'s start when ready` line when the Supersede prep removed one, the check's `WARN: <prior> is incomplete` line when it printed one, and, after an `interrupted` finish, § 0's pinned report.

### 1.2. Pickup sweep (ADR 0057)

Before the Pre-flight, a standalone parallel run whose set came from `--tasks` answers Lachy's "can we pick up
more?" itself (CONTEXT.md **Pickup sweep**): it sweeps the same repo's other open tasks for any that could join,
a far cheaper pass than a whole-project `/thread:orient`, which stays orient's job. It runs only there: never on a
project run (step 1 already took every task of the project), on § Serial path, in an orient-all fork, under the chain, under the Stops pass,
under the Backlog orient (`skills/orient/backlog.md` § B6), or under orient § 6, whose call names its members on purpose. Run it from this run's root:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py pickups --repo <§ 0's resolved path> --tasks <step 1's candidates> [--misfit <slug>=<why>]...
```

It reads task notes, runs one read-only `git remote get-url origin` per distinct `## Launch` repo path, writes nothing
and prints one JSON line (the script's header is the one copy of its rules): `order` (the pool, by priority, then
phase, then slug), `join[]` (each pickup with its `kind`, `needed` or `extra`, and its why), `needed[]` (the pickups a
named task depends on), `left[]` (each task left alone, with its why: a gate hit, a misfit, a dependency, a cycle, a
missing repo path, or a task he filed himself, p83-1), `counted` (how many tasks sit on another repo, and how many carry no `## Launch` **Repo:** line:
two numbers, never read and never named), `beyond[]` (past the cap of 5 extras) and `warnings[]`. Exit 2 is no stop:
step 8 names its line, and the run goes on with no pickups.

- **The fit walk.** Judge only the slugs in `join[]`, by the execution-fit test (§ 0's misfits: a headset, a venue, a
  window or a date, another repo, no machine check inside the run) and an open-question test (a § 3.5 phrase, an open
  `fork for Lachy`, or a design call the note leaves to him). Re-run the command with one `--misfit <slug>=<why>` per
  misfit found so far, then judge only the newly joined slugs. Stop when no slug joins unjudged. The walk reads about
  the cap, plus the needed tasks, plus the misfits: never the whole project.
- **`join[]` joins the candidate set.** Each pickup is a candidate from here on: § 1.5 grades it, and steps 2 to 8
  treat it as any other. A `needed` pickup is one a named task depends on, uncapped; an `extra` is any other, counted
  against the cap with the pool tasks it pulls in.
- **A task he filed himself** (`filed_by: lachy`, § 1) never joins, `needed` or `extra`: it is in `left[]`, its why `you
  filed it, so it waits until you pick this project up`, one with no **Repo:** line included. When a named task needs it,
  `warnings[]` names the pair, and that named task leaves the Pre-flight as `waits`, with the same why.
- **The report** goes to the confirm batch (step 5) and to step 8's **Pickup sweep.** block: each joined task with its
  why, each task left alone with its why, the `counted` line, `beyond[]` and each warning (a named task whose
  dependency the sweep left alone stays held, as it would have anyway).

The project rule is `check`'s: a pool task shares a project with every named task, so a named task under an umbrella
project (`[[Art]]`, say) widens the pool to that whole project. That widening is intended, because the Repo rule
filters it to this repo, and a task with no Repo line is counted, never read.

### 1.5. Pre-flight (ADR 0047)

Before anything below writes a rollout note, grade every task still to start and settle the decisions it hides with
Lachy in one round (CONTEXT.md **Pre-flight**). Ready tasks queue as they stand, but for one whose grade names a
sign-off its note never words, which queues once he signs it (**A gate the grade names**, below), and one whose note
declares a credential nothing signs or records, which queues once he signs that (**A credential the note declares**,
below); One call and Grill tasks queue once their decisions are answered and recorded; Orient tasks stay out with
their Dependent closure, and so does a task whose note does not parse, so nothing queued waits on a task this rollout
never runs. It runs no plan gate: a task's plan is still drafted and judged at its start (ADR 0030).

**The sets.** From step 1's set:
- *candidates*: every task in it, carried tasks included, and step 1.2's pickups (its final `join[]`), less any § 0
  misfit;
- *kept*: each task on a step 1 `carry <slug> <state>` line whose state is not `queued`. A carried task that has
  started keeps its state, as the supersede rules, and is never graded or asked about;
- *the graded set*: the candidates less the kept ones and less each task **A hands-on step** (below) holds, which
  stays a candidate, so a carried task still queued is graded like any other. An empty graded set runs nothing below
  and says so in step 8, and `queue[]` is then the candidates less each held task (every one left is kept); a kept task
  that depends on a held one gets step 8's warnings line, and a carried `queued` held task still leaves through step
  6's `defer`. A carried task at an empty `status:` is `queued` in the carry preview, so it is in the graded set, but
  the grading takes only an `open` one: it is asked as ungraded, its reason `status outside Active`.

**A hands-on step (p67-2, ADR 0034's 2026-12-16 amendment).** A task that needs a step only his hands can do before an
agent can finish it (create an account, add his card, plug in or wear a headset, turn on Developer Mode, pair a
device), wherever in its work the step falls, is held out of this run with its dependants, and the step reaches him
today as a needs-you row, never mid-run. It is a hold of its own, never a gate kind: a signed gate is no done step.
This paragraph is the one statement of the hit judgement and the line forms.
- Run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py hands-on <note>…` over the candidates
  less the kept: a carried task that has started is never read or held. Each line holds `handsOn[]` (the recall
  floor's hits, each with its context), `held[]` (the steps its `## Left out at schedule` record still holds) and
  `done[]` (its `## Hands-on steps done` bullets). It is read-only and gives no verdict.
- Judge each hit as § 3.6 judges one, and word each step plainly, as one act in his words (no `|` and no `;`). A task
  is held when its `held[]` is non-empty, or when a kept hit names a step only his hands can do that the task needs
  before an agent can finish it. A route name (orient's Hands-on route, `scope: hands-on`), this task's own words
  about such steps, and prose that only mentions one are dismissed. A hit whose act a `done[]` bullet names is
  dismissed as done and listed `swept, dismissed: [[t]] hands-on (done <date>, his word)`; any other dismissal is
  listed as § 3.6 lists one. A kept hit that is the act of a `held[]` or `done[]` step is worded with that step's
  text, verbatim, so the done record still names it.
- Every `preflight` call of the run passes `--hands-on '<slug>=<the step>'` for each step (one step a flag). The task
  stays among `--tasks`: `preflight` puts it out as `hands-on`, and its dependants as `dependency`, unasked. A carried
  `queued` one, and each carried dependant out through it, leaves through step 6's `defer` like any `out[]` row.
- Its line is written at once, under the task's `## Left out at schedule` (made at the note's end when absent):
  `- <YYYY-MM-DD> <slug>: hands-on step: <step>[ | <step>]…; say when it is done, and it is scheduled again with what
  waits on it`, unless its record already holds every step. `unfinished-rollout.py needs-you` lists it the same day,
  his, and his Done on its card at the project's next `/thread:orient` writes its `## Hands-on steps done` bullet
  (orient § 3.7), which frees it and what waits on it.
- After **The final call.**, each `out[]` row whose `via` chain reaches a held task gets the step-dependant form,
  `- <YYYY-MM-DD> <slug>: depends on [[<via>]], left out: do [[<row>]]'s hands-on step, then /thread:orient --steer`,
  `<row>` the held task it reaches, unless its record already holds that line.
- It puts no question: the step is his hands' to do, never an answer to ask.
- It runs wherever § 1.5 runs, the orient-all form included. On § Serial path it does not run: the reading there is
  S2.5's alone, and S3.5's `preflight` calls pass no `--hands-on`.

**A fork that rests on a probe (p68-1, ADR 0047's 2026-12-16 amendment).** A fork of his whose meaning rests on a
measurement or spike its own task has not run yet is put to him once that probe has run, never ahead: on 10 Dec such a
fork, answered ahead, was overturned by its task's probe and came back to him mid-run, twice. The grade marks it
(readiness-grade.md § The grade, **Probe first.**), the ranker holds or raises it (estate-rank.py's The probe), and
`preflight` routes it; nothing here is a question.
- A task marked `probeFirst`, not yet cut, is graded Orient: `preflight` puts it out as `orient`, its reason `probe
  first: its fork is asked after the probe`, with its dependants as `dependency`. Orient's reshuffle cuts it into the
  probe and the build (reshuffle R2).
- A cut build (its `## Notes` carry orient's `probe first:` line) whose probe is a candidate or in flight is out as
  `probe`, via the probe, its reason `probe first: its fork is asked after [[<probe>]] lands`, with its dependants, so
  the probe schedules alone. No `## Waits on` line is written: the probe is in this queue or on a live rollout, and
  the next schedule after it lands (a join while that rollout runs, ADR 0078 d6) or the next orient-all pass takes the
  build.
- A cut build whose probe is outside the candidates and nobody is building it is out as `waits` via the probe (§ 3's
  hold, whether or not its `depends-on:` names the probe), its `## Waits on` line written at step 7 as any other.
- Once the probe has landed with its `probe result:` line, the fork is put in the first Pre-flight that grades the
  build, in **The round.** as any One call or Grill, its question carrying `The probe ([[<probe>]]) found: <result>.`;
  a sign-off its grade names is then put in **A gate the grade names**' shape (ADR 0008).
- A probe that was dropped, left no result to read, or is no task note, a `probe first:` line that names the build
  itself, and a probe that has landed while no grade puts the fork (no decision of his on the build, and no answer
  recorded since the line) send the build to Orient, its reason `probe first: [[<probe>]] <why>; its fork goes to
  orient`: orient's reshuffle reads what the probe left.

**A pick the brief hands him (p79-2, ADR 0047's 2026-12-28 amendment).** A task whose brief hands Lachy a pick nobody
has made ("the wording comes to him on a card") never reaches it mid-run: one graded Ready over those words waited 35
hours for him. The grade looks for it (readiness-grade.md § The grade, **A pick the brief hands him.**), the ranker
holds the grade to the note's own words (estate-rank.py's The pick), and `preflight` routes it:
- A pick whose choices the grade could draw is a One call or a Grill, asked in **The round.** as any other.
- Any other is graded Orient: `preflight` puts the task out as `orient`, its reason `its brief hands you a pick not yet
  made: <clause>`, with its dependants as `dependency`. Orient's reshuffle draws the choices and puts them on its Board,
  or cuts the task when only the build can draw them (reshuffle R2).
- A pick the grade settled by itself (a question he answered under another name, or a line it says hands him none) lets
  the task queue, and is one of `preflight`'s `warnings[]`, so step 8 shows him each one.

**Grade.** Every command here runs from this run's root, never a prior's: these scripts are unguarded and write no
rollout note (ADR 0047 § Build rulings).
1. `S=$(mktemp -d -t schedule-preflight)`. It stays in temp, as orient-all's `$S` does.
2. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-scan.py --deadline 0 --compact > "$S/scan.json"`: it
   reads the vault only and starts no subprocess. Exit 2 or 3 stops the run here, with its one line, under § 0's
   **Put back**.
3. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py slices --scan "$S/scan.json" --dir "$S/slices" --tasks <graded set> [--superseding <prior>]`.
   `--superseding` is passed exactly on a supersede, naming § 0's final `supersede <prior>` (after an `interrupted`
   finish, that is `<new>`), so a carried task still queued is gradeable. Each task in its `notGradeable[]` is asked
   about in the round as ungraded, never graded, except one the scan could not read, whose why is the scan's own
   (`frontmatter does not parse (line N, key)`, `no closed frontmatter`, `frontmatter is not a mapping`,
   `unreadable`). Each one whose why starts `frontmatter does not parse` is mended first, never asked, once each and
   never a hand Edit: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/next-action.py mend <slug>`, which quotes
   the plain value its YAML error names and re-parses the note before its one save. A `mended:` row goes on step 8's
   `Mended for you` line (Owner *technical*), never into the task note's `## Decided for you` section; an
   `unmendable:` row or an exit 2 writes nothing. When any row is `mended:`, re-run step 2 and this step once, for all
   of them together, so they are graded. That one re-run writes to a fresh `--dir "$S/slices-mended"` (slices never
   overwrite a slice file), and step 4 grades that dir's slice files in place of the first's. A note still unread is
   never asked: `preflight` puts it out as `unreadable`, with its reason, its note and its Dependent closure.
4. The grading agents, in `${CLAUDE_PLUGIN_ROOT}/skills/_shared/readiness-grade.md` § The grading agents' "elsewhere
   it returns the one object" form, never orient-all § 2's grouped agents that write their grades files: started in
   one message, one read-only agent per slice file, each briefed with that section, the slice file's path and "return
   only the § Output JSON". Save each answer as `$S/grades-<NN>.json`. An answer that does not parse, or a task the
   ranker lists in `invalid[]`, is re-asked once with its errors; still invalid, the task is ungraded. With no
   subagent available, grade each slice here, one at a time.
5. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py rank --scan "$S/scan.json" --grades <each grades file> [--superseding <prior>] --compact > "$S/rank.json"`.
   Each `terms[]` row of `$S/rank.json` names a decision of his whose words may come from a note Lachy has not read
   (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/readiness-grade.md` § Each decision, **Plain words, whether before how.**).
   Before step 6, read each row's decision as he will, and reword a term he has not met in `$S/grades-<NN>.json` so it
   is said in full the first time, in whichever field holds it (`question`, `goal`, an option, a `stakes` line or the
   `why`); when the reworded option is the recommended one, reword `recommendation` identically, since the ranker holds
   the recommendation to its options. A word that is plain in its own sentence stays as it is, and a question that
   covers a pick the brief hands him keeps the brief's own noun, explained beside it (that section's **The noun of a
   pick.**): without it the re-run reads the pick as unasked and sends the task to Orient. Copy each grades file
   once, before the first reword in it: `mkdir -p "$S/before-terms"; cp -n "$S/grades-<NN>.json" "$S/before-terms/"`.
   One file holds a whole slice, so two rows often share it, and `-n` never overwrites: the copy keeps the grader's own
   text (its exit 1 on a file already copied is that skip). When anything was reworded, run this step's rank line once
   more, before step 6 logs. A reworded task this re-run lists in `invalid[]` gets its entry back from the copy, and
   the rank runs once more, its last run; rows left after that stay. A re-run that exits non-zero (a reword that broke
   its file's JSON, say) has already emptied `$S/rank.json`, which steps 6 and 7 read: put every reworded grades file
   back whole from `$S/before-terms/` and run the rank line once more, its last run. It is never a stop. § Serial
   path's S3.5 runs this step as it stands; an orient-all fork runs no rank, and orient-all § 2 step 6 covers its
   decisions.
6. On every run that grades, all but an orient-all fork,
   `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py log --rank "$S/rank.json" --scan "$S/scan.json" --model <model id> --effort "${CLAUDE_EFFORT:-}"`:
   one line per graded task into the Grade log (CONTEXT.md **Grade log**), each with the model and effort the grading
   agents ran on, named by orient-all § 2 step 7's rule (ADR 0079 decision 5): this session's own only for agents
   step 4 started with no model or effort of their own, else theirs, an effort not known passed empty. Its outcome line
   and any skipped slugs go to step 8; a non-zero exit is a caveat there, never a stop.
7. `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py preflight --rank "$S/rank.json" --scan "$S/scan.json" --tasks <every candidate> [--kept <each kept slug>] --ask-gates [--hands-on '<each held slug>=<the step>']... [--repo <§ 0's resolved path>] > "$S/preflight.json"`.
   Every later `preflight` call in this run passes the same `--rank`, `--scan`, `--tasks` and `--kept`, and the same
   `--hands-on` and `--repo`, with `--ask-gates`, and adds only `--decided` and `--dep`. `--repo` goes on every
   parallel run, so the credential classes that repo declares are read (**A credential the note declares**, below);
   § Serial path's S3.5 passes none, since a Leg resolves no repo class.

**The round.** Pass each `asks[i]` to AskUserQuestion's `questions` verbatim, one question per call, each with its
recommendation first, in its order: the One calls, then each `Drop this task?` (below), then each Grill's decisions
(`[[slug]] (k/n) …`), then the gate sign-offs (**A gate the grade names** and **A credential the note declares**,
below), then the ungraded tasks.
Only his decisions and the sign-offs his grades name are asked (Owner *yours*), and last the month line when the run
looks set to cross it (**The month line**, below): the rest were ruled by the grade, and
each question carries the Framing from the grade (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 6); a sign-off
carries no recommendation, and one his note declares is asked beside those his grade names. `index[]` maps each
question to its task (`slug`, `kind`, and its `decision`, or for a `gate` row its `gate` kind and no `decision`, with
an `act` and its `pending` when the note declares the gate), each picked label to its full text (`texts[]`), and names
the `recommended` one (none for a `gate` row).
A Ready, Orient or kept task gets no question but, for a Ready one, a gate sign-off, and a task already
out through an Orient dependency (directly or through others) is never asked, whatever its grade: it leaves whatever
Lachy answers, so `preflight` puts it in `out[]` as `dependency` before it builds the round. An `unreadable` task, and
every task out through one, is never asked either: no schedule can stamp a note that does not parse. A Drop the
grade gave or doubted is asked `Drop this task?` (its index entry carries `drop: true`), never left out unseen,
since he named the task (ADR 0077 § Build rulings). A pickup's questions are
put only when it is in step 1.2's `needed[]` (a named task depends on it, so its decisions and sign-offs are his); an
extra's are skipped, so it leaves undecided, with its Dependent closure (only another extra can depend on it); an
extra's `Drop this task?` is skipped the same way, so it leaves `drop`, unanswered.
A gate sign-off is one of a pickup's questions: an extra's is skipped too, so it leaves unsigned the same way, with
nothing written for it. Lachy's "stop" ends the round, and the rest stay undecided or unsigned.

**Record each answer at once**, a One call's or a Grill's, before step 6 writes anything:
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py record --task <slug> --question <decision.question> --answer <the full option text, or his words> --recommended <the index entry's recommended> [--fork <decision.fork>] --by schedule [--superseding <prior>]`,
`--fork` exactly when the decision carries one, and `--superseding` as at `slices`.
- A One call is decided once it is answered and its `record` exits 0; a Grill only once every one of its decisions
  is answered and recorded.
- An answer that defers or drops the work is recorded, and the task stays undecided.
- On a `drop: true` entry, once `record` exits 0, his `Drop it` runs
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py drop --task <slug> --why <decision.why> --by schedule [--superseding <prior>]`,
  `--superseding` as at `slices`, so a carried task still queued is dropped as `record` wrote it. The task is decided
  either way: the final call leaves it `dropped` on Drop it, and queues it on Keep it. A `drop` refusal goes on step
  8's `answered, not written:` line.
- **A task he filed** (§ 1, p83-1): its questions say `You filed this task yourself on <date>.`, and a Ready one is asked
  `Take this task up now?`. Once it is decided on answers that neither defer nor drop it (`Keep it`, and `Queue it as it
  stands` on an ungraded one, included), run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py place --task <slug> --by schedule`
  before **The final call.**, so before any `rollout:` stamp. `Not now…` defers it: it stays undecided, is never passed
  as `--decided`, and keeps its marker. Where nobody is there to ask (the chain, the Stops pass, an extra pickup's
  round), it leaves as `undecided` with its Dependent closure, unplaced.
- A One call or Grill whose `record` refuses stays undecided; step 8 names its answer as unrecorded.
- An ungraded task's answer is never recorded: it governs this run alone. A `## Decisions` bullet would outlive the
  run, since descope reads that section as recorded decisions and every later grader and planner reads the note in
  full. `Queue it as it stands` decides it, and step 8 names it; `Leave it out` (recommended) decides nothing, so the
  next schedule asks again. Its question is his (Owner *yours*: whether to queue a task nobody could read), worded by
  `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 6's Ungraded row.

**A gate the grade names (ADR 0034, p56-2).** With `--ask-gates`, `preflight` reads the note of each candidate that is
in or still to be decided through the gate sweep (`gated_inputs.py`'s `sweep`), its `## Approved gates` section apart
from the rest. A `credential` or `irreversible` kind its grade names (the rank row's `gates`) is open when the sweep
reads no hit for it outside that section and no bullet there is of that kind: the task leaves as `unsigned` with
its Dependent closure, a Ready task included, and one `gate` question per task and open kind joins the round. A
sign-off is his authorisation, so the question carries no recommendation (ADR 0008). Spend is never read here
(Chorus ADR 0108 d4), and a kind the sweep does hit, or a bullet of its own signs, is § 3.6's (its `tasks[]` row
lists it under `swept`).
- Before each gate question, print one line naming the act the grade means: `[[<slug>]] <kind>: <the act>`. The line
  is the session's, worded from the task note and the grade's `why` (where the grader names the act it means,
  `${CLAUDE_PLUGIN_ROOT}/skills/_shared/readiness-grade.md`'s `gates`); the grade holds no field for it. That line
  is shown with the question, and is the act the bullet records (ADR 0008: no sign-off is put unseen). A line that
  can name no act says so, and then only his own words can sign.
- `Sign it off now`, or typed words that sign the named act: at once, before the final call, append
  `- <kind>: <the act> (approved <YYYY-MM-DD>, asked ahead at schedule)` to the task's `## Approved gates` section
  (created at the note's end when absent). `<the act>` is always the act as the line above named it, the one he saw,
  with his Note after it when he gives one (`<the act>; <his Note>`): a Note is usually a condition ("only once
  staging is checked"), so it rides with the act and never replaces it, since the planner restates the bullet and
  must match the act. Typed words that name the act themselves may stand alone. The bullet signs its own kind alone
  (its leading `<kind>:`), which is what lets the task in at the final call: a hit of another kind among its words
  signs nothing, and that kind keeps its own question. § 3.6 then stamps the task.
- `Leave it out`: nothing is written, and the task stays `unsigned`.
- Any other typed answer, "there is no such act here" included, writes nothing: the task stays `unsigned`, and its
  line in step 8 carries his words. The session never writes an `## Approved gates` bullet he did not sign.
- A task is in only once every question of its is settled: a One call recorded with its gate left is out as
  `unsigned`, and its recorded answer stays.
- A note `preflight` cannot read leaves its task `unsigned`, with no question.
- A pickup's gate question follows the round's pickup rule: put for one in step 1.2's `needed[]`, skipped for an
  extra, which leaves `unsigned` with nothing written.
- Under the Backlog orient these questions are put last, after the start (`skills/orient/backlog.md` § B9).

**A credential the note declares (p79-1, ADR 0034's 2026-12-27 amendment).** On every run, with `--ask-gates` or
without it, `preflight` also reads the credential gates a candidate's own note declares, whether or not its grade
names one, for a One call or Grill still undecided and an ungraded task too (`gated_inputs.py`'s header, part 15, is
the one copy of the forms it reads and of what signs one). A gate that no `## Approved gates` bullet signs and no
declared class records is open, and its task leaves as `unsigned` with its Dependent closure: `declared[]` holds each
open gate and `line` its left-out line. The sweep sees such a line, so it used to be left to § 3.6, which asks nothing
where nobody is asked, and the task stopped mid-run. A `- Planner:` line alone clears none: its class reader must pass
the gate.
- Each open gate is one question of its own: an index row with its `act`, the gate in the note's own words. The
  question quotes the act, so no line is printed before it, and it carries no recommendation (ADR 0008). He can sign
  one and leave another.
- `Sign it off now`, or typed words that sign the act: at once, before the final call, append
  `- <act>[; <his Note>] (approved <YYYY-MM-DD>, asked ahead at schedule)` to the task's `## Approved gates` section
  (created at the note's end when absent). One bullet per yes, for that row's act alone, and `<act>` always verbatim
  from the index row: the next `preflight` and execute's claim compare the text.
- On a row that reads `pending: true`, that yes also removes the bullet of `## Gated inputs (awaiting sign-off)` that
  equals the act, with its nested sub-bullets, and that section once this empties it, as S2.5 does: its heading is a
  § 3.5 hit, which drops the task on a run that asks nothing. Any other pending bullet stays.
- His yes is his whole sign-off: a gate signed here never meets the standing approval's check that its keys are in the
  class's file (ADR 0063).
- Typed words that rule on the declaration itself, in words that name it ("those Stripe test keys are this repo's test
  credentials"), go through § 3.6's **A ruled declaration**, and `preflight` then runs again: a gate its class now
  records is not put.
- `Leave it out`, or any other typed words, writes nothing: the task stays `unsigned`, and its line in step 8 carries
  his words. A task is in only once none of its gates is open; what he signed and recorded stays.
- A run that puts no round (the orient-all form, the chain, the Stops pass, and the Backlog orient, which puts its
  questions after the start) writes each `out[]` row's `line` at once, whatever the row's why, as
  `- <YYYY-MM-DD> <line>` under the task's `## Left out at schedule` section (created at the note's end when absent),
  unless its record already holds those gates: `unfinished-rollout.py needs-you` then lists it, and the next schedule
  he is at puts it. On § Serial path S3.5's `--unsigned` writes an `unsigned` row's line instead.

**The final call.** `preflight` with the same four flags, its `--hands-on`, its `--repo`, `--ask-gates` and
`--decided <each decided slug>`. Its `queue[]` is the candidate set from step 2 on.
- When its `index[]` holds a `gate` question the round did not put (a Drop he kept, or a `--dep` re-run), put it then,
  by the round's rules, write what he signs and run the call again: a task never leaves on a sign-off he was not asked
  for.
- A task in `out[]` that is not carried leaves now: no `rollout:` stamp, no `## Queue` row, no `## File-sets` line.
- A task out as `unrecorded` (p51-4) was named decided, but its note holds no `## Decisions` bullet for one of its
  decisions, or no `orient ruling:` line in its `## Notes` after the latest `orient end:` line that names a
  decision's fork (orient § 2 Open forks; its `reason` names which): it leaves the same way, never queued on an
  answer nobody wrote down, since its planner would stop on the question mid-run.
- A task out as `unsigned` (p56-2) holds a gate its grade names that no `## Approved gates` bullet signs (its `gates`
  lists each kind still open), or a credential its note declares that nothing signs or records (its `declared[]`,
  p79-1): it leaves the same way, never queued on a sign-off nobody gave, and a recorded answer of its stays.
- A task out as `waits` (§ 3's hold: a dependency outside the candidates that nobody is building) leaves the same way,
  and so does each dependant out through it; step 7's cross-project waits write both on this note (with an empty
  queue there is none: **An empty queue.** below says where they go).
- A task out as `hands-on` (p67-2: a step only his hands can do, **A hands-on step** above; its `reason` the steps)
  leaves the same way, its line already written, and so does each dependant out through it as `dependency`, which
  then gets its step-dependant line. A carried `queued` one leaves through step 6's `defer`.
- A task out as `probe` (p68-1: a cut build whose probe is a candidate or in flight, **A fork that rests on a probe**
  above) leaves the same way with its dependants, with no `## Waits on` line, and a carried `queued` one leaves through
  step 6's `defer`: the next schedule after the probe lands puts its fork.
- A task out as `drop` (a Drop he has not answered: the round stopped first, or it was a pickup extra's) leaves the
  same way, unstamped and not archived: the next schedule asks it again. One out as `dropped` (his Drop it, which
  `drop --task` wrote) leaves the same way, and the nightly sweep archives it.
- A Drop he kept whose brief hands him a pick not yet made (p79-2: its rank row's `picks`, which no raise acted on) is
  out as `orient`, its reason that pick, and leaves the same way with its dependants.
- A carried `queued` task in `out[]` leaves through step 6's `defer`, run from the prior's root before the carry,
  except one out as `dropped`: its `drop` wrote a Landed status, so the carry keeps it with the prior (a `keep` line),
  and a `defer` would set it back to open.
- Its `warnings[]` (a kept task that depends on a task left out, a pick a grade settled by itself) go to step 8.

**The month line (p60-3, ADR 0034).** Once **The final call.** has fixed `queue[]`, and before any note is written,
read whether this month looks set to take the standing approval's month line past <t>, and put it as the round's last
question when it does (Owner *yours*: how far past his line a month may go is his to say; spend under the line is still
never asked, Chorus ADR 0108 d4, as ADR 0034's 2026-12-03 amendment reads it). Run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py spend-ahead --rank "$S/rank.json" --tasks <queue[] less the kept> [--repo <§ 0's resolved path> | --rollout <rollout>]`,
with `--repo` on a parallel run and `--rollout` on § 0's `join <rollout>` (that rollout's own stamp, else its Project
root's settings). Its header is the one copy of the sums, so nothing is added up here. When its `ask` is true, pass its
`questions[0]` to AskUserQuestion verbatim as the round's last question, in the Sign-off Framing of
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 6, with no recommendation: how far past the line the month goes is
his authorisation. When `ask` is false nothing is put, and its `statement` goes to step 8.
- What a yes signs, in its description's words: each counted task then signs a spend it can price on its own month
  line, off the shared one, up to <t> a spend and <t> a month (a priced gate above <t> at its own amount), so n tasks
  can sign up to n × <t> this month; a spend it cannot price, or one past its own line, still reaches him mid-run, and
  the limit stays on the task until it lands, a later run included.
- `Go past the line for these tasks`: keep its `record[]` as built, for step 7 (or S6, or Join) to write, by hand,
  each task's `spend_approval_usd:` and its `- Month line:` bullet. Nothing is written now. Only the label is a yes:
  the bullet quotes it as his answer, so the record never holds words he did not say.
- `Keep the line`: nothing is recorded. A spend that would cross the line sets its task aside mid-run, as before, and
  the next schedule puts the question again.
- Any other typed answer, a yes in his own words, a month total or a condition included, writes nothing: the tasks
  stay unstamped (the mid-run path) and his words go on step 8's `Month line:` line. The session never writes a wider
  grant than the question showed. A limit his words name for one task by name is § 3.6's, recorded by its own rule and
  stamp, never this question's.
- An exit 1 (a rank, note, ledger or settings it cannot read) is a `WARN:` on step 8's `Month line:` line, never a
  stop and never a question.
- On § Serial path (S3.5) it passes neither `--repo` nor `--rollout`: a serial note holds no `Project root:` line, so
  a Leg signs on `[defaults]` or the built-in, never on a repo table, whatever S4's display `<t>` read.
- The round's rules still hold: after his "stop" earlier in the round it is not put; an empty graded set or an empty
  queue runs no `spend-ahead`; and a run that puts no round (the orient-all form, the chain, the Backlog orient, the
  Stops pass) runs none and puts no question, so there the month line is still first met mid-run (ADR 0034's amendment names the
  follow-up owed).

**Decided for you.** When the final `queue[]` is non-empty, write the calls the grade ruled for Lachy into its tasks
(ADR 0054 d4), never under `## Decisions`:
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py decided-for-you --rank "$S/rank.json" --tasks <queue[]> --by schedule [--superseding <prior>] --write`,
`--superseding` as at `slices`. Each task's `## Decided for you (<date>)` section opens with its preamble, and step 8
lists the calls. Each `refused[]` item (a task that went in flight since the scan, say) goes to step 8 as unwritten,
and the rest are still written. A task dropped later keeps its bullets: the next grade reads them as settled, and a
plan may overturn one on code evidence.

**An empty queue.** When the final `queue[]` is empty, stop before step 2 and print step 8's left-out block as the
stop's report. Nothing is stamped, no note is written, there is no `## Queue` row and nothing is deferred. What this
step wrote stays: `record`'s `## Decisions (asked ahead <date>)` bullets, the round's `## Approved gates` bullets, each
declared gate's `## Left out at schedule` line and the Grade log lines `log` wrote. § 0's
**Put back** restores a prior's `start: unattended`, and a rollout clone § 0 made stays. A task out as `waits`, and
each dependant out through one, then has no note of this run's to wait on: when § 0 named this project's live rollout
(`join <rollout>`, or `supersede <prior>`, whose prior an empty queue leaves as it was), run step 7's cross-project
waits before the report, with `--rollout` naming that note and one `--held` per such task, so they reach its
`## Waits on`, and put that note's block of its stdout (and a non-zero exit, as a `WARN:`) in the report. With none
(§ 0's `none`, or § Serial path's S3.5), the stop's report is their only record: the next schedule's Pre-flight holds
them again, and names them again.

**The orient-all form.** Under orient-all there are no `slices`, no grading agent, no `rank`, no round, no `log` and
no `record`: the estate pass graded, asked and logged (orient-all § 6 step 3). The fork's prompt carries
`Pre-flight: rank <R>, scan <S>, decided <slugs or none>`, and the fork runs
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py preflight --rank <R> --scan <S> --tasks <step 1's candidates> [--decided <each slug that line names that is among them>] [--repo <§ 0's resolved path>] [--hands-on '<each held slug>=<the step>']...`
once, after **A hands-on step** above, which puts no question and writes its lines. `--repo` goes on a parallel entry
only, as at step 7. A decided slug step 1 skipped is never passed: `preflight` exits 2 on a `--decided` slug outside
`--tasks`.
Its `queue[]` is the candidate set; each `out[]` member is left out with its Dependent closure, unstamped, and
returned with its why, its `warnings[]` returned with them. Then, when its `queue[]` is non-empty, the fork writes its
own members' ruled calls:
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py decided-for-you --rank <R> --tasks <its queue[]> --by orient-all --write`,
whose `refused[]` the fork returns. It runs here, before step 7 (or S6) stamps any member's `rollout:`, and never
after: `decided-for-you --write` refuses a task whose `rollout:` names a live rollout note as in flight
(`_shared/vault-grammar.md` § In flight: its run owns the note), so a call written after the stamp lands in
`refused[]` and its `## Decided for you` bullet is never written. The fork passes no `--ask-gates`: it puts no
question, so a gate only the grade names is still first seen mid-run. A credential the note declares is not: its task
leaves as `unsigned`, and the fork writes its `line` (**A credential the note declares**, above) and returns it with
its why.

### 2. Extract file scope per task — best effort

File-sets are best-effort. For each task:

1. **If the task's frontmatter has `touches: [...]`** — use that as authoritative. No further detection needed.
2. **Otherwise — read the paths the body names**:
   - Inline code: `` `src/foo/bar.py` ``
   - Fenced code blocks: paths inside ```python … ``` blocks
   - Bare paths in prose: `src/...`, repo-root-relative paths
   - Common patterns: `src/giflab/<module>.py`, `tests/<layer>/<name>.py`

There is no confirmation turn and no agent sweep. A file-set only breaks queue-order ties (`reconcile-rollout.py next` prefers the task with the least overlap with what is running) and feeds step 4.5's affine merge. It never keeps two tasks apart: Integration (ADR 0030 decision 3) merges the latest `main` into each approved task and re-runs the verifier before its merge, which is what makes two tasks on one file safe. So a missed file costs a little ordering, never a dropped change.

If a task touches zero files after both passes, classify it as `scope: read-only` (see step 4).

After detection, re-run the pushed-base check (§ 0's pointer, same path and `<localPath>`) with
cited paths: the detected file-sets plus every repo path the task bodies name (`docs/adr/NNNN-*.md`
as a git glob, `CONTEXT.md`, any `~/…` path as written; do not pre-filter them), never THREAD.md.
Its `pushed-base: WARN:` lines name local copies the agents won't see (an uncommitted change, a
commit only on the checked-out branch, an untracked file); carry them to step 8's checklist. Show
its notes here. With the rollout clone as the root (ADR 0042), this re-run is where a commit in another
clone of the set, the in-place checkout among them, blocks: only when it touches one of these cited
paths, and never through a cited existing directory (a repo root a body names notes, never scopes);
any other ahead commit there is a note. A pickup (step 1.2) whose cited path makes the re-run exit 3 leaves the
candidate set instead, named in step 8's **Pickup sweep.** block with that line, and the re-run goes again without
it; an exit 3 on another candidate's path, or an exit 2, stops exactly as in § 0; nothing has been
written yet, except `resume`'s done flips (§ 0's Supersede prep), a § 0 `file` or `interrupted` finish,
§ 1.5's `## Decisions` bullets and Grade log lines, and a rollout clone § 0 made. A chain-only exit 3 is neither
when this run will write a note (§ 0's **A finished chain's commits.**): it drops no pickup and stops nothing. On a
join both stand.

### 2.5. Detect the project's verifier

Resolve the rollout-level default verifier — the shell command(s) `/thread:execute` will run inside each subagent's worktree to decide pass/fail. Detection order:

1. Project's `CLAUDE.md` — look for a line starting `Verifier: \`<cmd>\`` (never a `Completion verifier:` line, step 2.5's full suite, nor a `Named re-run:` line, its named-test runner) or a "Verification" / "Testing" section that names a single canonical command
2. Project's `Makefile` at repo root — presence of a `test` target → `make test`
3. `pyproject.toml` with `[tool.poetry]` → `poetry run pytest`
4. `package.json` with a `test` script → `npm test`
5. No detection → stop before step 6 with `no verifier for <repo>: add a Verifier: line to its CLAUDE.md, then re-run` (`/thread:execute` refuses to dispatch without a verifier)

Print the detected command and use it (the merge gate below may switch it). Store it for step 6.

**The completion verifier (estate ADR 0009 d6).** A project that declares a **fast tier** for Integration names its full suite beside it: a `Completion verifier: \`<cmd>\`` line in its `CLAUDE.md` (the fast tier is then its `Verifier:`). Found → the rollout runs that suite once on merged main at its completion ceremony (execute § 4.5 step 5): print it beside the verifier, and store it for step 6, where it uncomments the template's `completion_verifier:` line. None → leave the line commented out: the ceremony then runs as it did before the key existed. Never derive one from a project that declares no fast tier: its `verifier:` already is its full suite, at every Integration. A `shape: serial` note gets it from § Serial path S4 instead, and its Complete Leg runs it on the chain checkout's HEAD (ADR 0055). For project authors: a fast tier with a reach should take its base from `THREAD_VERIFY_BASE` when it is set (execute § 4.5, *The verify base*, ADR 0062); otherwise a RACE re-verify reaches an empty diff and runs the fast tier alone.

**The named re-run (ADR 0050, p29-9).** A project whose test runner can run single tests by name declares that form in its `CLAUDE.md`: a `Named re-run: \`<cmd>\`` line, the command holding `{tests}` exactly once, where the failing tests go, each shell-quoted (e.g. `` Named re-run: `scripts/test -n0 {tests}` ``, or a pytest suite's `` Named re-run: `python -m pytest {tests}` ``). Found → print it beside the verifier, and store it for step 6, where it uncomments the template's `named_rerun:` line: the lead's Integration verify and RACE re-verify pass it as `--named-rerun` (execute § 3's `named_rerun` row), so their Flake check re-runs an out-of-diff red's failing tests with it before one confirming full run, and a red those clear reads green. Check it here by the lead's own reader's rules (`reconcile-rollout.py`'s `_named_rerun`, which `verify-timeout` runs at every entry): one line, `{tests}` exactly once, and a command step 6 can stamp quoted (never one holding a `'` and a `"` or a `\`). A line that fails them is named in step 8 with why and never stored: the run goes on without it (fix the line in the project's `CLAUDE.md`, then `--regenerate`). Stamped, the lead's `verify-timeout` would refuse it at every entry (exit 2), halting the rollout before any work runs. None → leave the line commented out: those verifies then leave such a red red (the engine's agents use the repo's own runner either way). Never derive one from the verifier: a runner's named-test form is the project's to declare. **Its contract with step 2.6 (p59-3, ADR 0050's 2026-12-03 amendment).** Step 2.6's baseline capture hands this same command one test file in `{tests}`, never a test id, so the command must run that file and exit non-zero when it runs nothing. A runner that reads `{tests}` as a name filter and exits 0 on no match is not confirmed: the capture reads a re-run as green only when its output carries the harness's `<file>: ok (<N>s)` line. A `shape: serial` note never carries it: a Leg runs no Integration (execute `legs.md`).

**The release command (ADR 0089).** A repo that goes live through one command of its own declares it in its `CLAUDE.md`: a ``Release: `<cmd>` `` line. Found → print it with the contract below, and store it for step 6, where it uncomments the template's `release:` line: the rollout runs it once at its completion, after the completion verifier (execute § 4.5 step 5). The engine only waits and records, so the line is the repo's promise, and this is the one place its whole contract is written for a project:

- exit 0 means what should be live is live (nothing to release counts); any other exit is red;
- its last non-empty stdout line is its report line;
- it does its own live check and its own way back;
- running it again is safe, and settles what an earlier run left;
- it ends within 6000 s, the install (`env_bootstrap`) included; past that the engine stops it and records a red.

None → leave the line commented out: nothing is run, and the completion only lists what still stands between merged and live. Never derive, guess or compose one (a `release` script, a deploy workflow or a repo's habit of release PRs is no declaration): whether a repo gets the line is that project's own decision. Check it as a `Named re-run:` line is checked: one line, and a command step 6 can stamp quoted; a line that fails is named in step 8 with why and left out of the note. It asks nothing and is no gated input (ADR 0008's and ADR 0034's 2026-12-11 amendments): the line is the repo's own ruling. A `shape: serial` note gets it from § Serial path S4 instead, and its Complete Leg runs it.

**The merge gate (giflab ADR 0012 d4).** A verifier weaker than the repo's required merge checks lets a task converge green and then halt at merge (ADR 0068). Last in this step, on the parallel path, run

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/merge-gate.py --repo <§ 0's resolved repo path> --branch <default> --tree origin/<default>
```

with the Bash tool's `timeout: 120000`. Its one JSON line holds the facts, read-only: the required contexts of branch protection and rulesets (`required`, a context's closure cut at the job cap marked `cut`), each job of their closures at `origin/<default>` with its `contexts`, `matched`, `if:`, `prTrigger`, `pushTrigger`, steps and `readGaps`, the workflows' `on:` filters, and `unmatched`; merge-gate.py's header is the one copy of those rules. This step then decides everything and asks nothing (Owner *technical*; the task's 2026-11-03 decision, "Switch, and tell me"):

- **What the verifier runs.** Read its command at `origin/<default>` with `git show origin/<default>:<path>`: the Makefile recipe, `package.json` script or script it names, and what those name in turn, at most three levels deep. A job class counts as run by the verifier only when the command that runs it was found there.
- **Which jobs count.** An entry's closure is every job whose `contexts` holds it. A job counts when it can run on a task's PR into `<default>`: `prTrigger`, with that event's `branches`/`branches-ignore`/`types` filters admitting `<default>` and its PR runs, or `pushTrigger`, with push's `branches`/`branches-ignore` admitting `audit-fix/*` (a push filter of `tags` alone admits no branch); in both cases its `if:` must not exclude that event. An expanded callee job (`calledBy`) is counted by its caller's triggers (`onFrom`, `prTrigger`, `pushTrigger`) and its caller job's `if:` (`calledBy.if`), together with its own `if:`: the callee's own `on: workflow_call` never excludes it. A path filter, a path-conditional `if:`, and an `if:` that cannot be read either way all count.
- **Which jobs are read.** A job is read when its `readGaps` is empty and the class of each of its steps shows in its `run`, its `uses:` ref and `with:`, or its expanded `action` steps. A cut step (`runTruncated`), a remote or nested reusable workflow and a local action the script did not expand are read gaps, and no read by hand clears one. A remote step action whose ref and `with:` do not show what it runs leaves its job unread, named as a read gap. Setup steps (checkout, install, cache) run no class.
- **Compared, partly read, unread.** An entry is compared when it is not `cut`, has a counted job, and every counted job in its closure is read. It is partly read when it is `cut` or some counted job is unread, and at least one counted job is read; it is unread when it is `unmatched`, has no counted job, or none is read. A partly read or unread entry is never covered.
- **G** is the job classes, run by the read counted jobs of every compared or partly read entry, that the verifier skips: a lint or format check, a type check, a test tier the verifier's runner never collects, a build, or another. A class comes from what the steps run, never from a tool list this skill keeps.

The statement, in order, with no question and no stop:

- (0) Status `none` → `merge gate: none on <branch>`. Status `unreadable`, `jobs: null`, a `partial` read with nothing required, or a non-zero exit → `merge gate: not read (<why>)`.
- (1) G empty and no compared entry → `merge gate: not read (<n> required contexts unread: <context (its read gaps)>, …)`, never "covered". G empty otherwise → `merge gate: <compared contexts>, covered by the verifier`: "covered" names only compared contexts.
- (2) When the verifier in hand is not the project's declared `Verifier:` (it was user-provided), and the declared command's own G is a strict subset of the in-hand verifier's G, switch to the declared command and state `verifier switched: <old> → <new>: the merge gate runs <classes> <old> skips (decided: the repo's declared Verifier:, ADR 0068)`. The switched command is the verifier from here on: steps 2.6, 2.9, 6 and 8, so 2.9's Inert proof runs against it.
- (3) Classes still in G that the declared `Completion verifier:` runs → `merge gate: <classes> run at the completion verifier, not per task (the repo's declared split, estate ADR 0009 d6)`.
- (4) Any class left → `merge gate runs <classes> the verifier skips: a PR can converge green and halt at merge; declare a covering Verifier: (and a Completion verifier: for a slower tier) in <repo>'s CLAUDE.md, then --regenerate`.

A statement takes the suffixes `; unread: <context (its read gaps)>, …` for each partly read or unread entry, `(partial: <why>)` on a `partial` status and `(truncated)` when `truncated` is true. It goes in the confirm batch and in step 8's `Merge gate:` line. The orient-all fork and the chain run the same rule, with no question. A Stops pass fork does too.

### 2.6. Capture known baseline failures

Some repos carry tests that already fail on a clean `main` for environmental / pre-existing reasons (an ImageMagick 0-byte quirk, a perf ratio over a hardcoded ceiling, a Windows-only tool gap). Without a manifest, **every** dispatched agent independently re-diagnoses the same reds and burns tool-calls proving they're out of scope (14× in the first giflab run). Capture them once here so `/thread:execute` can thread them into every agent and treat "only these fail" as green.

**Clean main is verified before the first dispatch (p51-2).** Every parallel run that writes a note runs the verifier once on a clean `origin/<default>`, through the machine's verify slots, and records what is red as the rollout's baseline, so a task is never blocked on a red that was main's before it started (Watch `3a59d5fe`, `health-check-rollout-2026-10-21`: clean main was never run, and its own reds blocked tasks). It asks nothing: a baseline is a technical fact, never Lachy's call. Once step 2.7 has detected the env bootstrap (the capture runs it first, as every verify does), launch

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/baseline-capture.py --repo <§ 0's resolved repo path> --default <default> --verifier '<verifier>' --bootstrap '<env_bootstrap>' --named-rerun '<named re-run>'
```

with step 2.5's verifier (its switched one when it switched), single-quoted with each `'` written `'\''`, no `--bootstrap` when there is none, and `--named-rerun '<named re-run>'` (quoted the same way) only when step 2.5 stored the project's `Named re-run:`, none otherwise. Launch it with the Bash tool's `run_in_background` and `timeout: 7200000` (in Codex, in the foreground): it fetches `origin/<default>`, runs the verifier in a detached tree of that sha under `lead-integrate.py verify`'s slot wait, Heat hold and Capacity stop, and removes the tree whatever the verdict, so its slot wait and the lead's 1800-second verify bound fit the harness's 7200 s. Steps 2.8 to 5 go on meanwhile. Step 6 needs its one JSON line, so wait for it there (step 6's **Before the Write**, item 1), inside the turn: the first line of its output file, `verify-slot: run <pid> started; wait for its verdict with: …`, names the wait command. Run that in the foreground with `timeout: 600000`, and again after each `verify-slot: still running …` line, until it prints `verify-slot: exit <rc> (run <pid>)`, then read the JSON line in the output file. Never end the turn to wait, and never sleep: a fork's background run ends with its turn (orient-all § 6, the Backlog orient, the Stops pass's S6). A run that stops before step 6 stops the capture by that pid (`kill <pid>`): it passes the stop on to the verify, which ends the suite and removes the tree. baseline-capture.py's header is the one copy of its rules. On exit 0, route on `status`:

- **`red`**: its `block` is the baseline, one `- <test_id> — red on clean <default> at <sha7> before the first dispatch (<date>)` line per failing test, read from the verifier's output by the lead's own reader. With `truncated` true (the parser's cap cut the list), its `stop` is set: it stops, as below.
- **`green`**: `none`.
- **`flake`** (p59-3: main red on no test id, and every failed test file green when re-run alone on the same tree): its `block` is the baseline, one `- <file> — flaked on clean <default> at <sha7>: red in the full run, green alone (<date>)` line per file, held by its file; its `flakes` lists those files, which step 6 logs; its `stop` is null, so it goes on.
- **`unnamed`** (main red, but its output names no test the reader knows: a lint, typecheck or build step, or a runner the reader does not parse): the alone re-run came first. When the harness's own final failure list places every failed suite in a test file, the capture's verify runs each file once more alone through `--named-rerun`, in the same tree and verify slot, at most 5 files, ending at the first one red again; only every file green alone is a `flake`. Anything else is `unnamed`, and its `stop` is set, naming the suite and its failing line where it can: it stops, as below.
- **`noverdict`** (no verify slot in time, the Mac too hot, a timeout, a failed bootstrap): `none`; its `line` says why. Main's state is unknown, so it goes on.
- **Exit 2** (no `origin/<default>`, a repo that is no git work tree, `lead-integrate.py verify` refusing its arguments): print its stderr line, store `none` with `Baseline: none (not captured: <that line>)`, and go on: its exit never stops the schedule; only its `stop` does.
- **Any other exit** (a stop's 128+n, or the wait's 76: the run ended with no exit line): `none`, with `Baseline: none (not captured: <why>)`, the why its JSON line's `why` or the wait's last line, and go on.

**A red no baseline can hold stops the run (p47-18).** A non-null `stop` (an `unnamed` red, or a `red` with `truncated`) would write a note whose every task's verify is red with nothing to subtract, so it stops the run at step 6's wait, before the note is written, and § 0's **Put back** applies. Print its `stop` line, then `log: <the JSON's log>` (kept under `.claude/baseline/`, pruned after a day). It asks nothing, under every caller: standalone, an orient-all fork, a Backlog orient fork, a Stops pass fork and the chain. A named, uncut `red` is the baseline and never stops, and nor does a `flake`: the alone re-run comes first, and only a red it did not confirm green alone stops.

Its `line` is step 8's `Baseline:` line. A known red the capture cannot name may still be added by hand to the note's `## Known baseline failures` block, as a `<test_id> — <one-line reason>` line. § 0's `join` writes no note and captures nothing: the running rollout keeps its own baseline. A `shape: serial` note carries no block and captures nothing.

**Honesty constraint** (per the project's `CLAUDE.md`): the manifest is a **comparison reference, not a mute button** — `/thread:execute` keeps running the full verifier and only ignores these exact reds; it never `--deselect`s them (that would hide a real regression in them). The manifest is a point-in-time snapshot with no liveness guarantee — re-capture on `--regenerate`.

Store it for step 6's `{{KNOWN_BASELINE_FAILURES}}` block.

### 2.7. Detect the env-bootstrap command (optional)

If the verifier needs a one-time environment setup before it runs in a **fresh** worktree — the recurring "wrong Python / no editable install" friction where each agent independently rediscovers `poetry env use 3.11 && poetry install` — capture it once as the rollout's `env_bootstrap`. `/thread:execute` then runs it once per worktree right after the agent enters it, so no agent has to rediscover it. Detection:

1. Project's `CLAUDE.md` — a line like `Env bootstrap: \`<cmd>\`` or a documented "set up the worktree env" command.
2. Otherwise leave it unset (the common shapes a `CLAUDE.md` line names are `poetry env use <ver> && poetry install`, `npm ci`, `uv sync`).

Leave it unset when the verifier works in a bare checkout — the worktree setup then renders byte-identically to before. Store the command for step 6 (it becomes the rollout frontmatter's `env_bootstrap:` line).

### 2.8. Resolve the rollout settings

The rollout's four numeric defaults (`parallel_ceiling`, `max_review_rounds`, `max_iterations`, `max_plan_rounds`) are the operator's, not this skill's: they live in `~/.config/thread/rollouts.toml` (ADR 0032; a Reflection proposes changes to it), beside ADR 0029's `ladder.toml`. Resolve them once, here, before step 4.5's first vault write:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/rollout-settings.py --repo <§ 0's resolved repo path>
```

It prints one JSON line: each key's `value` and its `source`, `file:repo` (the file's `[repo."owner/name"]` table for this repo's GitHub origin, read from the local `git remote`, so a rollout clone resolves the same as its in-place checkout), `file:defaults` (its `[defaults]` table) or `built-in` (4 / 4 / 3 / 3 when the file sets none, or there is no file). The script's header is the one copy of the file format.

- **A non-zero exit stops the run before this run writes a rollout note or a task stamp**: print its stderr line verbatim (`rollout-settings: <path>:<line>: <reason>`, or `rollout-settings: --repo <p>: <reason>`) with the remedy "edit `~/.config/thread/rollouts.toml` at the named line, then re-run". Exit 3 adds "needs python ≥ 3.11" (a present file needs tomllib). A bad value is refused loudly, never dropped (ADR 0016).
- **On success**, name each value and its source in the confirm batch (e.g. `parallel_ceiling 5 (file:repo), max_review_rounds 4 (built-in), …`) and store them for step 6's four settings substitutions. When its `ignored` list is non-empty (a `rollouts.toml` whose `schema` is newer than this snapshot's reader, ADR 0043), name each ignored key in the confirm batch too: this rollout runs without it.
- **`spend_approval_usd`** resolves here too (ADR 0034: the standing approval's limit in US dollars, both a gate's and the calendar month's; built-in `0`, which is off). Name it beside the four (`standing approval 200 USD a gate and a month (file:defaults)`, or `standing approval off (built-in 0)`) for step 8's *expected to gate* lines, never for a question of its own (§ 3.6: spend is recorded, never asked; the one question is § 1.5's month line). It is never stamped on the rollout: execute's `approve-gates --standing` resolves it itself at run time.
- **`verify_slots`** resolves here too (machine-wide, `[defaults]` only, built-in 2): name it in the confirm batch; it is never stamped on the rollout, and execute's `verify-timeout` reads it at each entry.
- **`test_credentials`** resolves here too (ADR 0063: the repo's test-credential class, one line in its `[repo."owner/name"]` table; built-in none). Name it for step 8 only, never for a question (`test credentials STRIPE_SECRET (sk_test_), SUPABASE_SERVICE_ROLE_KEY (project <ref>) in <file> (file:repo)`, or `test credentials none (built-in)`), and keep it for § 3.6, which records a credential hit in the class instead of asking it ahead. The class is its own switch, independent of the spend limit: execute's `approve-gates --standing` signs a declared test credential present in its file whatever `spend_approval_usd` is. It is never stamped on the rollout.
- **`test_logins`** resolves here too (p37-4: the machine's declared test Logins, one line under `[defaults]` only, machine-wide; built-in `[]`). Name it for step 8 only, never for a question (`test Logins dummy (file:defaults)`, or `test Logins none (built-in)`). § 3.6's sweep reads it itself, so a credential gate naming only a declared test Login is recorded instead of asked ahead. It is never stamped on the rollout.
- **`metered_keys`** resolves here too (p56-6, ADR 0063's 2026-11-26 amendment: the repo's metered keys, keys whose only risk is metered spend, one line in its `[repo."owner/name"]` table, each with the service its spend gate names; built-in none). Name it for step 8 only, never for a question (`metered keys CARTESIA_API_KEY (Cartesia), ELEVENLABS_API_KEY (ElevenLabs) in <file> (file:repo)`, or `metered keys none (built-in)`), and keep it for § 3.6, which records a credential hit naming only these keys instead of asking it ahead. It reads no limit of its own: it signs only with a spend gate the standing approval signed on this task, earlier or in this pass, so with `spend_approval_usd` at 0 it signs only on an earlier signing. It is never stamped on the rollout.
- **`read_keys`** resolves here too (p72-3, ADR 0063's 2026-12-20 amendment: the declared read keys, keys a task uses only to read, one line in `[defaults]` or the repo's `[repo."owner/name"]` table, a repo line replacing `[defaults]` whole, each with its service; built-in none). Name it for step 8 only, never for a question (`read keys POSTHOG_PERSONAL_API_KEY (PostHog) in <file> (<source>)`, or `read keys none (built-in)`), and keep it for § 3.6, which records a credential hit that reads with one of these keys instead of asking it ahead. It reads no limit: with nothing to price, it signs whatever `spend_approval_usd` is, and each signing is a Cleared for you line. It is never stamped on the rollout.

### 2.9. Propose Inert paths (ADR 0045)

A repo's **Inert paths** (CONTEXT.md) are git pathspec globs whose moves leave a green verifier run standing: at Integration, `lead-integrate.py prepare` skips the re-run when `main` moved only in them and the **Inert proof** holds on the tree being merged. They live per repo in `~/.config/thread/rollouts.toml` (`inert_paths` under `[repo."owner/name"]`, schema 2, empty by default, so an unchecked repo always re-runs), never on a rollout note. This step only proposes; the proof runs again at every skip. Parallel path only, after § 2.5's verifier and § 2.7's bootstrap, which the proof reads as steps (the task note's "§ 0" predates that order):

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/inert-paths.py propose --repo <§ 0's resolved repo path> --tree origin/<default> --verifier '<verifier>' --bootstrap '<env_bootstrap>'
```

(no `--bootstrap` when there is none; both single-quoted, each `'` written `'\''`; run it, and `record` below, with the Bash tool's `timeout: 600000`: the proof's own deadline (PROOF_BUDGET_S, 180 s) ends it first). Its JSON names the candidates (THREAD.md, docs/handoffs/**, docs/reviews/**) that passed the proof and are not yet recorded (`proposed`), those that failed with their readers (`refused`), the recorded globs with their streaks (`recorded`), and `drop`. inert-paths.py's header is the one copy of the proof's rules.

- **`drop` non-empty**: run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/inert-paths.py drop --repo <repo path> --glob <g>` (one `--glob` per dropped glob) at once and name each dropped glob in the confirm batch. The drop rule reads the Run record: a recorded glob whose last three proofs at skips failed is dropped; a line with an `error` (the check itself failed) is neither a failure nor a pass. A drop only makes the repo stricter.
- **`proposed` non-empty**: one question in the confirm batch, *"Record these Inert paths for <owner/name>: <globs>? A move only in them re-runs nothing, and each is proven again at every skip."* On yes: `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/inert-paths.py record --repo <repo path> --tree origin/<default> --glob <g> … --verifier '<verifier>' --bootstrap '<env_bootstrap>'`. On no, nothing.
- **`record` exit 1** (a glob failed its proof again, or the reader check refused: a live rollout's engine root cannot read the raised `schema`, ADR 0043): print its lines, name the refusing rollout in the confirm batch, and go on. It never blocks the schedule, and this skill never passes `--force` (the operator's alone).
- **Any other non-zero exit** (2: a refused rollouts.toml, no GitHub origin, a git failure): print its stderr line and go on.

### 3. Extract dependencies

Look for:

- `blocked-by:` or `depends-on:` in frontmatter (list of task slugs or wikilinks) — the only one of these that holds a task back in the queue. On a supersede, step 1's `speed-hold lift` took every Speed fix hold entry off the carried tasks first, so none reaches § 1.5, this step or step 5, and step 7's `speed-hold apply` puts them back
- `[[other-task]]` wikilinks in the body that match tasks in the discovered set — soft order hints for step 5's tiebreak, never recorded
- Body phrases like "gated on", "after X lands", "depends on" — one between two candidates, on a dependant in the `queued` state (step 5 says why), is written into the dependant's frontmatter `depends-on:` at step 7, so the queue holds it back, and listed in the confirm batch (step 5); one naming a task outside the candidates is named there, never written
- On a supersede, step 1's `order` lines (and, after an `interrupted` finish, § 0's): each is an order the prior rollout kept only in prose. Read each `order` line's clause: when it states that a `queued` carried task waits on another candidate, that `depends-on:` is written at step 7 and listed in the confirm batch (step 5). Skip one the dependant already records, and a clause that orders no two candidates (such as a kept task's own order: "p37-4 after p36-2, p36-6" with p37-4 landed)
- A body dependency or order line this step takes whose dependency is in § 1.5's `out[]` re-runs § 1.5's final `preflight` with `--dep <dependant>=<dependency>`, keeping the earlier `--dep`s, and a § 4.5 combined note passed as its members. Every task the re-run newly leaves out leaves before step 6 as § 1.5's leavers do, a carried `queued` one through step 6's `defer`; a combined note leaves when any member does

**A dependency nobody is building holds its task (ADR 0078 d7).** A task whose dependency is outside the candidates and
open, and that no rollout will land first, would only block mid-run: queued, it never starts and its rollout cannot
close (the Watches `0620581c`, `b45914c3`, `b61fa236`: a body-only *Depends on* another repo's unbuilt task, twice, and
a `depends-on:` another repo's open task). § 1.5's `preflight` holds it before the first Slot, so no step here reads
it by eye. It reads each candidate's `depends-on:` and `blocked-by:` (the scan's `dependsOn`) and its body's *Depends
on* (`bodyDependsOn`: a `Depends on [[x]]` or `**Depends on:** [[x]] (why).` line, at a line's start, or the first
paragraph under a `## Depends on` heading of any level, each read to the clause's end, past an `e.g.` or `i.e.`, and
none when it opens with *Nothing* or *None*; fenced blocks skipped). A dependency that is no candidate holds the task when its note is open on no
live rollout and neither in_progress nor in Review (nobody is building it), or does not parse: the task is out as
`waits`, via that dependency, decided or not and never asked, and its dependants leave with it as `dependency`. A
dependency that is done (or merged, or dropped) holds nothing, nor does one in flight: the queue holds the dependant
until its rollout lands it. A held task is never stamped; step 8's left-out block names it `waits on [[x]]`, and step
7's cross-project waits write it, and each dependant out through it, on this note's `## Waits on`, so the next
schedule, orient or estate pass sees what it waits on and where. An empty queue writes no note: § 1.5's **An empty
queue.** writes them on this project's live rollout when § 0 named one, and otherwise its stop report is their only
record. A carried task that has started keeps its place, with
a `warnings[]` line.

### 3.5. Detect human/release gates

Some task notes carry a **human/release gate** in prose — "don't action until a release ships", "hold for sign-off", "gated on the next deploy". A `/thread:execute` agent reads the note and may refuse mid-dispatch when it hits one, so a buried gate is unreliable either way. Scan each task body, case-insensitively and with each phrase matched where a word starts (so `hold for` skips "threshold for"), for gate language of three kinds: a release hold (`don't action until`, `do not action until`, `hold for`, `until a release`, `until the next release`, `gated on a release`), sign-off in any wording, named or not (sign, signs, signed or signing before off, spaced, hyphenated or, for `signoff`, joined: `sign-off`, `sign off`, `signoff`, `signs off`, `signs-off`, `signed off`, `signed-off`, `signing off`, `signing-off`, which catch "would need Lachy's sign-off" and "until Lachy signs off" as well as `human sign-off`), and a decision the note leaves to a human (`not decide`, which catches "for the planner to raise, not decide" and "deliberately not decided"). The sign-off and decision kinds matter most unattended: a planner can declare such a line as a gated input (ADR 0008), which `ignore_gate` does not override, and an unattended lead never signs one off, so the task halts at its plan-gate (the 2.7 rollout's p2-6, whose "raise, not decide … would need Lachy's sign-off" the old fixed phrases missed). A match is a question, not a verdict. A note that only quotes or describes such wording (a task about this sweep, say) carries no gate: dismiss that match with no question, or put it to the user with a no-gate recommendation; either way it never reaches step 8's gated-tasks block, unless the user answers that it is a gate. A pickup (step 1.2) with an undismissed match leaves the candidate set instead, named in step 8's **Pickup sweep.** block, and is never put to him: he never named it. Put each gate to the user in the confirm batch (Owner *yours*, in the Framing of `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`: a gate is his, and a `## Decided for you` bullet clears no gate, ADR 0054): keep the task (and clear the gate while it is still queued: decide the open question in the note, remove the gate text, or set `ignore_gate: true` on the task, which overrides a release hold for the run) or drop it from this rollout. A lead may start in this same turn (step 8's execute handoff), and a gate still in the note when its task's call starts sets that task aside for his answer or sign-off (`/thread:repair`), never the rollout. A task dropped here leaves the candidate set before step 6, so it gets no `## Queue` row, no `## File-sets` line and no `rollout:` stamp. A carried task (step 1) is the exception: step 6's carry takes every unlanded task of the prior rollout, so its drop waits for step 8's checklist, which takes it out whole. Each gate kept here becomes step 8's checklist. Don't bury the gate in the body and hope the agent honours it.

### 3.6. Sweep for gated-input smell (advisory — ADR 0008, ADR 0034)

Distinct from 3.5's release/hold gates: **gated inputs** are human *authorisations* — API spend, credentials, irreversible actions. Run the sweep over every candidate's note instead of reading word lists by eye:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py sweep <note>...
```

It prints one JSON line per note, `{slug, spend, credential, irreversible}`, each hit with its `word` and its `at` context (the script's header is the one copy of the lists). A credential hit on a `credential:` gate line naming a Login also carries its `login` reading (`{names, why}`), read with the machine's declared test Logins, which the sweep reads itself (step 2.8's `test_logins`). A `gated_inputs: test_logins:` stderr line (exit 1) means they could not be read: those hits carry no `login` and keep the ask, and every note still printed. Name the line in the confirm batch. Spend smell is `credits`, `credit`, `usage credits`, `extra usage`, `paid API`, `API cost`, `budget`, `max_budget`, `billable`, `fast mode`, `per month`, `AUD` and a currency amount marker: `US$`, `A$`, `AU$`, `NZ$`, `C$` or `CA$` before an amount, or a bare `$` before an amount in prose, never a shell variable. Every gate kind is read the same way (p51-3, ADR 0034's 2026-11-12 amendment): by what the gate is called and by the thing itself, as spend reads its words and an amount. Credential smell is `API key`, `token`, `secret`, `credential` and `prod access`, and the account a run signs in to: an env key name (`CARTESIA_API_KEY`), a key prefix (`sk_test_`), `test mode`, `live mode`, `live keys`, `service role`, `.env`, or an outside service by name (`Stripe`, `Supabase`, `PostHog`, `ElevenLabs`, …); irreversibility smell is `irreversible`, `cannot be undone`, `delete production` and `wipe`, and an act on a live thing: a `scratch repo`, `gh repo create`, a force-push, `drop table`, a deploy `to production`, a publish, deploy or push that goes `live`, a deleted repo, user, account, bucket or database, a write to his real Contacts (never a read of them, or a test address book). The 2026-10-10 miss (a fast-mode task whose note named usage credits) was a by-eye one: `credits` was already on the list, and the script is what closes it. The three gates signed mid-run that p51-3 traced (chorus p84-7's Cartesia and ElevenLabs keys, smart-slider p8-1's Stripe test-mode keys, thread-skill p33-4's scratch GitHub repo) were word-list misses: each note named the thing, never the kind. A gate signed mid-run that the sweep would have flagged is a miss the weekly Reflection counts (`gateMisses`, reflect § 11).

**The sweep is the recall floor, never the verdict** (as § 3.5's "A match is a question, not a verdict"):
- each hit carries its `at` context;
- a hit whose context plainly names nothing the task pays for or authorises is dismissed with no question: an LLM or design token count, a shell variable, a note that only describes this sweep;
- a currency amount, or a spend word about something the task buys or runs, is never dismissed;
- a credential or irreversible hit of a kind its task's grade names is never dismissed for naming nothing (**Signed ahead, or named by the grade**, below);
- step 8 lists each dismissal on one line (`swept, dismissed: [[task]] <word> (<why>)`), so nothing drops silently;
- every other credential or irreversible hit is put to Lachy in the confirm batch, as below, but a credential the repo's declared test-credential class holds, a declared test Login, a declared metered key or a declared read key (below); a spend hit is recorded, never put to him.

A task with an undismissed hit gets **`plan_approval: required`** stamped in step 7 (listed in the confirm batch, never asked about for a spend hit), so it always produces a plan whose required `### Gated inputs` declaration the engine can stop on. Like every step-7 stamp, it is proposed only for a task in the `queued` state: step 7 writes nothing to a carried task that has started.

**Spend is recorded, never asked** (Chorus ADR 0108 d4). Lachy has never denied a spend, and a question about five dollars here or ten there costs him more than the spend, so no spend hit is put to him, in the confirm batch or anywhere ahead of the run. A `queued` task with an undismissed spend hit gets its `plan_approval: required` stamp, so its plan declares the gate, and step 7 writes its Planner line under `## Decisions (recorded <YYYY-MM-DD>)`, so the planner words that gate as one priceable total. Execute's standing approval (`approve-gates --standing`, ADR 0034) then signs it mid-run when its total exposure is at most <t> USD (step 2.8's `spend_approval_usd`, with its source) and this calendar month's standing approvals, with it, stay within the same <t> (the month line); a gate above either, or one it cannot price, reaches him mid-run as a needs-you item, and with the standing approval off (built-in 0), every spend gate reaches him mid-run. A limit Lachy names unprompted, in the confirm batch or before it (a `spend_approval_usd:` stamp, or a `## Decisions (asked ahead <date>)` Spend line, an earlier schedule's or orient's, kept through a defer), is shown and honoured, never asked again: one above <t> is stamped at step 7 as `spend_approval_usd: <N>`, which sets that task's per-gate limit and its month line, and any named amount also gets step 7's `## Decisions (asked ahead <date>)` section. The one exception is the month line (p60-3, ADR 0034's 2026-12-03 amendment): a month this run looks set to take past <t> is put once, in § 1.5's round (**The month line**), never here. A `spend_approval_usd:` stamp equal to the amount its note's `- Month line:` bullet names is that answer's record, never a limit Lachy named: step 8 shows it as signed ahead at the month line, never as `you named it`; step 7 and S6 write it no Spend line and no second section; and a Spend line the same note holds is still his named ceiling, shown as his. A stamp above that bullet's amount is a limit he named since, and reads as one.

**Ask ahead (ADR 0034), credential and irreversible only.** In the confirm batch, for each `queued` task with an undismissed credential (not a test credential, test Login, metered key or read key recorded below) or irreversible hit (Owner *yours*: a sign-off is his, ADR 0008; each in the Framing of `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`):
- **Credential or irreversible:** sign it now, or leave it. A sign-off becomes a `## Approved gates` bullet, `- <kind>: <his words> (approved <date>, asked ahead at schedule)`, which the engine's planner restates verbatim, so a matching declaration never stops the task.

**Signed ahead, or named by the grade (p56-2).** A hit inside an `## Approved gates` bullet of the hit's own kind (the bullet's leading `<kind>:`) is a gate already signed, at orient, at an earlier schedule or in § 1.5's round: it is never put again, and its task is stamped `plan_approval: required` and listed as signed ahead. A hit of another kind inside a bullet signs nothing and keeps its handling: a service an `irreversible:` bullet names is still a credential hit, dismissed, recorded or put as it would be in the note's own words, and listed as signed ahead only when a bullet of its own kind signs that same act. On a run whose Pre-flight passed `--ask-gates`, a credential or irreversible hit of a kind its task's row in the final `preflight`'s `tasks[]` lists under `swept` is never dismissed for naming nothing: the grade says the task needs that sign-off, and that hit, or a bullet of its kind, is why § 1.5 did not put it. It keeps this step's handling: put in the confirm batch where this step puts its hits, with one line naming the act when the hit's own words do not, and stamped and listed where this step puts none (the Backlog orient, and S4 under orient § 7). A hit inside a recorded test-credential, test-Login, metered-key or read-key Planner line is still dismissed by that name, and a declared test credential, test Login, metered key or read key is still recorded. A kind only the grade names, with no hit, is § 1.5's. Where the Pre-flight passed no `--ask-gates` (an orient-all fork, the chain, a Stops pass fork), no `swept` is read. A hit inside a `## Left out at schedule` gate line (p56-3) is the record's: it is listed as signed ahead only when a bullet of its own kind signs that same act, else it is an unsigned hit like any other. On § Serial path that hit goes as `--unsigned` again (S4); on the parallel path it is put as **Ask ahead** puts any hit.

**A declared test credential is recorded, never asked** (ADR 0063). When step 2.8 resolved a test-credential class for this repo, a credential hit whose `at` context names only test-mode, staging or sandbox use of keys the class declares (their names, their prefixes or their Supabase project, or their service in test mode, e.g. "Stripe test keys") is recorded, never put to him: the task gets `plan_approval: required` and step 7's test-credential Planner line under `## Decisions (recorded <YYYY-MM-DD>)`, so its planner words the gate as the standing approval reads it. Execute's standing approval signs it at the stop when its keys are in the class's file, or asks then, naming the missing key. Asking it ahead would skip that presence check, which is how p8-1 failed. A hit inside the recorded test-credential Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded test-credential Planner line)`. A task that already holds that line is recorded, never asked. A hit naming live or production use, a key the class does not declare, or no mode keeps the ask-ahead above. On § Serial path every class credential keeps the ask-ahead: a Leg resolves no class.

**A declared test Login is recorded, never asked** (p37-4). A credential hit whose `login.names` the sweep set (a `credential:` gate line naming only Logins the machine declares in `[defaults] test_logins`) is recorded, never put to him: the task gets `plan_approval: required` and step 7's test-Login Planner line under `## Decisions (recorded <YYYY-MM-DD>)`, so its planner words the gate as the standing approval reads it. Execute's standing approval signs it at the stop, or asks then with its why. A hit inside the recorded test-Login Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded test-Login Planner line)`. A task that already holds the test-Login Planner line is recorded, never asked. A hit with no `login`, or with `login.names` null, keeps the ask-ahead above; its why (a deny word, an undeclared Login, none declared) may be named in the batch. The test Logins are machine-wide, so on § Serial path a declared test Login is recorded too: a Leg signs one.

**A declared metered key is recorded, never asked** (p56-6, ADR 0063's 2026-11-26 amendment). When step 2.8 resolved metered keys for this repo, a credential hit whose `at` context names only keys the class declares, or their declared services, with no live or production use, is recorded, never put to him, whether or not the note has a spend hit: the task gets `plan_approval: required`, step 7's metered-key Planner line and, when its note holds no spend Planner line, the spend Planner line too, under `## Decisions (recorded <YYYY-MM-DD>)`, so its planner words both gates as the standing approval reads them. Execute's standing approval signs it at the stop with the spend gate that names its service, or asks then with its why. A hit inside the recorded metered-key Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded metered-key Planner line)`. A task that already holds the metered-key Planner line is recorded, never asked. A hit naming live or production use, or a key or service the class does not declare, keeps the ask-ahead above. On § Serial path a metered key keeps the ask-ahead and holds its row (S4): a Leg resolves no repo class, a named residual of ADR 0063's 2026-11-26 amendment whose follow-up gives a serial note its repo's metered keys.

**A declared read key is recorded, never asked** (p72-3, ADR 0063's 2026-12-20 amendment). When step 2.8 resolved read keys, a credential hit whose `at` context names only a read (read, query, list, count or fetch) made with one key the read keys declare, with that key's declared service, and no other act, is recorded, never put to him: the task gets `plan_approval: required` and step 7's read-key Planner line under `## Decisions (recorded <YYYY-MM-DD>)`, so its planner words the gate as the standing approval reads it. Execute's standing approval signs it at the stop when the key is in its declared file, each signing a Cleared for you line, or asks then with its why. A hit inside the recorded read-key Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded read-key Planner line)`. A task that already holds the read-key Planner line is recorded, never asked. A hit naming a second act, a spend, two keys, or a key or service the read keys do not declare keeps the ask-ahead above. On § Serial path a read key is recorded only when S4's call read `read_keys` from `file:defaults`: a Leg resolves `[defaults]` only, so a `file:repo` read key keeps the ask-ahead and holds its row (S4).

**A credential the note declares was settled at § 1.5** (p79-1, ADR 0034's 2026-12-27 amendment). This paragraph governs, over the four above, a credential gate line in a form `preflight` reads (`gated_inputs.py`'s header, part 15). It was settled one of three ways:
- *held*: its task left the candidate set and never reaches this step;
- *signed*: it is handled as **Signed ahead** says, its task stamped `plan_approval: required` and listed as signed ahead, never put again;
- *recorded by its class*: the final `preflight`'s `tasks[]` row lists it under `recorded` (`{gate, class}`). Nobody signed it, so this step still stamps `plan_approval: required` and step 7 (or S6) still writes that class's Planner line, with the spend Planner line beside a metered key's when the note holds none.

A declared line its class reader refuses was asked or held at § 1.5, whatever its `at` context says and whether or not the task already holds that class's Planner line, so nothing here records it. A hit inside a `## Left out at schedule` line that quotes a gate settled here goes as that gate went. A credential in a form `preflight` does not read is still this step's, handled as above.

**A ruled declaration is written, never handed back** (ADR 0063's 2026-11-24 amendment). When his answer in the confirm batch rules on the declaration itself, in words that name it ("the dummy Login is a test Login", "those Stripe test keys are this repo's test credentials"), write it for him: run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/rollout-settings.py declare --key <key> --value '<the key's whole new value, as JSON>' --words "<his words, quoted exactly>" --said <today's date>`, with `--repo <Project root>` for a repo's key and none for the machine-wide `test_logins` (the script's header is the one copy of its rules; for `test_logins` the value is the names already declared plus his). `read_keys` (p72-3) takes `--repo <Project root>` only when his words tie the key to this repo, else none, so it lands in `[defaults]`. Name the `declared` line it prints, verbatim, in step 8's report, then re-run step 2.8's `rollout-settings.py` call and this step's sweep for that task and handle the hit as they now read it. A non-zero exit prints its line, keeps his sign-off as an ordinary ask-ahead bullet and never blocks the schedule. A sign-off of one gate rules on nothing: it signs that gate, and the declaration stays his question, never an inference from his answers.

**Advisory only — the plan's declaration is authoritative** (ADR 0008): only the implementer's plan reliably knows the task needs 30 USD of Replicate credits, so the engine stops on the *declaration*, never on this sweep. The stamp merely guarantees the gate surfaces predictively at the plan-gate rather than reactively mid-implementation (a missed smell still stops — every code-writing agent carries the same stop rule). A declared gate that nothing recorded covers sets its task aside for sign-off, never the rollout (execute § 3.7). List the stamped tasks in step 8's summary as **expected to gate**, so a mid-run ask reads as designed when it happens.

### 4. Classify scope per task

Look for a `scope:` frontmatter field. Valid values:

- `single-file` — touches 1 file, no cross-cutting effects
- `cross-cutting` — touches >1 file OR modifies aggregation/composite logic that other tasks may have changed
- `read-only` — investigation / audit / no source edits

If `scope:` is absent, infer:

- 1 file detected → `single-file`
- >5 files detected → `cross-cutting`
- 0 files detected + the body mentions "investigate" / "characterise" / "audit" → `read-only`
- Otherwise leave it `single-file`, and list it in step 8's Decided for you

### 4.5. Detect and merge affine same-file clusters

Same-file tasks run side by side in the queue, and each pays for it at merge: its Integration merges the latest `main` in, re-runs the verifier, and re-reviews when a landed PR shares a file with it. When several small tasks all edit one hot file and are really **the same change, artificially split** (the recurring shape of audit-fix backlogs), every split piece pays its own plan-gate, review and Integration for what is one change, and each later piece integrates against the earlier ones. Consolidating them saves those Integrations. This step finds those clusters and folds each into **one task** before the queue is ordered.

Do this **automatically** — don't ask the user which clusters to merge. The judgement lives in the task bodies; your job is to read them carefully and apply the heuristic + guards below the same way every run. (The result is listed, never confirmed: see the end of this step.)

**A cluster qualifies only if BOTH hold:**

1. **Shared file** — the members' resolved file-sets (from step 2) overlap on ≥1 file.
2. **Affinity** — they are the *same kind of change*, not merely the same file. Require **≥1 strong** signal, or **≥2 weak**:
   - *Strong* — a body literally invites the fold: "consider folding X into the same Y", "same DRY-up", "shared `_helper()`", "treat as in-scope for the same PR". (Conditional phrasing — "if X is still in flight, fold it in" — still counts: once both are in one unit, the condition is moot.)
   - *Strong* — same source audit doc **and** same fix-shape verb (all "replace sentinel → NaN + NaN-aware aggregation"; all "add classifier + lossy ceiling").
   - *Weak* — mutual `[[cross-reference]]` wikilinks between the members.
   - *Weak* — shared `parent:` frontmatter, or near-identical acceptance-criteria structure.

**Never merge — even when same-file — if any of these fire (hard blocks):**

These are the guardrails on "trust Claude's read." A human who split tasks deliberately is handing you information — don't overrule it.

- **Explicit independence** — a body calls another member "independent changes to different callsites", lists it under "Out of scope", or otherwise scopes it out. The split was on purpose.
- **Dependency** — one blocks or gates the other → keep them ordered in the queue, don't fuse.
- **Mismatched review depth** — don't fold a `read-only` audit into a `cross-cutting` fix; they want different scrutiny.
- **Too big to review well** — if the merged file-set exceeds ~6 files, or you'd be fusing two `deep` (`work_depth`) tasks, the cost of reviewing one giant PR defeats the time saved. Keep them separate.
- **A carried task that has started** — never fold a task carried from a superseded rollout (step 1) whose queue state is anything but `queued`: it already has a branch, a PR or an Integration of its own.
- **Two spend limits of their own** — never merge two tasks that each hold a spend limit of their own (a `spend_approval_usd:` stamp, or a `record[]` row of § 1.5's month line), since a limit he gave one task is never spent by another (p60-3).

Same-file tasks that share a file but *fail* the affinity test — three *different* fixes to one module — are the normal case. Leave them as separate queue entries; Integration serialises their merges. **Merging is the exception, not the default.**

**A merged cluster is ONE dispatch unit.** One agent, one branch, one PR, sub-tasks done *in sequence* in a single worktree. "Merge" must never mean "two same-file agents in parallel": a merged unit is still one agent, one branch, one PR. Representing the cluster as a single task (below) keeps the executor ignorant of clusters, which is why we consolidate at plan time instead of teaching the executor about them.

**How to represent it — author one combined note, tombstone the members.**

For each cluster that qualifies, author a new task note at `~/repos/obsidian/Work/Tasks/<descriptive-cluster-slug>.md`, named after the *change* (e.g. `giflab-metrics-nan-sentinel-hardening.md` — pick a basename nothing else uses). Give it normal Task frontmatter:

- `tags: [task, <area>]`, `status: open`, `priority`, `projects:` (copied from the members)
- `scope: cross-cutting` — a merge always crosses the members' concerns, so the plan-gate + rigorous review apply
- `touches:` = the **union** of the members' own `touches:`, only when every member has one — the one sanctioned place the planner writes `touches:` (see Don'ts): a union of authoritative sets, not a fresh guess. Otherwise leave it unset: the union of the members' detected file-sets lives only in the rollout's `## File-sets` (step 6).
- `fixes:` = the **union** of the members' `fixes:` (task-writer § 4), when any member carries one, so the combined note names every landed task its work fixes. The Escape count does not depend on it: each tombstone keeps its own `fixes:` at `status: merged`, which the Reflection's score counts, and the count dedupes per landed task.

In the body, aggregate every member's acceptance criteria under one `## Acceptance criteria` (the implementer must satisfy all of them, in sequence), and link each original with an unpathed `[[wikilink]]` under a `## Folded-in tasks` heading so the per-task detail stays discoverable.

Then turn each member into a **tombstone** — don't delete it (backlinks to it must keep resolving, and a wrong merge has to stay trivially reversible):

- set `status: merged`
- add `merged_into: "[[<combined-note-slug>]]"`
- clear any legacy `wave:` — tombstones are never dispatched, and step 1 skips them on re-plans

`merged` is a configured TaskNotes status (`isCompleted: true`, `autoArchive: true`), so tombstones auto-archive into `Work/Tasks/Archive/` and leave the active list — their backlinks (and the combined note's `## Folded-in tasks` links) still resolve, since wikilinks are unpathed. See `obsidian-schema.md` § Task.

The rollout then references only the combined note, as an ordinary `cross-cutting` task — so `/thread:execute` and its engine need to know nothing about merging.

**After the Pre-flight.** A combined note folds only tasks still in the candidate set (§ 1.5's `queue[]`). It copies each member's `## Decisions (asked ahead <date>)` bullets into its own section of that heading, and each member's `## Decided for you (<date>)` bullets into its own section of that heading (its preamble once), each prefixed `[[<member>]]:`, so the decisions § 1.5 recorded and the calls it ruled reach the one note the engine reads. It also copies each member's `## Approved gates` bullets into its own `## Approved gates` section, verbatim and with no prefix, so a sign-off he gave ahead (§ 1.5's round, an orient or an earlier schedule) never stops the combined task mid-run: the engine matches a declared gate against a bullet's whole text, and a bullet's kind is its leading `<kind>:`, so a `[[<member>]]:` prefix would unsign it. It is not graded again. It takes the `spend_approval_usd:` of the one folded member that holds one (its frontmatter stamp now, or its `record[]` row of § 1.5's month line at step 7 or Join), and that member's `- Month line:` bullet arrives prefixed `[[<member>]]:` by the copy rule above; the tombstone gets nothing (p60-3).

**List the result.** Step 8's Decided for you lists each merge applied (members → combined note, plus the affinity signal that fired) and — just as important — the same-file pairs you deliberately *kept apart* and the guard that fired for each. This is where a misread gets caught: a wrong merge is undone by hand (each member's `status: merged` and `merged_into:` reverted, the combined note dropped), and the tombstones keep it trivially reversible.

### 4.7. A starting rung per task

Every task starts on the **bottom rung** of the operator's ladder (ADR 0029), and the engine climbs one rung at a stage's first evidence of hardness (see `${CLAUDE_PLUGIN_ROOT}/skills/execute/SKILL.md` § Climbing the ladder). No task needs a stamp to reach the top rung: a starting rung only saves a task judged hard the cheap first pass below it. Read the rung names, bottom first, from `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/ladder.py --live` (one JSON line; a local file, no network; `--live` leaves out a rung the Fable switch takes out, so no stamp ever maps to one).

No rung is offered and none is stamped by default. A task in the `queued` state that is hard starts on the bottom rung all the same, and step 8 names it:

- **`work_depth: deep`** — flagged deep/design-heavy (algorithm choice, subtle interactions, long-horizon investigation), **or**
- **`scope: cross-cutting`** that needs real design judgement, merged units from step 4.5 included.

The engine climbs on evidence, so starting a hard task on the bottom rung costs one cheap first pass, never a blocked rollout. A rung Lachy names for a task (in the run's prompt, or as its own `rung:`) is stamped at step 7 when the ladder lists it; an unlisted name is refused and named in step 8.

**§ 4.7 never lowers a rung.** It stamps nothing over a task that already has a non-empty `rung:`, or a candidate whose legacy stamps map to the top rung (step 7). Step 8 shows each such task as `<slug>: rung <name> (kept)`. Only Lachy explicitly naming a different listed rung changes it: no default ever writes a lower rung over it.

Step 8 lists the hard tasks in the confirm batch as statements: "these N are hard and start on the bottom rung: …", one line each. Never stamp a rung by default, and never add `rung:` to the rollout note: it is per-task only. When `ladder.py` exits non-zero (the file is refused), stamp no rung: step 7's fallback leaves a top-mapping legacy stamp for execute, and step 8's "Checklist — ladder refused" block shows the file's error.

### 5. Order the queue

The rollout is a queue (ADR 0030 decision 1): tasks run in parallel up to `parallel_ceiling`, each from the `main` of its start, and only a dependency, a Solo task or, by day, the Trickle (Chorus ADR 0104; execute `away.md`) holds one back (while Lachy is Away, the Away cap does in the Trickle's place, ADR 0049; toward the Morning or an expected return while Away, the last starts too). Schedule decides the order, written as the `## Queue` table's rows (step 6): a task's row is its schedule rank.

Solo and dependency proposals apply only to tasks in the `queued` state, and step 7 stamps them on no other task. Step 7 writes nothing to a carried task that has started (running, awaiting or in Integration, or set aside), so a confirmed `solo: true` or `depends-on:` on one would be silently dropped, and a started task can't be held back anyway. Such a task keeps its place in the order (1. below) all the same.

1. **Order.** Topological by `depends-on:` / `blocked-by:` (step 3), so a task never ranks above one it depends on. A dependency cycle's `queued` members and their dependants leave before step 6, unstamped and named in step 8, a carried `queued` one through step 6's `defer` (the carry takes every task still linked to the prior, so a cycle left linked would sit in the new queue unstartable); a started member keeps its place. Ties are broken by step 3's soft hints (a task another body links ranks before the task linking it), then by `-p<N>-<M>-` numbering, then by slug. `priority:` is ignored here: the lead applies it at every start, then least file overlap with what is running, then this order (`reconcile-rollout.py next`), so a `priority:` edit in the vault reorders a live queue, except that a queued Solo task whose dependencies are met holds every task whose row is below it, whatever their `priority:`: place a Solo task by its row, never by raising its `priority:`.
2. **Solo.** Stamp `solo: true` (step 7) on a `queued` task whose sweeping change every concurrent task would otherwise redo its work around (a rename across the tree, a hub-file restructure, a shared-module move). When a Solo task is next to start, nothing new starts until every started task has merged or been set aside, and the queue resumes once it merges or is set aside. Give each one line of justification, listed in step 8's Decided for you, and place a Solo task where the sweep should land, usually ahead of the work it reshapes: its row, not its `priority:`, decides which tasks wait for it.
3. **Dependencies.** The body dependencies step 3 takes, each on a `queued` dependant, are recorded in the dependant's frontmatter at step 7, so the queue holds it back.

No step here keeps same-file tasks apart or places them by file overlap: Integration keeps two tasks on one file intact.

**Speed fix hold (ADR 0084 d4).** A task marked `speed_fix:` with its evidence (a suite audit's row, a stall audit's cause, or a Time-lost ledger line by its id) is a **Speed fix**: its phase goes first by itself. Step 7's `speed-hold apply` gives every other queued task of this rollout a `depends-on:` entry on the phase's release (its last task, or the member, marked or not, the phase note's `speed_fix_release:` names) and records each entry on the note's `## Speed fix holds`; the entries release by themselves once the release lands, and the hold follows the phase's release at every apply and join. A mark with no evidence is refused (`speed-hold refuse [[x]]: <why>`) and the task is held like any other. The reach is one rule: no marked task, no release, nothing upstream of either, no member of any Speed fix phase in play (one with an unlanded marked task on the queue, or a standing hold) and no red-master fix (`master_red:` or `completion_red_of:`) is ever held, so two Speed fix phases hold no task of each other's (they order among themselves by priority and row) and the phase's own tasks always start. A hold that cannot release (its release, or a task it depends on, left the queue or set aside with its automatic retries spent; a gate-pending task never) lets go at the lead's next `next`, with a Run record line. Never asked: the order is the queue's, not a question (Owner *technical*). `_shared/vault-grammar.md` § Speed fix hold is the one copy of the forms and the reach.

**Branch check (ADR 0064).** Last, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py branches --repo <§ 0's resolved path> --tasks <the queue's slugs, in order>`: each task's engine branch is `audit-fix/<its slug less the first "-" segment>`, and two projects' rollouts on one repo share its branch namespace. One `collide <slug> <branch> <[[rollout]] | -> [[<task>]]` line names each collision, with another unfinished parallel rollout's unlanded task on the same repo, or with an earlier task of this queue; `none` is clear. One `unslug [[<task>]] <slug>` line names each task whose note name is not a slug (spaces, capitals, `_` or `.`), with the slug to rename it to, or `-` when the name folds to no slug (no ASCII letter or digit: an all-CJK or emoji-only title): no slug to offer, so Lachy chooses a slug name. Git refuses a branch name with a space, and a refused branch never arms its task window, so the lead's check of it halted chorus-rollout-2026-11-02 overnight (p47-6); capitals, `_` and `.` make a branch git takes, and are refused because they are not slugs: schedule queues only a note whose name is already one. A colliding or unslug task that has not started leaves the queue with its dependants, named and left unstamped in step 8, with `schedule it once [[<task>]] lands` or `rename the note <slug> (and its links), then schedule it` (for `-`: `rename the note to a slug name of your choosing (and its links), then schedule it`); schedule never renames a note itself. A carried `queued` one goes into step 6's `defer` list. A carried task that has started is never dropped: step 8 gives it a `WARN:`. Under orient-all, the chain and the Stops pass the same, with no question.

**The confirm batch.** One message before step 6, this run's last before it writes: statements (step 1's report, step
1.2's sweep, step 2.5's merge gate, step 2.8's settings, step 3's dependencies, § 4.5's merges, § 4.7's starting rungs, this step's order, Solo calls and
cycles, § 3.6's stamps), plus only Lachy's own questions: § 3.5's gates, § 3.6's ask-ahead and § 2.9's Inert paths.
With no question in it, it is printed and the run goes on.

### 6. Write the rollout note

On `join` (§ 0), step 6 writes nothing (no note, no adopt, no stamped-command check). The cut snapshot stays unnamed
and is retired after its grace (engine-snapshot.md § Retirement).

**Before the Write (p65-3).** A run that writes a parallel note does these in order, before anything is written for it
(the Write, the adopt, the stamped-command check, the flake log, the Repo check):

1. **The baseline.** Wait for step 2.6's capture here (when step 2.6 launched one), inside the turn, as step 2.6 says,
   and route its verdict: a non-null `stop` ends the run here, before the note is written.
2. **Read again.** Only when § 0 printed `none`, and as the last act before the Write, with nothing that waits after
   it (a capture, a question, a verify), run § 0's check again with § 0's arguments exactly, plus the flag:
   `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py check --shape parallel --repo <§ 0's resolved path> (--project <target> | --tasks <this run's --tasks list>) [--regenerate] --after-none`.
   § 0's rule holds only at the moment it reads, and the Pre-flight, the confirm batch's questions and the baseline's
   wait can take an hour (the 2026-12-10 Chorus orient). Its one stdout line:
   - `none` → write the note (3.).
   - `join <X>` → a note of this repo and project was written since § 0 read `none`, running or not yet started.
     **First, when this run's last pushed-base result was a chain-only exit 3**, run step 2's re-run once more, with the
     same cited paths, whether `<X>` is running or not yet started: this run is now a join (§ 0's **A finished chain's
     commits.**), and § 0 let the exit through only for a run that writes a note. Only exit 0 goes on to the hand-over
     below, its WARN lines going to step 8's checklist in place of the not-read line. Any other exit stops the run
     there, before any stamp or `join` call, with its stderr and the join's stop line. Then this
     run writes no note (no Write, adopt, stamped-command check, flake log or Repo check) and
     goes to step 7's **Join** onto `<X>`, with the queue step 5 computed. The baseline step 2.6 captured goes unused,
     since `<X>` keeps its own, and the cut snapshot stays unnamed and is retired after its grace, as on § 0's join.
   - Any other line (`refuse …`, exit 3) or exit 2 is a stop before the note is written: print its whole stderr
     verbatim, its `this run would have taken:` line included. § 0's `rollout clone <C> was created by this run and
     stays` line applies.
   - `WARN:` lines (stderr, on any exit) go to step 8's checklist.

   On `supersede <prior>` no second read runs: a peer run without `--regenerate` cannot write a note while that prior
   is unfinished (its § 0 refuses it), so the supersede is as written below. Under orient-all, the Backlog orient and the
   Stops pass the fork follows the same join.
3. **Then write.** Resolve the name (Location, below), write the note from the template (below), then the adopt and
   the checks after it.

Location: `~/repos/obsidian/Work/Tasks/<slug>-rollout-<YYYY-MM-DD>.md` — **always dated** (slug = the lowercase kebab form of the project wikilink, or a natural scope slug when the batch has one; date = today, the day you write the note — e.g. `[[GifLab]]` on 2026-07-18 → `giflab-rollout-2026-07-18.md`). The date is mandatory: an undated `<slug>-rollout` name collides with the project's next rollout, so it is **never emitted**. Legacy undated notes keep their names — no migration; the readers (`/thread:execute`, `/thread:status`, `/thread:repair`) still resolve both forms. This is the canonical rule in CONTEXT.md § Rollout.

**Dated-note naming — handles more than one rollout per day.** The filename is `<slug>-rollout-<YYYY-MM-DD>.md` for the **first** rollout of a given day, and `<slug>-rollout-<YYYY-MM-DD>-<N>.md` (N≥2) for each **subsequent** rollout that same day. Resolve N deterministically: glob `<slug>-rollout-<YYYY-MM-DD>*.md` — nothing matches → bare date (no `-N`); only the bare-date note exists → `-2`; otherwise → one past the highest existing ordinal. The first-of-day note never carries `-1` (kept bare, backward-compatible with every existing dated rollout). So a day's sequence reads `…-2026-06-09.md`, `…-2026-06-09-2.md`, `…-2026-06-09-3.md`. **Never overwrite or reuse an existing dated note** — always advance to the next free ordinal. When today's name is taken, advance: write the next free ordinal, never **Overwrite**. A note you just wrote in error is unfinished, so § 0 already supersedes it (`--regenerate`, which writes a new note: `carry` refuses to run from a note into itself) or refuses. Any other same-day note is finished, and reusing its slug would attach its tasks' `rollout:` backlinks to the new note and lose its record, `## Completion log` included. Substitute the resolved slug into `{{ROLLOUT_SLUG}}` everywhere downstream — the note's own filename, the per-task `rollout:` stamps (step 7), the summary (step 8), and any `supersedes:` / `superseded_by:` links.

**Supersede: write, then carry.** When § 0 printed `supersede <prior-slug>`, stamp `supersedes: "[[<prior-slug>]]"` in this note's frontmatter (the template's commented line, uncommented). Once this note is written and stamped (below), run, from the prior's root (§ 0's *The prior's root*, as are this paragraph's canary `check-all` and `retire`), `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py carry --from ~/repos/obsidian/Work/Tasks/<prior-slug>.md --to ~/repos/obsidian/Work/Tasks/<this-slug>.md`. Before it, run step 1's canary `check-all` on the prior again (`python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/git-env-canary.py check-all --rollout ~/repos/obsidian/Work/Tasks/<prior-slug>.md`; a non-zero exit stops the run with its stderr, exit 3 → `/thread:repair [[<prior-slug>]]`). Then, when § 1.5's final `out[]` (with § 3's re-runs) or step 5's cycle leavers hold a carried `queued` task (or its Branch check's leavers do), never one out as `dropped` (§ 1.5's **The final call.**), run from the same prior's root, before the carry, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py defer --tasks <each such slug, comma-joined> --rollout ~/repos/obsidian/Work/Tasks/<prior-slug>.md` (`/thread:repair` § 5's clean defer, which takes no `## Queue` row edit here: the prior note is closed at step 7.5). It sets each back to `status: open` with its `rollout:`, `owner:`, run stamps and automatic-retry markers cleared, so the carry, which takes every task still linked to the prior, never sees it: never carried into this queue, never left stamped to the prior. A carried task that has started is kept, never in `out[]` nor among the cycle leavers, so it is never passed. A non-zero exit stops the run before the carry, with its stderr: the prior is still open, so the next run's § 0 pairs the two notes as `interrupted`, and that run's Pre-flight grades the tasks again. § 0's `interrupted` finish and step 1's preview run no `defer`. Once carry exits 0, run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/git-env-canary.py retire --rollout ~/repos/obsidian/Work/Tasks/<prior-slug>.md`, which removes the prior's canary records (a retire failure is a `WARN:` carried to step 8's checklist, never a stop). The carry re-points every unlanded task still linked to the prior rollout to this note, clears its `owner:`, `integrating:` and legacy `wave:`; it never writes the prior note. It also copies a standing rollout-scope `hold_until` from the prior verbatim into this note (step 1's `hold_until` line, vault-grammar § Hold until), before any task write: a hold kept only as prose was lost in the 10-21 → 10-26 regenerate (Q50), and one kept as frontmatter must survive the supersede. A different hold already on this note is kept, with a `WARN: carry: hold_until on <this-slug> differs from <prior-slug>'s` line carried to step 8's checklist; a re-run finds the copy in place and writes nothing. It also copies the prior's `security_checks:` line verbatim into this note (step 1's `security_checks` line, execute § 3), in the same save as the hold, before any task write: the opt-in is hand-set, so a supersede that dropped it would turn the operator's scan off unseen. A different value already on this note is kept, with a `WARN: carry: security_checks on <this-slug> differs from <prior-slug>'s; <this-slug>'s kept` line carried to step 8's checklist. It never copies an approved queue's `on_merge:` (`_shared/vault-grammar.md` § Approved queue): the new note keeps a plain hold, released at its first `next`. It also copies every line of the prior's `## Speed fix holds` this note lacks, in the prior's order, in the same save (step 1's `speed_hold` lines; step 7's `speed-hold apply` re-makes, moves or lets go what still stands). Its `order` lines repeat step 1's preview, and nothing reads them again. A non-zero exit stops the run with its stderr: the prior note is still open, so the next run's § 0 pairs the two notes as `interrupted` and finishes the supersede. Step 7 then stamps every task, and step 7.5 closes out the prior rollout.

**Stamp the Engine snapshot (ADR 0043).** Right after writing the note, before the carry, run from the cut's snapshot `python3 <snapshot>/skills/_shared/scripts/engine-snapshot.py adopt --rollout ~/repos/obsidian/Work/Tasks/<this-slug>.md`: it writes `engine_snapshot:` and `engine_sha:` just below `protocol_version:` (never by hand). A non-zero exit stops the run with its stderr, and the note keeps `incomplete: true`. After a cut exit 4 there is no snapshot: skip it, and the note runs unstamped.

**Check the stamped commands.** Right after the adopt, before the carry, run the lead's own entry check on the note just written: `python3 <snapshot>/skills/execute/scripts/reconcile-rollout.py verify-timeout --rollout ~/repos/obsidian/Work/Tasks/<this-slug>.md` (from `${CLAUDE_PLUGIN_ROOT}` after a cut exit 4). It is read-only, and reads a stamped `named_rerun:` with `_named_rerun`, a stamped `completion_verifier:` with the completion verify's reader and a stamped `release:` with the release step's, exactly as every execute entry will. Exit 0 prints one JSON line whose `namedRerun` is present exactly when step 2.5 stored a `Named re-run:`, and equal to it. Any non-zero exit (2: a stamped command the lead would refuse), or a `namedRerun` that is missing, unexpected or different, stops the run with its stderr, and the note keeps `incomplete: true`: fix the stamp or the project's line, then `--regenerate`.

**Log the baseline's Flakes (p59-3).** When step 2.6's capture ended `flake`, right after *Check the stamped commands* run `python3 <snapshot>/skills/execute/scripts/reconcile-rollout.py record-baseline --rollout ~/repos/obsidian/Work/Tasks/<this-slug>.md --sha <the JSON's sha> --flake <file>`, with one `--flake` per entry of the JSON's `flakes` (from `${CLAUDE_PLUGIN_ROOT}` after a cut exit 4). It writes one `## Flake log` line per file on that file's follow-up, the one a task's Flake of it would use (ADR 0050), filing the follow-up when none is open; a second line, from the next schedule or `--regenerate` that sees it flake again, makes it priority high and the repo's to fix. Carry its lines to step 8. A non-zero exit is a `WARN:` for step 8's checklist, never a stop: the baseline already holds the file.

**Repo check (ADR 0080 d6).** Right after *Check the stamped commands*, on the parallel path, run `python3 <snapshot>/skills/execute/scripts/merge-settings.py check --note ~/repos/obsidian/Work/Tasks/<this-slug>.md --repo <§ 0's resolved repo path> --tasks-dir ~/repos/obsidian/Work/Tasks` (from `${CLAUDE_PLUGIN_ROOT}` after a cut exit 4) with the Bash tool's `timeout: 300000`. It first lists every merge setting changed under ADR 0080 on this repo and not yet restored, a dismissed row's included, read from every task note and rollout note under the tasks dir, `Archive/` included, before any gh read (decision 6: none is forgotten), one `repo check: merge setting changed for you on …, not restored (…)` line each. It then reads the repo's required checks and its recent workflow runs, read-only, and finds the required jobs that cannot run before the first Slot (`compression-engine-rollout-2026-11-08`: two approved PRs waited about 20 hours on a required check no runner would take). A required check whose every recent job is a self-hosted one no runner took, queued or cancelled after a long wait, and whose labels no runner registered to the repo or its organisation covers, it frees with ADR 0080's authority, through the same writer and lock as execute's *Settings repair*: the change is written on this note's `## Merge settings` with its undo before the write, logged in this rollout's Run record, and printed as `merge setting changed for you … undo: …`; nothing asks first. A required check with no recent run, one a registered runner covers (busy or offline: it may come back), and any change it could not make (a `left` row), is listed for him. merge-settings.py's header is the one copy of its rules. Decided, never asked (Owner *technical*: ADR 0080's "any merge setting"). Exit 0 or 3: carry every line it printed to step 8's `Repo check:` block. Exit 8: carry its `repo check: merge setting changed for you on …, not restored` lines first, then `Repo check: not read (<why>)`. Exit 2: its stderr is a `WARN:` for step 8's checklist. No exit stops the run: what it lists waits at Integration as a settings block, as before.

Use the template at `${CLAUDE_PLUGIN_ROOT}/skills/schedule/rollout-template.md`. Substitute:
- `{{PROJECT_NAME}}` — display name (e.g. `GifLab`)
- `{{ROLLOUT_SLUG}}` — the resolved dated rollout slug, no extension (e.g. `giflab-rollout-2026-07-18`)
- `{{DATE}}` — today's date (YYYY-MM-DD)
- `{{VERIFIER}}` — the verifier command detected in step 2.5 (or user-provided), or the one step 2.5's merge gate switched to
- The `# completion_verifier:` line — when step 2.5 found the project's `Completion verifier:`, replace the whole line (its trailing comment included) with `completion_verifier: "<cmd>"`, on one line, always quoted, so an inline ` #` in the command survives: double-quoted, or single-quoted when it holds a `"` or a `\` (the reader takes the text up to the matching quote and refuses an escape: a `\` inside double quotes, a `''` inside single ones); a command holding a `'` and a `"` or a `\` cannot be stamped, so wrap it in a script the project runs. Otherwise leave the line commented out as written. Leave the `# completion_timeout:` line commented out as written (3600 s); a project whose full suite runs longer sets it on the note by hand.
- The `# named_rerun:` line — when step 2.5 stored the project's `Named re-run:`, replace the whole line (its trailing comment included) with `named_rerun: "<cmd>"`, on one line, always quoted by the `completion_verifier:` bullet's rule (double-quoted, or single-quoted when it holds a `"` or a `\`), `{tests}` kept as written. Otherwise leave it commented out as written. *Check the stamped commands* (above) reads it back.
- The `# release:` line — when step 2.5 stored the project's `Release:`, replace the whole line (its trailing comment included) with `release: "<cmd>"`, on one line, always quoted by the `completion_verifier:` bullet's rule. Otherwise leave it commented out as written. Leave the `# release_timeout:` line commented out as written (6000 s, the most a release may take); a run that should be stopped sooner sets it on the note by hand.
- The `# security_checks:` line — leave it commented out as written: the opt-in is Lachy's, set by hand (execute § 3); a supersede's carry copies a prior's (below)
- `{{MAX_ITERATIONS}}` — `max_iterations` as step 2.8 resolved it
- `{{MAX_REVIEW_ROUNDS}}` — `max_review_rounds` as step 2.8 resolved it
- `{{MAX_PLAN_ROUNDS}}` — `max_plan_rounds` as step 2.8 resolved it (the template's trailing comment on that line stays)
- `{{PARALLEL_CEILING}}` — `parallel_ceiling` as step 2.8 resolved it
- `{{REPO_PATH}}` — the Project root § 0 resolved and checked: `--ensure`'s output, the rollout clone of the project note's `Local:` line or of the path the user gave (ADR 0042), with that path's sub-path kept
- `{{THREAD_LINE}}` — the whole line `` Thread: `<path to the thread file>` ``, naming the project's THREAD.md or its shared thread file when one exists (e.g. `` Thread: `~/repos/tools/chorus/THREAD.md` ``); otherwise delete the line entirely — no blank placeholder line
- `{{QUEUE_TABLE}}` — the rendered `## Queue` table, header row `| # | Task | Scope | Mode |` included, one row per task in schedule order (step 5): `| <n> | [[<full-slug>\|<alias>]] | <scope> | <mode> |`. Mode is `solo` (a Solo task step 5 stamped), `sequential-merged (one agent/PR)` (a merged unit from step 4.5: one agent does the folded sub-tasks in sequence), `carried (<queue state>)` (a task carried from the superseded rollout, with its state from step 1's preview), `joined <date>` or `joined <date>, solo` (a task a later schedule joined to this running queue, step 7's **Join**) or `—`. The row is the task's rank (`reconcile-rollout.py next` reads a task's first wikilink on a table row or list item), so nothing above the table lists a task.
- `{{QUEUE_RATIONALE}}` — short prose explaining the order (dependencies, Solo placement, ties), and each pickup step 1.2 joined with its why (needed by a named task, or open on this repo at its priority), so the note keeps a durable record of why it is there
- `{{FILE_SETS}}` — a **machine-readable** per-task file-set block, one line per *editing* task: `- <full-slug>: a, b`, from step 2's best-effort file-sets (`touches:` or the paths the body names, unioned for merged units). Omit read-only tasks (no edits). `reconcile-rollout.py next` reads it only for its overlap tiebreak, and nothing halts on it. This is **rollout-note data**, distinct from the task-frontmatter `touches:` Don't (it lives in the rollout note, never stamped onto the individual tasks).
- `{{KNOWN_BASELINE_FAILURES}}` — the `## Known baseline failures` block from step 2.6: one `- <test_id> — <reason>` line per test already red on a clean `main`, or one `- <file> — flaked on clean <default> at <sha7>: …` line per test file a `flake` capture held (red in the full run, green alone), or `none`. `/thread:execute` reads this block, threads it into every agent, and shifts the Ralph green criterion to "no NEW failures beyond this set" (never `--deselect`). Like `{{FILE_SETS}}`, this is rollout-note data the executor reads, never task frontmatter.
- `{{POST_ROLLOUT_ITEMS}}` — rollout-specific post-completion items (audit re-runs, downstream unblocks, validation sweeps), one numbered/bulleted line each, or `none`. These slot under the template's fixed completion-ceremony steps; at completion the ceremony (execute SKILL §4.5 step 5) converts each into a new open task + thin pointer, so phrase them as work descriptions, not instructions to leave in place.

The template's frontmatter carries `incomplete: true`: keep it as written. Step 7 removes it as its last write, once every task is stamped, and until then `reconcile-rollout.py next` refuses the note, so a run that stops between here and there (a crash, a stop, a failed carry) never leaves a note `/thread:execute` would run with tasks unstamped. It also carries `protocol_version: 5` plus rollout-level convergence defaults: `plan_approval: scope-gated`, and `max_iterations`, `max_review_rounds`, `max_plan_rounds` and `parallel_ceiling` at the values step 2.8 resolved (with no `rollouts.toml`, the built-ins 3, 4, 3 and 4). `--regenerate` stamps freshly resolved values; a carried task's own overrides are untouched. These are inherited by every task in the rollout; per-task overrides go in the task's own frontmatter. When step 2.7 detected an env-bootstrap command, uncomment the template's `env_bootstrap:` line and set it (`/thread:execute` runs it once per worktree); leave it commented out when none. `plan_approval: scope-gated` means the plan-gate fires only for `scope: cross-cutting` tasks (other values: `off`, `required`) — see `${CLAUDE_PLUGIN_ROOT}/skills/execute/SKILL.md` for the gate semantics. (`completion_sentinel` is gone as of protocol 3 — the Workflow engine returns validated structured output instead of parsing sentinel strings.)

Render each task reference in the queue table as `[[<full-slug>|<short-alias>]]` for readability (escaping the alias pipe as `\|` inside the table).

### 7. Update each task's frontmatter

For each task in the rollout:

- Add `rollout: "[[<rollout-slug>]]"` backlink (a carried task already has it), never to a note that still reads `filed_by: lachy` (§ 1's **A task he filed**: he has not agreed to its place, so it leaves the queue with its dependants, named in step 8), save a carried one, which he agreed to before
- Remove a legacy `wave:`, and a stale `owner:` on an open task (an open task has no live owner)
- Add `scope:` if not already set (single-file / cross-cutting / read-only — see step 4) — `/thread:execute` uses this to route master-review depth
- For `scope: read-only` tasks specifically, also add `max_iterations: 1` (nothing to retry)
- For a Solo task step 5 judged, add `solo: true`
- For the body dependencies step 3 took (its body phrases and its `order` lines), append `depends-on:` entries (`- "[[<slug>]]"`) to the dependant; never drop an existing entry, since a dependency someone declared is not this run's to undo
- For a task whose rung Lachy named explicitly (§ 4.7), add `rung: <name>` (a rung the ladder lists) — never by default, and never on the rollout note
- For a `queued` task that still has a legacy stamp (a `model:` or an `effort:`): with no non-empty `rung:` of its own, a `model: fable` or an `effort: xhigh` or `max` (trimmed, any case) becomes `rung: <the ladder's top rung>`; then remove each recognised key (`model:` at fable, opus or empty; `effort:` at low, medium, high, xhigh, max or empty) and leave an unrecognised value in place, listing it in step 8's "Checklist — legacy values left in place" block. When `ladder.py` refused at schedule time, still remove the drop-only keys (they need no rung name), but leave a top-mapping legacy stamp in place, unmapped: execute's compat read (execute SKILL.md, *Legacy stamps*) maps it at runtime once the file reads, and execute halts `ladder file refused` until then. List each such task in step 8's "Checklist — ladder refused" block
- For tasks the §3.6 sweep flagged (listed in the confirm batch), add `plan_approval: required` — advisory: it guarantees a plan-gate exists where the plan's own `### Gated inputs` declaration (the authoritative signal, ADR 0008) can stop for sign-off
- For a task whose per-task limit Lachy named (§ 3.6) is above the standing approval, add `spend_approval_usd: <N>` (whole US dollars): `approve-gates --standing` reads it before rollouts.toml, and it sets that task's per-gate limit and its month line (ADR 0034)
- For each limit Lachy named at § 3.6 (any amount, above, at or below the standing approval), append the `## Decisions (asked ahead <YYYY-MM-DD>)` section below to the task body, or extend in place one for the same date; a month-line stamp (§ 3.6) is no named limit and gets no Spend line
- For each task in § 1.5's month-line `record[]` (his yes) still in the queue, add `spend_approval_usd: <its row's spend_approval_usd>` and append its row's `line` under `## Decisions (asked ahead <YYYY-MM-DD>)` (extending in place a section for the same date), with the template's spend Planner line below it when the body holds none. A task that left the queue after the round is never stamped (step 8 names it). A combined note (§ 4.5) takes its member's row, the line prefixed `[[<member>]]: `. When the task also holds a limit he named, the higher stamp is written
- For every other task § 3.6 stamped for a spend hit, append the recorded section to the task body, or extend in place one for the same date: the heading `## Decisions (recorded <YYYY-MM-DD>)` and, under it, the template's Planner line alone, verbatim, with no Spend line (nothing was asked, so nothing was approved). A task whose body already holds a `- Planner:` line other than a test-credential, test-Login, metered-key or read-key one under any `## Decisions` heading gets none
- For each credential hit § 3.6 recorded in the repo's test-credential class, append the recorded section with the test-credential Planner line below (not the spend one), or add that line to the section already there for the same date. A task whose body already holds a `- Planner: word each test-credential gate` line gets no second one
- For each credential hit § 3.6 recorded as a declared test Login, append the recorded section with the test-Login Planner line below, or add that line to the section already there for the same date. A task whose body already holds a `- Planner: word each test-Login gate` line gets no second one
- For each credential hit § 3.6 recorded as a declared metered key, append the recorded section with the metered-key Planner line below, or add that line to the section already there for the same date, and the spend Planner line above it when the body holds none: the key signs only with a priced spend gate. A task whose body already holds a `- Planner: word each metered-key gate` line gets no second one
- For each credential hit § 3.6 recorded as a declared read key, append the recorded section with the read-key Planner line below, or add that line to the section already there for the same date. A task whose body already holds a `- Planner: word each read-key gate` line gets no second one
- For a credential or irreversible gate he signed at § 3.6, append its bullet to the task's `## Approved gates` section (created when absent): `- <kind>: <his words> (approved <date>, asked ahead at schedule)`; a gate signed in § 1.5's round already holds its bullet, written there
- For a task whose note holds a `## Left out at schedule` section (§ 1.5's **A hands-on step**, or an earlier run's
  line), remove that section, as S6 does: it is stamped now, so the record would only read stale. Its
  `## Hands-on steps done` bullets stay
- Preserve all other frontmatter fields verbatim

The ask-ahead section is exactly:

```
## Decisions (asked ahead <YYYY-MM-DD>)

- Spend: Lachy approved up to <N> USD total exposure for this task at /thread:schedule (summed across Logins, a recurring cap counted per month).
- Planner: word each spend gate as one line whose Cap is one priceable total, its period and count (in the cap's own unit) inside the cap clause, e.g. `spend: <what> — cap 50 USD per Login per month across 3 Logins`; the Cap is the task's whole ceiling, so price per-item spend into the total (never "every push" or "each image"); put how it splits (run counts, per-call limits, iterations) in sub-bullets nested under the gate, which the Cap must hold, and keep other counts, `per`/`each` words, bare numbers and words that widen the cap (`plus` tax, fees or overage, `soft`, `to start`) off the gate's own line (ADR 0038). A cap the standing approval cannot price is asked mid-run.
```

The recorded section is the same block with `recorded` in place of `asked ahead` in its heading and its Planner line alone. The `## Decisions` prefix makes either a recorded decision (descope asks before touching it) and keeps it out of the brief; the planner reads the note in full, so its Planner line shapes the gate the standing approval prices; the `(recorded <date>)` heading, unlike `(asked ahead …)`, tells Reflection nothing was asked.

The test-credential recorded line is exactly (ADR 0063; `<the declared keys>` is step 2.8's class, or under orient's reshuffle (R5.2) the class R3 (c)'s `--repo` call read, each key with its prefix or project):

```
- Planner: word each test-credential gate as one line: the mode, then only keys this repo declares in its test_credentials, each with its declared prefix or project, e.g. `credential: test-mode <NAME> (<prefix>) in the task tree's .env.local` or `credential: staging <NAME> (project <ref>) in the task tree's .env.local`, the keys from <the declared keys>; keep secret, token, API key, access, password, live, prod and production off that line as words (a declared name such as STRIPE_SECRET is fine), so the standing approval can read it (ADR 0063). Any other credential is its own `credential:` line and reaches Lachy mid-run.
```

The test-Login recorded line is exactly (p37-4; `<the declared Logins>` is the `test_logins` this path's `rollout-settings.py` call printed: step 2.8's; on § Serial path, S4's; under orient's reshuffle (R5.2), the one R3 (c)'s `--repo` call printed, or the hit's `login.names` when that call exited non-zero):

```
- Planner: word each test-Login gate as one line naming only the Login, `credential: the <name> Claude Login, <use>`, the Login from <the declared Logins>; keep off that line deny words (`access`, `token`, `session token`, `OAuth`, `secret`, a `live` before anything but probe, run or test, `prod`), env keys and other credentials (account, key, PAT, API, `.env`), an `@` address and any `and`, `or`, `plus`, `as well as`, `along with`, `together with`, `&`, `+` or `;` (list two Logins with a comma or `then`), so the standing approval can read it (p37-4). Any other credential is its own `credential:` line and reaches Lachy mid-run.
```

The metered-key recorded line is exactly (p56-6; `<the declared keys>`, `<file>` and `<the declared services>` are step 2.8's `metered_keys`, or under orient's reshuffle (R5.2) the `metered_keys` R3 (c)'s `--repo` call read):

```
- Planner: word each metered-key gate as one line naming only keys this repo declares in its metered_keys, e.g. `credential: <NAME> and <NAME>, read from <file> into the probe's process only`, the keys from <the declared keys>; keep `live`, `prod`, any other credential (a password, an OAuth or SSH key, a keychain, a cookie) and any other service's name off that line, and name each key's service (<the declared services>) in the task's spend gate: the key signs only with a spend gate the standing approval signs that names its service (ADR 0063's 2026-11-26 amendment). Any other credential is its own `credential:` line and reaches Lachy mid-run.
```

The read-key recorded line is exactly (p72-3; `<the declared keys>` and `<the declared services>` are step 2.8's `read_keys`; on § Serial path, S4's when its source is `file:defaults`; under orient's reshuffle (R5.2), the `read_keys` R3 (c)'s `--repo` call read):

```
- Planner: word each read-key gate as one line naming only one key the read keys declare, e.g. `credential: read <service> <what> with <NAME>, read-only, <the scope>, for this task`, the key from <the declared keys>; open it with `read` and say read-only; name one act, the read: no write or other change, no `then` or `;`, and no `and`, `plus`, `also` or `&` unless read, query, list, count or fetch follows it; keep any spend, any other credential (a password, an OAuth or SSH key, a keychain, a cookie) and any other service's name off that line, and name the key's service (<the declared services>), so the standing approval can read it (ADR 0063's 2026-12-20 amendment). Any other credential is its own `credential:` line and reaches Lachy mid-run.
```

A carried task that has started (any queue state but `queued` in step 1's preview) keeps the frontmatter `carry` left it: step 7 writes nothing to it. A carried `queued` task is stamped like any other, unless § 1.5 or step 5's cycle rule left it out (step 6's `defer` unlinked it).

The combined notes authored in step 4.5 are stamped here like any other task (`rollout:`, `scope: cross-cutting`). Their folded-in members are **not** stamped — they already carry `status: merged` + `merged_into:` from step 4.5 and are never dispatched.

Use the same YAML field ordering the file already has; insert the new fields just below the existing `status:` line.

**Do NOT stamp `verifier:` / `max_iterations:` / `max_review_rounds:` on individual tasks by default, and never stamp a `model:` or an `effort:` at all.** The first three are rollout-level defaults — tasks inherit them automatically. Only set them per-task when Lachy names an override of the rollout default for a specific task. `model:` and `effort:` are legacy stamps the engine never dispatches at: step 7 only maps and removes them. The sanctioned exceptions are read-only's `max_iterations: 1`, a `rung:` Lachy named (§ 4.7; per-task only, it has no rollout-level form), the §3.6 sweep's `plan_approval: required` on gated-input-smelling tasks, and the § 3.6 records: `spend_approval_usd: <N>` above the standing approval and the `## Decisions (asked ahead <date>)` section for a limit Lachy named, the `## Decisions (recorded <date>)` Planner line for every other spend hit, and a credential or irreversible sign-off's `## Approved gates` bullet, and the test-credential Planner line for a credential § 3.6 recorded in the repo's class, and the test-Login Planner line for a declared test Login it recorded, and the metered-key Planner line for a declared metered key it recorded, with the spend Planner line when the note holds none, and the read-key Planner line for a declared read key it recorded, and § 1.5's month-line record (each `record[]` task's `spend_approval_usd:` and its `- Month line:` bullet) on his yes — all deliberate per-task decisions, not defaults.

**Join (ADR 0078 d6).** On § 0's `join <rollout>`, or step 6's second read's `join <X>` (p65-3; `<rollout>` is then
`<X>`, running or not yet started), the rollout `<rollout>` takes this run's tasks in place, and this run writes no note
of its own.

**Tasks taken since § 0 (step 6's join only).** Before item 1, read each queued task's `rollout:` again: another run
may have taken one since § 0. A task that now names `<X>` (X's own schedule took it) gets no stamp here and is passed
to `join` as it is, which prints `join <slug> already`. A task whose `rollout:` names any other live rollout `<R>`
leaves the join list with its dependants in this queue (its `depends-on:` / `blocked-by:` dependants, transitively),
each left unstamped and named in step 8 as taken by [[<R>]] since § 0, as step 5's Branch-check leavers are: `join`
refuses the whole list (exit 2) on a task another live rollout holds. With no task left, `join` is not run.

In order:
1. Every bullet above except `rollout:` first: scope, read-only's `max_iterations: 1`, the Solo stamp, the body
   dependencies, the rung, the legacy-stamp mapping, the § 3.6 stamps and limits, § 1.5's month-line stamps, the
   `## Decisions` sections, the `## Approved gates` bullets and the `## Left out at schedule` section's removal. A task
   whose note still reads `filed_by: lachy` is never in item 2's `--tasks` (the first bullet's rule, p83-1). A
   joined task is startable the moment its `rollout:`
   lands, so every other stamp comes before it.
2. Then, from this run's root (never the running rollout's), `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py join --rollout ~/repos/obsidian/Work/Tasks/<rollout>.md --tasks <step 5's order, comma-joined> [--files <slug>=<step 2's files>]...`:
   it adds each task's `## Queue` row ranked first (Mode `joined <date>`, or `joined <date>, solo` for a Solo task),
   its `## File-sets` line and its `rollout:` stamp, rows before stamps, and prints `join`, `fileset`, `lead` and
   `hold` lines for step 8. It applies the Speed fix hold itself (step 5's **Speed fix hold**): a joined unmarked task
   under a standing hold is held in the save of its `rollout:` stamp, a joined Speed fix, or a joined task that is a
   Speed fix phase's release (its last task or the one its phase note names, marked or not), makes or moves its
   phase's hold, and an entry that now sits upstream of a mark is dropped. It reads the hold whenever a Speed fix is in
   play (a recorded hold, or a marked task on the rollout or joining), so a task step 8 left out until its blocker
   landed is held, or holds, once it joins. Its `speed-hold` lines and `WARN: speed-hold:` lines go to step 8. A
   non-zero exit stops the run with its stderr: a refusal (exit 2) writes nothing, and an exit 1 names what was
   written, which the next run's `join` completes.
3. Then the Cross-project waits below (`waits-on.py write`).

There is no `incomplete:` stamp to clear and no step 7.5: the running rollout's own lead starts the joined tasks at its
next `next`.

**Cross-project waits (ADR 0078 d7).** With every task stamped and before the stamp below comes off, run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/waits-on.py write`, adding `--rollout <this-slug>` and one `--held <slug>=<via>` per task § 1.5 left out as `waits` and per task out as `dependency` through one (its own via), with § 3's re-runs (on a join, `--rollout` names the joined rollout; with no such leaver, neither flag): each held task gets `- [[<task>]] waits on [[x]] (<Project>, not scheduled)` on this note, kept by every later rewrite while it is still true (`_shared/vault-grammar.md` § Waits on). On every live rollout note, this one and every other project's, a dependency that belongs to another project, that has not landed and that no live rollout holds gets one `- [[<dependant>]] waits on [[x]] (<Project>, not scheduled)` line in the note's `## Waits on` section (`_shared/vault-grammar.md` § Waits on), so a cross-project dependency is never dropped silently, one released since a note was last written gets its line there, and orient-all's next pass lists it. It writes only that section of each note; this note's block of its stdout (`<this-slug>: N waits` and the lines under it) goes to step 8's `Waits on:` line, and a non-zero exit is a `WARN:` there, never a stop.

**Then the Speed fix hold.** With every task stamped and the Cross-project waits written, before the stamp below comes off, run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py speed-hold apply --rollout ~/repos/obsidian/Work/Tasks/<this-slug>.md` (step 5's **Speed fix hold**; from this run's snapshot, `<snapshot>/skills/...` after the adopt). It makes, extends, moves or lets go each phase's hold and prints `speed-hold …` lines for step 8 (none when no task is marked and the note records no hold). Exit 1 (a save failed) is a stop: the note keeps `incomplete: true`, and a re-run of the same command finishes it. A `WARN:` line (an engine that predates the hold, a phase note naming no member of its phase) goes to step 8's checklist, never a stop.

**Then clear this note's stamp.** Once every task above has its stamps (a carried task that has started keeps what `carry` wrote), remove the `incomplete: true` line from this rollout note's frontmatter: it is step 7's last write, after every task stamp and before step 7.5's close-out. A run that stops anywhere earlier leaves the stamp, so `reconcile-rollout.py next` refuses the note and § 0 offers it to the next `--regenerate`. Remove only the stamp on the note this run wrote: one § 0 put on an interrupted supersede's note ends only when a supersede closes that note.

### 7.5. Close out a superseded rollout

**Score the prior rollout first (ADR 0037 d4).** Before the close-out below stamps the prior note, run the script half of a Reflection on it, from the prior's root (§ 0's *The prior's root*), with the Bash tool's `timeout: 600000`:

```
python3 ${CLAUDE_PLUGIN_ROOT}/skills/reflect/scripts/close-score.py --rollout <the prior note where it sits> --close supersede
```

It records one `tunings.jsonl` line, or prints `already recorded <id>` (a re-run, after a run that died past this point) or `not recorded: nothing ran` (a never-started prior). Report its one line in step 8's summary. A non-zero exit is a `WARN:` for step 8's checklist, never a stop: the close-out goes on.

**Superseding a prior rollout.** Close out the prior rollout last, after step 7 has stamped this rollout's tasks, so an interrupted run always leaves the prior note open for § 0 to pair with this one. Step 6 stamped `supersedes: "[[<prior-slug>]]"` in this note's frontmatter and carried the prior note's unlanded tasks here. Now set `status: done` + `superseded_by: "[[<this-slug>]]"` on the prior note, stamps first and then the move. This note is always a new file (step 6 never overwrites), so the prior note is never the note this run wrote. Then move it with a plain `mv` into `~/repos/obsidian/Work/Tasks/Archive/Rollouts/`, running `mkdir -p` on that folder first if it is absent. The move is explicit because a note left in `Work/Tasks/` at `status: done` is filed into `Work/Tasks/Archive/` by the daily sweep (`_shared/scripts/daily-sweep.sh`), which is the wrong folder for a rollout. Find the prior note wherever it now sits: `Work/Tasks/<prior-slug>.md` is the normal case; at `Work/Tasks/Archive/<prior-slug>.md` the daily sweep already filed it (a run that died between the stamps and the move, which § 0's `file` line finishes, or a note superseded under older wording), so move it on from there; already in `Work/Tasks/Archive/Rollouts/`, leave it where it is. Never overwrite a same-named file already in `Archive/Rollouts/`: on a collision skip only the move, report the collision and continue the run; meanwhile the daily sweep files the stamped note into `Work/Tasks/Archive/`, and ADR 0026's shared reconcile step flags it as drift until someone resolves the collision. Schedule leaves the commit to the daily sweep, which commits the move with the rest of this run's vault writes (the planner runs no git, per the Don'ts). Wikilinks resolve by filename, so `supersedes:`, `superseded_by:` and the tasks' `rollout:` backlinks survive the move. As a backstop, ADR 0026's shared reconcile step reports a superseded rollout note outside `Archive/Rollouts/` as drift. Landed tasks stay linked to the prior note; carried ones now belong here.

### 8. Print summary

```
Queue for {{PROJECT_NAME}} written to [[{{ROLLOUT_SLUG}}]] — N tasks (K carried from [[<prior>]], S solo).
filed [[<P>]] into Archive/Rollouts/                     # one line per § 0 `file` finish
finished the interrupted supersede of [[<P>]]; [[<N>]] was incomplete and is superseded here   # per `interrupted` finish
scored [[<P>]]: <close-score's line>                     # per close-score.py run (step 7.5, § 0's `file` finish)
cleared [[<P>]]'s start when ready: superseded here      # when § 0's Supersede prep removed its start: unattended
Engine: snapshot <sha12> at <path> (<from>, origin/<default>)  # <from> the cut's: green, verified, origin or at; or: Engine: no snapshot (<the cut's exit-4 reason>)
Verifier: <detected command, or step 2.5's switched one>
Merge gate: <step 2.5's statement>                       # it carries `verifier switched: …` when step 2.5 switched
Repo check: <step 6's check lines, one per line>         # or: its not-restored lines, then Repo check: not read (<why>)
Named re-run: <command>                                  # or: Named re-run: none (an out-of-diff red at Integration stays red)
Release: <command>, then step 2.5's contract, one line per clause   # or: Release: none (nothing is run; the completion lists what is merged and not live)
Baseline: <n> red on clean <default> at <sha7>: <ids>    # step 2.6's line; or <n> flaked on clean <default> at <sha7> (red in the full run, green alone): <files>, then step 6's record-baseline lines; or none (clean <default> green at <sha7>), or none (not captured: <why>)
Waits on: none | - [[<task>]] waits on [[<x>]] (<Project>, not scheduled)   # this note's lines from step 7's waits-on.py, one per line, or its WARN
Speed fix hold: [[<R>]] (p<N>) holds <K> | none       # step 7's speed-hold apply; then each `moved [[<R>]] → [[<R'>]]`, `refused mark [[<x>]]: <why>` and `skip` line, and step 1's `lifted` or Put back's `restored` lines
Settings: parallel_ceiling <n> (<source>), max_review_rounds <n> (<source>), max_iterations <n> (<source>), max_plan_rounds <n> (<source>); standing approval <t> USD a gate and a month (<source>), or off (built-in 0); test credentials <NAME> (<prefix>|project <ref>), … in <file> (file:repo), or none (built-in); test Logins <name>, … (<source>), or none (built-in); metered keys <NAME> (<service>), … in <file> (file:repo), or none (built-in); read keys <NAME> (<service>), … in <file> (<source>), or none (built-in)
Month line: <spend-ahead's statement>; you answered <the label, or your words>: stamped [[a]] 600, [[x]] 900; not stamped: [[c]] (<why>); already signed ahead at the month line: [[x]] (asked <date>); not counted at the month line: [[y]] (spend recorded at § 3.6, the grade named none): each signs on the shared US$<t> line (US$<signed> signed), so its spend may reach you mid-run   # § 1.5's **The month line**; or its WARN:
Pre-flight: <n> graded (<r> Ready, <c> One call, <g> Grill, <o> Orient, <d> Drop), <u> ungraded, <k> decided in the round, <m> left out; Grade log: <log's line>
                                                         # under orient-all: Pre-flight: grades and answers from the estate pass, <m> left out
Pickups: <j> joined (<n> needed by your tasks), <m> left alone, <c> counted, not read   # step 1.2; none when it did not run
Clone: default | project <slug> (ADR 0064)                # the clone verb's line, and each WARN it gave
Branches: none | [[<task>]] left out: its branch <b> is [[<other>]]'s in [[<rollout>]]; schedule it once [[<other>]] lands | [[<task>]] left out: its name is not a slug; rename the note <slug> (and its links), then schedule it | [[<task>]] left out: its name folds to no slug; rename the note to a slug name of your choosing (and its links), then schedule it   # step 5's Branch check (the last, for an `unslug … -` line); a started carried task's WARN

Project root: {{REPO_PATH}}                              # the rollout clone (ADR 0042)
Open in Obsidian to review. The execute handoff below starts it; by hand instead, start a session in the Project root, then:
  execute [[{{ROLLOUT_SLUG}}]]                # continuous: the queue runs and merges to the end
  execute [[{{ROLLOUT_SLUG}}]] --gated        # pause for a human before each merge
  start when ready                            # stamp start: unattended; the Chorus Stage starts the lead once the note is runnable

The thread:execute skill at ${CLAUDE_PLUGIN_ROOT}/skills/execute/SKILL.md reads this note and runs the three-layer convergence engine (plan-gate → Ralph retry → master review) via the Workflow tool.
```

**Month line (§ 1.5, p60-3).** The summary's and the Join form's `Month line:` line holds, in order: `spend-ahead`'s
`statement`; his answer (the label, or his typed words); each task stamped, with its stamp; each `record[]` task that
left the queue unstamped, with why; each `skipped[]` row whose why is the month-line answer's, as `already signed ahead
at the month line: [[x]] (asked <date>)`; and, on a run whose line is on (a limit above 0), the tasks the question did
not count: `not counted at the month line: [[x]], [[y]] (spend recorded at § 3.6, the grade named none): each signs on
the shared US$<t> line (US$<signed> signed), so its spend may reach you mid-run`. Those are each task still in the queue
that § 3.6 recorded a spend hit for, that `record[]` does not hold and that holds no `spend_approval_usd:` of its own;
with none, that clause is left out. After an exit 1 the line is its `WARN:` alone, and a run that put no round prints
none.

**Join form (ADR 0078 d6).** On § 0's `join <rollout>`, or step 6's second read's (p65-3), step 8 prints this in place
of the summary above, its other blocks (Pre-flight's left-out tasks, Decided for you, the checklists, Expected to gate)
kept above it:

```
Joined [[<rollout>]] (running): <N> tasks ranked first: [[a]], [[b]]   # (not started) in place of (running) when step 6's second read joined a note that has not started, or § 0 joined one a lead holds (its `has not started, but a lead holds it` WARN)
[[<rollout>]] was written since § 0 read none, so this run joined it and wrote no note of its own (step 6's second read)   # only on step 6's join
[[<t>]] left out: taken by [[<R>]] since § 0; [[<d>]] left out with [[<t>]]: schedule it once [[<t>]] lands   # per leaver of step 7's Join (step 6's join only)
--regenerate not applied: [[<rollout>]] is running, so this run joined it (pause it first to supersede it)   # only on § 0's join, when this run had --regenerate
--regenerate not applied: [[<rollout>]] was written since § 0 read none, so this run joins it, never supersedes it   # in place of the line above on step 6's join, when this run had --regenerate (the script's own WARN)
--regenerate not applied: [[<rollout>]] has not started, but a lead holds it, so this run joined it (pause it first to supersede it)   # in place of the `is running` line on § 0's join of a note a lead holds, when this run had --regenerate
its lead starts them at its next `next` (a task's completion or Integration step, or its heartbeat's re-entry, every 20 minutes): by priority:, then file overlap, then rank; never instantly
[[s]] is Solo: it holds every row below it in [[<rollout>]] and starts once the started tasks merge   # per joined Solo task
WARN: join: …                                            # the join's WARN lines, and § 0's
speed-hold …                                             # the join's speed-hold lines (step 5's Speed fix hold), and its WARN: speed-hold: lines
Month line: …                                            # as the summary's (§ 1.5's **The month line**), on the joined rollout's own line
Engine: no note written (join): the cut is retired after its grace
```

The `its lead starts them` sentence prints only with no `hold` line and `lead fresh`. Otherwise each `hold` line `join`
printed goes in its place verbatim, with its remedy, and when `lead` is not `fresh`, the line `no lead holds
[[<rollout>]] now (lease <state>): /thread:execute [[<rollout>]] resumes it`; on step 6's join onto a `<rollout>` that
has not started, that line reads `[[<rollout>]] has not started: the run that wrote it starts its lead (its step 8);
/thread:status [[<rollout>]] shows whether it has, and /thread:execute [[<rollout>]] starts it if not` instead. There
is no To-execute block, no Execute handoff and no Start when ready: the running rollout's own lead, or the resume that
line names, takes the tasks.

**Execute handoff.** A standalone run ends by handing the note it wrote to a fresh session, decided and never asked (Owner *gate*: he scheduled it to run, `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1; ADR 0057): it is orient § 9's move for that note. After the summary and the blocks above it, print one line,

```
Execute: a fresh session runs [[<slug>]] from <root> (decided: you scheduled it to run; say "not yet" to withdraw the handoff)
```

then run orient § 9's **Fresh session**: `${CLAUDE_PLUGIN_ROOT}/skills/handoff/SKILL.md` through its **Rollout launch.**, whose doc carries `launches: <slug>` (`<slug>` this note, `<root>` its Project root). Handoff's closing line, or its labelled manual handoff, ends the turn. His words in the request choose another of orient § 9's moves instead: Here (its `--launch-check` exits 0), Not yet, or Start when ready (below). The one hold is a refused ladder file (the "Checklist — ladder refused" block below: a settings file every call refuses, which halts each call at its start, ADR 0048): then print `Execute: held (the ladder file is refused, so every call would halt at its start); once it reads, say "hand it off"` in its place and hand nothing off. No other checklist holds it: a gate, a capture-shaped note or a local copy threatens one task, which the engine sets aside, never the rollout. Under orient § 6, orient § 9 runs the move for the note; under orient-all and under the chain, nothing here runs, and under the Stops pass neither (§ 0's **Under the Stops pass.**, answer 21). A
join writes no note, so it hands nothing off.

**Start when ready.** On his word only (in the request, or his answer to the summary while the note is still unstarted), stamp `start: unattended` as a top-level frontmatter line just below `status:` on the note this run wrote (`_shared/vault-grammar.md` § Rollout start stamp) and stop: nothing runs, and no handoff is made. In the request it runs in place of the handoff, and after a held `Execute:` line nothing was launched, so it stamps at once. After the handoff, it first withdraws the launch, by handoff § Lifecycle's `dismiss_task` rules, so no stamp ever sits beside a live launch: `dismissed`, `already_dismissed` or `not_found` (or no card, off the Stage) → remove the launch doc and land its removal, then stamp; `already_started_by_stage` or `already_started` → stamp nothing, and say a lead is already running it; `already_kept` → stamp nothing, and say his Defer keeps the doc. Under orient § 6, schedule writes nothing here, because orient § 9 decides the move. Under orient-all and the Stops pass, schedule writes nothing here either. When he names the PR the start waits on, run `reconcile-rollout.py approve-queue --rollout <this note> --pr <it>` in place of the bare stamp (vault-grammar § Approved queue). The stamp is never written before step 7's last write; the vault grammar's reader would wait on `incomplete:` anyway.

**Pickup sweep.** When step 1.2 ran, list above the summary what it found, so a pickup he would not have named is written where he can take it out (asking.md § 2): `/thread:repair` § 5 defers a queued one. `counted` stays two numbers, naming no task:

```
Pickup sweep (step 1.2):
  joined: [[task-p]] — open on [[<project>]] on this repo, priority high
  joined: [[task-n]] — needed by [[task-a]]
  left alone: [[task-h]] — needs the headset (a misfit)
  left alone: [[task-g]] — gated: spend "credits"
  left alone: [[task-d]] — depends on [[task-x]] (in_progress)
  left alone: [[task-f]] — you filed it, so it waits until you pick this project up
  left alone: [[task-m]] — ## Launch repo ~/repos/x is missing here: its origin is unread
  counted, not read: <a> on another repo, <b> with no ## Launch repo line
  beyond the cap of 5: [[task-q]], [[task-r]]
  warning: [[task-a]] depends on [[task-g]], which the sweep left alone: it stays held until that lands
```

**Pre-flight's left-out tasks.** List above the summary every task § 1.5 left out (its final `out[]`, with § 3's re-runs), each with its why, then each answer § 1.5 could not write, each ungraded task queued as it stands (its answer is never recorded, so this line is its only trace) and each of its `warnings[]`. The block prints whenever one of these holds a line, with nothing left out too, so a pick a grade settled by itself is always shown. None of the left-out tasks is stamped, and a carried one is no longer linked to the prior:

```
Left out by the Pre-flight (none is stamped; each waits on what its line names):
  - [[task-o]] — graded Orient: /thread:orient [[<home>]]
  - [[task-p]] — graded Orient (probe first: its fork is asked after the probe): /thread:orient [[<home>]] cuts it into the probe and the build
  - [[task-l]] — graded Orient (its brief hands you a pick not yet made: <clause>): /thread:orient [[<home>]] draws the choices and puts them on its Board
  - [[task-b]] — waits on its probe [[x]] (probe first: its fork is asked after [[x]] lands): the next schedule after it lands puts its fork, with the probe's result
  - [[task-c]] — One call, waiting on your answer: the next schedule asks it again
  - [[task-e]] — you filed it, and it waits until you say to take it up: the next schedule or orient asks you
  - [[task-x]] — graded Drop (it duplicates [[task-y]]: <why>), waiting on your answer: the next schedule asks it again
  - [[task-z]] — dropped at your answer (it looks stale: <why>): the nightly sweep archives it; set its status back to open to undo
  - [[task-k]] — One call, answered but not recorded (no recorded answer to: Which way?): the next schedule asks it again
  - [[task-i]] — its grade names an irreversible sign-off its note never words, and none is signed: the next schedule puts it again
  - [[task-j]] — its note declares a credential sign-off nothing gives: credential: the crowd-service account's API keys, in his name: the next schedule puts it again
  - [[task-u]] — ungraded (no grade), left out at your answer: the next schedule asks again
  - [[task-n]] — unreadable (frontmatter does not parse (line 9, due)): fix its frontmatter; the next schedule grades it
  - [[task-d]] — depends on [[x]], which is left out (the Dependent closure)
  - [[task-w]] — waits on [[x]] (<Project>; open, on no live rollout): nobody is building it; schedule or land it, and the next schedule takes this one
  - [[task-h]] — hands-on step: <reason> (on your needs-you list): say Done on its card at the project's next /thread:orient, and it is scheduled with what waits on it, with no second ask about the step
  - [[task-q]] — Grill, waiting on your answer; carried from [[<prior>]], deferred out of it at step 6
answered, not written: [[task-g]] Cache? → lru (record refused: <its estate-dispatch line>)
queued as it stands: [[task-v]] (ungraded: status outside Active), at your answer, for this run only
warning: [[task-s]] keeps its place (a carried task that has started) but depends on [[task-o]], which this rollout leaves out
warning: [[task-f]]: the grade settled a pick its brief hands you: "<clause>" (answered: <the question you answered>, or not a pick: <why>)
```

A `waits` line's `<Project>` is its `out[]` row's `project`, or `no project` when the row has none (a dependency with no project, as waits-on.py writes it), and the text after the `;` is the row's `reason`. An `unsigned` line (p56-2, p79-1) is its row's `reason`, which quotes each credential its note declares, then `: the next schedule puts it again`; when he typed an answer that signed nothing, his words follow the reason as `(you said: "<his words>")`; for a pickup he did not name (step 1.2's extra), whose sign-off was never put, the line ends `: a pickup you did not name, so its sign-off was not put` instead. A `drop` line for such a pickup, whose `Drop this task?` was never put, ends `: a pickup you did not name, so it was not asked` in the same way.

Under orient-all, the block lists the fork's leavers the same way, and the fork returns them with each one's why (orient-all § 8 lists each by that why, as this block does). Under the Stops pass the fork returns them the same way, and the pass's S6 prints them.

**Decided for you.** List above the summary what § 1.5's `decided-for-you` wrote (asking.md § 2): the less sure first,
at most 8 lines, then `and <k> more in the task notes`; then one line per `refused[]` item; then each task § 1.5 step 3
mended, under `Mended for you`, with the key it quoted and the why it had. Under orient-all and the Stops pass, the fork's summary carries
the block:

```
Decided for you (<n>; each in its task note's ## Decided for you, where you can overturn it):
  - [[task-g]] Cache? → none (technical, medium: <why>)
  - [[task-r]] Log format? → jsonl (priorities: <why>)
  and <k> more in the task notes
not written: [[task-q]] Lock file? (<the refusal's why>)
Mended for you (<m>; next-action.py mend quoted each so the Pre-flight could grade it):
  - [[task-m]] next_action (technical: frontmatter does not parse (line 7, next_action))
Picked up for you (<p>; in [[<slug>]]'s queue rationale; /thread:repair [[<slug>]] defers any of them, § 5):
  - [[task-p]] → joined (priorities: open on [[<project>]] on this repo, priority high)
```

**Checklist — gated tasks.** If the user kept any of step 3.5's human/release-gated tasks (a quote-only match is none), list them above the summary so he clears each while its task is still queued: a lead may start in this same turn (the execute handoff), and a gate still in the note when its task's call starts sets that task aside for his answer or sign-off (`/thread:repair`), never the rollout. The serial path's S7 lists the same checklist, and there Leg 1 waits on the Waiting list (S7's `stamp-start`, on the Chorus Stage) or, off the Stage, starts by hand:

```
⚠️ Checklist — these tasks carry a human/release gate. Clear each while it is still queued, or its call sets it aside for your sign-off:
  - [[task-x]] — "don't action until the v0.5 release ships"
  - [[task-u]] — "open question for the planner to raise, not decide … would need Lachy's sign-off"
To run a release hold anyway, set `ignore_gate: true` on its task note (overrides the gate for the run). A sign-off or an undecided question needs deciding in the note (or its text removed): `ignore_gate` cannot unblock a gated input a planner declares from it. To drop one after all, take it out whole: clear its `rollout:` and delete its `## Queue` row and its `## File-sets` line from this note.
```

**Checklist — capture-shaped notes.** Engine agents read a task note in full, so a note still shaped as a capture (`skills/_shared/task-writer.md` § 5) steers them wrong. Scan each task in the rollout (carried ones included) for either shape: a `## Resume prompt` carrying task-writer's close-the-capture line (`mark the capture done`), which tells an agent to set `status: done` on a note the engine owns, or a `## Launch` section whose **Repo:** names another checkout of the same repo: a path other than § 0's resolved repo path with the same `origin` URL (`git -C <path> remote get-url origin`), which points an agent at the wrong tree. A **Repo:** that names a different repository (another `origin`) is no capture shape: that task's work is not in this rollout's repo, so it is a misfit under § 0's rule, to drop and never to clear (take it out whole, as for a gated task above). When the path is missing here, so no origin can be read, flag the note as an unverifiable capture shape (`## Launch repo <path> is missing here: its origin is unread`). Skip a note only when its **Rollout run** line names this rollout, `[[{{ROLLOUT_SLUG}}]]`: that note is already cleared. A **Rollout run** line that names another rollout (a carried task's line, written for the superseded rollout and perhaps its old root) is stale, so flag the note to have that line rewritten for this one. The repo comparison is against § 0's path. § 0's self-rollout check keeps a rollout off a primary checkout it can see (a directory-source marketplace in a readable registry, or this session's `${CLAUDE_PLUGIN_ROOT}`), so a **Repo:** naming that checkout is flagged; one it cannot see (another session's `--plugin-dir`, or a malformed registry, where the check fails open) may be § 0's path itself, and then a **Repo:** naming it matches and is not flagged. List each match above the summary with the shape it shows, then the line that clears it, to add at the top of the note's `## Notes` (in place of a stale **Rollout run** line) with the sentence for each shape the note shows, and list each misfit to drop:

```
⚠️ Checklist — capture-shaped notes (engine agents read the whole note and may follow its resume prompt):
  - [[task-v]] — resume prompt says "mark the capture done"; ## Launch repo ~/repos/tools/x-old, another checkout of ~/repos/tools/x
  - [[task-s]] — its Rollout run line names [[<prior>]], not this rollout
Clear each by adding at the top of its ## Notes (keep the sentence for each shape it shows; replace a stale Rollout run line):
  **Rollout run (lead, <date>): read this first.** This task runs under [[{{ROLLOUT_SLUG}}]]; work only in your worktree of `<§ 0's repo>`.
  The `## Launch` repo names another checkout of this repo, so edit the same repo-relative files in your worktree instead.
  Skip the resume prompt's "mark the capture done" step, because the engine owns this note's `status`.
Drop each of these whole, as for a gated task (its ## Launch repo is another repository, so it is a § 0 misfit):
  - [[task-t]] — ## Launch repo ~/repos/workspaces, another origin
```

**Checklist — rollout clone.** List the `note:` and `WARN:` lines § 0's `--ensure` printed verbatim
above the summary: the gitignored local state the in-place checkout has and the clone lacks (nothing is
copied; copy an item by hand when the lead needs it), a clone it could not fast-forward, and a launch
marker with no `.mcp.json` beside it, which the Chorus Stage refuses to start a Session in. Name the
clone when § 0 made it this run. A lead runs at the Project root, or at an ancestor of it within its
toplevel (execute § 2.8): a lead started by hand in a never-opened clone sees the workspace trust dialog
once; the Stage's unattended start does not.

```
⚠️ Checklist — rollout clone (~/repos/<repo>-rollout; made by this run):
  self-rollout-check: note: ~/repos/<repo>-rollout lacks .claude/settings.local.json, which ~/repos/<repo> has: …
```

**Checklist — local copies agents won't see.** If step 2's pushed-base re-run printed any WARN
lines, list them verbatim above the summary, so he commits and lands those files (or accepts
GitHub's copy): a lead may start in this same turn, and each task call cuts its tree from a freshly fetched
`origin/<default>`, so a copy landed later reaches only the task calls that start after it lands. Only the parallel
path runs this re-run (step 2 is skipped on the serial one):

```
⚠️ Checklist — local copies agents won't see (agents read origin/<default>'s copy):
  pushed-base: WARN: docs/adr/0031-x.md: uncommitted change: agents see origin/master's copy, not this one
```

When this run's last pushed-base result was a chain-only exit 3 (§ 0's **A finished chain's commits.**), the check
stopped before it read the local copies, so list its `chain-only:` lines verbatim here, then the fixed line under them:

```
⚠️ Checklist — local copies agents won't see (agents read origin/<default>'s copy):
  pushed-base: chain-only: land-chain.py land --repo /Users/<you>/repos/<repo>-rollout --branch master (finished: <chain>)
  not read: a finished chain's commits are ahead. Execute § 2.7 lands them before any task starts, and reads the local copies at its re-check.
```

**Checklist — ladder refused.** If `ladder.py` exited non-zero at § 4.7 (so no rung was offered), show its stderr line verbatim above the summary, then one line per task whose top-mapping legacy stamp step 7 left in place, then the remedy:

```
⚠️ Checklist — ladder refused (execute halts `ladder file refused` at each call's start until it reads):
  ladder: /Users/<you>/.config/thread/ladder.toml:11: rung 2 ("opus-xhigh"): effort "huge" is not one of low, medium, high, xhigh, max
  - [[task-z]] — model: fable left for execute's compat read
Fix: edit the named line of ~/.config/thread/ladder.toml; once it reads, say "hand it off" (or run execute by hand).
```

**Checklist — legacy values left in place.** If step 7 left an unrecognised legacy value on a task, list one line per value above the summary:

```
⚠️ Checklist — legacy values left in place (no rung was mapped from them; correct or remove each by hand):
  WARN: schedule: task-w: effort: banana unrecognised, left in place
```

**Checklist — unfinished-rollout warnings.** List the `WARN:` lines § 0's unfinished-rollout check printed (a Project root matched on its path only, a rollout left out for want of a Project root line, a complete rollout whose ceremony never ran, a superseded note it could not file, an incomplete rollout this run superseded) verbatim above the summary, so the user can resolve each.

The detected file-sets (step 2) are listed as information, never as a question: they only break queue-order ties.

Likewise list the §3.6 gated-input stamps with what was recorded ahead and what will still ask mid-run, so a mid-run ask reads as designed (ADR 0008, ADR 0034: a declared gate nothing recorded covers sets its task aside for your sign-off, never the rollout; `ignore_gate` does NOT override a gated input). A carried gate-pending task is listed with its pending gates verbatim and "waiting on your sign-off", and each § 3.6 dismissal gets its `swept, dismissed:` line:

```
Expected to gate (each set aside for your sign-off if its plan declares a gate nothing recorded covers; never the rollout):
  - [[task-y]] — smells of API spend ("~30 USD of Replicate credits") → plan_approval: required; signed mid-run by the standing approval up to 200 USD a gate and 200 USD a month (file:defaults); above either it reaches you mid-run
  - [[task-x]] — smells of a credential ("the Stripe API key") → plan_approval: required; signed ahead: credential: the Stripe test key
  - [[task-i]] — smells of an irreversible act ("irreversible: republish the site") → plan_approval: required; signed ahead in the Pre-flight's round: irreversible: republish the site
  - [[task-s]] — smells of a credential ("Stripe test keys") → plan_approval: required; in this repo's test-credential class (file:repo): recorded, never asked; signed mid-run by the standing approval when its keys are in <file>, else it reaches you mid-run
  - [[task-l]] — smells of a credential ("the dummy Claude Login") → plan_approval: required; a declared test Login (dummy, file:defaults): recorded, never asked; signed mid-run by the standing approval, else it reaches you mid-run with its why
  - [[task-e]] — smells of a credential ("Cartesia") → plan_approval: required; a declared metered key (CARTESIA_API_KEY, file:repo): recorded, never asked; signed mid-run with its spend gate by the standing approval, else it reaches you mid-run with its why
  - [[task-r]] — smells of a credential ("PostHog counts") → plan_approval: required; a declared read key (POSTHOG_PERSONAL_API_KEY, file:defaults): recorded, never asked; signed mid-run by the standing approval, else it reaches you mid-run with its why
  - [[task-w]] — smells of API spend ("fast mode") → plan_approval: required; approved up to 300 USD (you named it, asked ahead 2026-10-27); above it, or past its month line, it reaches you mid-run
  - [[task-m]] — smells of API spend ("~100 USD of Replicate credits") → plan_approval: required; signed ahead at the month line (asked 2026-12-03): a spend it can price signs on its own month line up to 600 USD a gate and a month; a spend it cannot price, or one past that, reaches you mid-run
  - [[task-t]] — smells of API spend ("paid API") → plan_approval: required; standing approval off (built-in 0): every spend gate reaches you mid-run
  - [[task-v]] — carried gate-pending, waiting on your sign-off: spend: fast mode — cap 50 USD per Login per month
swept, dismissed: [[task-u]] token (an LLM token count: "~31.5k tokens")
```

The `task-w` form (`you named it`) is never used for a month-line stamp (§ 3.6), whose form is `task-m`'s, a task
this run stamped or one carried with its stamp. A note holding both his Spend line and a month-line stamp shows both:
`approved up to 50 USD (you named it, asked ahead <date>); signed ahead at the month line (asked <date>) …`.

## Serial path

An all-serial set (§ 0: no member parallel-shaped, at least one serial-shaped) runs here instead of steps 1–8, and
writes one **serial rollout** note per chain (ADR 0040): `shape: serial`, the chain's tasks in order, each row with
the launch its Leg opens in, and the chain's surfaces. A run writes at most one chain per project (ADR 0074 d1): every
member whose first `projects:` link names one project goes in that project's chain, in dependency order, whatever its
surfaces, and a launch change between two of its rows stays a Leg boundary inside it. A member with no `projects:`
link is grouped by surface overlap and in-set dependency alone, and two projects' members give two chains unless an
overlap or a dependency joins them. A chain's surfaces are its predicted file or folder claims
(ADR 0067 d4): inside a git checkout a claim is `repo:<toplevel>//<path in it>`, with a trailing `/` for a folder,
the toplevel being the in-place twin's, and a bare `repo:<toplevel>` covers the whole checkout. Chains whose
surfaces are disjoint run side by side, and chains whose surfaces overlap are both scheduled: sharing a checkout or
the vault never blocks a schedule, and the chains take turns by rank (ADR 0067 d9): the one that comes first (a chain
that has begun before one that has not, then estate rank, then the first to begin, else by slug) lands its rows on the
shared place before the other writes it, at the other's Leg begin, or at its claim, by rank, for a code file between two
chains in Chain copies while the holder's Leg is open. Each chain
works every git checkout it writes in its own **Chain copy** (ADR 0067 d2): S5's `leg.py copies` makes a git
worktree of that checkout on `chain/<note>` under `~/.local/state/thread/chains/` and records it on the note as
`chain_copies:`, so two chains in one repo share no index or HEAD and meet only file to file; `leg.py land` lands each
finished task's commits on the checkout's default branch as it finishes (ADR 0067 d3). S5 gives every note it writes
its Chain copies (ADR 0075 d4); a note without them (no `chain_copies:`) is refused, never run in place: `leg.py
copies` stamps one no Leg has begun. A
member predicts each path its `## Launch` names below a checkout's toplevel, each of its `touches:` (a relative one
in its one checkout), each surface added for it and each external system an `irreversible:` gate of its publishes live
or a sentence of its brief stages work in (`animately.co` or `Webflow` claims `ext:webflow`, with a WARN naming the
token, p60-4, p72-14: a publish ships everything staged there), or exactly what it declares in `surfaces:`. Its reach
paths name
the checkout it works and predict nothing there: its launch folder, its launch commands' `--add-dir` and `cd` paths
(fenced or not), each `Local:` path of its first project while it names no checkout itself (no `surfaces:`, no
`launch:` of its own in a checkout outside the vault, no checkout its `## Launch`, `touches:`, an added surface or a
body path names; p67-1), a `## Launch` path that is a checkout's toplevel, and the
value of a where-label item (`**Repo:**`, `**Launch:**` and their kin), at any depth, so `**Repo:**
~/.agents/skills/` names only its checkout. A member that only reaches a checkout claims its own task note, with a
WARN to declare `surfaces:` for the files it writes. In the vault, a member whose path is the vault root, or that
reaches no checkout and has no other claim, claims its first project's place (a folder note's folder, else the note
and the folder it would become) and its own task note, never the whole vault, so vault chains in different project
places run side by side; a path under `Work/Tasks` (task and rollout notes, the engine's bookkeeping) is never a
claim, nor is a ledger every run appends to (`_shared/state/thread-events/` and `docs/reviews/`, ADR 0067 d5), and
only a member with no project to narrow to claims bare `vault`, with a WARN (ADR 0059). It never claims its launch
profile's other Working roots (a workspace launcher's `add_dirs`), another project's `Local:`, a project's
`repos:`, nor a repo or external system it writes but names nowhere: those are outside schedule's sight, which is
why the default's WARN says to declare `surfaces:` for them (`serial-chains.py`'s header is the one statement of
the surface grammar). Nor does it claim a `## Launch` path that is `/` or the home directory (a bare `cd ~` or
`--add-dir ~`), which would contain every repo: a WARN names it. A code row's Leg finishes only commits in its own
checkout, and its review cannot leave the Session's cwd, so a row commits only to the checkout it launches from (ADR
0074 d3): the checkouts it commits to are those of its `repo:` surfaces, declared, derived or added. What names a
checkout is a where-label value, a `## Launch` path that is a checkout's toplevel, or a checkout it commits to; an
`--add-dir`, a `cd`, a **Launch:** item whose first span is a launch alias, its launch folder and a project's `Local:`
name none (p67-1). An alias-less row opens from the one
checkout it names, whatever else it reaches; naming none, it opens from the one checkout it works, and is refused when
it works two (ADR 0059 d4). An aliased row whose where-labels name exactly one checkout other than its launch folder's,
and nothing else it names is another, is routed there (ADR 0067 d4): it opens with that checkout's launcher from
`launch-folders.json`, else `claude` from the checkout, and works that checkout's Chain copy, with
`WARN: <slug>: its ## Launch names the checkout <C> as where it works, not its launch <alias>'s (<folder>): …`. A
label restating its launch folder (its path is that folder or holds it) routes nothing, any other label or toplevel
span in that folder's checkout stops the route, and a row whose `## Launch` requires MCP servers is never routed: it
keeps its launch, with a WARN naming the servers. A row that names two or more checkouts is never refused: it is left out, in
`leftOut`, with its line `<slug>: it names the checkouts <A>, <B>, and a row works only the one checkout it launches
from (ADR 0074 d3): cut it one task per checkout at the next reshuffle, chained by `depends-on:`, then /thread:orient
--steer; for a checkout it only reads, clear what names it there: …`, which names what names each checkout and the fix
that clears it, and every member depending on it leaves with it. The rest of its project's chain is written, and
orient's next reshuffle cuts it (`skills/orient/reshuffle.md` R2). An aliased row is refused when its surfaces name
one checkout other than its launch folder's, or when its launch opens in the vault while it works a checkout. Reach
(an `--add-dir`, a `cd`, a project's `Local:`) is never refused; a path in another checkout named outside a
**Read...** item is a prediction, so it is refused like a commit. A member
with no `## Launch`, no `launch:` of its own and no `surfaces:` takes its launch from the checkouts its `touches:` name
and, only while it would otherwise open in the vault (no alias, or one whose folder is in the vault), its body (each
backticked path span and bare `~/` path outside a fence) names (p63-5); a project launch that opens in a checkout keeps
its body unread, as a task's own `launch:` does, and a bookkeeping path (Work/Tasks, a ledger) never decides a launch.
One checkout gives that checkout's launcher from `launch-folders.json` only when its folder is the checkout's toplevel
or holds every file the task names there, else `claude` from the toplevel, with a WARN naming the launch it took, and
its body paths below that checkout's toplevel are predictions; two checkouts leave it out with its line; and a code
path it names in no
checkout it can place refuses it while it would open in the vault, so a code task is never given the vault. A
session-lane member is never refused.

**S1. Discover.** Step 1's filters and skip rules pick the members (or take the `--tasks` set): a task already
linked to a live rollout of either shape is skipped and named, and so is a decision task. Session-lane misfits are
named as such and left unstamped. A standalone run lists the members in S4's batch; under orient § 7
or orient-all § 6, and under the Stops pass, nothing is asked.

**S2. Plan.** Run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/serial-chains.py plan --tasks <serial members> [--surface <slug>=<raw>]… [--dep <slug>=<slug>]… [--signed-out <namespace>@<alias>[:<folder>]]… [--unsigned <slug>=<gate>]… [--hands-on <slug>=<step>]…`.
It prints one JSON line: `chains` (each with its `tasks` in order, its `surfaces`, its `checkouts`, its `members`
with each one's `surfaces`, `source`, `added`, `launch`, `works` and `mcp`, the required MCP namespaces of its
`## Launch`, and its `externalDeps`), `sessionLane`, `leftOut` (the rows S3.7's flags leave out, the rows an unsigned
credential or irreversible gate holds, from their own records or S4's `--unsigned` (S2.5), the rows a hands-on step
holds, from their own records or S2.5's `--hands-on` (p67-2), and the rows that name two or more checkouts (p67-1),
each with its line, a held row with its `unsigned` gates or its `handsOn` steps, and every member depending on one)
and `warns`. Every re-run passes every `--signed-out` an earlier run passed (S3.7's), plus each earlier `--surface`
or `--dep` whose member (the dependant, for `--dep`) is still in `--tasks`, and each earlier `--unsigned` or
`--hands-on` whose member is still in `--tasks`: one whose member left (at S3.5, or at S4's
final `preflight`) is dropped, since it would exit 2 (`… is not one of --tasks`). A chain's
`checkouts` are the checkouts its surfaces and its rows' launch folders name, exactly what its note
records; S3 and S4 read them. Pass a path the
agent reads in a member's body (outside `## Launch`) as `--surface <slug>=<path>` only for a member with no
declared `surfaces:`: a declaration is the member's whole claim. Pass `--surface <slug>=ext:webflow` for a member with
no declared `surfaces:` whose body writes Webflow in words the plan did not claim (no WARN names `ext:webflow` for it,
as with `Set each destination in Webflow` or `Done when the FAQ item is staged in Webflow`), and never for one that
only reads it. Beside it, pass each token the earlier plan run listed in that member's `surfaces`, as printed, each as
its own `--surface <slug>=<token>`: an added token replaces the project-place and own-note claim of a member that
derived nothing else, so `ext:webflow` alone would drop that claim. The literal token `vault:Work/Tasks/<slug>.md` is
kept. The WARN that came with that claim (`names no file in …`, `no surface declared or derived`) is not printed again,
so carry the earlier run's. Pass the narrowest file or folder the body names, never a checkout's toplevel, which claims
the whole checkout. For a vault write read in a member's body, pass the narrowest vault path it names, never the vault
root, `vault` or a path under `Work/Tasks`: an added vault-root path narrows to the member's project place with a WARN,
an added `Work/Tasks` path is dropped with a WARN, and only the literal token `vault` claims the whole vault. An added
path obeys ADR 0074 d3 as a declared or derived one
does: one in a checkout other than its member's launch folder's refuses that member, or leaves it out when it names
another checkout too. Exit 3 (an unknown, null or
missing launch folder, a missing launch-folders file an alias needs, a dependency cycle, a malformed declared token,
a code row whose Leg would open outside the checkout it works: an alias-less row that names no checkout and works two,
a vault launch working one, a row whose `repo:` surfaces name a checkout other than its launch folder's, or a row with
no `## Launch` naming a code path in no checkout while it would open in the vault) or exit 2 stops the run before
anything is written: print its stderr verbatim. A cross-checkout
refusal names its remedies in turn: launch it with that checkout's launcher (from `launch-folders.json`), else from
that checkout; split it into one task per checkout chained by
`depends-on:` (they stay in the one chain, a Leg boundary between them); or, for a checkout it only reads, declare
`surfaces:` without that checkout, or move the path under a **Read...** item. Name each `sessionLane` member, with
its `why`, as ruling (c)'s session lane (no serial self-rollouts, the fit doc's **Rulings**) and leave it unstamped.
Carry the `warns`, a route's among them (`its ## Launch names the checkout …`), to the confirm and to S7.

**S2.5. Held rows.** (p56-3, ADR 0034) A chain is never written on a row whose credential or irreversible gate he has
not signed: its Leg would set it aside at its first claim and close "chain stuck". S2's `serial-chains.py` leaves out,
with no flag, a row its own records still hold (a gate line of its `## Left out at schedule` that no `## Approved gates`
bullet signs, or a bullet of its `## Gated inputs (awaiting sign-off)`, a deferred note's, whose exact gate no bullet
holds), with every member depending on it; its header's Unsigned gates paragraph is the one statement of the reading.
S2.5 reads the first S2 JSON, before any flag is passed: its `leftOut` holds rows their own records hold, rows that
name two checkouts (p67-1), and their dependants. It writes at once the `## Left out at schedule` line (S3.7's form) of
every row that `leftOut` names, dependants included, except a direct row whose every `unsigned` and `handsOn` row reads
`from: left-out`: its record already holds it. A row with neither field (a row that names two checkouts, or a
dependant) is never that exception: it always gets its line, and no question is put for it. With every member left out and nothing to ask, the run stops here with
the `leftOut` lines. On a standalone run only, it then puts one AskUserQuestion per row and held gate (Owner *yours*: a sign-off is
his, ADR 0008; in the Sign-off Framing of `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 6), after one printed line
`[[<slug>]] <gate>`, the gate verbatim from the JSON, with the options `Sign it off now` and `Leave it out`, and no
recommendation. On `Sign it off now`, or typed words that sign the named act, the session writes
at once, before the S2 re-run, `- <gate>[; <his Note>] (approved <YYYY-MM-DD>, asked ahead at schedule)` under that
task's `## Approved gates` (the section made at the note's end when absent), `<gate>` verbatim from the JSON. When
that row reads `pending: true`, whatever its `from`, it also removes by hand the pending bullet that equals the gate,
since `approve-gates` refuses a note that is not `gate-pending` and a deferred note is `open`. Only that bullet goes, a
pending spend bullet stays, and an emptied `## Gated inputs (awaiting sign-off)` section is removed, since its heading
is a § 3.5 hit on every later run. On `Leave it out` nothing more is written. On typed words that the act no longer
applies, the session removes that gate from the row's records and signs nothing: its pending bullet when the row reads
`pending: true` (and an emptied section), and its `<gate>` in each direct-form entry of its `## Left out at schedule`
(the whole entry when it names no other gate); S4's sweep and the Leg's claim still stop the act, so a removal
authorises nothing, and S7 carries his words. Any sign-off or removal re-runs S2, then S3; with every member still
left out, the run stops here with the `leftOut` lines, as S3.5's empty queue stops. What S2.5 wrote stays when a later
step stops the run. Under orient § 7, orient-all § 6, the Backlog orient and the Stops pass it puts no question: the lines are written
and the rows stay out, returned in `leftOut` with their lines.

**A hands-on step (p67-2, ADR 0034's 2026-12-16 amendment).** Before its gate questions, S2.5 runs
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py hands-on <note>…` over S1's members, the
session-lane ones aside, and judges each hit by § 1.5's **A hands-on step** rule, the one statement of it: a hit whose
act a `done[]` bullet names is dismissed as done, and a kept hit that is the act of a `held[]` or `done[]` step is
worded with that step's text, verbatim. A row its own record holds is already out of the first S2 JSON. Each kept hit
goes as `--hands-on '<slug>=<the step>'` (one shell word) on an S2 and S3 re-run, and every later re-run carries it
(S2). Each `leftOut` row's line of that re-run is written at once (S3.7's form), except a direct row whose every
`handsOn` row reads `from: left-out`. It puts no question, on any run: the step is his hands' to do, and it reaches
him today as a needs-you row; his Done on its card at the project's next `/thread:orient` writes its `## Hands-on steps
done` bullet (orient § 3.7), the record a later plan reads. With every member left out, the run stops here with the
`leftOut` lines.

**S3. Live chains.** For every chain, run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py check --shape serial --surface <token>… --checkout <dir>… (--project <target> | --tasks <the chain's members>)`,
one `--surface` per token of the chain's `surfaces` and one `--checkout` per entry of its `checkouts`, passed verbatim
from S2's JSON (and `--regenerate` when this run has it, which only WARNs: a serial run supersedes nothing).
Every chain is checked, even after one is refused. Two chains of one run never overlap (an overlap joins them at S2),
so each WARN below names a note an earlier run wrote: another project's chain, or this project's from an earlier run.
A live serial chain never refuses one (ADR 0067 d4): a predicted
overlap with what it holds prints `WARN: [[<s>]] … also predicts <b>, which this chain predicts as <a>: they take
turns on it by rank (ADR 0067 d4, d9)` (the first chain's finished rows hold the place until
`leg.py land` puts them on the primary's default branch, so the second begins with that work in its copy: begin's
fast-forward brings it, or the land it runs before its first claim when begin prints `landFirst`), and a chain working
one of this chain's checkouts in place (a note with
no `chain_copies:`; a stuck one works none) prints `WARN: [[<s>]] … works <checkout> in place too, with no Chain copy:
the two work it a chain at a time: the one that comes first (by rank: a chain that has begun before one that has not,
then estate rank, then the first to begin, else by slug) lands every unlanded row it has there before the other begins a
Leg in it`, while a chain in its own Chain copies shares no index or HEAD and
gets no such WARN (this chain gets its copies at S5); carry both to S7. A live chain of this run's own project is
named whatever its surfaces (p63-5), since ADR 0074 d1 holds one chain per project only within a run: `WARN: [[<s>]]
… is this project's live chain, and this run writes a second one beside it: …; to keep one, …`, its remedy a drop of a
never-started chain (its open tasks then scheduled with these in one run), else a wait for it to finish. It is the
check's report of a second chain for one project, as § 0's `join` line is the parallel path's: a standalone
run puts it in S4's batch beside the chains, so he can stop before S5 writes the second note, and every run carries
it to S7 (a fork returns it with its summary); under the Stops pass the run goes on (§ 0's **Under the Stops pass.**,
answer 22). `none` → go on. Only
an unfinished parallel rollout whose Project root a token or a `--checkout` meets refuses. Any refusal (`refuse …`, exit 3) or exit 2 stops the whole run before anything is written, and
every refusal's stderr goes in one report: each line names the unfinished parallel rollout, its project and state,
the overlapping pair and its remedy, save the last, its `this run would have taken:` line (ADR 0078 d7), which names
the tasks the refusal stops and which a caller reports as left out, never drops. Tokens compare literally (`repo:<realpath>`, or a file in one), save across
nested checkouts (below), so a
chain on a repo's in-place checkout never overlaps a parallel rollout rooted in its rollout clone: the two coexist as
peers (ADR 0042, intended), while a chain that claims `repo:<clone>`, or a parallel rollout rooted in place before
ADR 0042, still refuses. Nor does a chain on an outer checkout overlap a parallel root, or a chain, in a separate
checkout nested inside it by path, a separate repo with its own index (p33-3); but a path-only claim on a directory
in no checkout still covers every checkout beneath it. Quote each `--surface` token as one shell word, since a vault
path holds spaces: `--surface "vault:Work/Projects/Life (area)/Contacts admin.md"`. Carry `WARN:` lines to S7. A stuck
chain (every unlanded row set aside, or held behind one) holds only its unlanded rows' surfaces, and a parallel rollout
awaiting sign-off or halted on its set-asides, or idle in a surface wait (P41-3: its surface-wait marker stands, no call
it lists in flight and no task integrating, after a check that refused or only went unanswered, exit 4), holds no
Project root against a chain (ADR 0060): a `WARN: … released …` line names what this chain may now use beside it. That
rollout reclaims the place on resume and then waits its turn.

**S3.5. Pre-flight.** It runs step 1.5 over S2's chain members, the session-lane ones left out; nothing is kept and
nothing is superseded on this path, so there is no `--kept` and no `--superseding`. It runs step 1.5 without its **A
hands-on step** paragraph: S2.5 read the steps, so its `preflight` calls pass no `--hands-on`. Under orient's § 7 too it asks its
round (decisions and the sign-offs its grades name, never a confirm; then the month line, § 1.5, when the run looks set
to cross it), before S4, which asks nothing there. Its `spend-ahead` passes neither `--repo` nor `--rollout` (§ 1.5's
**The month line**). A member that leaves re-runs S2 and S3 without it, as S4's dependency does, but for one that
leaves as `unsigned` with a `declared[]` (p79-1): it stays in S2's `--tasks` and goes as one
`--unsigned '<slug>=<gate>'` per `declared[]` entry (one shell word), so S2's `leftOut` names it, with its line and
every member depending on it, and that line is written at once (S3.7's form). The gate is the note's own words, so
each `'` inside it is written `'\''`, as § 0's Stops pass line writes its values. An empty queue stops, once those
lines are written, before S4 with step 1.5's empty-queue report. Under orient-all it takes § 1.5's
orient-all form, with `--tasks` the chain members. Under the Stops pass it takes § 0's **Under the Stops pass.**
answer 7: no round.

**S3.7. Sign-ins.** (ADR 0074 d2) It runs once S3.5's queue is final and before S4, so S4's gates and reads see only
the rows that stay, and no note is written, so no Leg 1 can start, while a server a kept row needs does not read
signed in. Its pairs are every distinct pair, in the last S2 JSON, of a namespace in a chain member's `mcp` (its
`## Launch` `**MCP:**` items, as serial-chains.py's `required_mcp` reads them) and that member's launch:
`<namespace>@<alias>`, or `<namespace>@claude:<folder>` for an alias-less row. A launch whose alias is `cx-*` (a
Codex Leg, leg.py's harness rule) gives no pair: it is not checked, never goes as `--signed-out`, and S7 names it
`not checked: Codex launch`; `skills/execute/legs.md` § Preflight is its check. A namespace whose server is
`claude-in-chrome` (the browser extension, which `claude mcp list` never names) gives no pair either, whatever its
launch: it is not checked, never goes as `--signed-out`, and S7 names it `not checked: browser extension`;
`skills/execute/legs.md` § Preflight is its check. The row's other namespaces are still checked. Every server that reads signed out goes in one
`hands_steps` list, one step per server (`mcp_server`'s name), at most eight steps, the tool's cap, the rest named in
the question alone. Each step's do is `Sign in to <server>` on the account the check read, at `/mcp` in a session
opened with its launch, or in claude.ai's connector settings for a `claude_ai_*` server, and its evidence is that the
same check reads signed in. Then put one AskUserQuestion (Owner *yours*, by
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`) naming each server, its launches and the account, with the options
`Signed in, check again` (recommended) and `Leave those rows out`. With no Stage (`hands_steps` does not answer
ToolSearch), the question alone carries the list. Each check again re-checks every open step, ticks each that passes,
and puts the question again while one is open; the list is cleared at the end. A check that cannot run never goes in
the list.

The check runs on the account a Leg opened from a fresh shell gets, never this session's own: inside a session
`~/.zshenv` keeps the session's pinned account, while a fresh shell takes the sticky `cc-account` choice. That
account's config dir is what
`env -u CLAUDECODE -u CLAUDE_ACCOUNT_PINNED -u CLAUDE_CONFIG_DIR zsh -c 'print -r -- "${CLAUDE_CONFIG_DIR:-}"'` prints
(empty is the primary, `dummy`). This session's own check is `skills/execute/legs.md` § Preflight's, one ToolSearch load
(`select:<a tool of that namespace>`) and one cheap authenticated call, and it applies only when all four hold: this
is a Claude Code session whose `${CLAUDE_CONFIG_DIR:-}` is that config dir; it opened in the row's launch folder (its
primary working directory, by realpath); its own command line (`ps -o args= -p "$PPID"` from the Bash tool) holds no
`--strict-mcp-config`; and the row's alias command in `~/repos/workspaces/_shared/generated/launch-aliases.zsh` adds
no `--mcp-config` or `--strict-mcp-config` (`claude` adds none). The own check reads signed in when the call answers,
and signed out when it is refused for auth. Otherwise, and for any namespace the own check's ToolSearch loads no tool
for, or whose call fails for any reason but auth, run
`(cd <folder> && env -u CLAUDECODE -u CLAUDE_ACCOUNT_PINNED -u CLAUDE_CONFIG_DIR zsh -c 'claude mcp list')`,
read-only, once per distinct launch folder: only that `claude mcp list` reading then decides. Its line for the server
counts (a `claude_ai_<Name>` namespace is the `claude.ai <Name>` line, its underscores read as spaces): only
`✓ Connected` reads signed in, `Needs authentication` reads signed out, and anything else is a check that cannot run,
which goes as `--signed-out` and never in the list: any other `Connected` line (`! Connected · tools fetch failed`), a
failed or `Pending approval` server, a server absent from the list (one only an alias's own `--mcp-config` file
names), or a command that fails. A project `.mcp.json` server is read at the primary launch folder, while the Leg opens in its
Chain copy (S5), a new path whose per-path approval can read pending there; `skills/execute/legs.md` § Preflight is the backstop for
that, for a sign-in that lapses after this step, and for a Leg the Stage opens on another Login. A Codex session has
no ToolSearch, so the own check never applies there.

Two kinds of pair go as `--signed-out <namespace>@<alias>` (`<namespace>@claude:<folder>` for an alias-less row,
each quoted as one shell word, since a namespace holds `*`): each pair still signed out after `Leave those rows out`,
and each pair whose check cannot run. They go on a re-run of S2 with the earlier flags S2 carries, then S3. S2's `leftOut`
names, each with its line (`sign in to <server>, then /thread:orient --steer`), every row left out and every member
depending on one, directly or through another member (a session-lane member on that path stays in the lane, never
left out). Those rows stay unstamped, since S6 stamps only the members of
notes written, and their `## Decisions` and `## Decided for you` bullets from S3.5 stay in their notes, as § 1.5 keeps
a dropped task's. Every row in the final S2 JSON's `leftOut`, whether S3.7's re-run or a later S4 re-run (below) left
it out, gets one line under its task note's `## Left out at schedule` (the section made at the note's end when
absent): `- <YYYY-MM-DD> <its leftOut line>`, written as soon as an S2 re-run's JSON first names the row, once per run
(a direct row whose every `unsigned` row reads `from: left-out` gets no new line, S2.5's rule: its record already holds
it; a row with no `unsigned` field always gets its line), so `unfinished-rollout.py needs-you` lists it for him with every other stop (p48-1) until a live rollout takes it; S6
removes the section from each member it stamps. S4 then reads every chain-level value from that re-run's JSON. A
member that a later S4 re-run leaves out (through a dependency, or for an unsigned gate) gets that line too, drops its
§ 3.5 kept gates, a spend limit he named and its month-line row (§ 1.5) unstamped, and keeps a § 3.6 sign-off, whose bullet S4 wrote at once; S7
names them. With every member left out, the run stops before S4 with the `leftOut` lines, as S3.5's empty queue
stops: nothing is written but those `## Left out at schedule` lines and what S2.5 wrote on his answers.

Under orient-all the parent settled these at its § 6 step 2, so S3.7 checks nothing and puts no question: every pair
its prompt line's `signed in` part does not name goes as `--signed-out`, and a line with no such part reads as
`signed in none`. Under the Backlog orient (`skills/orient/backlog.md` § B6, answer 23) it checks each pair, raises
no list and puts no question: every pair that does not read signed in goes as `--signed-out`, and the fork returns
those pairs as `signIns`, with S2's `leftOut`, for the list in `skills/orient/backlog.md` § B9. Under the Stops pass
(§ 0's **Under the Stops pass.**, answer 22) it checks each pair, raises no list and puts no question: every pair not
read as signed in goes as `--signed-out`, and the fork returns it with S2's `leftOut`. Under all three a `cx-*` launch
and the browser extension are no pair, so neither ever goes as `--signed-out`.

**S4. Gates.** § 3's dependency extraction, § 3.5's gate sweep and § 3.6's gated-input sweep run over
the members. § 3.6's `<t>` comes from
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/rollout-settings.py`, with `--repo <entry>` exactly when the
chain's `checkouts` hold one entry `<entry>` that is a directory, else with no `--repo`; a non-zero exit stops the run
as step 2.8's does. The completion verifier (ADR 0055): when the chain's `checkouts` (S2's JSON) hold exactly one entry and that entry is a
git toplevel (`git -C <entry> rev-parse --show-toplevel` prints the entry itself, the test leg.py's claim stamps a
`leg_base` by, and the one checkout reconcile-rollout.py's `_serial_root` reads from the note), read that checkout's
`CLAUDE.md`. Its `Completion verifier:` line (step 2.5's) is stored for S5, with
its `Env bootstrap:` line (step 2.7's) beside it when there is one, each checked as step 2.5 checks a `Named re-run:`
line: one line, and a command S5 can stamp quoted. A standalone run lists them in S4's batch; where nothing is asked,
S7 lists them. The release command (ADR 0089): the same one checkout's `Release:` line (step 2.5's, its contract
printed with it) is stored for S5 the same way, with that `Env bootstrap:` beside it. No `checkouts` entry, several, or
one that is not a git toplevel stores nothing, and that chain's Complete runs as before. S4's chain-level reads
(§ 3.6's `<t>`, the completion verifier, the release command and the Env bootstrap) come
from the last S2 JSON: a later S2 re-run (a dependency, an added surface, or a member S3.7's flags then leave out
through that dependency), carrying every `--unsigned` and `--hands-on` an earlier run passed, reads them again for each chain of the new JSON; it asks nothing again, and writes the
`## Left out at schedule` line (S3.7) of each row its `leftOut` names that holds none from this run. Where a chain's
`<t>` changes, § 3.6's sweep runs again over its members: a hit already put keeps its answer, a new spend hit gets
its Planner line at S6, and any other new hit is held as the next paragraph says, with no ask-ahead. A standalone run's batch states S1's
members; each chain (its order, each row's launch, each member's surfaces with its source and its added tokens, and
its `works`); the session-lane members; the WARNs; S3.7's `leftOut` rows with their lines, S2.5's held steps among
them; and § 3's dependencies,
passed as `--dep <dependant>=<dependency>`. Its only questions are § 3.5's gates and § 3.6's credential and irreversible
ask-ahead. A dependency, or a surface Lachy adds for any member (passed as `--surface`, which always unions in,
declared or not), re-runs S2 and S3; a dependency whose dependency left at S3.5 also re-runs
step 1.5's final `preflight` with `--dep`. Under orient § 7 or orient-all § 6, and under the Stops pass, nothing is asked: the kept gates and § 3.6's
recorded hits are listed in S7, and each other credential or irreversible hit holds its row (next paragraph). Steps 2, 2.5–2.9, 4, 4.5, 4.7 and Solo are skipped on this path, and `plan_approval:`, `scope:`,
`rung:` and `solo:` are never proposed.

**An unsigned gate holds its row (ADR 0034, p56-3).** On this path a sign-off never waits for S6, which stamps only
the members of notes written: each answer of S4's batch that signs a gate (§ 3.6's sign it now) is written at once to
its task's `## Approved gates`, in § 3.6's bullet form, before any re-run and whether its row stays or leaves. Then a
member is unsigned when it has an undismissed credential or irreversible hit that is no declared test Login's or
`[defaults]` read key's (§ 3.6 records those), unless a bullet of its own kind signs that same act; a bullet of the kind that signs another act signs
nothing here. A hit he says names no act of the task is dismissed on his word and listed, as § 3.6 lists a dismissal.
Each unsigned gate goes as `--unsigned '<slug>=<kind>: <the act>'` (one shell word, each `'` inside the act written
`'\''`, as S3.5 writes its own) on an S2 and S3 re-run: S2's `leftOut` names its row, with its line
`<slug>: unsigned gate: <gate>…`, and every member depending on it, each left out unstamped with its
`## Left out at schedule` line (S3.7), so a later schedule leaves it out again from its own record until a bullet
signs it. With every member left out, the run stops before S5 with the `leftOut` lines: no chain is written. Spend is
never left out: it is recorded, never asked (§ 3.6). Where nothing is asked (orient § 7, orient-all § 6, the Backlog
orient, the Stops pass), every such hit goes as `--unsigned`. A `## Gated inputs (awaiting sign-off)` heading on a
chain member is a record's (S2.5), dismissed with no question.

**S5. Write.** One note per chain, so at most one per project (ADR 0074 d1), from `${CLAUDE_PLUGIN_ROOT}/skills/schedule/serial-rollout-template.md`. Naming
follows step 6: the first chain takes the next free `<slug>-rollout-<YYYY-MM-DD>` name and each further chain the
next ordinal (`-2`, `-3`, …), never **Overwrite**. The shared placeholders (`{{PROJECT_NAME}}`, `{{DATE}}`,
`{{THREAD_LINE}}`, `{{QUEUE_RATIONALE}}`, `{{POST_ROLLOUT_ITEMS}}`) are substituted as step 6's bullets say, and
the template's own as below. Keep the template's `incomplete: true`: S6 removes it.
- `{{SURFACES}}` — the chain's `surfaces` from S2, one `  - "<token>"` line each (quoted, two-space indent), under the template's `surfaces:` key: the places this chain predicts it writes while it is unfinished, which order it against other live chains (ADR 0067 d4).
- `{{CHAIN_TABLE}}` — the rendered `## Queue` table, header row `| # | Task | Launch | Surfaces |` included, one row per task in S2's order: `| <n> | [[<full-slug>\|<short-alias>]] | <launch> | <tokens> |` (the Task cell's `<short-alias>` is step 6's display alias, never the launch alias), where `<launch>` is the row's launch alias and folder, each in backticks, joined by `from` (`` `cc-ops` from `<folder>` ``), and `<tokens>` its member's surfaces, each in backticks. A launch change between two rows is a Leg boundary: a Leg works only rows of the launch it opened in. No wikilink appears outside the Task cell, since a row's first wikilink is its rank.
- `{{SURFACE_SOURCES}}` — one line per member, `- <slug>: <tokens> (<source>[; added: <tokens>])`, from S2's `members`.
- The `# completion_verifier:` line — when S4 stored the chain checkout's `Completion verifier:`, replace the whole line (its trailing comment included) with `completion_verifier: "<cmd>"`, quoted by step 6's `# completion_verifier:` bullet's rule. Otherwise leave it commented out as written.
- The `# release:` line — when S4 stored the chain checkout's `Release:`, replace the whole line (its trailing comment included) with `release: "<cmd>"`, quoted the same way. Otherwise leave it commented out as written. Leave the `# release_timeout:` line commented out as written (6000 s).
- The `# env_bootstrap:` line — when S4 stored an `Env bootstrap:` beside that verifier or that release, replace the whole line with `env_bootstrap: "<cmd>"`, quoted the same way. Otherwise leave it commented out as written. Leave the `# completion_timeout:` line commented out as written (3600 s).

Then stamp each note written with the Engine snapshot, as step 6 does: `python3 <snapshot>/skills/_shared/scripts/engine-snapshot.py adopt --rollout <the note>` from the cut's snapshot, right after writing it; a non-zero exit stops the run with its stderr, the note keeping `incomplete: true`; skipped after a cut exit 4.

After the adopt, a note it stamped `completion_verifier:` or `release:` on gets step 6's *Check the stamped commands*: `python3 <snapshot>/skills/execute/scripts/reconcile-rollout.py verify-timeout --rollout <the note>` (from `${CLAUDE_PLUGIN_ROOT}` after a cut exit 4), read-only, which reads the stamped keys with the completion verify's and the release step's own readers. Any non-zero exit stops the run with its stderr, and the note keeps `incomplete: true`.

Then each note's Chain copies (ADR 0067 d2): `python3 <snapshot>/skills/execute/scripts/leg.py copies --rollout <the note>` (from `${CLAUDE_PLUGIN_ROOT}` after a cut exit 4), after the adopt and any `verify-timeout`. It makes a git worktree of each checkout the chain writes, on `chain/<the note's slug>`, under `~/.local/state/thread/chains/` (cut from the checkout's local default branch), links each gitignored `.mcp.json` and `.claude/settings.local.json` into it, and stamps `chain_copies:` on the note. It runs for every note written, unconditionally (ADR 0075 d4: no serial chain works in place), so a vault-only chain's note gets `chain_copies: []`. Its non-zero exit stops the run with its stderr, and the note keeps `incomplete: true` (a re-run of `copies` on it keeps the copies it made); carry its `warns` to S7.

**S6. Stamp.** Each member of each note written gets `rollout: "[[<its note>]]"` (never one whose note still reads
`filed_by: lachy`, by step 7's first bullet, p83-1), step 7's clear (its second
bullet), its `depends-on:` entries from S4, on every run step 7's `## Decisions (recorded <date>)` Planner
section for a member with a spend hit or a declared test Login's hit (the test-Login Planner line) or a `[defaults]`
read key's hit (the read-key Planner line) and, on a
standalone run, § 3.6's ask-ahead writes (step 7's
`spend_approval_usd:` and `## Decisions (asked ahead <date>)` for a limit Lachy named (never a month-line stamp's, § 3.6);
its `## Approved gates` bullets are already there, written by S4 at once), on every run that put § 1.5's round (S3.5),
standalone or under orient § 7, step 7's month-line record (each `record[]` member's stamp and `- Month line:` bullet,
on his yes), and its `## Left out at schedule` section, when S2.5, S3.7 or S4 wrote one, on this run or an earlier one, is removed; its
`## Hands-on steps done` bullets stay, the record of his Done (p67-2). A member whose goal (its Goal, Why or Done
when) is a report Lachy reads before a decision, and whose note has no `**Read before deciding:**` line, gets one at the
end of `## Notes`, `**Read before deciding:** <the decision>`, naming the decision he makes after reading it (a
`[[task]]` link when the note names one): judged from the goal, never from a path or a `scope:`, and a member that
already has the line keeps it (p70-4, ADR 0065's 2026-12-17 amendment: its Leg fixes every confirmed review finding
and checks the fixes before it is done). Nothing else is
stamped: no `scope:`, `plan_approval:`, `rung:` or `solo:`, and never a derived or added `surfaces:`. Then run step
7's cross-project waits over every live rollout note, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/waits-on.py write` (each note written has
its lines in S7's summary, a non-zero exit a `WARN:` there, never a stop): once, or, when S3.5 left tasks out as
`waits`, once per note that takes their lines, with step 7's `--rollout` and `--held`. A held task (a `waits` leaver,
or a dependant out through one) goes on the note S5 wrote for its first project (one note per project at most, ADR
0074 d1), so `--rollout` always names a note this run wrote; one with no project, or whose project got no note (every
member of it left), gets no `--held`, and S7's left-out list is its only record, as at § 1.5's empty queue. (A `--rollout` that names no
live note writes no held line, prints an `ERROR:` line and still rewrites every other note.) Then remove the note's
`incomplete: true` line, as its last write, once every member is stamped.

**S7. Summary.** Per note: its name, its chain order with each row's launch, its surfaces, and the completion
verifier S4 stored (and its Env bootstrap), or why there is none (no `checkouts` entry, several, one that is not a
git toplevel, or no `Completion verifier:` line in its `CLAUDE.md`), and the release command S4 stored, or why there is
none (the same causes, with no `Release:` line). Then
the `Waits on:` lines (S6), the Pre-flight line and its left-out tasks, as step 8 lists them (Orient → `/thread:orient [[<project>]]`, undecided
→ waiting on your answer, unsigned → waiting on your sign-off, each declared credential quoted (`its note declares a
credential sign-off nothing gives: <gate>`), ungraded, `depends on [[x]]`, `waits on [[x]]`, probe
first → `waits on [[x]]`) and its `warnings[]` (a pick a grade settled by itself among them, with nothing left out
too), its Decided for you block, the session-lane members, the WARNs and the gated checklist (§ 3.5's kept gates,
§ 3.6's expected-to-gate lines, credential or irreversible ask-ahead and dismissals, as step 8 lists them). Then the Sign-ins line (S3.7): each pair
it checked, with its launch, the account (the config dir's basename, or `dummy`), how it was read (this session's
ToolSearch and call, or `claude mcp list` from the folder) and what it read; each `cx-*` pair as
`not checked: Codex launch`, and each browser extension namespace as `not checked: browser extension`; under orient-all, the prompt's `signed in` part, and each pair it did not name as "not
named signed in by the orient-all pass" (the parent's own readings are in orient-all § 8's report); each `leftOut` row with its line, an unsigned gate's rows
and a hands-on step's (S2.5) among them, S2.5's answers with his words, each sign-off S2.5 or S4 wrote on a row that stayed out, and any § 3.5 answer or named spend limit dropped unstamped, and any month-line row (§ 1.5) dropped unstamped; then step 8's `Month line:` line whole, its `not counted at the month line` clause included;
and the unmatched `--signed-out` WARNs. Then the start (ADR 0076 d4, P44-4). On a standalone run on the Chorus Stage
(Chorus's `list_sessions` answers ToolSearch), after S6's last write, run
`python3 <snapshot>/skills/execute/scripts/reconcile-rollout.py stamp-start --rollout <note>` per note: the listing is
decided (Owner *gate*: he scheduled it to run, `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1). His "not yet"
in the request skips it; said after, remove the stamp by its undo line, unless the Leg log shows Leg 1 began. The
summary then carries each note's undo line and one line: "listed on the Waiting list: the Stage opens Leg 1 when there
is room, in row 1's launch folder inside its Chain copy; no execute handoff". A refused `stamp-start` prints its ERROR
line, and that note gets the line below. Off the Stage no note is stamped, and Leg 1's paste line is its one start
path: one line, "Leg 1 opens in row 1's launch folder inside its Chain copy, as `leg.py status` prints it (`restart.launch`, never the alias itself, whose `cd` opens the primary), and runs `/thread:execute [[<note>]]`;
no execute handoff, no `start: unattended` (off the Stage nothing lists it)". Either way, one more line: "until it
finishes or is dropped (`status: dropped`) it holds its surfaces (while it is stuck, only its unlanded rows', ADR 0060),
so a parallel run rooted in place in a checkout it works is refused, and another chain over them takes turns with it".
Under the Stops pass the same, with `stamp-start --stops`, on the Stage its prompt line's `Stage:` part reads
(`Stage: on`), never its own reading: its undo line ends `; the Stops pass listed it`, and the summary is returned.
With `Stage: off` no note is stamped and Leg 1's paste line is returned.
Under orient, orient-all and the Backlog orient, S7 writes nothing: the parent lists the note (orient § 9, orient-all
§ 7 step 4, `skills/orient/backlog.md` § B8).

## Execution lives in `/thread:execute`

This skill does not execute anything. The rollout note it produces is read by the sibling **`/thread:execute`** skill (`${CLAUDE_PLUGIN_ROOT}/skills/execute/SKILL.md`), which resolves per-task config and calls the **Workflow** tool with `task.workflow.js` — the convergence engine (plan-gate → Ralph retry → master review). The engine is not duplicated into individual rollout notes; improvements to the script reach a rollout at its next Reinstate (ADR 0043): each rollout runs on the Engine snapshot its note names.

## Don'ts

- Don't refuse small rollouts — shape decides, not count (`skills/_shared/execution-fit.md`). A one-task parallel rollout is valid; note the ceremony is thin and proceed.
- Never keep a dependency cycle in a queue: step 5 takes its members and dependants out, named. (This is about *dependency* cycles — distinct from the affinity-cluster consolidation in step 4.5, which is a sanctioned auto-merge of same-*change* tasks.)
- Never overwrite or reuse an existing rollout note: step 6 advances to the next free ordinal. An existing note is another run's queue and record, live or landed.
- Never remove `incomplete: true` from a rollout note except as step 7's (or § Serial path S6's) last write on the note this run wrote: a stamp on any other parallel note (§ 0's on an interrupted supersede's note, or one a stopped run left) ends only when a supersede closes that note out, and one on a serial note, which a supersede never takes, ends only by `status: dropped`.
- Don't touch tasks outside the target project (the `projects:` filter is strict).
- Don't fill in `touches:` on tasks where you regex-detected files — that promotes a guess into authoritative metadata. Only the user does that. The **one** exception is the combined note authored in step 4.5: when every member has its own `touches:`, its `touches:` is their union, so it's a derivation, not a fresh guess. (Separately, the `## File-sets` block in the **rollout note** — step 6 — records the best-effort file-sets, but that's rollout-note data the executor reads, never task frontmatter, so it doesn't touch this rule.)
- Don't run `git` operations or open PRs from the planner — the planner only reads/writes vault files, except the Engine snapshot's cut and its sweep (listed under Scope), § 0's probes (listed under Scope) and its rollout-clone setup (the `git clone`, the empty-directory probe, and the fetch plus `--ff-only` merge of the clone, listed there too), a supersede's `reconcile-rollout.py resume`, whose `gh pr view` / `gh repo view` calls are read-only, a supersede's `git-env-canary.py check-all` and `retire`, whose git calls are read-only but for a Bookkeeping miss's state check, which fetches origin's default branch into the prior's root (its tracking ref only, ADR 0046), step 2.5's `merge-gate.py` and its `git show origin/<default>:<path>` reads, read-only (listed under Scope), step 2.6's `baseline-capture.py`, whose one `git fetch` of origin's default branch moves only its remote-tracking ref and whose verify adds a detached worktree of it under `.claude/baseline/` and removes it (listed under Scope), step 6's *Repo check*, whose `git config` read, `gh api` reads and read of every task note under `Work/Tasks/`, `Archive/` included, are read-only and whose one change, a required check no runner will take, is ADR 0080's (listed under Scope), step 2.8's `rollout-settings.py`, whose `land.sh --origin-slug` runs a read-only `git remote get-url origin` (only when `rollouts.toml` holds a repo table), § 3.6's `rollout-settings.py declare` of a declaration he has ruled on, whose git calls are read-only (with `--repo` that same `git remote get-url origin`, and on every write its reader check's `git rev-parse` (`--local-env-vars`, `--show-toplevel`, `--path-format=absolute --git-common-dir`, `--verify -q HEAD`), `git symbolic-ref -q HEAD` and `git status --porcelain --untracked-files=no` in the plugin root, its Primary checkout and each live rollout's snapshot) and whose writes are the settings file's one line and its log's (listed under Scope), `close-score.py` (step 7.5, § 0's `file` finish), whose git calls are read-only and whose only writes are its events-directory lines (both listed under Scope), § Serial path's `serial-chains.py`, whose `git rev-parse --show-toplevel`, `git rev-parse --path-format=absolute --git-common-dir` and `git remote get-url origin` calls are read-only (listed under Scope), its S3 check's `git rev-parse --show-toplevel`, read-only (listed under Scope), § Serial path S4's `git -C <entry> rev-parse --show-toplevel`, read-only (listed under Scope), § Serial path S5's `leg.py copies`, whose `git worktree add` and `prune` make only the chain's Chain copies outside `~/repos` (listed under Scope), step 1.2's `unfinished-rollout.py pickups`, whose `git remote get-url origin` calls are read-only (listed under Scope), § 1.5's `unfinished-rollout.py spend-ahead`, whose `rollout-settings.py` read runs that same read-only `git remote get-url origin` (listed under Scope), step 8's **Execute handoff.**, whose doc handoff lands itself (handoff § Commit it), and § 1.5's grading agents, which only read (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/readiness-grade.md` § What the agent reads).
- Never write a second unfinished parallel rollout of one project on a repo (step 6 reads § 0's check again as its last act before the Write, p65-3), or a parallel rollout on another project's clone (§ 0's `clone` names this project's own, ADR 0064), and never supersede one that § 0 did not print as `supersede`: this project's running one, or its never-started one a lead holds, is joined in place (§ 0's `join`, step 7's **Join**, ADR 0078 d6).
- Never supersede across shapes: a serial run supersedes nothing, and a parallel run never takes a serial note, since a serial chain's Legs and a parallel rollout's engine run by different rules (ADR 0040).
- Never stamp a derived or added `surfaces:` on a task: a task's `surfaces:` is its own declaration.
- Never derive a gate command from CI or name a tool in step 2.5: its switch takes only the project's `CLAUDE.md` `Verifier:`. A merge-gate gap with no declared cover is a statement, never a question or a stop, and never say "covered" for a context that is not compared.
- Never write `inert_paths` except through step 2.9's `inert-paths.py record` (after Lachy's yes) and `drop`, and never pass `--force` to `record`: a refused reader check is printed and the schedule goes on.
- Never edit `~/.config/thread/rollouts.toml` any other way: a declaration he has ruled on in words goes through § 3.6's `rollout-settings.py declare`, and one he has not ruled on is his question, never yours to write.
- Never move a rollout note except by step 7.5's move (which § 0 also runs for `file` and `interrupted`).
- Never hand-edit `engine_snapshot:` or `engine_sha:`: only `engine-snapshot.py adopt` writes them (ADR 0043), and never run a prior's commands from this run's snapshot (§ 0's *The prior's root*).
- Never write `start: unattended` except at the execute handoff's Start when ready (orient § 9, step 8's **Start when ready.**) on the note just written, its launch never made or withdrawn first, through `approve-queue` when he names the PR, or as step 8's `stamp-start` under the chain (§ 0's **Under the chain.**), or as step 8's `stamp-start --stops` under the Stops pass (§ 0's **Under the Stops pass.**), or as § 0's **Put back**: the exact line the Supersede prep removed, restored to the prior when the run stops before step 6 writes its note. The prep otherwise only removes it. On a serial note, only as § Serial path S7's `stamp-start` on a standalone run on the Chorus Stage (ADR 0076 d4), or its `stamp-start --stops` under the Stops pass when its line reads `Stage: on`, never off the Stage and never under orient, orient-all or the Backlog orient, whose parent lists it.

## Steps that need no ask

The reads and read-only commands this skill runs (`gh repo view`, the landing-register check, the gate sweep
(`gated_inputs.py sweep`), `merge-gate.py` and § 1.5's `unfinished-rollout.py spend-ahead`), and a re-run of one that died on a network error, are taken on your
own: none of them writes a note or a stamp. Only the *yours* questions this skill names reach Lachy
(`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1).

## Verification

End-to-end test against an existing backlog (e.g. GifLab):

1. `/thread:schedule GifLab` from any Claude Code session
2. § 0's unfinished-rollout check prints `none` (or `supersede <prior>` on `--regenerate`), then it reports ~9 open tasks and prints the detected file-sets as information, with no turn for them
3. § 1.5 grades the tasks still to start, asks One calls and Grills one question at a time with a recommendation each, and leaves Orient tasks out with their dependants, listed with `/thread:orient`
4. Step 2.5 detects `make test` (or whatever GifLab's CLAUDE.md prescribes) — prints it, with the project's `Completion verifier:`, `Named re-run:` and `Release:` lines when it declares them, and uses it
5. Orders the queue (dependencies first; its Solo calls and § 4.7's starting rungs listed in the confirm batch)
6. Writes the always-dated note `giflab-rollout-<YYYY-MM-DD>.md` (advancing to the next `-N` ordinal if today's already exists), its `## Queue` table in schedule order.
7. Rollout note carries no `incomplete:` line (step 7's last write removed the one it was born with), and carries `protocol_version: 5`, `verifier:`, `plan_approval: scope-gated`, and `max_iterations`, `max_review_rounds`, `max_plan_rounds` and `parallel_ceiling` at the four values step 2.8 printed (with no `rollouts.toml`, the built-ins 3, 4, 3 and 4) in frontmatter, plus a commented-out `env_bootstrap:` line (set only when the run needs it) a `completion_verifier:` line, commented out unless step 2.5 found the project's `Completion verifier:`, and a `named_rerun:` line, commented out unless step 2.5 stored the project's `Named re-run:`, then stamped quoted with `{tests}` once, which `reconcile-rollout.py verify-timeout` on the note prints as its `namedRerun`. Its `release:` line is commented out unless step 2.5 stored the project's `Release:`, then stamped quoted, and its `release_timeout:` line stays commented out. No inline execution playbook — the rollout body is data only.
8. Stamps `rollout: "[[...]]"` and `scope:` on each task, and removes any legacy `wave:`
9. Prints the summary, then the execute handoff: its `Execute:` line and handoff's **Rollout launch.**, which starts `/thread:execute` on the note in a fresh session (held only by a refused ladder file)
10. Under the chain (an approved queue's merge, execute § 4.5's **Approved queue** route) it asks nothing, writes the new note, closes the prior out and ends with `stamp-start`'s undo line
11. With GifLab's own rollout running (it has run and is not paused), § 0 prints `join <rollout>`: the run writes no note, `reconcile-rollout.py join` puts the tasks' `## Queue` rows first (Mode `joined <date>`), their `## File-sets` lines and their `rollout:` stamps on that note, and step 8 prints its `Joined [[<rollout>]]` line with any `hold` lines (ADR 0078 d6)
12. With a task of a GifLab phase marked `speed_fix: "docs/audits/<file>.md row <N>"`, step 7's `speed-hold apply` gives every other queued task a `depends-on:` on the phase's release and none of the phase's own, records them on the note's `## Speed fix holds`, and step 8 prints `Speed fix hold: [[<R>]] (p<N>) holds <K>`; a mark with no evidence prints `refused mark` and that task is held (ADR 0084 d4)
13. With § 0 reading `none` and another run writing a GifLab note on this repo before step 6, step 6's second read (`--after-none`) prints `join <it>`: the run writes no note, joins it (step 7's **Join**), and step 8 prints its `was written since § 0 read none` line; with the two reads agreeing, it writes its note as item 6 says (p65-3)
14. Under the Stops pass (a fork of `skills/repair/stops.md` S6, ADR 0090 § p72-4) it asks nothing: it joins GifLab's running rollout or writes the new note, stamps it with `stamp-start --stops`, and `unfinished-rollout.py stops` then lists neither the owed tasks nor the wait it placed

Then the fresh session the handoff started (or, by hand, a session started in the Project root where you paste `execute [[giflab-rollout-<YYYY-MM-DD>]]`, the dated note just written): the `/thread:execute` skill should pick it up, gate on `protocol_version: 5`, resolve per-task config, and call the Workflow tool with `task.workflow.js` to run the three-layer convergence engine per task (visible live via `/workflows`).

### Pickup regression (step 1.2)

- `/thread:schedule --tasks <a>,<b>` on a fixture project with a third open task on the same repo (its `## Launch`
  **Repo:** names it): step 1.2's `join[]` holds it, the confirm batch names it, step 6's queue rationale and step 8's
  **Pickup sweep.** block list it with its why, and the run ends on the execute handoff.
- A project run, a serial run, an orient-all fork and orient § 6's call sweep nothing.

### Serial regression (§ Serial path)

- Two serial-shaped tasks of two projects (or of none) that declare disjoint `surfaces:` give two notes, `<slug>-rollout-<date>` and `-2`, each `shape: serial` with one chain, and no task stamped with a `surfaces:`; two of one project give one note, its rows in dependency order (ADR 0074 d1).
- Two tasks naming one file give one chain; when their aliases differ, its `## Queue` rows carry two launches, a Leg boundary between them. Two of two projects (or of none) naming different files of one checkout give two notes; a live chain working that checkout in place (no `chain_copies:`) WARNs `works <checkout> in place too` at S3, and one in its own Chain copies never does.
- Each note written carries `chain_copies:` after `shape:`, one pair per checkout its chain writes, each copy a worktree on `chain/<note>` under `~/.local/state/thread/chains/` cut from the checkout's default branch with its gitignored config linked; a vault-only chain's is `[]`, and `leg.py status` prints Leg 1's `restart.launch` inside the copy.
- A code task with no `## Launch`, no `launch:` of its own and no `surfaces:` whose launch would be the vault and whose body names a file in one checkout gets that checkout's launch at S2, never the vault; naming files in two checkouts it is left out there with its line (p67-1), and naming a code path in none while its launch is the vault it is refused there; and a chain of a project with a live chain note gets S3's `is this project's live chain` WARN before S5 (p63-5).
- A task with no launch alias whose project's `Local:` is another checkout and whose `## Launch` names one checkout plans on that one checkout; a `cc-work` row whose `**Repo:**` is another checkout is routed to that checkout's launch with S2's route WARN; and a row naming two checkouts is left out with its `cut it one task per checkout at the next reshuffle` line, its dependants with it, the rest of its project's chain written, and `unfinished-rollout.py needs-you` lists it as the system's with the cut act (p67-1).
- A chain whose surface overlaps a live serial note's is scheduled at S3 with the takes-turns WARN, and its Leg waits its turn at begin; only an unfinished parallel rollout's Project root refuses it, and then nothing is written.
- A chain on one checkout whose `CLAUDE.md` declares a `Completion verifier:` gives a note with a quoted `completion_verifier:` (ADR 0055), which `verify-timeout` reads cleanly; zero, two or a non-toplevel `checkouts` entry give none. Its `Release:` line gives a quoted `release:` by the same rule, and the same three cases give none (ADR 0089).
- A member whose `## Launch` requires a namespace that does not read signed in from its launch is left out at S3.7 with its `sign in to <server>, then /thread:orient --steer` line, and so is a member depending on it; signed in, both are scheduled (ADR 0074 d2). A member whose `## Launch` requires only `mcp__claude-in-chrome__*` is scheduled with no sign-in check: the browser extension gives no pair (p72-9). Every row in the final S2 JSON's `leftOut`, whether S3.7's re-run or a later S4 re-run left it out, carries its line under its `## Left out at schedule`, and `unfinished-rollout.py needs-you` lists it as a `sign-in` item until a live rollout takes it (p48-1).
- A one-task cluster with an unsigned irreversible gate writes no chain: S4 passes it as `--unsigned`, its row is left out with its `<slug>: unsigned gate: <gate>…` line, and `unfinished-rollout.py needs-you` lists it with the approve act; a second schedule run writes none either, the row held by its own record with no flag; once the gate is signed in `## Approved gates`, the chain is written (p56-3).
- Hands-on regression (p67-2): a one-task cluster whose note says a step only his hands can do comes first (GifLab's
  `giflab-p16-1-rater-panel-spike`: he creates the crowd-service account and adds his card) writes no chain: S2.5's
  `gated_inputs.py hands-on` hits it, the S2 re-run with its `--hands-on` leaves it out with its `<slug>: hands-on step:
  <step>; say when it is done…` line, written at once, and `unfinished-rollout.py needs-you` lists it that day as his,
  with the Done act. On the parallel path § 1.5 holds it out of the graded set, its dependants with it, and writes the
  same line. Once his Done at orient writes its `## Hands-on steps done` bullet, a second run holds nothing, and
  orient § 6's **Freed by his Done** schedules it with no second ask about the step.
- A leave-out that leaves a chain with one `checkouts` entry that is a git toplevel gives its note that checkout's quoted `completion_verifier:` and `release:`, read again from the re-run's JSON.
- A member whose Goal is a report Lachy reads before he picks a beat source, with no `**Read before deciding:**` line, gets `**Read before deciding:** which beat source he picks ([[<that task>]])` at the end of its `## Notes` at S6; a member that already has one keeps it unchanged, and a member whose goal is code gets none (p70-4).
- A standalone run on the Chorus Stage ends S7 with each note stamped `start: unattended` below `status:` (`stamp-start`) and its undo line, and `unfinished-rollout.py waiting` lists the chain; off the Stage, and under orient, orient-all or the Backlog orient, no note is stamped and S7 prints Leg 1's paste line (ADR 0076 d4, P44-4); under the Stops pass each note is stamped by `stamp-start --stops` when its line reads `Stage: on` (ADR 0090 § p72-4).

### Merge regression (step 4.5)

The GifLab backlog is a good fixture because it exercises both a merge and a deliberate non-merge in one run. Against the open backlog, `/thread:schedule GifLab --regenerate` should:

- **MERGE → "metrics.py sentinel → NaN hardening":** `giflab-dry-ssimulacra2-fallback-dict` + `giflab-lpips-fallback-nan-sentinel` + `giflab-per-frame-exception-nan-sentinel`. All replace fabricated sentinels with `float("nan")` + NaN-aware aggregation in `metrics.py` error paths, and the LPIPS task literally says *"consider folding LPIPS into the same DRY-up… shared `_nan_fallback_dict(keys)`"* (strong signal). 3 Integrations → 1.
- **MERGE → "content-classifier lossy ceiling":** `giflab-data-viz-animation-lossy-guard` + `giflab-photographic-content-lossy-ceiling`. Both build the same pre-compression classifier + `lossy_max` machinery; only the heuristic differs. 2 → 1.
- **KEEP SEPARATE (guard fires):** the `composite_quality` trio `giflab-composite-quality-bare-vs-mean-key-mismatch` + `giflab-composite-quality-nan-guard` + `giflab-temporal-consistency-composite-quality-fix`. They share `enhanced_metrics.py`, but the nan-guard task calls the per-frame task *"independent changes to different callsites"* and scopes the temporal task out — explicit-independence hard block. Kept apart; Integration serialises their merges.
- Members of the two merges end up `status: merged` + `merged_into:`, any legacy `wave:` cleared; a second `--regenerate` skips them (step 1).
- The queue drops from ~9 entries to ~6 (the two merges save three Integrations).

### Merge-gate regression (step 2.5)

1. A repo whose required check runs a lint job, with a tests-only declared `Verifier:`: statement (4), `merge gate runs <the lint class> the verifier skips: …`, in the confirm batch and in step 8's `Merge gate:` line. Nothing is asked and the run goes on (the task's Verify line).
2. The same lint in a local reusable workflow (`on: workflow_call`) called from a `pull_request` workflow: still statement (4), the callee counted by its caller.
3. A covering declared `Verifier:` with a user-named tests-only verifier: `verifier switched: <old> → <new>: …`, and the note's `verifier:` and step 2.9's `--verifier` are the declared command.
4. giflab (`Verifier: make check`, `Completion verifier: make check-full`): statement (3), the slower tiers run at the completion verifier, with no switch.
5. Every required context unread (another CI app's status, or a matched job that runs only on tags): `merge gate: not read (1 required contexts unread: …)`, never covered.
6. A `Checks Complete` roll-up whose lint need is a remote reusable workflow and whose test need runs the verifier's tests: `merge gate: not read (1 required contexts unread: Checks Complete (… remote reusable workflow …))`, never covered.
7. An unprotected repo with no rulesets: `merge gate: none on <branch>`; gh logged out: `merge gate: not read (<why>)`.
