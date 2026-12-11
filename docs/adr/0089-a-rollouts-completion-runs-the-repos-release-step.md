# 0089 — A rollout's completion runs the repo's release step

Date: 2026-12-11
Status: accepted. Planned and reviewed over three plan rounds for the vault task
`thread-skill-p65-1-a-rollouts-completion-runs-the-repos-release-step`. Amends ADR 0008 and ADR 0034 with one reading
(*The gate reading*, below). Follows the pattern of the completion verify (estate ADR 0009 d6, ADR 0052, ADR 0055).

## Context

`animately-app-rollout-2026-12-03` closed 3/3 and printed its banner while four things stood between merged and live: the
production release, a red post-merge staging run nobody had read, three close-out PRs stuck behind a CI fix that had
never reached origin, and an owed live check. Lachy had to ask whether the last step should not be putting it live. He
has since ruled that in that repo a release needs no ask
(`~/repos/animately/optimizer/docs/adr/0021-go-live-without-asking.md`), and the repo has one command that does it,
checks the live site and knows its own way back (`yarn release`).

The engine had no place for such a command: its completion ceremony ended at "merged", and "complete" read as if it
meant live.

## Decision

**The engine waits, the repo's command judges.** A rollout whose note declares `release:` runs that one command once at
its completion, after the completion verify and before the journals are folded, records what came back, and goes on with
the ceremony whatever it was. Every completion, with the key or without, then lists what still stands between merged and
live.

**d1. The repo owns the command.** It is ONE command on one line of the repo's `CLAUDE.md`, ``Release: `<cmd>` ``. The
engine never derives, guesses or composes one. The line is a contract:

- exit 0 means what should be live is live (nothing to release counts); any other exit is red;
- its last non-empty stdout line is its report line;
- it does its own live check and its own way back;
- running it again is safe, and settles what an earlier run left;
- it ends within 6000 s, the install included. Past that the engine stops it and records a red.

`/thread:schedule` step 2.5 reads the line, prints it with this contract, and stamps `release:` (and, when Lachy asks for
a shorter bound, `release_timeout:`, 1 to 6000 s, default 6000, the maximum: the key only ever lowers it).

**While a repo has no command** nothing is run. The ceremony is as it was, and only d9's reading is new. Whether a repo
gets the line is that project's own decision.

**d2. One supervisor owns the run.** `reconcile-rollout.py release --run` starts `release-supervisor.py`, which forks
once and takes its own session, so no stop of `--run` (a TaskStop, a hard pause, a room stop, a CLI respawn) reaches a
release that has begun. Stopping a release midway is the worse outcome. It runs the note's `env_bootstrap:`, then the
command, each in its own process group under one shared deadline, writes `outcome.json` and exits. stdout and stderr go
to files, never pipes.

- **Two locks.** The attempt lock (`<git common dir>/thread/release-<rollout>.lock`) answers one question: is THIS
  rollout's release in flight? The origin lock (one per origin, in the note-lock dir) keeps two rollouts from releasing
  one repo at once. Order: attempt, then origin. The supervisor holds both by inherited descriptor, and its children
  hold neither, so nothing a command leaves behind can hold a lock.
- **Environment.** git's own location variables and `THREAD_VERIFY_BASE` are removed once, for the supervisor, its
  children and every git and gh call, so a lead's exported `GIT_DIR` never points a release at another repository.
- **What `stopped` can mean.** The supervisor was sent TERM, INT or HUP. A person did that (`kill <pid>`, the pid the
  read prints), or macOS did at a shutdown or restart. Neither is a verdict about the code. At a shutdown the command can
  die of the same TERM a moment before the supervisor's own lands, so on a signal-shaped exit (a negative rc, 129, 130,
  137 or 143) the supervisor waits up to 2 s for its own signal before it writes: one arrives and the run is `stopped`;
  none does and the rc stands, a red. A stop that lands before the command has started, even as the bootstrap ends,
  means it never starts. A verdict of the command reached before any signal always stands. A KILL or a power loss leaves
  no outcome at all: `cut`.

