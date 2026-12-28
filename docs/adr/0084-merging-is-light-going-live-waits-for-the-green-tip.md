# 0084 — Merging is light, going live waits for the Green tip, and Speed fixes go first

Date: 2026-11-16
Status: proposed. Grilled with Lachy on 2026-11-16, from the suite audit of the merge wait
(`docs/audits/test-suite-audit-2026-11-16.md`). Amends ADR 0025 (the required checks), ADR 0073 d3 and its "macOS
stays in the merge gate", and ADR 0043 ("a rollout moves only at its Reinstate"). Built so far: d3's ruleset (the
`make test (macos-latest)` context left `master-green-pr-only` by hand on 2026-11-16; the job ran on, unrequired,
until Phase 54's task 2). p54-2 built the rest of d3's PR side: test.yml's PR job runs on ubuntu-latest alone, pinned by
`tests/ci-workflows.test.mjs` W1 and W3 (no pull_request job on a macOS runner), and the Reflection's CI headroom reads
the macOS job as retired from 2026-11-16 (`reflect.py`'s `CI_RETIRED`): said once, in the week whose window holds the
date, and never a breach from that week on. d3's Slow tier for GitHub's check built by p54-1: `SLOW` lines in `tests/fast-tier.map`,
held by check (j) to `tests/ci-seconds.tsv`'s macOS CI medians (2026-11-08 to 15), joining at 180 s unless a `RETURNED`
line returned it and leaving only under 150 s, so today's ten are the set; check (d) fails a script whose only tests are SLOW; `tests/run.sh --fast`
under `THREAD_SKIP_SLOW=1`, which `test.yml` sets, drops every SLOW suite the diff does not edit itself, its full-suite
fallbacks included, and names them in one line. Decided for you 2's return rule built by p54-18: the weekly
Reflection's `slowTier` (`reflect.py`'s docstring holds the rules) reads p54-7's breaks in the four weeks to its until,
each placed by its `at`, and counts a break against a SLOW suite only when the suite was SLOW at the break's head, no
merge since the last green edited it, and the streak's merges selected it, read with the checkout's own
`tests/lib/fast-tier.py select` as it is now (so a return is evidence each PR's `== slow tier: left out` line
confirms); its reds are streaks (distinct `since`), never runs. Two in four weeks, while the suite is still SLOW, and
`reflect.py slow-return` files a dated task (`thread-skill-slow-return-<words>-<date>`) that drops its SLOW entry; a
dropped or landed task keeps the reading quiet on that suite until a new break. Check (j)'s exemption is decided as a
map line: `RETURNED <test> <YYYY-MM-DD> <reason>` in `tests/fast-tier.map` keeps (j) from asking a SLOW line of a
returned suite at 180 s or more, and (j) fails a suite both SLOW and RETURNED; the 180 s rule holds for every other
suite. Decided for you 11's publisher and Decided for you 4 by p54-5: full-suite.yml's
`green-tip` job, named `publish the Green tip`, fast-forwards `refs/thread/green` to a run's commit once every shard
passed, and the runs coalesce in one concurrency group. A red of that job alone is read by Decided for you 13. Decided
for you 3 by p54-7: `reconcile-rollout.py master-runs`, run by the lead at each loop entry, after each landing merge and
at each heartbeat tick (never blocking a merge), reads master's last 100 `full suite` runs, re-runs the newest red run's
failed jobs once, and files a red-master fix (`priority: high`, `master_red:`, joined first) for each suite its re-test
confirms, naming every merge since the last green; a pass on the re-run is a `rerun-pass` line, never a Flake; its
master-run lines (master-runs.jsonl) feed the weekly Reflection's `masterRuns` (how often master went red, how long the
Green tip trailed). Decided for you 13 by p54-7, with "on the next default-branch run's publisher" read as a publisher
red that returns on the next run after a run that got no re-run (a newer run was already waiting): that one is covered
and files a publisher task with no re-run, while a publisher red straight after a blip is a first red with its own one
re-run. Decided for you 11's lead check by p54-7: a `refs/thread/green` commit with no successful `full suite` run files
its own task.
d1's and d2's readers built by p54-6: `skills/_shared/scripts/green-tip.py` (its docstring holds the rules) is the one
resolver, read by the snapshot cut (`cut --at <sha>` is Decided for you 8's hand cut), the Primary refresh, land.sh S4,
S11 and O9, and `self-rollout-check.sh --refresh-in-place`. It fetches the ref by name, decides "publishes" from
origin's `full-suite.yml` job or a recorded `seen`, takes the ref only as an ancestor of origin's tip, and follows only
a verified commit: one recorded in `green-tip.json`, or one gh shows a passing `publish the Green tip` run on. The
Primary refresh asks gh too, best effort in its launchd pass, where Decided for you 11 assumed it had none
(full-suite.yml's header still says so): a negative answer is cached 15 minutes, a pending one never. An unverified
Green tip steps back to the newest verified commit before it, and a hold never yields origin's tip. The reset-primary
trigger records two new outcomes, `past` and `no move:`. The readers that only advise, thread-placement.py's `behind`
finding and pushed-base.sh's reset hint, ask its local `waits` (a live checkout of a repo that publishes one) and name
the wait, never a move past the Green tip. The installed bundle follows the Green tip, backwards included. A checkout
that waits on the Green tip keeps the close-out commit's THREAD.md, which a later fast-forward replaces once origin
holds it (live-checkout.sh's lc_landed). Decided for you 9's reading on the Mac is the Primary refresh line's 2-hour
waits line.
d4's Speed fix for the fast tier's fan-out built by p54-4 (`tests/lib/fast-tier.py`'s
header holds the rules): a file under `docs/` and an untracked file are no carriers, and the reach stops one carrier
deep; the `SKILL.md` readers are declared on `READERS` lines in `tests/fast-tier.map`, held by check (k);
`tests/lib/contract-text.mjs` no longer names `SKILL.md`; and a plain select leaves out an untracked path no map line
places, with a note. Measured on the tree: `skills/orient/SKILL.md` 120 test files (6 SLOW) to 88 (none); ADR 0083 87
to 41; `leg.py` 194 to 138; `merge-task.sh` 194 to 83; `attention.py` 194 to 51. d4's Speed fixes from the audit's
rows 2 and 5 built by p54-3: `tests/run.sh` warms a bytecode cache in its scratch dir once (`compileall` into
`PYTHONPYCACHEPREFIX`, exported to every suite and node file), so the engine loads compiled; node's files start
longest first, by measured seconds in `tests/shard-weights.tsv`'s node section (`shard.py --order`, which also weighs
them in the shard split), run through `tests/lib/node-run.mjs`, since `node --test` sorts its arguments by path.
Decided for you 12's engine reading built by p54-11: a roll-up check, a required check whose workflow job has the
aggregator shape (a non-empty `needs:` and a job-level `if:` holding `always()` or `!cancelled()`, read at the
integrated head; a name that is only expressions matches nothing), is read through the jobs it needs by
`lead-integrate.py shards`, at merge-task's three sites: the infra re-run classifies the run's jobs minus the
roll-up's own, so a shard's setup failure is re-run; a shard cut alone takes ADR 0073 d4's cancelled path (skipped
neutral, the cut-again rule per needed job); and a roll-up whose needed jobs all passed or were skipped falls back to
itself, today's read. CI headroom records the slowest of its needed jobs and itself by seconds, against that job's own
limit, and the line's `shard` field names the needed job.
d4's Speed fix from the audit's row 1 begun by p54-10: `tests/run.sh --fast --shard K/N` selects as `--fast` does (its
full-suite fallbacks and the Slow tier's filter included), then runs shard K of that selection by `tests/lib/shard.py`'s
split, so the N shards together run it exactly once, the merge-task self-tests in shard 1 when it holds them; a shard
left nothing passes on the always-run steps, and `--fast --shard-plan N` prints the split and runs nothing
(`tests/fast-tier.test.sh` F26 and G7).
d4's Speed fix from the audit's row 1 finished by p54-12, the PR check's jobs that run it: test.yml's required
`make test (ubuntu-latest)` is reported by the roll-up job `test` (a literal name, so ADR 0025's ruleset is unchanged),
which needs the three `fast tier (shard K/3)` jobs (`bash tests/run.sh --fast --shard K/3`, fail-fast off) under
`if: ${{ always() }}` and fails unless every shard succeeded. p54-12's own PR (FULL) measured the shards at 15.7, 5.0
and 10.0 minutes and the roll-up at 3 seconds, so the check took 15.8 minutes; each shard's limit is 35 minutes, about
twice the slowest rounded up to a multiple of 5. Shard 1 was the long pole: it held `tests/reflect-weekly.test.mjs`,
about 10.3 minutes of CI alone, until p49-3 split that file in four and weighed node files by their CI seconds (a FULL
diff's three shards then finished within 5 minutes of each other, p58-11). Pinned by `tests/ci-workflows.test.mjs`
W1-W3 and W8 (W8 runs the roll-up's script and reads the file with lead-integrate.py's own line reader).
Decided for you 1's light Mac verify built by p54-8, the task the queue's hold releases on: `CLAUDE.md`'s `Verifier:`
is `THREAD_SKIP_SLOW=1 make test-fast`, so the rollout's `verifier:` schedule stamps from it leaves the Slow tier out at
Integration and at an agent's Checkpoint (one line, so the two go light together), as GitHub's check does, and keeps a
SLOW suite the diff edits; `Completion verifier:` stays `make test`, the full suite. Pinned by
`tests/fast-tier-wiring.test.mjs` W3 (both lines) and W4 (the template stamped with it), and `tests/fast-tier.test.sh`
G8 (both lines run through the real Makefile: the first leaves a SLOW suite out and names it, the second runs it).
Nothing restamps a running rollout's `verifier:`: the running thread-skill rollout takes the line when it is restamped
by hand at its next Reinstate, onto a snapshot at a Green tip that holds p54-6 and p54-7 (and p54-8 itself), or at
p54-14's Engine catch-up. Its "at the same time as GitHub's check" half built by p54-15: on the verify route the lead
records the Mac verdict (`lead-integrate.py mac`, `<repo>/.claude/integration/<slug>.mac.json`: pending, then green, red or
stopped), pushes its merge M before it verifies, arms the git-env canary after that push, and runs its verify beside
`merge-task.sh --mac`, which merges the pair only once the verdict reads green for exactly it: a red, stopped, missing or
other pair's verdict is its exit 11 at the pre-flight, with no GitHub call; a pending one is waited on at the merge point,
the base re-checked each poll, and past `MERGE_TASK_MAC_WAIT_MAX` is its exit 12; a verdict that is not green on the
already-merged path is a RACE. The lead, never merge-task, ends a wait early: on a red or stopped verdict it TaskStops
merge-task. A red goes back to the task's agent with M on its branch (`--after red`, no `undo`), and `--after
shared-green` needs the green verdict. `prepare`'s case (iii) verifies again a pushed merge whose verdict never read
green, or merges a moved `main` into it, never merging or skipping it, and `prepare` routes `wait` while an earlier verify
or merge-task of the task still runs (each records its pid). Codex runs the four in the foreground: the push, the verify,
the verdict, then merge-task. Measured from the running rollout's Run record before it was built: from 2026-11-16
(macOS off the PR checks) its 12 verify-route merges held the lane a median 42.2 minutes, their Mac verify a median 20.4
and GitHub's check a median 19.0; running the two together saves about the shorter of them per merge, a median 18
minutes, so about 42 → 24. p54-8's light verify had no Integration suite in the record yet, so its lane is still this
call's estimate (about 30 → 10-15).
d4's Speed fix from the audit's row 3 built by p54-9: `tests/leg.test.sh` splits in four, L1-L16 keeping the name,
`tests/leg-land.test.sh` L17, `tests/leg-rank.test.sh` L18 and `tests/leg-security.test.sh` L19-L21, each with its own
preamble and the shared helpers in `tests/lib/leg-fixtures.sh`; their seconds in `tests/ci-seconds.tsv` and
`tests/shard-weights.tsv` are leg.test.sh's apportioned by the parts' measured shares, so the Slow tier is thirteen;
ok lines 758 + 307 + 195 + 294 = 1554, the old file's count.
d4's Speed fix hold built by p54-13 (`skills/_shared/vault-grammar.md` § Speed fix hold is the one copy of its forms): a
task's `speed_fix:` cites its evidence (`docs/audits/<file>.md row <N>`, `docs/audits/<file>.md cause <words>` or
`#<anchor>`, or `time-lost <id> [<class>]`), and one without it is refused and held like any other;
`reconcile-rollout.py speed-hold apply` (schedule step 7) and `join` give every other queued task of the rollout a
`depends-on:` on the phase's release (its last task, or the member, marked or not, the phase note's `speed_fix_release:`
names), recorded on the rollout note's `## Speed fix holds` so `speed-hold release` and `lift` remove exactly what was
added; the reach is one rule, so no marked task, no release, nothing upstream of either and no member of any Speed fix
phase in play (one with a live mark or a standing hold) is ever held, and two Speed fix phases hold no task of each
other's and never deadlock; `next` lets a hold go when its release, or a task it
depends on, leaves the queue or is set aside with its automatic retries spent (a gate-pending one never lets it go, so a
gate-pending release, or a task it depends on, is the one wait on Lachy the hold keeps, until he or the Standing
approval signs its gate or he defers it), with a `speed-hold` Run record line; `defer` drops a deferred task's entries,
`carry` copies the record, and `status` reports `speedHolds`. A red-master fix (Decided for you 3) is exempt by its key
alone: `master_red:`, the mark p54-7's `master-runs` stamps on its fix task, or `completion_red_of:`, the completion
verifier's fix task's.
d5 and Decided for you 5, 6 and 7 built by p54-14, the Engine catch-up: `reconcile-rollout.py catch-up` (its docstring
holds the drain rule; engine-snapshot.py's header the `## Catch-up log`) compares a rollout's `engine_sha` with the Green
tip read in its own snapshot's Primary checkout, maps the marked Speed fix units onto those commits (`merge_commit:`,
else the `pr:` number on a `(#N)` or `Merge pull request #N` subject, only on the engine's own repo key) and tests each
matched commit's first-parent diff for engine code (`skills/` or `hooks/`, their tests and fixtures excluded). A phase
drains a rollout once, when its release lands with one of its engine fixes lacking: `pause_requested` with `paused_for:
catch-up` (Decided for you 5: the soft pause's drain, never a cut mid-step); any other lacking engine fix is a take, only
with nothing running; an ordinary merge and another repo's Speed fix cause none (Decided for you 6); the read reaches
every project's rollout on the Mac (Decided for you 7). The drain's bound is 160 minutes, the Slot p90 on the Run
record: past it the rollout goes on on its old snapshot and takes the catch-up later. Drained, the lead moves itself (a
self-Reinstate: cut, adopt, `record-entry --by catch-up`, `clear-pause`); a serial chain moves at its next Leg begin.
Each move restamps `verifier:` from the project's CLAUDE.md, and each catch-up is a Run record `catch-up` line. Accepted
gap: Chorus reads the pause stamps directly, so during a catch-up its own pause, a battery pause or a quiet's drain can
read "already asked" and be lost when the catch-up clears its stamps; follow-up
`chorus-the-stage-reads-an-engine-catch-up`. The Speed fix hold's let-go at the catch-up built by p54-19: once its
release lands, `next` holds the hold's recorded tasks as a catch-up wait (`catch-up wait: …`) while the rollout's
Engine snapshot lacks the release and one of the phase's engine fixes, so they start on the snapshot the catch-up moves
to, or at once when the release changed no engine code. The wait is bounded at 160 minutes from the release's merge
(past it the tasks start on the old snapshot), writes nothing and never halts (`reconcile-rollout.py`'s Speed fix hold
docstring holds the rule).
The body below was settled against the third review round of PR #413 (15 findings) by p54-21, docs only: each addition
names the task that built it.
Phase 54 builds the rest.

*(Amended 2026-12-21 by thread-skill-p74-1: a master run whose jobs never got a runner is run again. On 17 Dec 2026
GitHub never gave two macOS shards of master's newest `full suite` run a runner, cancelled them and skipped the
publisher; nothing ran it again, and the Green tip trailed origin for 36 hours. The Primary refresh's real pass now
reads master's newest `full suite` run, and only it (Decided for you 4), whenever the primary's own reading is a Green
tip behind origin's tip, and re-runs its failed jobs when the run's head is origin's tip and the only non-passing jobs
of its latest attempt never got a runner: cancelled with no steps, in a run that did not conclude `cancelled`
(`green-tip.py`'s master run; its docstring holds the rules). The bound (widened by p83-7, 2026-12-29): 2 prompt re-runs
a run, then at most one an hour until a day after the run's first attempt, on the Primary refresh's own chain, so an
attempt it did not ask for (master-runs' re-run, a hand's) is never re-run there; one ask per run and attempt, its
ledger in `green-tip.json`; GitHub's refusal is final, except a rate limit or a lapsed login, asked again after an hour.
Never re-run there: a failure, a time-out, a cut at the time limit, a startup failure or a cancel of a started job is a
red or a stop, and the red stays master-runs' (a startup failure too). A red the infra re-run meets is final on that one
read (`reconcile-rollout.py`'s f1) and `unconfirmed` after a green read, with no task until the next run confirms it, so
the Green tip trails until the next push and the wait truthfully reads `no fix task filed yet`. The wait names its
cause: `primary-refresh.py stuck`'s waits rows carry `cause` and `causeKind`, and its line appends the cause; the Stage
reads them through a Chorus follow-up. Why the asks go on (p83-7): from 24 to 28 Dec 2026 GitHub gave no runner to 90 of
the 180 macOS shards asked for, a first, second or third attempt alike, no test failed in any of those runs, and 7 of
the 12 runs that spent both prompt re-runs still lacked a runner; its notice names its own macOS arm64 capacity, never
this account's limit (at most 4 of its macOS jobs ran at once).)*

## Context

Lachy ruled the merge wait the next cost to take on after Capacity (ADR 0083). The audit read 150 runs of the PR
checks (322 jobs, 2026-11-08 to 11-15) and the rollout's Run record:

- **A merge held the Integration lane a median 65 minutes** (p90 132): about 21 for the Mac's own verify, then about
  43 for GitHub's slower check, one after the other. Runner queue time was nil.
- **The Fast tier was the full suite in all but name.** 39 % of jobs fell to the full suite, and the rest selected a
  median 191 of 199 test files. One file, `tests/leg.test.sh`, ran 28 minutes on macOS.
- **macOS cost more than it caught.** 22 macOS jobs were cut at the 55-minute limit while ubuntu passed. Its 4 own
  failures were timing flakes or limit cuts. Since 2026-10-15 it caught no BSD/GNU product bug; ubuntu caught both.
- **The default branch's full suite already runs after every merge**, on both OSes: 61 of its last 64 runs passed,
  in a median 21 minutes.

Merging and going live were one moment. An **Engine snapshot** is cut at origin's tip and the **Primary refresh**
follows it within minutes, so the only place to stop a break was before the merge, and every merge paid for the whole
suite. Offered the choice of keeping the slow tests in the Mac's check before each merge, Lachy reframed it:

> "Is there a way to catch this so that it only goes live on rollouts once it has passed all the tests? … I would
> rather trade off having threads generally running faster for having new rollouts be safer and only start with code
> that has had all the checks run on it."

## Decision

**d1. Thread Skill's code goes live only from the Green tip.** The **Green tip** is the newest commit on the default
branch whose full suite passed there, on every OS it runs on. An Engine snapshot is cut at it, at schedule and at a
Reinstate, and the Primary refresh moves the **Primary checkout** to it and never past it. Every rollout and session stays on the last
commit that passed. A merge is live about one full-suite run after it lands (a median 21 minutes), later when runs
queue, and never while the default branch is red.

**d2. Everything waits, his own sessions included.** Asked whether only rollouts should wait, he picked "Everything
waits": one rule, nothing runs from a commit the full suite has not passed.

The Primary checkout is never ahead of origin by design (a close-out commits in a scratch worktree, and a guard refuses
a commit on its default branch: ADR 0078 d3, p45-1 and p45-2), so stopping at the Green tip never leaves it diverged,
and the repair of a diverged one (ADR 0078 d4) resets to the Green tip, never past it. A version-cache install has no
git Primary, so nothing there follows a Green tip (no snapshot is cut, no checkout is moved): it is out of scope
(p54-6).

- Rejected: only rollouts wait (his sessions' skills and hooks would run code the slow tests had not checked).

**d3. The checks before a merge are light.** Two rulings, both his:

- **macOS leaves the required checks** ("Drop it from PRs"). A PR waits on ubuntu alone. macOS runs in the default
  branch's full suite, which now decides what goes live.
- **The Slow tier leaves GitHub's check before a merge** ("Move them off PRs now"). His ruling took it off the PR
  check and kept it in the Mac's verify; taking it off the Mac's verify too, once the Green tip is live, is a call
  made for him (Decided for you 1). The suites that each run long (ten today: leg, lead-integrate, unfinished-rollout,
  git-env-canary, primary-refresh, reconcile-rollout-completion, reconcile-rollout-auto-retry, merge-task-integrated,
  land, merge-settings) run in the default branch's full suite and at the **Completion verifier**. A break only they catch turns the default branch red, the Green tip stays where it is, and
  a fix is filed. It never reaches a running engine. A task's own tree is still cut from the default branch's tip, so
  later tasks build on the break until its fix lands, which is why that fix goes first.

Both rulings are light for every PR, not only a rollout's. A PR that merges outside the Integration lane (a session's
own PR, a landing PR that carries code) has no Mac verify, so its merge waited on neither macOS (the job ran on,
unrequired, from 2026-11-16 until p54-2, #422) nor, from p54-1 (#416), the Slow tier. Until the Green tip was live
(p54-5 #417, p54-6 #425) such a merge was live within minutes with neither required of it; since then d1 covers it, so
"It never reaches a running engine" holds from p54-6. The Mac's verify kept the Slow tier for a rollout's merges until
p54-8 (Decided for you 1).

**d4. Speed fixes go first, and the rest of Thread's queue waits for them.** A **Speed fix** is a task filed against a
measured cause of rollout time lost (a Time-lost ledger line, a suite audit's ranked change, a stall audit's cause).
He picked "Stop the rest by default", and said what the stop is for:

> "I just want the faster ones to go first and those fixes to be implemented so that the next task can actually go
> faster based on those fixes. I want that to be automated … I want those speed improvements to be in the system as
> quickly as possible."

A Speed fix phase holds every other task of the project's queue until its releasing task lands: its last task, unless
the phase names an earlier one. The hold is made at schedule, releases by itself, and asks nothing of him itself; the
one wait on him it keeps is a gate (below). A red default branch's fix is never held by it.

As built by p54-13 (`skills/_shared/vault-grammar.md` § Speed fix hold is the one copy of the reach and the let-go),
Speed fixes never hold each other: a task that carries the mark, a phase's releasing task (a Speed fix itself or not),
anything either depends on, and every task of a Speed fix phase in play are never held, by their own phase's hold or
another's. So two Speed fix phases order among themselves by priority and row and cannot deadlock, and a phase's own
tasks order by their `depends-on:` and priority alone. A hold whose release cannot land lets go: when its releasing
task, or a task that one depends on, is set aside with its automatic retries spent, or leaves the queue, the hold
releases itself with a Run record line. In that case the queue does not wait on him: the set-aside task is asked of
him as any other is, and the hold is not. The gate is the exception to "asks nothing of him": a gate-pending
releasing task, or a gate-pending task it depends on, never lets the hold go (a gate has no automatic retries, and the
Standing approval may still sign it), so the held queue waits until he or the Standing approval signs the gate, or he
defers the task, which leaves the queue and lets the hold go.

- Rejected: first in line with no stop (the fix shares the lane and lands later); a stop only when a week's reading
  shows rollouts slow (he wants it whenever a measured fix exists).

**d5. A Speed fix ripples through running rollouts.** His words:

> "Because it's a system that's improving itself, [I want Thread to] not get stuck in situations where we've got a
> better, faster system but a long rollout is getting weighed down by the old version … If we can just do a soft
> pause on something and/or stop the rollout and then restart it again with this new code, then I want to have a
> system like that … even if there's a bit of extra admin in stopping and starting them."

Once a Speed fix that changes engine code (a path under `skills/` or `hooks/`, their tests and fixtures excluded, not
any change in the engine's repo; p54-14) is live at the Green tip, each running rollout makes an **Engine catch-up**: it
starts nothing new, lets what is running finish, moves onto a fresh Engine snapshot at the Green tip, and carries on.
ADR 0043's "nothing moves a rollout's snapshot mid-run" now has this one exception. *Amended 2026-12-24 (p72-13):* it
has a second, the Stops pass's held move of a serial chain (ADR 0090 § p72-13).

## Decided for you

Calls made in his place, each overturnable:

1. **The Mac's verify before a merge goes light too, once the Green tip is live, and then runs at the same time as
   GitHub's check.** Until the Green tip decides what goes live, the Mac's verify keeps the Slow tier, which was his
   first pick ("Move them off PRs now", with the Mac still running them). After that nothing merges until both checks
   pass, and the lane costs the slower of the two (about 10 minutes once the GitHub check is sharded, estimated), not
   their sum. Why: d1 makes the
   full suite on the default branch the safety, so the Mac's check need not repeat it, but only from the day d1 is
   built.
   *(The Verifier line also carries `THREAD_MAC_REACH=1` since ADR 0088 d1, p64-8: the Mac runs a narrower reach.)*
2. **The Slow tier is declared and derived, never a hand list.** A suite joins it on its measured seconds (today the
   ten whose macOS median on CI is 180 s or more). The cutoff is the macOS runner's CI median, checked in as
   `tests/ci-seconds.tsv`: macOS because it is the slowest runner, so the medians spread most at the cutoff, and the
   default branch's full suite keeps printing them; `tests/shard-weights.tsv`'s local seconds cannot reproduce the
   set. A suite joins at 180 s and leaves only under 150 s, so one near the line does not swap in and out as medians
   drift, each swap being an edit to the map (check (j), p54-1). The map check fails for a script whose only tests are
   slow (check (d), p54-1). A suite the change itself edits still runs before the merge. A suite red on the default
   branch twice in four weeks, for breaks the checks before a merge left out, returns to the Fast tier (the red's own
   record names the suite; an Escape does not): p54-18's rule, over p54-7's record of breaks. A return is not made by
   itself and not by hand: the weekly Reflection files a dated task that drops the suite's `SLOW` entry, and a
   `RETURNED <test> <date> <reason>` line in the map is the one declared exception to the seconds: it keeps check (j)
   from asking a returned suite at 180 s or more back, and (j) fails a suite that is both SLOW and RETURNED. The
   180 s rule holds for every other suite (p54-18). Why: the set must not grow silently, and a diff that points at a
   suite should run it.
3. **A red default branch files its fix; it does not revert.** The failed jobs re-run once, and only when the red run
   is the newest run: with a newer run listed, going or waiting, the red is decided on its one read and that newer run
   is the re-test, since a re-run would fight it in the workflow's concurrency group (Decided for you 4; p54-7). A pass
   on the re-run is recorded and files nothing (it is no **Flake**, which is a named test in a rollout's own verifier
   run); a red confirmed files a fix task that goes first, ahead of a Speed fix phase's hold too, through the writer
   the completion verifier's fix task uses. Merges continue. Why: nothing live is broken while the Green tip holds,
   and a revert is new machinery. If a week's reading shows the Green tip trailing for hours, the Reflection proposes
   revert-first.
4. **The default branch's full-suite runs coalesce when they queue.** One run goes on and only the newest commit
   waits; a run in flight is never cancelled. Why: one run uses about 65 macOS runner-minutes and GitHub gives 5 macOS
   jobs at once, so about 4.6 runs an hour, fewer than a 10-minute lane can merge. A verdict per commit would let the
   queue grow and the Green tip trail by hours. A red then covers every merge since the last green commit, and its fix
   task names them all. A re-run joins the same group, where it would cancel the newest commit's waiting run or be
   cancelled by it, so only the newest commit's run is re-run (Decided for you 3's one re-run).
5. **An Engine catch-up drains; it never cuts a task mid-step.** Why: one engine version writes a rollout's records
   between moves (ADR 0043). A serial chain catches up at its next Leg. The drain is bounded: it waits on what is
   running for 160 minutes (the Slot p90 on the Run record), never on a stalled task for the length of its stall; past
   the bound the rollout starts tasks again on its old snapshot and takes the catch-up at its next moment with nothing
   running (p54-14; `CATCH_UP_DRAIN_MINUTES = 160`).
6. **Only a Speed fix that changes engine code causes a catch-up, and a phase drains a rollout once.** Engine code is
   a path under `skills/` or `hooks/` (their tests and fixtures excluded), so a Speed fix in the engine's own repo that
   edits only tests, CI or docs causes none, nor does an ordinary merge (p54-14). The drain is for the phase's
   releasing task; any other engine Speed fix is taken when nothing of the rollout is running, or at its next
   Reinstate. Why: a catch-up on every merge, or on each of a phase's tasks, would keep rollouts draining ("within
   reason", his words), and another project's Speed fix changes no engine.
7. **An engine Speed fix reaches every running rollout on the Mac, whatever its project; the hold of d4 covers only
   the fix's own project's queue.** Why: the engine is shared, the queues are not.
8. **A commit can be made live by hand, on his word only** (a snapshot cut at a named commit). Why: the one case the
   Green tip cannot serve is a break in the code that reads it.
9. **A Green tip that has trailed the default branch for 2 hours shows on the Stage's quiet line.** Why: state he
   may want to check is one click away and never a notification (ADR 0075; Chorus builds the line).
10. **Phase 54's own hold and its catch-up are made by hand**, since it builds the machinery that will make them.
11. **The Green tip is a ref the default branch's own run moves, guarded by its readers.** It lives outside
    `refs/heads/`, a reader fetches it by name and takes it only when it is an ancestor of the default branch's tip,
    and a missing or unfetched ref in a repo that publishes one moves nothing (never the branch's tip). A reader tells
    a repo that publishes one by a fact a failed fetch cannot fake: origin's default tip holds the publishing job in
    its `full-suite.yml`, or the reader has fetched the ref before and recorded it; every other repo keeps origin's
    tip. A ref moved to an untested commit, the default branch's own tip included, is not followed: every reader, not
    only the lead, takes only a commit verified by its `publish the Green tip` run (recorded, or asked of gh), steps
    back to the newest verified commit before an unverified one, and with none moves nothing (p54-6, `green-tip.py`
    steps 1, 4 and 5). The lead still checks that the ref's commit carries a passing run, and files a task when it
    does not (p54-7). Why: the tip must be readable by a plain fetch, since a reader cannot count on the GitHub CLI.
    This call assumed the job that refreshes his sessions had none; as built (p54-6) the Primary refresh asks gh too,
    best effort in its launchd pass, and otherwise takes only a commit already recorded as verified. A ruleset cannot
    guard the ref either: GitHub refuses the Actions app as a bypass actor on a user-owned repo, tried 2026-11-16.
12. **The audit's other changes stand as technical work**: the remaining ubuntu check runs as shards behind a job
    that keeps the required name, a bytecode cache for the test run, `tests/leg.test.sh` split in four, a narrower
    reach, node's files longest-first.
13. **A red whose only failed job is `publish the Green tip` files no suite fix, and one that comes back wants a fix to
    that job or a credential gate, never another re-run.** Its failed job re-runs once (Decided for you 3), and a pass
    then records a blip. A red that returns, on that re-run or on the next default-branch run's publisher, is a
    structural refusal: GitHub refusing the push or the ref, such as a GITHUB_TOKEN without the `workflows` permission
    across a merge that edited `.github/workflows/`. Why: every shard passed, so the red covers no merge and a suite fix
    would name merges that broke nothing; and a refusal returns on every re-run, so another one only spends runner time
    while the Green tip waits.

## Consequences

- A merge should hold the lane about 30 minutes when Phase 54's hold releases (the light Mac verify, then GitHub's
  light check), and about 10 once the two run together and the GitHub check is sharded, from a median 65 (both
  estimated; the Reflection reads it).
- CI headroom loses its macOS series from 2026-11-16: it reads the required checks.
- Live code trails the default branch by one full-suite run, two in a burst. A fix he is waiting on reaches his
  sessions about 20 to 45 minutes after it merges.
- Until d1 was built (p54-5, p54-6), a PR that does not merge through the Integration lane (a session's own PR, a
  landing PR that carries code) merged on ubuntu alone and, from p54-1, without the Slow tier, and was live within
  minutes: macOS and the Slow tier checked it only after the merge, on the default branch's run. The Mac's verify
  covered a rollout's merges meanwhile. Since then it still merges on the light check and goes live only from the
  Green tip.
- The default branch will go red more often than 3 runs in 64, since less is checked before a merge. Its cost is a
  filed fix and a Green tip that waits, never a broken rollout. How often, and how far the tip trails, are the
  numbers that tune the Slow tier.
- ADR 0025's ruleset dropped the `make test (macos-latest)` context on 2026-11-16, ahead of the change that drops
  the job: a required context no job reports would leave every PR waiting.
- The Primary checkout can stand behind origin while the default branch is red; sessions that need origin's tip work
  in a worktree, as they already do.
- Rollouts on two engine versions still read each other's records (ADR 0043's migration rule stands).
