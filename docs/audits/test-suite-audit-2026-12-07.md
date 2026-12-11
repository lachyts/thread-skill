# Test suite audit — 2026-12-07: the Suite budget breach

Audited at `3de1607` (master; the checkout carried an untracked `.scratch/` and handoff-doc edits, none read by a
test). Read-only until this report: one timed full run, three read-only agents, the Run record's suite lines, a
selector replay over 70 master commits and 25 runs of each CI workflow. Builds on
`docs/audits/test-suite-audit-2026-11-16.md` and `docs/audits/2026-11-09-test-suite.md` and does not repeat them.

**Corrected 2026-12-12** (p66-6): the landing review's findings (`6821eb7/5e580c` and `c9d7e05/5e580c`, PR #551) are
fixed in place, and the figures they touch were recomputed at `3de1607`. The row numbers in Ranked changes are
unchanged, because Phase 64's tasks cite them. Phase 64 has landed since, so this describes the suite before it.

**Why:** the weekly Reflection r-20261130T002625Z-d1cefa filed `thread-skill-suite-audit-2026-11-30`. The full suite's
week's median was 1238.5 s against its 1200 s Suite budget (1 run, the completion verifier). The integration tier's was
706.1 s against 300 s (76 runs: 68 agents' Checkpoint verifies at a median of 706.1 s, and 8 lead Integration verifies
at 739.3). Both run `THREAD_SKIP_SLOW=1 make test-fast` (estate ADR 0011 d2, ADR 0073 d5).

## Headline

- **The run:** `make test` took **1,770 s** wall: 3,811 s user and 2,168 s sys, so about 3.4 cores on average. Load
  rose from 4.5 at the start to 31 at the peak and was 16 (15-min average) at the end, because another rollout's
  verify shared the Mac for most of the shell phase. 91 shell suites and 3,753 of 3,754 node tests passed (1 skipped).
  The verdict was red on one step only: `run wrote nothing into the checkout`. Another session wrote `THREAD.md` and a
  handoff doc into this live checkout mid-run, so that is a false red, not a test failure (§ 3).
- **Where it goes:** nearly all of it is process launches, with little waiting. Real sleeps and deadlines come to
  about 150 to 200 of 6,892 suite-seconds (2 to 3 %). The run has two phases. The shell phase took about 1,370 s:
  5,421 suite-seconds over 4 slots. The node phase took 389 s: 1,471 file-seconds, 803 of them (55 %) in the 17
  reflect files. 22 of 225 files (10 %) hold half the summed seconds.
- **CI is not in breach.** The PR check's shards ran a median of 2.4 min and a p90 of 10.4 min, against a 30-min limit
  (75 jobs). Master's full-suite shards ran a median of 10.7 min on ubuntu (limit 30) and 16.2 on macOS (limit 35),
  with a worst of 22.4. Every job is within 80 % of its limit. The breach is the Mac's alone.
- **Biggest wins:**
  1. The node tests drop the warmed bytecode cache. Every `reflect.py` launch recompiles 15 modules: 0.81 to 0.88 s
     cold against 0.15 to 0.19 s warm, measured twice independently. The cache was built in p54-3 and never reaches
     node's children.
  2. The Mac's verify reaches a median of 157 test files per task. Hub scripts select everything that names them, and
     the walkers run on every diff.
  3. The worker cap does not know when the Mac is free.

## 1. Where the time goes

### The integration tier, from the Run record

`suite-ended` lines with `by` task, integration or race that ended green or red, for every day since 11-23 that has
any (154 runs, in seconds). Days are UTC; 12-02 and 12-06 have none.

| Day | Runs | p10 | median | p90 |
|---|--:|--:|--:|--:|
| 11-23 | 10 | 1,050 | 1,106 | 1,132 |
| 11-24 | 17 | 116 | 700 | 863 |
| 11-25 | 9 | 202 | 723 | 839 |
| 11-26 | 1 | 663 | 663 | 663 |
| 11-27 | 4 | 864 | 867 | 963 |
| 11-28 | 13 | 125 | 499 | 742 |
| 11-29 | 22 | 225 | 588 | 966 |
| 11-30 | 25 | 115 | 363 | 979 |
| 12-01 | 5 | 363 | 858 | 952 |
| 12-03 | 22 | 157 | 760 | 900 |
| 12-04 | 7 | 270 | 573 | 687 |
| 12-05 | 19 | 110 | 211 | 699 |