**d3. What one `--run` call does.** A decided note is printed and nothing runs. Otherwise the first of these, then it
exits: **join** a run in flight (wait for it, record its end if nobody has); **settle** a run that ended unrecorded;
**paused** (the note carries `paused:` or `pause_requested:`: nothing is launched, waited for or written); **rest** out
the 600 s after an `unrun` or `cut` line; or **launch**. Join and settle come before the pause, because recording a
release that went on is right under one. A launch refuses a value it cannot read, holds back behind a red completion
verify or a chain whose commits are not on origin (`held`), takes the origin lock, fetches, waits for the push runs still
going on that sha (at most five calls' worth), builds a detached tree at the sha outside every working tree, reads the
note once more for a pause, saves the started line, and only then starts the supervisor.

**d4. The sums.** A call launches no later than cap - 300 - `release_timeout` (900 s at the default, in the harness's
7200 s), so a run's life is at most 6900 s plus the 10 s kill grace, inside a joiner's 7000 s. A lock still held at the
end of a join is therefore a process to look at, and a red saying so, never a wait without end. Eight `busy` calls in a
row on one holder outlast any healthy holder, so the eighth is a red.

**d5. The log is the state.** `## Release log` holds a started line (saved before the launch), an end line per run, and a
`not launched` line per call that could not launch. `green`, `red` and `held` decide; the first decided line wins.
`unrun` (nothing of the command ran) and `cut` count, and the third is a red. `stopped`, `busy` and `settling` never
count. A non-zero exit is a red at once and never re-run, and so is a deadline inside the command: the release may be
half made, and the engine cannot know.

**d6. Two steps, the same in both shapes.** A *read*, at any entry, launches whenever the state is `run`, whatever the
last line is. The end of this session's *own* `--run` is acted on once, in that turn only: `stopped` starts nothing in
that turn (so a person who killed it has time to pause), and the next entry reads again and launches. So `stopped` never
becomes a state nothing leaves. The ceremony never halts on a release: an unwritable note is tried twice, then reported.

**d7. A red files one task,** `release-red-<rollout>`, and one rule says who runs the release again: never that task. The
next rollout's own completion runs it, or the session that fixed it by hand does, on the repo's `Release:` line. So a
task's plan never carries a production act of the engine's.

**d8. A red keeps its tree** (the repo's evidence, ignored files included), named in the log line and the task. The next
release on that repo removes it once the task is done. Every other result removes its tree.

**d9. What stands between merged and live** is read before the banner of every completion, by `live-gap`: the newest push
run per workflow on the default branch since the rollout began that is red or still going, and every open close-out
landing PR. It is read-only and always exits 0. The sign-off form runs it too, and runs no release: tasks are unlanded.

**The gate reading.** `gated_inputs.py` reads "release to production" as an irreversible act, and that stays right for a
task's plan: a plan that declares a production release or merge still pauses for a person (ADR 0008), and the standing
approval still never covers it (ADR 0034). The ceremony's release is another thing: the repo's own declared command, ruled
in that repo, run by the engine at a fixed place. It is never a task's gated input, so neither `gated_inputs.py` nor the
workflow engine changes.

## Considered options

- **The engine composes the release** (open the release PR, wait for the deploy, check the site). Rejected: every repo
  goes live differently, and the part that matters, the live check and the way back, is the repo's knowledge.
- **`--run` owning the command itself, as the completion verify's does.** Rejected: a hard pause, a room stop or a usage
  limit would end a release midway. A suite can be run again for nothing; a half-made release is the state to avoid.
- **A verify slot, the Heat hold or the Capacity stop over the command.** Rejected: they exist for suites that load this
  Mac. A release mostly waits on a remote deploy, and the Heat hold stops what it watches, which a release must never be.
- **A git-env canary window.** Rejected: the canary watches agents and verifiers that work in the shared checkout. The
  command is neither, its environment is scrubbed, it runs in a detached tree, and the completion verify's own window is
  closed by then.
- **Re-running a red once, as a red suite is.** Rejected: a suite's second run can show a Flake; a second release acts
  on production again. The command's own report line says when another run is all it needs, and a person reads it.
- **Halting the rollout on a red release.** Rejected: every task merged green. The red is one task and one report line.
- **No bound.** Rejected: an unbounded release holds the origin's lock and the ceremony for ever.

## Consequences

- "Complete" now means live in a repo with the line, and says what is not live in one without it.
- A chain's commits usually wait for the daily sweep or a person before they reach origin, so `held` is a chain's common
  result; its land follow-on carries the rule on who releases.
- At most once covers one verdict, not one launch: a `cut` or `stopped` run launches the command again. Only the
  contract's "running it again is safe" makes that right, which is why schedule prints the contract.
- 6000 s covers one Animately release with its way back. If a single run had to wait out three full deploy limits it would
  be stopped, filed as a red that says the release may be half made, and settled by the next run. The bound cannot grow
  inside the harness's 7200 s; that repo's lever is its own deploy timeout.
- The wait for going runs can add about 75 minutes to a ceremony, and `live-gap` up to nine.
- If the supervisor and `--run` are both killed outright the command is left with no bound. It holds no lock.
- A kept tree holds a full install, one per red, until its task is done and a later release launches there.
- An older engine snapshot ignores the keys, the log and the record's `release` kind, and completes as it did.