11-23 is the worst day: 9 of its 10 runs took over 1,000 s.

The spread is bimodal. A narrow selection finishes in 110 to 250 s, inside the budget. A wide one takes 700 to
1,000 s. The median is set by how often a diff selects wide.

**The selector replay.** `tests/lib/fast-tier.py select --paths` was run with today's map over the 70 master
commits since 11-23 (close-out merges left out). Every count below is out of those 70:

- 10 fall to FULL, all from config (the map, `run.sh`, a workflow).
- 30 select 150 or more files, 23 select 50 to 149, and 7 select fewer than 50.
- The median selection, less the Slow tier, sums to **3,006 suite-seconds** at this run's per-file times.
- What makes a selection wide:
  - Hubs: `reconcile-rollout.py` was touched by 24 of the 70 commits, and one change to it selects 135 files.
  - `run_record.py`'s HUB line pulls in all 16 reflect files.
  - The `** ALSO` walkers run on every diff: 37 files, 242 local seconds in this run (175 shell, 67 node). A handoff
    doc selects the walkers alone, and a THREAD.md edit selects 91 files (519 local seconds).

A fitted model, from 55 tasks matched to their verify times, has a residual SD of 55 s:
verify ≈ 55 + 0.274 × shell local-s + 0.086 × node CI-s. It puts the median verify at 645 s (observed: 706).

### The full suite, by file

Top shell suites (local seconds this run; SLOW means on the map's Slow tier):

| Suite | Local s | SLOW | macOS CI median | Why |
|---|--:|:-:|--:|---|
| `tests/primary-refresh.test.sh` | 578 | Y | 364 | 238 `job` passes, each running the installed `primary-refresh.py` plus a fake-ssh fetch, a self-update child and fake-gh pythons. It grew from 1,147 to 1,494 lines since 11-16 (p61-3's run lock). The longest suite, and it starts 6th (`ls -S` order). |
| `tests/lead-integrate.test.sh` | 337 | Y | 644 | `fx()` (`:133-155`) is called 52 times, about 17 git spawns each. Each `lead-integrate.py` launch compiles its own 270 KB as the main script (about 17 ms of a launch of about 210). Includes a 12 s wall wait (`:1349`). |
| `tests/git-env-canary.test.sh` | 196 | Y | 393 | lock and state cases wait on real 2 s ls-remote budgets in loops (`:289-334`) |
| leg family (4 files: `leg`, `leg-land`, `leg-rank`, `leg-security`) | 582 | Y | 981 | `leg.py` launch-bound (11-16's trace). The split moved no work: 519.5 s of weight against 527 before. `tests/leg-capacity.test.sh` (47 local s, 91 CI s) is on no `SLOW` line and is not counted here. |
| `tests/merge-task-integrated.test.sh` | 168 | Y | 213 | merge-task runs over real repos |
| `tests/unfinished-rollout.test.sh` | 137 | Y | 547 | 1,020 assertions, 133 fresh vaults |
| `tests/pushed-base.test.sh` | 129 | | 124 | the whole run is repeated under zsh (65 checks) |
| `tests/fast-tier.test.sh` | 126 | | 88 | 30-odd nested run.sh fixtures. Selected by 54 of the 70 replayed commits. |

Top node files: `security-check-scan` 143.4 s, `reflect-weekly-watch` 136.5, `reflect-weekly` 98.2, `inert-paths` 89.2,
`reflect-weekly-decide` 87.9, `reflect-ledger-audit` 60.6, `reflect-attention-watch` 58.9, `reflect-ledger` 56.4.

**The reflect family.** 17 files, 431 cases, 803 local seconds, and 2,383 s of macOS CI seconds at HEAD, which is 72 %
of node time on CI. In nine files, 516 `reflect.py` launches take 560 of their 640 s (87 %).

- `reflect.py` loads 15 sibling modules by path (`skills/reflect/scripts/reflect.py:877-890`), among them the 1.66 MB
  `reconcile-rollout.py`, and it sets `sys.dont_write_bytecode` (`:763`).
- `tests/run.sh:144` exports a warmed `PYTHONPYCACHEPREFIX`. The node env builders keep only `PATH`, `HOME` and a few
  keys, so every spawned python recompiles. Examples:
  - `tests/lib/reflect-weekly-fixtures.mjs:44`
  - `tests/lib/reflect-attention-fixtures.mjs:44-49`
  - `tests/lib/reflect-ledger-fixtures.mjs:44`
  - `tests/reflect-grades.test.mjs:34`
  - `tests/reflect-score.test.mjs:34`
  - `tests/reflect-close-score.test.mjs:58`
  - `tests/run-record.test.mjs:33`
  - `tests/inert-paths.test.mjs:31`
  - The redundancy agent counted 18 such builders.
- cProfile of one cold launch: 29 `compile()` calls, 0.67 s of a 0.81 s start.

### By kind

Regex classification of each file's code, fixture imports followed. Seconds are macOS CI at HEAD, 10,348 s in all.

| Kind | Files | Tests | CI s | Share |
|---|--:|--:|--:|--:|
| Shell: real git repos plus the scripts | 65 | 11,477 asserts | 6,038 | 58.3 % |
| Node: python subprocesses plus git (reflect, inert-paths, security-check-scan) | 34 | 931 | 2,919 | 28.2 % |
| Shell: the scripts, no git | 26 | 2,629 asserts | 1,000 | 9.7 % |
| Node: python subprocesses, no git | 26 | 988 | 256 | 2.5 % |
| Node: source-text contracts | 65 | 979 | 132 | 1.3 % |
| Node: in-process engine with fakes (`tests/lib/engine.mjs`) | 9 | 237 | 3 | ~0 % |

The counts carry an error margin. The run printed 22,059 `ok` lines against 14,106 static assert sites, because
static counting misses loops. It printed 3,753 node passes against 3,135 static `test(` sites, because of subtests.

### The duration distribution

| Bucket | Files | Seconds | Share |
|---|--:|--:|--:|
| 0-5 s | 95 | 69 | 1.0 % |
| 5-30 s | 57 | 744 | 10.8 % |
| 30-60 s | 37 | 1,550 | 22.5 % |
| 60-120 s | 23 | 1,986 | 28.8 % |
| 120-240 s | 11 | 1,629 | 23.6 % |
| 240 s and over | 2 | 915 | 13.3 % |

### What changed since 11-16

- **Landed:** the leg split, the bytecode cache (p54-3), the ubuntu-only sharded PR check (ADR 0084 d3), the Slow
  tier (13 suites, 2,357 local s today) and longest-first node order.
- **Grown:**
  - Test files from 199 to 225, test lines from 120,456 to 143,034 (every file under `tests/` and
    `skills/execute/tests/`, the 11-16 audit's count), node cases from 2,820 to 3,088, and shell checks from 8,903 to
    10,531.
  - `reconcile-rollout.py` from 1.15 to 1.66 MB, and `reflect.py` from 228 to 291 KB.
  - Local shell suite-seconds from 4,118 (11-19, load 9 to 15) to 5,421 (today, load 14 to 31), partly load.
- **Stale:** `tests/shard-weights.tsv` weighs `reflect-weekly-watch` at 181.7 s against 533 s on macOS CI at HEAD.
  Node's CI total is 3,310 s against 2,964 in the file.

## 2. Redundancy

The table's near-certain column comes to about 38 local shell seconds, 25 of them fixed waits. The redundancy agent
counted 100 to 250 plausible seconds more. Redundancy is not where this suite's time goes.

| Class | Near-certain | Plausible | Example |
|---|---|---|---|
| Fixed waits | 12 sleeps before an assertion (8.1 s), 17 one-second lock timeouts (17 s): about 25 s | C24's 12 s wait, down to 7: 5 s. It proves that the slot wait never counts against `--timeout 10`, so it must outlast the timeout, and the two can only come down together | `tests/lead-integrate.test.sh:1340-1352` |
| Fixtures built and never used | about 200 `git init`s in reconcile `scen` (auto-retry 66 of 75, moving 61 of 61, human-fix 51 of 54): 5 to 6 s | 89 git-env-canary scenes that could copy one template (8 to 12 s); lead-integrate `fx` template copy (20 to 30 s) | |
| One contract per kind | descope F2/F3, 17 rebuilds of `base`: about 7 s | inert-paths' three tables, 59 rows each building a repo and worktree: 60 to 70 of 192 CI s; pushed-base's zsh repeat: 20 to 25 s | `tests/inert-paths.test.mjs:246,376,785` |
| A rule at several layers | | 47 `reflect.py span` cases that assert one block: about 19 s if moved to in-process reader calls; 13 rules tested at several entry points: about 5 s | `tests/reflect-weekly.test.mjs:911-1093` |
| Source-text pins beside a running test | 12 assertions, about 0 s | about 11 cases | `tests/contracts/execute-run-record.test.mjs:82` |
| Mutation controls | 1,354 of 1,761 runtime contract cases (77 %) test each pin's own checker, not the product: about 155 CI s | | `tests/contracts/approved-queue.test.mjs:176` |
| Tautologies | 6 sites, 0 s | | `skills/execute/tests/integrate.test.mjs:1426` |
| Features that are gone | none that is certain | about 64 checks on leg's in-place peer reader (about 25 s); about 23 on pre-3.0.0 tier compatibility | `tests/unfinished-rollout.test.sh` T3, T5, T8-T10 |

Not redundant, though it looks it: `tests/merge-task-base.test.sh` runs the base self-test twice (about 30 of its
59 s). 8a (`:126`) runs it under an inherited `GIT_DIR` and 8b (`:132`) under `GIT_DIR` and `GIT_WORK_TREE`. These are
different inputs, and 8b is the one that catches a script honouring an inherited `GIT_WORK_TREE`.

**Growth.** Counts are taken at each Monday's last first-parent master commit (12-07's is `3de1607`). Lines are every
file under `tests/` and `skills/execute/tests/`.

- Test files grew 76 → 225 in eight weeks, and node cases 948 → 3,088.
- Net test lines added per week fell from about 25,100 (week to 11-02) to about 4,300 (last week).
- There are 1.27 test lines per source line at HEAD (143,034 over 112,329 lines of `.py`, `.sh`, `.js` and `.mjs`
  outside the tests). The per-task median is 1.09 (p25 0.83, p75 1.45) over 112 tasks.
- Commits after a PR's first added 18 % of node cases and 15 % of shell checks (79 PRs, #470 to #548).
- Over eight weeks: +123,884 test lines and −14,122, a net +109,762 (33,272 → 143,034). The only real consolidations
  were #431 (−125) and #513 (−34).
- 10 test files are over 2,000 lines; the largest are `tests/unfinished-rollout.test.sh` (3,578 lines) and
  `skills/execute/tests/prompt-invariants.test.mjs` (3,166). `reconcile-rollout.py` is named in 113 of 225 test files.

**The writing-lean-tests rules broken most:**

1. Rule 6, build expensive fixtures once: about 600 builds.
2. Rule 2, a table over per-kind copies: about 200.
3. Rule 1, test at the lowest layer: about 75.
4. Rule 4, no wall-clock bound: 28.
5. Rule 7, feature files: 10 files over 2,000 lines.
6. Rule 5: 6 node files at or over 180 s on CI, none of them on a `SLOW` line.

## 3. Flakiness

- **This run:** no test failed, so nothing needed re-running alone.
- **The one red, a false one.** The tree check (`tests/run.sh:482-487`) failed because another session wrote
  `THREAD.md` (15:29:35) and `docs/handoffs/2026-12-07-lead-thread-skill-rollout-12-07.md` (15:29:39) into the live
  primary checkout. A run here goes red whenever a session lands or writes during its 30 minutes. Rollout verifies run
  in their own worktrees and are not exposed. This is the hazard the project's memory names (suite-run-tree-hygiene).
- **Static counts:**
  - 29 elapsed-time assertions (20 shell, 9 node).
  - 89 shell wait bounds under 2 s.
  - 17 one-second lock timeouts (`*_LOCK_TIMEOUT=1`), each on a lock that is held.
  - About 12 `--slot-wait 1` cases expecting no slot.
- **The tightest cases:**
  - `tests/land.test.sh:2386` must finish in 14 s or less with `LAND_DEADLINE=14`: zero slack (also `:159`).
  - `tests/primary-refresh.test.sh:464` must finish in 7 s or less, 2 s over its 5 s kill grace.
  - `tests/primary-refresh.test.sh:907` must finish in 15 s or less.
  - `tests/green-tip.test.sh:291-316` and `tests/test-jobs.test.sh:84-86,125` must each finish in 10 s or less.
  - `skills/execute/tests/room-stop.test.mjs:632` uses a 150 ms race as a negative check, which passes without
    proving anything when the producer is slow.
- **The fix pattern** (writing-lean-tests rule 4): wait on the event with a liveness bound, and assert order, not
  elapsed seconds.
- **History:** 1 failed and 9 cancelled of 100 macOS full-suite jobs in the last 25 runs. The PR check: 75 of 75 green.

## 4. Structure

**What exists:**

- The Fast tier (`--fast`, selected through `tests/fast-tier.map`).
- The Slow tier (13 suites on 5 `SLOW` lines, left out by `THREAD_SKIP_SLOW=1`), held by check (j) to
  `tests/ci-seconds.tsv`.
- A per-file seconds report (`== node seconds per file`, and each suite's line).
- The CI shards (`tests/lib/shard.py`).

The project already runs the current tools the practice note names: node:test's `run()` with explicit concurrency,
and a concurrent shell harness the note says "loses little by staying". There is no Python test file. Switching
runners buys nothing.

**What is missing:**

- **The Mac's verify tier is the PR check's tier.** The required GitHub check runs the same `--fast` minus SLOW
  selection on ubuntu in 3 shards, and master's full suite runs on both OSes. Nothing merges without the PR check, so
  the Mac verify duplicates a gate that already exists. A narrower Mac tier is the largest structural lever (Ranked
  row 2). It is a policy change to ADR 0073 d1, and how much the Mac may leave to CI is Lachy's call.
- **`tests/ci-seconds.tsv` holds shell rows only.** Check (j) itself holds any collected test, node included, to a row
  it finds (`check_slow` in `tests/lib/fast-tier.py`). With no node rows, six node files at or over 180 macOS CI
  seconds sit in the Fast tier unseen.
- **The weights are stale,** which skews the shard balance, the liveness bounds and any costing of a selection.
- **The verify's line records no selection.** A `suite-ended` line cannot say whether a slow verify was a wide
  selection or a loaded Mac.

## 5. Parallelism

**The blockers, in order:**

1. **Shared backstop directories.** `tests/run.sh:210` exports one `THREAD_NOTE_LOCK_DIR` to every suite, and it
   takes priority over HOME (`reconcile-rollout.py:3191-3199`). That directory holds fixed-name, Mac-wide state:
   `standing-spend.lock`, `trickle.lock` and `trickle-claims.json`, `origin-lane.lock`, `trigger.lock`. 38 note locks
   appeared there mid-run, and the leg, land and primary-refresh suites set no dir of their own. The coupling is
   latent today, but it must go before any rise in workers. The fix is per-suite backstop dirs in `spawn()`
   (`run.sh:248-278`), which also covers the backstops at `:172` (events), `:175` (transcripts), `:182` (verify
   slots), `:185` (chain copies) and `:213` (note writers).
2. **The cap ignores other runs.** `suite_cap` (`tests/lib/test-jobs.sh`) counts only this run's jobs, while the verify
   slot admits two runs. So 2 × 4 suites shared 12 cores: 7 `top` samples showed 0.6 to 4.4 % idle and 40 to 45 % sys.
3. **The phase barrier** (the `wait` at `run.sh:472`) costs about 15 s on a full run, measured from this run's tail.
   It can go only as one shared pool of slots, never node's 4 beside shell's 4.
4. **Order-dependent tests** in `skills/execute/tests/integrate.test.mjs:429-430,767` (read at `:482`, `:907`,
   `:1463`), which block concurrency within that file. No fixed ports, no kill-by-name, no `process.env` writes, and
   no file is collected twice.

**Makespan by workers.** An LPT model from this run's per-file seconds. It assumes durations do not stretch with
more workers, so it is a floor.

| Workers | Shell | Node | With the barrier | One pool |
|--:|--:|--:|--:|--:|
| 4 | 1,356 | 368 | 1,724 | 1,723 |
| 6 | 904 | 245 | 1,149 | 1,149 |
| 8 | 680 | 184 | 864 | 862 |
| 12 | 578 | 143 | 721 | 578 |

**The worker count.** Keep 4 per run while two runs share the Mac, because 8 suites already saturate it. Allow 8
when the run is alone. On 11-09, going from 4 to 8 measured 213 s saved on an idle Mac.

Parallelism cannot bring the integration tier under 300 s on a shared Mac. A FULL selection without the Slow tier
models at 1,136 s at 4 workers. Only fewer launches and a narrower reach get there.

## Ranked changes, with the minutes each saves per run

The rows are not in order of minutes saved, and the row number is no rank: it is a name that Phase 64's tasks cite.
Row 1 comes first because it is the most certain (measured per launch, tests only). By minutes saved, largest first:

- The integration verify: row 2 (~5.6), row 1 (~1.2), row 6 (0 to ~1), then rows 5, 7 and 9 (~0.1 or less). Rows 3
  and 4 depend on the run: up to half a wide verify when alone, and up to one long suite on a narrow selection.
- The full suite: row 3 (~3.6, only when alone), row 1 (~1.5), row 4 (~0.5), then rows 7 and 9 (~0.2 each).

The baselines:

- The full suite: 1,770 s this run, with load 14 to 31 and a second verify alongside. The week's median was
  1,238.5 s.
- The integration tier: a median of 706 s, observed, or 645 modelled.

| # | Change | Full suite | Integration verify | Basis |
|--:|---|--:|--:|---|
| 1 | Pass the warmed bytecode cache (`PYTHONPYCACHEPREFIX`) through every node env builder that spawns python | ~1.5 min (node phase 389 → ~300 s) | ~1.2 min at the median, ~1.5 when reflect is selected | Measured per launch (0.85 → 0.17 s, twice); the totals are modelled. On CI, about 20 to 25 min of summed shard time (estimate) |
| 2 | Narrow the Mac's verify (Checkpoint and Integration): a smoke list per HUB instead of its whole reach, walkers only when a file is added or deleted, reflect only on reflect changes, a reach budget near 240 s. The PR check, master's full suite and the completion verifier keep the full reach. | 0 | ~5.6 min at the median (645 → 310 s); ~6 min with row 1 (→ ~283 s) | Modelled over 74 commits: § 1's 70 and the four before them (#464 to #467), which leave the replay's wide median where it was. Row 1 adds only ~27 s here, not its ~1.5 min when reflect is selected, because a narrowed verify runs reflect only on reflect changes (21 of the 70). The ~27 s is p64-8's selector replayed over the 70 with the node weights from before and after p64-1 (253 → 226 s). Needs an ADR amending 0073 d1 and Lachy's ruling on how much the Mac may leave to CI. |
| 3 | A machine-aware worker cap, 8 alone and 4 when another run holds a slot, after per-suite backstop dirs | ~3.6 min when alone, 0 when shared | up to ~half a wide verify when alone | Measured 4 → 8 on 11-09 (213 s); the backstop dirs are a prerequisite (§ 5 blocker 1) |
| 4 | One pool of slots, longest-first by measured seconds (drop the phase barrier; spawn shell suites by weight, not `ls -S`) | ~0.5 min | up to one long suite on a narrow selection | Modelled from this run's tail (15 s barrier, ~15 to 20 s from primary-refresh starting 6th) |
| 5 | Fix an over-wide map reach: move `inert-paths.test.mjs:895`, the one test that reads SKILL.md, to its own file. `run_record.py`'s HUB glob `tests/reflect*.test.mjs` stays: all 16 files it matches run `run_record.py`, directly or through `reflect.py`, `tune.py` or `grades.py`, so there is nothing to narrow | 0 | ~0.1 min averaged (~0.3 on the 27 of 70 commits where only a SKILL.md edit selects `inert-paths`) | Modelled: the fit's 0.086 × the file's 191.7 CI s |
| 6 | Regenerate `tests/shard-weights.tsv` and `tests/ci-seconds.tsv`, and give `ci-seconds.tsv` node rows, so check (j) asks a `SLOW` line of a node file at or over 180 CI s | CI shard balance and liveness bounds | 0 to ~1 min, depending on what row 1 leaves over 180 s | Not measured; buys accurate weights. It costs coverage: a `SLOW` suite leaves the PR check and the Mac's verify unless the diff edits it. `tests/reflect-weekly.test.mjs` holds the window pin that `CLAUDE.md`'s review rule names, so it stays in the Fast tier (a `RETURNED` line, or the pin in its own fast file) |
| 7 | Trim fixed waits and unused fixtures: C24's `--timeout` 10 to 5 and its 12 s wait to 7 together (the wait must outlast the timeout, or C24 proves nothing), the 12 fixed sleeps, ~200 unused `git init`s in reconcile `scen`, lead-integrate `fx` from a template, git-env-canary scenes from a template | ~0.2 min (45 to 60 suite-s / 4: 5 + 8 + 5 to 6 + 20 to 30 + 8 to 12) | under 0.1 min (most are in SLOW suites) | Agents' estimates, per file:line. § 2's lock timeouts and `base` rebuilds are not in this row |
| 8 | Thin entry stubs for `reconcile-rollout.py` and `lead-integrate.py`, so their bodies load cached (a main script never is) | unmeasured | unmeasured | The main-script compile is all a stub can save: about 115 ms a launch for `reconcile-rollout.py` and 17 for `lead-integrate.py`. The launch count is unmeasured. Measure first. |
| 9 | Consolidate: the 47 one-block span cases into in-process reader calls; inert-paths' three per-kind tables onto one repo | ~0.2 min | ~0.1 min | Buys slower growth more than minutes; plausible only |

Rows 8 and 9 are not filed: row 8 needs its launches counted first, and row 9 saves too little to schedule ahead of the
rest. The mutation controls (1,354 contract cases, about 155 CI s) are a question about the contract method, not a
speed fix, and are left for a reshuffle to raise.

## Proposed phase

Filed as **Phase 64: the Mac's verify fits its budget** (`Work/Phases/thread-skill-p64-the-macs-verify-fits-its-budget.md`),
each task marked a Speed fix citing its row above.

1. **p64-1 · Node tests keep the warmed bytecode cache** (row 1). Every node env builder that spawns python passes
   `PYTHONPYCACHEPREFIX` through. **Verify:** a new test fails if a builder drops it; the reflect files green under
   `bash tests/run.sh --only tests/reflect-weekly-watch.test.mjs tests/reflect-weekly.test.mjs tests/reflect-ledger.test.mjs`.
2. **p64-2 · The SKILL.md reach narrowed to the one test that reads it** (row 5). **Verify:**
   `python3 tests/lib/fast-tier.py select --paths skills/execute/SKILL.md` no longer prints `tests/inert-paths.test.mjs`,
   while it does print the new file; `python3 tests/lib/fast-tier.py check` exits 0.
3. **p64-3 · Each suite gets its own backstop directories** (row 3's prerequisite). **Verify:** a test-jobs case shows
   two concurrent suites see different `THREAD_NOTE_LOCK_DIR`, `THREAD_EVENTS_DIR` and `THREAD_CHAIN_COPY_DIR`.
4. **p64-4 · The worker cap counts the Mac's other runs** (row 3). The cap must read the real slot pool, and whether
   this run holds a slot, near the top of `run.sh`: by `suite_cap` (`:230`) the script has pointed
   `THREAD_VERIFY_SLOTS_DIR` at scratch (`:182`) and unset `VERIFY_SLOT_HELD` (`:192`), so a cap that reads the pool
   there always finds it empty. **Verify:** test-jobs cases: cap 8 with no other slot held, 4 with one held,
   `THREAD_TEST_JOBS` still overriding both.
5. **p64-5 · One pool, longest first** (row 4). **Verify:** a test shows the spawn order follows
   `tests/shard-weights.tsv`, and node files share the shell's slots; F15 in `tests/fast-tier.test.sh` (`:900-902`)
   passes unchanged. F15 asserts that every shell block prints before `== node tests (`, so node's output must be
   buffered and printed after the last shell block.
6. **p64-6 · Fresh weights, and the Slow tier reads node files** (row 6). It changes the two files' rows and not
   `fast-tier.py`, whose check (j) reads a node row already. **Verify:** `python3 tests/lib/fast-tier.py check` exits 0
   on the regenerated files; `tests/ci-seconds.tsv` holds a row for every node file CI timed; and a fast-tier case pins
   that a node row at 180 s with no SLOW line fails check (j), which is already true.
7. **p64-7 · Fixed waits and unused fixtures trimmed** (row 7). **Verify:** the touched suites green under
   `bash tests/run.sh --only …`, and each named site changed.
8. **p64-8 · The Mac's verify reaches what a diff needs, CI keeps the rest** (row 2). Conversation-gated: an ADR
   amending 0073 d1, and Lachy's ruling on how much the Mac may leave to the PR check, come before any build.
   **Verify:** the selector replay over the last 70 master commits gives a median predicted cost at or under 300 s,
   and every HUB line has a smoke line whose entries exist (`fast-tier.py check`).

**The order, and what must not run together:**

- p64-1 first: it is tests-only and the most certain.
- p64-3, then p64-4, then p64-5, one after another: all three change `tests/run.sh` or `tests/lib/test-jobs.sh`, which
  is the gate every rollout runs through, so they land while no rollout is merging.
- p64-2 waits for p64-1: both edit `tests/inert-paths.test.mjs`.
- p64-2 and p64-6 both edit `tests/fast-tier.map`, which is FULL, so each runs the full suite at both Checkpoints.
  They never run together.
- p64-6 waits for p64-1, so that the weights it records can be the cache-fixed ones. That wait only guarantees p64-1 has
  merged. The node rows come from the three newest green full-suite macOS runs, so p64-6 must also wait until three
  such runs postdate p64-1's merge.
- p64-8 waits for p64-2 and p64-6 (same map), for p64-5 (it edits `tests/run.sh` too, so it never runs beside p64-3,
  p64-4 or p64-5) and for Lachy's ruling.
- p64-7 is the phase's Speed fix release, so it waits for p64-1 to p64-6. Landing first, it would let the hold go while
  they are still open. p64-8 waits on a ruling, so it holds nothing.

## Method and caveats

- **The timed run:** `bash tests/run.sh` in a verify slot (`verify-slot.py run`), wrapped in `/usr/bin/time -p`, at
  `3de1607`, 15:03 to 15:33 on 2026-12-07. Another rollout's `make test-fast` shared the Mac for most of the shell
  phase, so the seconds run high and the shares and ranking are the finding.
- **The tree check:** red from another session's writes. The run was not repeated, because the writes were doc files
  no test reads, and every suite had already reported green.
- **The harness:** a home-made runner, so `timing_harness.py` (unittest only) did not apply. `report_timings.py` reads
  any JUnit XML, node's included, but `run.sh` writes none (its node runner is pinned to the spec reporter) and no
  separate node run was made for one. Per-test node timings could have been collected, and were not. The tables come
  from run.sh's own per-suite and per-node-file seconds. They hold no per-test times, waits or spawns: the agents read
  those from the code, traced single files under a PATH shim, and profiled one launch.
- **Not measured, modelled:**
  - the totals for row 1;
  - every saving for row 2 (the fit and the replay);
  - row 3 (from 11-09's measurement, not today's);
  - row 6;
  - row 8.
- **The verify fit:** 55 tasks matched to their commits by hand.
- **The raw data,** kept in `~/.local/share/suite-audit/thread-skill-2026-12-07/`:
  - `run.log`, the full output;
  - `tables.md` and `tables-ci.md`;
  - `ci-jobs.txt`;
  - the run lists, the tree at start, and the load before and after.
- **Not checked:**
  - why the macOS daemons (mds_stores, notifyd, cfprefsd) took 1.5 to 2 cores in one sample;
  - the launch count behind row 8;
  - whether row 1's saving holds on ubuntu CI as on the Mac.
