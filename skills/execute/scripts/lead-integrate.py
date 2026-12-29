#!/usr/bin/env python3
"""lead-integrate.py — the lead's side of Integration (ADR 0030 decision 3, p12-9; execute SKILL.md § 4.5).

The lead runs a clean Integration itself and launches the engine's mode-'integrate' call only for trouble.
Every git step, every timing rule and every marker rendering the lead needs lives here, so the skill's prose
only routes on a verdict. Prints JSON (verify prints one line); never merges a PR (merge-task.sh does) and
never force-pushes.

Subcommands:

  prepare --repo R --slug S --note N [--tasks-dir T]
      Decide how one approved task integrates, and print each next command whole (`commands`, below), so the lead types
      no flag (p70-5, ADR 0085 d7's amendment): prepare reads the verify values and the default branch itself (below), and
      an older snapshot's --default, --verifier or --bootstrap is a flag it does not take (p77-2). Refuses (exit 1, nothing
      fetched or merged) a note with no
      `integrating:`: every route into execute § 4.5 step 3 runs mark-integrating first, so a skipped stamp
      stops here (p26-1). Then the holder check (p54-15): while an earlier verify or merge-task --mac of the slug still
      runs (_live_holders: with <stem> = <repo>/.claude/integration/<slug>, <stem>.pid names a live pid whose
      `ps -ww -o command=` runs lead-integrate.py with `--out <stem>`, or <stem>.merge-task.pid one that runs
      merge-task.sh with `--mac <stem>.mac.json`, each a whole argument; a dead pid, one reused by any other command
      (another task's or another repo's verify or merge-task included), a missing or unparsable file is no holder),
      route `wait` with `an earlier verify (pid P) / merge-task (pid Q) of [[S]] still runs: wait for its
      notification`: nothing fetched, merged or written, the prepare record kept. The verify values (p70-5), read once the
      old record is gone and before any fetch (_verify_values): the rollout note the task's `rollout:`
      names beside N gives the verifier and env_bootstrap (reconcile's command reader), its
      verify_timeout (and so the slot wait, max(60, 7200 - 600 - it)) and its named_rerun:, and each refusal is exit 2
      (`no rollout note for [[S]] …`, `[[<rollout>]]: <the reader's words>`, `[[<rollout>]] has no verifier: (execute
      § 3)`, each ending `; nothing fetched or merged`, no record left). In order: fetch
      origin with --prune (retried once; failing twice is exit 8); origin's default branch through
      default-branch.sh (_origin_default: an origin that does not answer is exit 8, a broken install exit 2), so every
      record from here on names it; H = origin/<branch> (absent: route `set-aside`, reason `origin/<branch> does not
      exist — the PR branch is gone`); the anchor A = the engine's ANCHOR_RECIPE (pinned copy) with
      WT=<repo> (a `stale-ref X` is deleted with `update-ref -d <ref> X`, guarded by X, and the recipe
      re-run: `staleRefDeleted`); TB = merge-base(A, origin/<default>); the record = the note's
      `## Integration log` LAST line when it is `integrated` with a full head and base; case (i) is H == A,
      case (ii) is record.head == H, case (iii) (p54-15) is a pushed lead merge never verified green: H ≠ A, no case
      (ii), and the Mac verdict (<slug>.mac.json, `mac` below) reads pending or stopped for S and head H, with a 40-hex
      base origin/<default> still contains (`mac` {head, base, state} is printed); anything else routes `trouble []`. When the task tree exists it aborts a
      merge left in progress and stashes tracked leftovers (`stashed: integration leftovers <head>`, never
      discarded). When B = origin/<default> equals TB (case i) or record.base (case ii) the route is
      `merge` (no merge commit, no verifier, no tree needed: merge H onto that base), whatever the tree's
      state; case (iii) never routes `merge` or `skip`. Otherwise a missing tree, a tree off its branch or one ahead of
      origin routes `trouble []` (case (iii) too), else it fast-forwards the tree only, to origin's H. In case (iii)
      with B equal to its verdict's base nothing is merged: M is H (a re-verify of the pushed M). Else it merges B into
      the branch (`git merge --no-ff --no-edit -m "Merge origin/<default> into <branch> (Integration)"`, the
      engine's message): a conflict records `conflictFiles`, aborts and routes `trouble ["conflict"]`; any
      other failure aborts and routes `trouble []`. Success routes `verify` with `mergeCommit` M (unpushed, except case
      (iii) with B its base: H, already on origin), `sharedFiles` (task files over B...H that main changed over TB..B,
      or record.base..B in case ii; case iii reads TB..B too, never its verdict's base..B: that merge never read green,
      so main's TB..base was never judged) and `trouble` ["shared-file"] when there is one, else []. Case (iii)'s Inert
      check is off (`inert.why` `case (iii): the lead merge was never verified green, so no green run stands`). The
      Inert-path skip (ADR 0045, p29-3): with
      no shared file, one inert check runs there, all of it inside one `try/except
      Exception`: the lazy load of skills/_shared/scripts/inert-paths.py (never at module top, so a broken
      inert-paths.py cannot break push, undo or verify), the repo's `inert_paths` (rollout-settings.py resolve()),
      the path test on TB..B (record.base..B in case ii) and, only when every changed path is inert prose, the
      Inert proof of the matched globs on M's tree with the verifier and bootstrap as steps and places --repo and
      the task tree (inert-paths.py's header holds every rule). Held: route `skip` (mergeCommit M, trouble [],
      the green run stands: push M and merge, no verifier) and a `verify-skipped` Run-record line. Failed: route
      `verify` as today and an `inert-proof-failed` line with the readers. Any exception: no skip, `inert.why`
      `inert check error: <Type>: <msg>` (at most 200 characters), route `verify` exactly as today, exit 0, one
      stderr WARN line and no traceback, and an `inert-proof-failed` line with `error` and `readers: []`
      (best-effort, through reconcile-rollout.py's _event, which never raises). `inert` is always printed:
      {skip, why, globs, changed (at most 200), changedTotal, nonInert (at most 20), readers (at most 20)}; with
      no repo table, an empty list or a refused rollouts.toml (a land.sh timeout included) it gives
      no skip and a `why`. Always prints default (origin's, which `call` reads from the record; null on wait), branch,
      worktreePath, startedAt (a stamp taken at entry: log-integration's --started), prHead, anchor, taskBase, mainSha,
      case, route, trouble, reason, commands (below), landed (one {prUrl, title,
      files, taskPath} per first-parent commit in TB..B whose subject ends ` (#N)` or starts
      `Merge pull request #N `), unlisted (one {sha, subject, files} per other first-parent commit in
      TB..B: pushed without a PR, skipped from landed, which it never empties) and note ("" or why: when
      origin is not a github.com remote and the task's pr: is not a PR URL, landed is [] and that reason
      comes first, then `<n> commit(s) in <TB>..<B> name no PR …` naming each unlisted commit).
      commands (_commands, p70-5): each next command of the route whole, every value shell-quoted (shlex) and every path
      absolute (this script, reconcile-rollout.py and merge-task.sh beside it, R as given, N absolute), which the lead
      runs as printed and never rebuilds: {logIntegration, verify, mac: {pending, green, red,
      stoppedPushRefused, stoppedNoslot, stoppedBaseMoved, stoppedCanary, stoppedNoVerdict, stoppedMergeTask}, push,
      undo, call: {trouble, red, pushRefused, sharedGreen}, mergeTask}, each null where the route has none. logIntegration is `python3 <reconcile-rollout.py> log-integration
      --tasks S --tasks-dir <N's dir> --started <startedAt> --anchor <anchor> --head H --base X`, (H, X) = (prHead,
      taskBase) on merge (i) and (M, mainSha) on verify and skip; null on merge (ii). verify (the verify route only, case
      (iii) included) is _verify_command: `python3 <this> verify --tree <worktreePath> --out <R>/.claude/integration/S
      --timeout <verify_timeout> --slot-wait <slot wait> --rollout <the rollout note> --slug S [--bootstrap B] --verifier V
      --diff-base <mainSha> [--named-rerun <named_rerun>]` (no --slots: verify reads verify_slots itself, p34-1).
      mac.* (verify) is `mac --repo R --slug S --head M --state <s>`, each
      stopped one with the --why of its stop (push-refused, noslot, base-moved, git-env-canary for a verify-arm or
      verify-check trip, no-verdict for the check's exit 4, merge-task for merge-task's 4, 2, 70 or 5), so no stop is
      written without its cause; push (verify, skip) `push --repo R --slug S --head M`;
      undo (verify, skip) `undo --repo R --slug S --merge M --to <prHead>`, null when M is prHead; call.trouble (trouble),
      call.red, call.pushRefused and, with a shared file only, call.sharedGreen (verify), call.pushRefused (skip), each
      `call --repo R --slug S --note N` with its --after; mergeTask `<merge-task.sh> R <pr> <head> <base>`: merge (i)
      (prHead, taskBase), merge (ii) (prHead, record.base), skip (M, mainSha), and verify with no shared file `--mac
      <R>/.claude/integration/S.mac.json` (M, mainSha), null with one; <pr> the note's pr: as a PR URL where one builds.
      The wait and set-aside routes carry every command null.
      Exit 2 is usage, the Engine snapshot guard, or the environment (git, the repo, origin/<default>, the task note:
      execute's Lane hold). A failure that threatens only this task (ADR 0048, p29-7: ANCHOR_RECIPE gave no anchor, a
      merge in progress its tree cannot abort, tracked changes it cannot stash, a stale anchor ref it cannot delete or
      that stays stale, no merge-base of the anchor) routes `set-aside` with its text as `reason`, exit 0.
      The prepare record (p47-11): once its note is read and stamped, prepare removes <repo>/.claude/integration/
      <slug>.prepare.json (a failed removal is exit 2), and writes its printed JSON there (tmp + rename) on every
      exit 0, so a prepare that ends on exit 2 or 8 leaves no record; a failed write is one stderr WARN and never
      changes the verdict (`call` then finds no record: its exit 2).

  mac --repo R --slug S --head SHA --state pending|green|red|stopped [--why TEXT]     (prepare prints each as commands.mac)
      The Mac verdict (p54-15, ADR 0084 Decided for you 1): the lead's verdict on its Integration verify of one lead
      merge M, which merge-task.sh --mac waits on before it merges that pair. <repo>/.claude/integration/<slug>.mac.json
      = {v: 1, slug, head, base, state, why, at}, written by tmp + rename. `pending` reads prepare's record (route
      verify, mergeCommit == --head), so base is its mainSha and the lead types no base; a fresh pending replaces any
      file. green, red and stopped need a file whose state is pending and whose head (and slug) is --head; anything
      else exits 1 (`mac: refused: the verdict for <head> reads <state>`), so a late green never overwrites a stopped,
      and an earlier attempt's never lands on a later head's file. `why` is --why's one line; green or red with no --why
      reads the verify's own <repo>/.claude/integration/<slug>.rc as `rc <value>` (`rc absent` with none, p70-5), so the
      lead types no rc. Prints the verdict written. Exit 2 (`lead-integrate
      mac: …`): usage and the environment: no record, an unreadable one or another slug's, a route other than verify,
      mergeCommit ≠ --head, an unwritable directory.

  call --repo R --slug S --note N [--row FILE|-] [--after shared-green|red|push-refused]
  call --revise --repo R --slug S --note N
  call --own --repo R --slug S --note N
      A Workflow launch's whole args, which the lead passes verbatim and never assembles (ADR 0085 d7, execute § 4.5
      steps 3, 1.2 and 1.3): it builds, retypes, trims and adds to none of it, but for the three lines `mark-started` prints
      after an own call's stamps (below). R is read in the one spelling prepare records
      it in (Path(expanduser(R)): a trailing / or a /./ goes), and every path printed is built from that string, so the
      engine's worktreeDir(repoPath, S) is the printed tree.
      The integrate form (p47-11, step 3) prints {args, bindRun, source, rungSource, rowRefused, prUrlError, budgetError}:
      bindRun (p83-2) is the launch's whole bind-run command, its runId the only blank (reconcile's _bind_command), null
      when args is; args is the launch args (below), mode 'integrate' and integration. integration comes from the
      prepare record: headSha = its anchor, taskBase, mainSha, landed, branch, worktreePath (worktree_dir(R, S); a
      record whose tree is another directory by realpath is exit 2, a mere spelling difference is not), and prepared =
      {anchor, taskBase}, the pair
      the engine's args check holds headSha and taskBase to (a retyped sha is refused before dispatch). trouble: the
      trouble route's own with no --after; the verify route's `--after shared-green` (["shared-file"] and leadMerge
      {mergeCommit: M, headSha: M, baseSha: mainSha, verified: true}, M its merge commit, a shared file required, and the
      Mac verdict green for M, else exit 2: `--after shared-green needs the Mac verdict green for M`), `--after red`
      (["red"], plus "shared-file" when it had one) or `--after push-refused` ([]), the skip route's `--after
      push-refused`. prUrl, reviewHistory, reviewRoundsUsed and rung are `inputs --row`'s integrate record; readyAt the
      note's `ready:` (absent with none); startedAt a fresh stamp.
      The --revise form (a seeded revise, step 1.2; it reads no prepare record, and --row or --after with it is usage)
      prints {args, prUrlError, budgetError}: args is the launch args with touched (the rollout's `touched:`, omitted
      when empty), unreachablePaths (rollout-settings.py resolve()'s `unreachable_paths` for the Project root, omitted
      when []), task.arms (the note's `arms:` when it parses), task.unreachable (true only when the note stamps
      `unreachable: true`, never false or null) and task.resume = {stage: revise, prUrl, branch (inputs'), worktreePath
      (worktree_dir(R, S)), reviewHistory (inputs' history), reviewRoundsUsed (its last round)}; no mode, and no plan
      (p47-17): the seeded reviser reads the note's `## Approved plan` itself, as the integrator does, through the
      args' task.taskPath. The note must read `resumeAt: revise` with a history the engine's historyError takes.
      The --own form (p83-3; a task's own call, a start's or a restart's, step 1.3; it reads no prepare record, and --revise,
      --row or --after with it is usage) prints {args, budgetError}: args is the launch args with touched,
      unreachablePaths, task.arms and task.unreachable as --revise reads them, and gatePricer (gated_inputs.py's path)
      when task.planGate is true and the task's standing approval is on, as reconcile's `gate-pricer` reads it; a limit
      that will not resolve is one stderr WARN and no key, never a refusal. It takes `scope: read-only`, whose
      maxIterations is 1 when neither note stamps max_iterations. It never checks resumeAt: the caller's routing chose
      the own call. The lead adds only `mark-started`'s `progress:`, `arms` and `unreachable` lines, printed after this
      ran: a first start's arms are drawn there. A § 3.7 signed-gate resume copies task.approvedGates from it.
      The launch args, every form, are read from disk only (_launch_args): rolloutSlug (the rollout note beside N that its
      `rollout:` names), repoPath (R, which must be that note's `Project root:` by realpath), defaultBranch (the prepare
      record's `default`, else default-branch.sh asked of origin, always so for --revise and --own; omitted when `main`), verifier
      (the rollout's `verifier:`, through reconcile's command reader), date (today), knownBaselineFailures (the rollout's
      `## Known baseline failures` with HTML comments removed: every non-blank line, one leading `- ` stripped, a `none`
      line skipped; omitted when none is left), envBootstrap (the rollout's `env_bootstrap:`, the same reader; omitted
      when empty), ladder (ladder.py's engine_view(), the object its CLI prints), verifySlot ({script: verify-slot.py beside
      reconcile-rollout.py, slots: the machine's verify_slots}, verify-timeout's own), securityCheck (reconcile's
      _security_check of the rollout, present only when it is on) and task: slug, taskPath, scope, planGate (execute
      § 3.5: `plan_approval` on the task, then the rollout, else scope-gated), maxIterations, maxReviewRounds and
      maxPlanRounds (each the first level that carries it, task then rollout, else rollout-settings.py's resolved value),
      ignoreGate (true only when stamped), rung when the note's `rung:` is a rung name, else the legacy model (task, then
      rollout) and effort (task) when stamped, and approvedGates (the note's `## Approved gates` bullets, the
      annotation stripped, when it has the section). Never progress; gatePricer on --own alone.
      args is null beside a non-empty prUrlError (the note's pr: gives no PR URL the engine takes) or budgetError
      (`invalid round budget: <key> on [[S]] must be an integer >= 1, got '<raw>'`: a task-level max_iterations,
      max_review_rounds or max_plan_rounds stamp that is not an integer >= 1, an empty one included, read from N alone
      before any read of the rollout note or the rollout settings; the integrate form's prepare-record exit 2s, and
      --revise's resumeAt and history ones, come first): the lead launches nothing and writes its own set-aside
      (execute § 4.5).
      Exit 2 (`lead-integrate call: …`, nothing printed, nothing launched). The integrate form's: no record, an
      unreadable one or another slug's, a route that launches no integrate call (merge, set-aside), an --after the route
      does not take, a record sha that is not 40-hex, a record tree that is another directory. --revise's: a note not at
      resumeAt revise, a history the engine refuses. --revise's and --own's: a refused unreachable_paths read. Every form's: an R that is not
      absolute after expanduser, a --note that is not the slug's or is unreadable, `scope: read-only` (but --own), no rollout note,
      an R that is not its Project root, no `verifier:` or a `verifier:` or `env_bootstrap:` the command reader refuses,
      a rollout-level round-budget stamp that is not an integer >= 1, refused rollout settings, a refused ladder file,
      no verify-slot.py, a refused `security_checks:`, a default branch origin does not answer. The integrate form runs
      on the task that holds the lane, so execute's *lead-integrate's exit 2* routes its exit 2 to the Lane hold (ADR
      0048: the lane's own command stops merging, never the whole rollout); --revise's and --own's is § 7's halt, but `task note
      unreadable:`, that task's alone.

  verify --tree T --out O --timeout S [--bootstrap CMD] --verifier CMD [--repo R --detach-at SHA]
         [[--slots N] --slot-wait W] [--outcome] [--rollout NOTE [--slug SLUG]] [--diff-base REV [--named-rerun CMD]]
         [--alone-rerun CMD]
      Run the env bootstrap, then the verifier, each `bash -c` in its own session (process group) in T,
      appending to O.log, under one deadline of S seconds. The exit code goes to O.rc, written LAST (tmp +
      rename); O.rc and O.log are removed first, so a missing O.rc means the run did not finish (red). Right after that
      removal verify writes O.pid (its own pid: prepare's holder check reads <slug>.pid) and removes it as it ends, on
      every path but a SIGKILL, while the file still holds its pid (p54-15). A
      failed bootstrap gives its rc and `env_bootstrap failed; verifier not run`. At the deadline the group
      gets SIGTERM, 10 s, then SIGKILL: rc 124. TERM/INT/HUP to verify itself kill the group the same way:
      rc 128+n. They are held while a step starts, so one landing before its group is recorded still kills it,
      and each step starts with the caller's signal mask. --detach-at adds T as a detached worktree of R at SHA
      (refusing an existing path), locks it with `pid <this process's pid>` so the daily sweep's reaper leaves
      it alone, and removes it (`worktree remove --force --force`) whatever the verdict: the RACE re-verify. Only the verifier's rc is a verdict: a green bootstrap sets none, so a verifier step that never
      starts leaves no O.rc (red), never the bootstrap's 0.
      --slots N --slot-wait W (a lone --slots is exit 2 with no rc file; a lone --slot-wait W takes N from rollouts.toml
      `verify_slots`, p34-1: verify-slot.py's configured_slots(), read inside verify's handlers, so a stop there is rc
      128+n, and on any failure the built-in 2 with `verify: WARN <why>; using the built-in 2 verify slots` in the log)
      first waits, up to W seconds, for one of the machine's N verify slots (verify-slot.py, p23-4), as an Integration
      waiter (the priority: agents' runs wait while it does), logging `verify: waiting for one of N verify slots (…)`
      and then `== verify slot k of N after Ns`. Only then does the S-second deadline start: the slot wait never
      counts against it. Each step then runs under verify-slot.py's guard, which shares the slot's lock and ends
      the step's group when verify dies by any means, before the slot frees: so even a SIGKILL of verify, which
      leaves no rc (red), still ends the step. No slot within W: O.rc reads `noslot`, the log says `verify: no
      verify slot within Ws (held: …); verifier not run`, the exit is 75 and the race tree is still removed. An
      unusable slots dir logs a WARN and runs the steps unslotted, still under the guard, with no heat watch.
      The Heat hold (verify-slot.py contract 7, estate ADR 0009 d5): at heavy or worse no slot is free (`verify:
      waiting (heat: <name>)`); at trapping or sleeping a step that holds a slot (the bootstrap or the verifier) is
      stopped through its guard, logged `verify: heat stop (<name>) during the <step>: stopped its process group, no
      verdict; back in line`, its slot released, and verify goes back in line to rerun every step from the beginning,
      each pass under a fresh S-second deadline and from a clean result. Every slot wait, heat hold and heat-stopped
      run counts against W (the first pass always tries once, a re-queue only while W remains), so verify still ends
      within W + S plus one kill grace. When W runs out on a heat hold or after a heat stop: O.rc reads `heat`, the log
      says `verify: no verdict: the Mac was too hot (heat: <name>) within Ws; verifier not run to a verdict (rc
      heat)`, the exit is 76: no verdict, never red. The log keeps every attempt. The Capacity stop (verify-slot.py
      contract 7, p36-10: a fresh capacity.json's `signals.stop_suites` true) takes the same path, its label in place
      of the heat's: `verify: waiting (memory: critical)`, `verify: capacity stop (memory: critical) during the <step>:
      …; back in line`, and `verify: no verdict: the Capacity stopped suites (memory: critical) within Ws; …`, still
      O.rc `heat` (exit 76) and a suite ended `heat`. After a Capacity stop the re-queue also waits while memory is at
      warning or worse (the restart hold, p39-7: `verify: waiting (memory: warning, after a capacity stop)`), its
      Integration waiter file dropped meanwhile so a fresh suite never waits behind it, and registered again once the
      hold clears; when W runs out on that hold the no-verdict line names that label (`verify: no verdict: the Capacity
      stopped suites (memory: warning, after a capacity stop) within Ws; …`), still O.rc `heat` and exit 76.
      --outcome (reconcile-rollout.py completion-verify --run's, which runs verify as its child while it holds
      the attempt's lock, ADR 0052) changes one thing and nothing else. Its result is O.outcome.json, in
      place of O.rc, which it never writes: removed first, then written at the start ({v, id, sha, ended:
      "running"}) and again at the end ({v, id, sha, ended, rc, step, signal}: ended done | deadline | bootstrap
      | signal | noslot | heat; step the step a deadline ended in), each by tmp + rename, so a reader classifies a run
      by its fields, never by log text, and one that still reads `running` never finished.
      --diff-base REV (the lead's Integration verify, `<mainSha>`, and the RACE re-verify, `<merge>^1`: the task's diff
      is `git diff --name-only REV HEAD` in T) turns on the Flake check (ADR 0050, p29-9), in this same invocation, on
      the same tree and sha, holding the same verify slot. It runs only after the verifier step itself returned
      non-zero (never after a deadline, a bootstrap failure or a signal): the first run's failing ids
      (rr._failing_ids, its `== verifier:` section only) are placed by rr.flake_verdict; no id (`unnamed`), the
      parser's cap reached (`too-many`), an id in no test file (`unplaced`), an unreadable diff (`diff`) or an id whose
      file the diff changes (`touched`) is red at once, as is a red with no --named-rerun (`no-named-rerun`).
      Otherwise --named-rerun CMD (verify-timeout's namedRerun, holding `{tests}` exactly once, replaced by the ids,
      each shlex-quoted) runs as `== named re-run: …` / `== named re-run rc N`, then, green, the verifier once more as
      `== confirming run: …` / `== confirming run rc N`, each under the slot's guard with its own deadline: --timeout
      from its start, capped at verify's own start + the harness bound (7200 s, THREAD_VERIFY_HARNESS_S shrinks it
      in tests) - 600 s; less than a second left is red (`no-time`), nothing run. A red named re-run (`named-red`) or
      confirming run (`confirm-red`) keeps its rc; a deadline is rc 124 (`timeout`); a green confirming run makes the
      rc 0, each first-run id a Flake. O.rc is that final verdict. O.flake.json (removed first, tmp + rename, written
      just before O.rc) records it whenever --diff-base was given and the verifier step started (never on noslot):
      {v: 1, sha (T's HEAD, or --detach-at), diffBase, verdict: green | flake | red, why: "" | unnamed | unplaced |
      too-many | touched | diff | no-named-rerun | named-red | confirm-red | timeout | no-time | signal, failing (the
      first run's ids), touched, flakes, timeout: {run: first | named | confirm, seconds} | null}; a signal mid-run
      leaves it red, why `signal`. reconcile-rollout.py record-verify reads it. The verify base (p34-3, ADR 0062): with
      --diff-base every step, env_bootstrap, verifier, named re-run and confirming run on every Heat-hold pass, runs with
      THREAD_VERIFY_BASE=<REV resolved to its 40-hex sha in T>, so a project's fast tier whose reach reads it as its base
      reaches the task's diff even after origin/<default> moved (at the RACE merge-task has refreshed it to hold the
      merge; origin/<default> never moves for this). Without --diff-base (the completion verify, --outcome, included) the
      variable is removed from the steps' env whatever the caller's; a REV that does not resolve leaves it unset and logs
      `verify: WARN --diff-base REV does not resolve in the tree; THREAD_VERIFY_BASE not set`, the verdict unchanged. A
      project that never reads it runs byte-identically. --diff-base with --outcome, and a
      --named-rerun with no --diff-base or without exactly one `{tests}`, are exit 2 with no rc file. A heat stop (the
      Heat hold, above) in the named re-run or the confirming run is no verdict, as in the first run: the pass goes back
      in line and the next reruns every step, the Flake check included, from a clean result and a fresh record; the
      ids are always the last pass's first run's. With --rollout, a Flake ends its suite green, and a deadline in
      either run ends it timeout (step verifier).
      --alone-rerun CMD (schedule's baseline capture, baseline-capture.py; ADR 0050's 2026-12-03 amendment, p59-3)
      turns on the alone check, in this same invocation, on the same tree, slot and step env. CMD holds `{tests}`
      exactly once, or is the empty string (no command declared: the check reads and records, and re-runs nothing).
      It never changes O.rc, the verify's verdict or its exit: it writes O.alone.json (removed first, tmp + rename,
      just before O.rc), {v: 1, sha, why, suites: [{label, tests}], files: [{file, rc, ran, tests}], unplaced:
      [labels]}, and the capture decides. The record starts unfinished: `why: "signal"` when the verifier step starts
      (so a stop mid-check, or a kill between two re-runs, never reads as green); the verifier's rc 0 makes it `green`,
      its deadline `first-timeout`. The check runs only after the verifier step itself returned non-zero. It reads
      that step's own output by the byte offsets verify took around it (the log's size right after its `== verifier:`
      line and again when the step returned), never by finding markers in text, so a suite that echoes a verify log
      moves nothing: rr.section_ids and rr.failing_suites on those lines, then rr.alone_plan. A plan that re-runs
      nothing ends the check with one `verify: alone check: …` line: `named` (the red names a test id), `killed` (an
      rc of 128 or more, or below 0), `none` (no failure list at the output's tail), `unplaced` (a failed label is no test file),
      `too-many` (more than rr.ALONE_FILES_MAX files) or `no-named-rerun` (the empty CMD). Otherwise every placed
      file is listed `rc: null, ran: false`, then each runs in order as `== alone re-run: <CMD, the file
      shlex-quoted>` / `== alone re-run rc N` under the first run's slot, guard and step env and its own deadline (the
      Flake check's: --timeout from its start, inside the harness bound). Green alone is rc 0 AND the harness's own
      `<file>: ok (<N>s)` line in that re-run's own bytes (rr.alone_ran); rc 0 without it is `not-run`. The first file
      red again ends the check (`red-again`, later files left `rc: null`); no harness time left is `no-time`; a
      deadline writes `verify: alone re-run of <file> timed out after <s>s; killed its process group`, then `== alone
      re-run rc timeout` (the section is always closed), `rc: "timeout"`, why `timeout`. Only when every file ran,
      exited 0 and printed its ok line is why `""` (rr.alone_green is its one reader). A heat stop in a re-run is no
      verdict, as in the first run: the pass goes back in line, the record resets and every step reruns. Refused
      (exit 2, no rc file): with --diff-base, with --outcome, or a non-empty CMD without exactly one `{tests}`.
      --rollout NOTE [--slug SLUG] (p29-10, ADR 0051; --slug only with --rollout, else exit 2) records the suite in
      the rollout's Run record (the note's stem; the tasks dir is its parent): by completion with --outcome, race with
      --detach-at, else integration (with SLUG as its task; a completion suite has none), runner lead. suite-started
      (reconcile-rollout.py suite_started: the tree's sha, dirty and diff, the load, the Mac-wide running count, the
      slot's wait) is written after the slot and before the deadline starts; a stop signal while it is written, the
      vault walk for the count included, takes the signal path as before (128+n, the verifier never started).
      suite-ended is written in the finally, after O.rc or O.outcome.json, with signals ignored there: green (the
      verifier's rc 0), timeout (--timeout and the step), unrun (the env_bootstrap failed), stopped (a signal: no
      vault scan, no log read), else red, with `failing` read from the log on red or timeout. No slot in time writes
      only suite-ended noslot with its wait, and a Heat hold that outlasts the wait only suite-ended heat with its
      wait; a heat stop ends its pass's suite heat (no verdict, no rc, its step), written once its slot is released
      with stops held, and the re-queued pass is a suite of its own. A SIGKILL leaves a started line with no ended
      line. Recording never changes verify's files, output or exit. Without --rollout nothing is recorded.

  base-moved --repo R --pr N --base SHA --main SHA --default B [--refusal N] [--tasks-dir T]
      Why main moved (p29-10, ADR 0051): merge-task.sh calls it at each newly counted exit-3 refusal (its
      record_base_moved; never on "this base was already counted"). It finds the task note whose `pr:` names N
      (_pr_index over the owner/repo of R's origin; none, or one naming no rollout: nothing written), fetches origin's
      B (FETCH_TIMEOUT), reads the first-parent commits base..main and classifies each, oldest first, at most 20
      (_mover: a rollout's merge, source record or note, or a peer's push), then the Inert path test over base..main
      (inert-paths.py's path_test with the repo's `inert_paths`, rollout-settings.py): inertOnly is true when the
      globs are non-empty, paths changed and none is non-Inert, else false, and null beside an `error` when the fetch,
      main's read, the settings or the test fail. It records one base-moved line in the task's rollout record and
      prints one JSON line ({written, why, rollout, task, the fields}). Exit 0 always; 2 on usage. Not guarded:
      merge-task.sh ran engine-snapshot.py guard-pr first.

  ci-headroom --repo R --pr N --head SHA [--merge SHA] [--tasks-dir T] [--gh-bin GH]
      CI headroom (ADR 0073 d5): merge-task.sh calls it on every merged exit path (its land_and_finish), after the
      merge is verified. With origin no github.com remote it stops there (nothing read, no vault walk); else it finds
      the task note whose `pr:` names N, as base-moved does (none, or one naming no rollout: nothing read or written,
      no gh call), then reads each required check once, bounded, never a live poll: `gh pr checks N --required` (the
      plain table, so any gh reads it: its link column names each Actions job's run and job id), then `gh run view
      <run> --json jobs,workflowName` once per run holding a job not yet recorded (at most CI_MAX_RUNS; fields gh
      2.43.1 serves, so any gh reads them), each call cut at CI_GH_TIMEOUT seconds. A job whose run was not read (gh
      failed or timed out, its JSON did not parse, or its run is past CI_MAX_RUNS) writes no line and is named in
      `why`, so a re-run on the already-merged path fills it. Per required Actions job of a read run, one ci-headroom
      line in the task's rollout record: the job's name (its first CI_JOB_MAX characters, the form a re-run
      compares), its seconds (completedAt - startedAt; null when either is missing), its conclusion, and its time
      limit, read from the workflow file the run ran (the run's workflowName, or a file path, matched under
      .github/workflows/ at --head, else --merge, through git, no network): the job whose `name:` (a `${{ }}`
      expression matches any text, a name that is only expressions matches nothing, and a name with none may carry
      GitHub's ` (<matrix values>)` suffix) or, with no name, whose key matches the check's name; its
      `timeout-minutes` (limitSource workflow), GitHub's 360 when it declares none (default), or null when no file, job
      or plain number matched (unread). A roll-up check (shards, below, in that same file) stands for the jobs it needs
      (p54-11): when one of them maps to no job of the run, its seconds and limit are null (unread) and its conclusion
      its own; else the slowest by seconds of those jobs and the required job itself (an untimed one counts below any
      timed one, the first wins a tie): the required job itself keeps the line above, and a needed job gives its own
      seconds, conclusion and limit (its own workflow job's) and `shard`, its name cut to CI_JOB_MAX. The slowest by
      seconds is not always the job nearest its limit. `job` stays the check's name. A check that is no Actions
      job (no `/actions/runs/<run>/job/<job>` link) writes none. A job already recorded for this task and PR (a re-run
      taking the already-merged path) is never written twice. Prints one JSON line ({written, why, rollout, task,
      jobs}); exit 0 always (2 on usage). Recording never changes merge-task's exit.

  check-red --repo R --pr N --head SHA [--tasks-dir T] [--gh-bin GH]
      The escape count's evidence (p64-8, ADR 0088 d6): merge-task.sh calls it on its genuine-red path, just before its
      exit 1. As ci-headroom, it stops with origin no github.com remote, and finds the task note whose `pr:` names N
      (none, or one naming no rollout: nothing read or written), through the opening the two share (_required_checks).
      It reads `gh pr checks N --required` once (the plain table: a row whose state is `fail` and whose link names an
      Actions job). A red check that is a roll-up at --head (shards' shape, in any workflow file there: it runs no
      tests, so its own log names no suite) is read through the jobs it needs, as ci-headroom reads one (_check_jobs):
      its run once, `gh run view <run> --json jobs,workflowName` (at most CI_MAX_RUNS runs), and it stands for the
      jobs it needs whose conclusion is not success or skipped (the shards that failed, were cut or were cancelled).
      Any other red check stands for itself, and so does a roll-up whose run was not read, whose needed jobs are not
      all proven (_stands_for), or none of whose needed jobs failed. Then the logs of the first CHECK_RED_MAX_JOBS of
      those jobs (each job once, in the table's order), each through `gh api repos/<o>/<r>/actions/jobs/<id>/logs` into
      an anonymous temp file kept through reconcile's _log_tail (MASTER_LOG_MAX_BYTES) and named through _job_suites,
      as the master-runs reading names a red job's suites; an unread log gives `<job> (log unreadable: HTTP n)`, and a
      job past the cap `<job> (log not read)`. Each gh call is cut at CI_GH_TIMEOUT seconds. One check-red line (the
      module docstring's check-red: repo, pr, sha --head, failing, runs: the red checks' runs) in the task's rollout
      record; no red Actions row writes none. Prints one JSON line ({written, why, rollout, task, failing}); exit 0
      always (2 on usage).

  shards --repo R --head SHA (--check NAME... | --jobs FILE --job-id ID... [--whole])
      A required check read through the jobs it stands for (p54-11, ADR 0084 Decided for you 12; merge-task.sh's
      reader). A roll-up check is a required check whose workflow job, in a file under .github/workflows/ at --head
      (through git, no network; _workflows), has the aggregator shape: a readable, non-empty `needs:` and a job-level
      `if:` holding `always()` or `!cancelled()` (_rollup; a name that is only expressions matches nothing, and two
      such jobs of one name are ambiguous, so neither is one). It stands for its needs closure in that file (transitive,
      cycle-guarded, never itself), each closure job mapped to the run's jobs whose names it matches, never the
      roll-up's own job; a closure job no run job matches, or a `needs:` that cannot be read, proves nothing.
      --check prints, one per line, each NAME that is a roll-up check in some file at --head; exit 0 always, even when
      it prints nothing (an unreadable head, a failed read). --jobs reads FILE, a `gh run view --json
      jobs,workflowName` object (the file picked by its workflowName, the file's `name:` or path; any file without
      one), and per --job-id: its job not a roll-up check (or absent) stands for itself; a roll-up whose closure is not
      proven stops it (exit 1); one whose mapped jobs all concluded success or skipped stands for itself (the red is its
      own); otherwise it stands for its mapped jobs, is reduced, and one stderr line names them (`shards: <check> (job
      <id>) stands for: <job> (<conclusion>), …`, capped at 8 plus `+N more`). Prints {"jobs": [...]}: the union, in
      run order, of what each id stands for; with --whole the run's jobs minus each reduced roll-up's own job (every
      other job stays, so the red path classifies as much as before). Exit 0 when an id was reduced; 3 when none was
      (no roll-up, each falling back to itself, or --head unreadable: the caller reads as before); 1 when FILE is
      unreadable or no jobs object, or a roll-up is not proven (fail-closed); 2 on usage.

  revert --repo R --slug S --merge M --note N --rollout RN [--tasks-dir T] [--gh-bin GH]
      The RACE revert (ADR 0046; execute § 4.5 *The RACE revert*): a RACE whose re-verify stayed red after the Flake
      check is reverted on main through a revert PR that merges only through merge-task. It never merges, never
      force-pushes and never writes the vault; the lead appends its Race-log lines and runs merge-task. It reads what it
      needs itself (p70-5), as prepare does, and takes no --default, --verifier or --bootstrap (p77-2): RN's `verifier:`
      and `env_bootstrap:` (reconcile's command reader) feed the Inert check, failing safe (a refused one: inert.why
      `rollout note's <key> refused (<why>): the verifier runs`, <key> the one refused, verifier or env_bootstrap; none:
      `no verifier: in [[RN]]: the verifier runs`; restores false either way); origin's default branch, B below, is asked
      after step 3's fetch (_origin_default: exit 8 when origin does not answer). In order:
      1. the target guard (exit 1, before any fetch, gh call or push): N's stem is S, its `rollout:` names RN, it reads
         `review` with a `pr:` and `integrating:`, the latest merge-task `RACE: PR #<n> merged as <oid>` line naming
         [[S]] whose PR number is N's `pr:` names M (a RACE line for another PR is skipped), a `revert started: <M>`
         line names [[S]] and no `revert did not land:` line does (a `reverted on main:` line never refuses);
      2. GitHub: `gh pr view <n> --json state,mergeCommit` must read MERGED as M (a 404 or 422: exit 1; any other
         failure: 8);
      3. `git fetch --quiet origin`, retried once (two failures: 8); M not an ancestor of origin/B: exit 1;
      4. landed already: `gh pr list --head thread-revert/<S>-<M12> --state merged`, a PR whose mergeCommit is on
         origin/B routes `reverted` (a failed read: 8);
      5. the tree <R>/.claude/worktrees/revert-<S>, detached at origin/B and locked (a stale one removed first);
         `git revert --no-commit [-m 1] M`: a conflict routes `conflict` (conflictFiles, aborted), an empty index
         routes `noop` (M's change already gone from B), with `openPr` the open PR on the branch;
      6. the branch (ls-remote): absent, a commit `Revert "<M's subject>"` whose body says `This reverts commit <M>.`
         and the RACE sentence; present, its commits in origin/B..origin/<branch> must hold one saying `This reverts
         commit <M>` (else exit 1), and origin/B is merged into it (a conflict routes `conflict`);
      7. a plain push (`HEAD:refs/heads/<branch>`, never --force or a `+`; a server error retried as push's is, inside
         push's PUSH_BUDGET_S, 100 s from the first try), read back through ls-remote (refused: 8),
         skipped when the branch holds the head already; then the open PR on the branch, or `gh pr create
         --body-file` (its body says `This reverts commit <M>` too): route `pr`;
      8. the tree is removed in a `finally`, after `restores` is read.
      Prints {route: pr | reverted | noop | conflict, pr, url, head, base, revertCommit, branch, merge, conflictFiles,
      openPr, restores, restoresBy, restoredTo, landedAfter, inert, raceLog: {opened, reverted}, tail}. `restores`
      reads x (the head for `pr`, the landed commit for `reverted`, origin/B for `noop`): `git diff --quiet M^1 x`
      holds (restoresBy `tree`), else, with a verifier read, prepare's own Inert check (_inert: ADR 0045's path test on
      M^1..x and the Inert proof re-run on x, its Run-record line with base M^1 and main and head x) skips (restoresBy
      `inert`); anything else is false (restoresBy null, inert.why the reason: no inert_paths, refused settings, a
      failed proof, an inert check error or no verifier read). restoredTo is M^1; landedAfter is `rev-list --count
      --first-parent M..y`, y origin/B (pr, noop) or x^1 (reverted). raceLog is what the `## Race log` already holds
      (`revert opened:`, `reverted on main:`), so the lead never appends either twice. `tail` (reverted and noop only):
      {line: `- <stamp> [[S]] reverted on main: <x> (revert PR #R of PR #n's merge <M12>; <main back at <P12>'s tree |
      … but for Inert paths (<k> path(s): <first 3>) | main not re-verified: <k> commit(s) landed after <M12>>)[; stale
      revert PR #R2 (<url>) is still open and must not merge: close it]; set aside for Lachy` (noop: `(no revert needed:
      PR #n's merge <M12>'s change is already gone from <B>; …)`), reason: the set-aside reason (`RACE: the re-verify
      was red after the Flake check; its merge <M12> is reverted on main by <x12>`, plus `; main not re-verified: …`
      and the stale-PR clause), unverified: not restores}; the lead copies both verbatim.

  push --repo R --slug S --head M
      A plain push of the task tree's M to origin/<branch> (never forced); the ls-remote read-back must
      equal M. A push that fails on a server error (a 5xx, a connection reset, a timeout) is tried again after
      2, 5 and 15 s (PUSH_BACKOFF, p39-1); a genuine rejection (non-fast-forward, a protected branch) fails at
      once, and so does any other failure (a missing repository, an unresolved host). Both are read from git's own
      words, with the refspec, the branch, the tree and the remote's URL taken out, so no slug decides them. A retry
      starts only while PUSH_BUDGET_S (100 s, from the first try) holds the time spent, its wait and a try as long as
      the longest so far, so push ends inside the Bash tool's default 120 s and always prints its line. Prints
      {pushed, branch, retries}. Exit 1 when refused, the reason git's whole stderr on one line (its `hint:` lines
      dropped), after the retries spent and, when it stopped them, the budget.

  undo --repo R --slug S --merge M --to H
      Drop the lead's unpushed merge: only when the tree is on its branch at M, M^1 == H and origin's
      branch is not M. Stashes tracked leftovers, then `git reset --keep H`. Exit 1 otherwise.

  inputs --note N [--max-review-rounds K] [--repo R] [--row FILE|-] [--now T]
      What the lead needs to (re-)enter a set-aside or restarted task: status, scope, pr, prUrl and
      prUrlError (below), readyAt, rung (the
      note's rung record: {startRung: "", rung: <the note's `rung:` when it is a rung name, else "">,
      climbs: []}, so a note with no `rung:`, or only stale legacy stamps, gives the neutral record),
      branch (and worktreePath with --repo);
      the source run (the newer, by its
      `### Run N (<stamp>)` heading, of the latest `## Blocker diagnosis` and `## Review-blocked feedback`
      runs; a tie goes to review-blocked) parsed through a parseIntegrationMarker port (markerStage,
      markerReason, history, lastRound); reviewRoundsUsed = max(1, the note's, lastRound);
      lastIntegration (the log's last line, as fields); resumeAt — `revise` (a revise marker or a
      review-blocked run, and the last line `rejected`), `integration` (the source run starts
      `integration:`, or gate-pending with the last line `set-aside`), else `own`; and autoRevise —
      blocked, the source is the Blocker run, stage revise, markerReason empty, the last line `rejected`,
      a non-empty history and lastRound < K (false without --max-review-rounds).
      integrate (p17-1) is the integrate call's {prUrl, reviewHistory, reviewRoundsUsed, rung} (execute § 4.5
      step 3 passes those four verbatim) plus source, rungSource, rowRefused and prUrlError. --row names the approving
      row's result JSON (a file, or - for stdin: an envelope {rolloutSlug, tasks}, whose one entry for this
      slug is taken, or a bare row). The row is used (source "row") only when it is this note's, `review`,
      its prUrl a PR URL naming the note's pr:, its reviewHistory passing the engine's historyError and its
      reviewRoundsUsed an integer >= 1, >= the history's last round and >= the note's review_rounds_used;
      its rung record when it passes rungRecordError, else the note's (rungSource "note", rowRefused says
      why). Otherwise, and with no --row, the note's: pr, history, reviewRoundsUsed and rung (source "note");
      rowRefused is the one-line reason, or "" with no --row. An unreadable --row is refused, never exit 2.
      prUrl is the note's pr: as a PR URL the engine takes, for the two launches that pass it (step 1.2's
      seeded revise, and the integrate record's when no row is accepted): a bare `#N` (or `N`) is built on
      --repo's GitHub origin (owner/repo), and a trailing / is dropped. prUrlError (top level, and the
      integrate record's when it falls back to the note) is "" when prUrl is one, else why not and the fix
      (no pr:, another form, a bare number with no --repo or no GitHub origin): the lead launches nothing on
      it (a call it launched would fail the engine's args check, an Args refusal: execute § 4.5).
      Then the automatic retry's verdict (p16-4, ADR 0033; auto_retry_verdict, its rules in order), which every
      caller gets and `reconcile-rollout.py auto-retry` re-runs before it writes: autoRetry, autoRetryWhy (the
      first rule that refused, "" on true), autoRetryError (an `auto_retries`, `max_review_rounds`, `max_iterations`
      or `max_plan_rounds` stamp that is not a valid integer: H12, a (c) item, never a halt (ADR 0048), kept under a
      `## Needs you` question or a recorded answer; else null), autoRetryClass (agent | infra | quota, for a note set
      aside at its run or at Integration; else null; quota covers an allowance block too, p46-3: the engine's
      ALLOWANCE_DIAGNOSIS, a Fable dispatch whose Opus rerun died, cools down as a quota block and spends no budget), autoRetryBudget ({autoRetries, maxReviewRounds, overtimeRuns}, each
      {value, source}, resolved task -> rollout -> rollouts.toml -> built-in by reconcile-rollout.py
      _retry_budget; null until it resolves), autoRetriesUsed and quotaRetriesUsed (the note's counters, 0 when
      absent, null when malformed), fingerprint (the latest block's run sha), autoRetryRaise (lastRound + 1 when
      a retry re-enters a revise with no round left) and autoRetryAfter (a quota or infra block's cool-down
      end); then humanFix (ADR 0035: null, or {act, detail, handBack, label, raise}, the one fixed act that moves
      a block only a person may move, act one of HUMAN_FIX_ACTS; execute § 6.5 (c), status's Needs-you block and
      repair § 2 print it and never re-derive it) and answerRecorded (reconcile-rollout.py _answer_recorded, read
      for every note: the live `## Repair input` answer to the current block, {stamp, kind, form, line}, or
      null; an answered block is never retried), settingsBlock (ADR 0080), then overtime (an Overtime run past the
      spent budget: {used, budget, raise, label}, p39-14, ADR 0070) and takeOut (the lead's `defer --take-out`: {cause,
      why, overtimeUsed, overtimeBudget, fingerprint, failures, label}), each null unless auto_retry_verdict sets it.
      The rollout note (<note dir>/<rollout>.md) is read and the
      budget resolved only for a note set aside at its run or at Integration, so every other read stays cheap; a
      resolver failure is in the JSON and the exit stays 0.
      --max-review-rounds K that differs from the resolved max_review_rounds means no retry (an overlay: humanFix
      ignores it, and with no answer recorded every other key is as before). --now is the time a cool-down is
      read against (default: now).

  plan --note N
      The note's approved plan as reconcile wrote it, read-only: {slug, plan}, where plan is the note's
      `## Approved plan` quote unquoted (reconcile-rollout.py approved_plan), or "" when the note has none (its
      last own call was not plan-gated, or it predates p14-2). No launch passes it since p47-17: the seeded
      reviser (execute § 4.5 step 1.2) and the integrator (step 3, p27-1) read the section from the note. Kept
      out of `inputs`, which every status and repair read prints.

  set-aside --note N (--kind integration|revise-stopped|own | --repo R --merge-task F)     (--kind: the reason on stdin)
      Exactly one mode: --kind with the reason on stdin (every lead-written set-aside but merge-task's), or --repo and
      --merge-task (p55-3, ADR 0085 d8: execute § 4.5 step 4's merge-task set-aside, rows 1, 2, 4, 8 and the signal
      row), where the lead types neither the code nor the reason. --merge-task reads the code from
      R/.claude/merge-task.status (absent: `missing`) and cuts the reason from F, merge-task's own output (stdout and
      stderr together: the file the harness names for its background launch, or Codex's
      <R>/.claude/integration/<slug>.merge-task.out), with reconcile-rollout.py's own constants (_merge_task_reason):
      failed:1 its cause from the last `ERROR:` line (rr.ERROR_LINE_RE) to the end, kind integration with
      `merge-task exit 1, GitHub-side: ` when rr._merge_task_infra_stop, else kind own with `merge-task: `;
      failed:2 the last `ERROR: merge-task args:` line, kind own, `merge-task: <it>`; failed:4 the text after the
      last `set-aside reason: `, kind integration; failed:8 `merge-task exit 8 three times: <the last non-blank
      line>`, kind integration; failed:143, 130, 129 or missing `merge-task signalled twice (<code>): <the last "last
      wait:" line, else the last non-blank line that is no shell kill notice>`, kind integration. Each mistake of the
      lead's typing is `lead-integrate set-aside: lead error: <why>` on stderr, exit 2, nothing on stdout (execute
      § 4.5 *Lead error*, signature S4): F unreadable, an R that is not the rollout's Project root (`call`'s check), a
      code the table sets nothing aside on (ok, 3, 5, 6, 7, 11, 12, failed:abort, failed:git-env:*), an output that
      lacks its code's marker. Both modes, or neither, is argparse's usage error.
      The lead's own set-aside row, for `reconcile-rollout.py reconcile --result -`: {rolloutSlug,
      tasks:[{slug, taskPath, scope, status: blocked, prUrl, blockerDiagnosis, reviewHistory, leadSetAside}]},
      with no `integration` key (so no Integration-log line) and no rung (so reconcile keeps the note's
      `rung:`). leadSetAside is the --kind; the engine never reads it, and reconcile classifies the Run
      record's set-aside by it (p15-2).
      blockerDiagnosis is the
      engine's own rendering: integrationMarker('set-aside', reason, history) for `integration` (it strips
      one leading `integration:`, so merge-task's exit-4 text passes through unchanged, and escapes a reason
      that would read as one of the engine's two named markers, `integration: conflict unresolved in …` or
      `integration: verifier red: …`, as `integration: set aside: <reason>`: the lead never writes either, and
      prepare's own conflict routes to `trouble ["conflict"]`, never a set-aside),
      integrationMarker('revise-stopped', …) for `revise-stopped`, and stageDiagnosis's `own run: `
      escape for `own`; the history is `inputs`' history.

  stamp
      Now, in reconcile's `_stamp` form (an older snapshot's log-integration --started; prepare now prints startedAt and
      the whole log-integration command, and `call` stamps the integrate call's startedAt).

A flag a verb does not take (p70-5): main() reads the call with parse_known_args and refuses what is left over before the
engine guard and any git call: `lead-integrate <verb>: usage: unrecognized arguments: <x>`, exit 2, followed by `; run
instead: <the call without them>` only when reconcile-rollout.py's _run_instead finds that safe.

Exit codes: 0 a verdict (or verify finished; its own exit is the rc; shards --jobs: an id reduced), 1 refused (push,
undo, prepare without integrating:, revert's guard, mac's refused end of a verdict; shards --jobs: an unreadable FILE or a roll-up not proven), 3 no id
reduced (shards --jobs), 2 usage or environment, or set-aside --merge-task's `lead error:` (p55-3, a Lead error the lead
redoes) (an exit 2 from _load_note reads `task note unreadable: …`, p29-7;
execute § 4.5 *lead-integrate's exit 2* routes each exit 2 by verb and site), or the Engine snapshot guard (ADR 0043:
prepare, set-aside, revert and call (both forms: it prints paths built from this root, verifySlot.script and
securityCheck.script) first ask
engine-snapshot.py's guard_task() for the rollout the note's `rollout:` names, loaded from this tree, before any git
call; a rollout stamped with another usable snapshot than this plugin root, or a live one whose snapshot is
unusable, prints its `engine-snapshot: ` line and nothing else: re-run from the root it names; inputs, plan, verify,
mac, push, undo, base-moved, ci-headroom, check-red, shards and stamp are exempt), 8 retryable (prepare's fetch failed twice; revert's fetch, push, gh read
or PR create), 75 verify got no verify slot in time (O.rc `noslot`),
76 verify's Heat hold outlasted the slot wait (O.rc `heat`). Stdlib only; `Note` and `_stamp` come from
reconcile-rollout.py (importlib), and every git and child process runs with git's repo-local variables
(`git rev-parse --local-env-vars`) scrubbed. The engine copies (ANCHOR_RECIPE, the branch and tree names,
the merge message, integrationMarker, parseIntegrationMarker, stageDiagnosis's escape, and inputs --row's
historyError, rungRecordError, PR_URL and STAGES) are pinned against task.workflow.js by
tests/lead-integrate.test.sh.
"""

import argparse
import importlib.util
import json
import os
import re
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timedelta
from pathlib import Path

sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location("reconcile_rollout", Path(__file__).resolve().parent / "reconcile-rollout.py")
rr = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rr)
# The machine-wide verify slots and their guard (p23-4): `verify --slots N --slot-wait W`.
_vs_spec = importlib.util.spec_from_file_location("verify_slot", Path(__file__).resolve().parent / "verify-slot.py")
VS = importlib.util.module_from_spec(_vs_spec)
_vs_spec.loader.exec_module(VS)
# The process-group stop the background jobs share (skills/_shared/scripts/background_job.py's kill_group, p39-6).
_bj_py = Path(__file__).resolve().parent.parent.parent / "_shared" / "scripts" / "background_job.py"
_bj_spec = importlib.util.spec_from_file_location("thread_background_job", _bj_py)
BJ = importlib.util.module_from_spec(_bj_spec)
_bj_spec.loader.exec_module(BJ)

# ---- engine copies (task.workflow.js; pinned by tests/lead-integrate.test.sh) --------------------------

ANCHOR_RECIPE = ('X=$(git -C "$WT" rev-parse -q --verify "refs/integration-anchor/$BR" 2>/dev/null); '
                 'if [ -n "$X" ]; then if git -C "$WT" merge-base --is-ancestor "$X" "$H"; then echo "anchor $X"; '
                 'else echo "stale-ref $X"; fi; '
                 'else M=$(git -C "$WT" rev-list --first-parent --merges "$D..$H" | tail -n 1); '
                 'if [ -n "$M" ]; then echo "anchor $(git -C "$WT" rev-parse "$M^1")"; '
                 'else echo "anchor $(git -C "$WT" rev-parse "$H")"; fi; fi')
INTEGRATION_PREFIX = "integration: "
REVISE_MARKER = "revise: rejected at Integration re-review — revise on the branch, then re-integrate"
OWN_RUN_PREFIX = "own run: "

# JavaScript's `\s` (and String.prototype.trim's set), so the ports split and trim exactly as the engine.
JS_WS = rr._JS_WS
JS_S = "[\\t\\n\\v\\f\\r \\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000\\ufeff]"
JS_DOT = "[^\\n\\r\\u2028\\u2029]"
# The engine's PR_URL: `https://`, then JavaScript's `\S+` (no JS whitespace), `/pull/` and ASCII digits, whole.
ENGINE_PR_URL_RE = re.compile("https://[^" + JS_S[1:] + "+/pull/[0-9]+")
RUNG_STAGES = ("plan", "implement", "review")  # the engine's STAGES


def js_trim(s):
    return str(s).strip(JS_WS)


def short_alias(slug):
    """The engine's shortAlias: drop a leading `<project>-` segment."""
    i = slug.find("-")
    return slug if i == -1 else slug[i + 1:]


def branch_of(slug):
    return f"audit-fix/{short_alias(slug)}"


def worktree_dir(repo, slug):
    """The engine's worktreeDir."""
    return f"{repo}/.claude/worktrees/{slug}"


def merge_message(default, branch):
    """integrationMergeStep's merge message."""
    return f"Merge origin/{default} into {branch} (Integration)"


def flatten_line(s):
    return js_trim(re.sub(JS_S + "*\n" + JS_S + "*", " ", "" if s is None else str(s)))


def marker_history(history):
    out = []
    for r in history or []:
        fb = [f for f in (flatten_line(x) for x in (r.get("feedback") or [])) if f]
        if not fb:
            continue
        head = f"Round {r['round']}{' (Integration)' if r.get('stage') == 'integration' else ''} rejection:\n"
        out.append(head + "\n".join("- " + f for f in fb))
    return "\n\n".join(out)


def integration_marker(kind, reason, history):
    """The engine's integrationMarker: 'rejected', 'revise-stopped' or 'set-aside'."""
    h = marker_history(history)
    tail = "\n\n" + h if h else ""
    if kind == "rejected":
        return REVISE_MARKER + tail
    if kind == "revise-stopped":
        return REVISE_MARKER + "\nrevise stopped: " + flatten_line(reason) + tail
    body = flatten_line(re.sub("^" + JS_S + "*integration:" + JS_S + "*", "", str(reason or ""), flags=re.I))
    # The engine's escape (p27-4): a reason that would read as a named marker (rr.integration_block) is `set aside: `.
    if rr.integration_block(INTEGRATION_PREFIX + body):
        body = "set aside: " + body
    return INTEGRATION_PREFIX + body + tail


def parse_integration_marker(text):
    """The engine's parseIntegrationMarker: {stage: revise|integrate|own, reason, history}."""
    s = "" if text is None else str(text)
    lines = s.split("\n")
    at = next((i for i, l in enumerate(lines) if js_trim(l)), -1)
    first = "" if at == -1 else js_trim(lines[at])
    low = first.lower()
    stage = ("revise" if low.startswith(REVISE_MARKER.split(" — ")[0].lower())
             else "integrate" if low.startswith("integration:") else "own")
    reason = js_trim(s)
    if stage == "integrate":
        reason = re.sub("^integration:" + JS_S + "*", "", first, flags=re.I)
    if stage == "revise":
        stopped = next((l for l in lines if re.match("^revise stopped:", js_trim(l), re.I)), None)
        reason = re.sub("^revise stopped:" + JS_S + "*", "", js_trim(stopped), flags=re.I) if stopped is not None else ""
    history, cur = [], None
    for raw in lines[max(at, 0):]:
        l = js_trim(raw)
        m = re.fullmatch(r"Round ([0-9]+)( \(Integration\))?(?: rejection)?:", l, re.I)
        if m:
            cur = {"round": int(m.group(1)), "feedback": []}
            if m.group(2):
                cur["stage"] = "integration"
            history.append(cur)
            continue
        b = re.fullmatch("- (" + JS_DOT + "+)", l)
        if b and cur is not None:
            cur["feedback"].append(js_trim(b.group(1)))
            continue
        cur = None
    return {"stage": stage, "reason": reason, "history": [r for r in history if r["feedback"]]}


def own_run_diagnosis(d):
    """stageDiagnosis's escape for a task's own run: a diagnosis that would parse as a marker gets `own run: `."""
    return OWN_RUN_PREFIX + d if d and parse_integration_marker(d)["stage"] != "own" else d


def history_error(h, allow_empty):
    """The engine's historyError: '' for a review history it accepts, else why. An integer is a JSON integer
    (`type(x) is int`: never a bool, and a float such as 1.0 is refused, where the engine reads JSON 1.0 as 1)."""
    if not isinstance(h, list):
        return "must be an array"
    if not allow_empty and not h:
        return "must be non-empty"
    prev = 0
    for r in h:
        if not isinstance(r, dict):
            return "entries must be { round, feedback, stage? } objects"
        n = r.get("round")
        if not (type(n) is int and n >= 1):
            return "round must be an integer >= 1"
        if n <= prev:
            return "rounds must be strictly ascending"
        fb = r.get("feedback")
        if not isinstance(fb, list) or any(not isinstance(f, str) for f in fb):
            return f"round {n}: feedback must be an array of strings"
        if "stage" in r and r["stage"] != "integration":
            return f"round {n}: stage must be 'integration' when present"
        prev = n
    if not allow_empty and not any(js_trim(f) for r in h for f in r["feedback"]):
        return "must carry at least one round with feedback"
    return ""


def rung_record_error(g):
    """The engine's rungRecordError for the current shape only, { startRung, rung, climbs } (rung names or '',
    climbs [{ stage, from, to }]): '' or why. A pre-3.0.0 tier record, which the engine reads as neutral, is
    refused here, so a row carrying one falls back to the note's record."""
    name = lambda v: v == "" or rr.is_rung_name(v)  # noqa: E731
    climbs = g.get("climbs") if isinstance(g, dict) else None
    if (not isinstance(g, dict) or sorted(g) != ["climbs", "rung", "startRung"] or not name(g["startRung"])
            or not name(g["rung"]) or not isinstance(climbs, list)
            or any(not isinstance(c, dict) or sorted(c) != ["from", "stage", "to"] or c["stage"] not in RUNG_STAGES
                   or not rr.is_rung_name(c["from"]) or not rr.is_rung_name(c["to"]) for c in climbs)):
        return (f"must be {{ startRung, rung, climbs }} (rung names or '', climbs [{{ stage: {'|'.join(RUNG_STAGES)}, "
                f"from, to }}]), got {json.dumps(g)}")
    return ""


# ---- plumbing ------------------------------------------------------------------------------------------

class Refused(Exception):
    """Exit 1: the verb refused (push, undo, prepare)."""


class EnvError(Exception):
    """Exit 2: usage or environment."""


class TaskScoped(Exception):
    """A prepare failure that threatens only this task (ADR 0048, p29-7): its anchor, its worktree or its anchor ref.
    cmd_prepare routes it `set-aside` with its text, exit 0, so the lead sets the task aside and the lane runs on."""


class Retryable(Exception):
    """Exit 8: nothing decided; retry after a backoff."""


class LeadError(Exception):
    """Exit 2 with `lead-integrate <verb>: lead error: <why>` on stderr and nothing on stdout: a mistake of the lead's
    own typing (p55-3, ADR 0085 d8; execute § 4.5 *Lead error*, signature S4), which the lead redoes as the step writes
    it. Raised only by set-aside --merge-task."""


def _scrubbed_env():
    env = dict(os.environ)
    try:
        names = subprocess.run(["git", "rev-parse", "--local-env-vars"], capture_output=True, text=True,
                               env=env).stdout.split()
    except OSError:
        names = []
    for n in names:
        env.pop(n, None)
    return env


ENV = _scrubbed_env()
# verify's diff base, named to every step it runs (p34-3, ADR 0062): set to --diff-base resolved to its sha, removed from
# the steps' env otherwise. Only the steps' env: git calls here run with ENV as it is.
VERIFY_BASE_ENV = "THREAD_VERIFY_BASE"


def git(cwd, *argv):
    try:
        return subprocess.run(["git", "-C", str(cwd), *argv], capture_output=True, text=True, env=ENV)
    except OSError as e:
        raise EnvError(f"git not runnable: {e}")


def out_of(p):
    return p.stdout.strip()


def _said_lines(text):
    return [s for s in (ln.strip() for ln in (text or "").splitlines()) if s and not s.startswith("hint:")]


def why(p):
    """A failed step's reason on one line: its whole stderr (or stdout), each non-blank line joined by ` | `, so a push's
    `[rejected]` or `HTTP 502` line is not lost behind git's closing `error: failed to push` (p39-1). git's `hint:` lines
    are advice, not the reason, and are dropped; every `error:`, `fatal:`, `remote:` and `[rejected]` line stays."""
    return " | ".join(_said_lines(p.stderr) or _said_lines(p.stdout)) or f"exit {p.returncode}"


def rev(cwd, ref):
    """The commit a ref names, or '' when it does not resolve."""
    p = git(cwd, "rev-parse", "-q", "--verify", f"{ref}^{{commit}}")
    return out_of(p) if p.returncode == 0 else ""


def emit(obj):
    print(json.dumps(obj, indent=2, ensure_ascii=False))


# The fixed prefix of every note-read failure (p29-7): main() prints it as `lead-integrate <verb>: task note unreadable:
# …`, the one marker execute § 4.5 *lead-integrate's exit 2* reads to keep a note race on a task that holds no lane to
# that task alone.
NOTE_UNREADABLE = "task note unreadable:"


def _load_note(path):
    p = Path(os.path.expanduser(path))
    if not p.is_file():
        raise EnvError(f"{NOTE_UNREADABLE} not found at {p}")
    try:
        return p, rr.Note(p)
    except ValueError as e:
        raise EnvError(f"{NOTE_UNREADABLE} {e}")


def log_fields(line):
    """One Integration log line as fields ('-' -> None), or None. Read by key, never by position: a line from before
    p29-13 has ten tokens and no `active=` (None here), a later one ends with it."""
    if not line:
        return None
    toks = line.split(" ")
    out = {"line": line, "startedAt": toks[0] if toks[0] != "-" else None,
           "outcome": toks[1] if len(toks) > 1 else None}
    for t in toks[2:]:
        k, _, v = t.partition("=")
        out[k] = None if v in ("", "-") else v
    for k in ("path", "pr", "anchor", "head", "base", "wait", "duration", "triggers", "active"):
        out.setdefault(k, None)
    return out


def last_integration(note):
    """The Integration log's last line as fields, or None (rr._last_log_line: the one p12-16 reader)."""
    return log_fields(rr._last_log_line(note))


# ---- prepare -------------------------------------------------------------------------------------------

def _anchor(repo, br, default, head):
    p = subprocess.run(["bash", "-c", ANCHOR_RECIPE], capture_output=True, text=True,
                       env={**ENV, "WT": str(repo), "BR": br, "D": f"origin/{default}", "H": head})
    m = re.fullmatch(r"(anchor|stale-ref) ([0-9a-f]{40})", p.stdout.strip())
    if p.returncode != 0 or not m:
        raise TaskScoped(f"ANCHOR_RECIPE gave no anchor for {br} at {head}: {p.stdout.strip() or why(p)}")
    return m.group(1), m.group(2)


def _owner_repo(repo, note):
    m = rr.PR_URL_RE.match(rr._pr(note))
    if m:
        return m.group(1)
    url = out_of(git(repo, "remote", "get-url", "origin"))
    m = re.search(r"github\.com[:/]+([^/\s]+/[^/\s]+?)(?:\.git)?/*$", url)
    return m.group(1) if m else ""


def _pr_index(tasks_dir, owner_repo):
    """PR number -> task note path, over every note under tasks_dir (Archive included)."""
    out = {}
    if not tasks_dir.is_dir():
        return out
    for path in sorted(tasks_dir.rglob("*.md")):
        try:
            head = path.read_text(errors="replace").split("\n---\n", 1)[0]
        except OSError:
            continue
        m = re.search(r"^pr:[ \t]*(.*)$", head, re.M)
        if not m:
            continue
        pr = rr._scalar(m.group(1))
        u, n = rr.PR_URL_RE.match(pr), rr.PR_NUM_RE.match(pr)
        if u and (not owner_repo or u.group(1).lower() == owner_repo.lower()):
            out.setdefault(u.group(2), str(path))
        elif n:
            out.setdefault(n.group(1), str(path))
    return out


def _pr_of_subject(subject):
    """The PR number a first-parent commit's subject names (a squash's trailing ` (#N)`, or `Merge pull request #N `),
    or None: a commit pushed without a PR."""
    m = re.search(r" \(#([0-9]+)\)$", subject) or re.match(r"Merge pull request #([0-9]+) ", subject)
    return m.group(1) if m else None


def _landed(repo, tb, b, owner_repo, tasks_dir):
    """(landed, unlisted, note) over TB..B's first-parent commits, oldest first (p17-1). A commit whose subject
    ends ` (#N)` or starts `Merge pull request #N ` is a landed PR; any other was pushed without one, so it is
    skipped from `landed` and listed in `unlisted` as {sha, subject, files}: one PR-less commit never drops the
    list. `landed` is [] when origin is not a github.com remote and the task's pr: is not a PR URL (no URL to
    build); `note` says why, that reason first, then the unlisted commits."""
    if not tb or not b or tb == b:
        return [], [], ""
    commits = out_of(git(repo, "rev-list", "--first-parent", "--reverse", f"{tb}..{b}")).split()
    found, unlisted = [], []
    for c in commits:
        subject = out_of(git(repo, "log", "-1", "--format=%s", c))
        files = [f for f in out_of(git(repo, "diff", "--name-only", f"{c}^1", c)).split("\n") if f]
        n = _pr_of_subject(subject)
        if n:
            found.append((n, subject, files))
        else:
            unlisted.append({"sha": c, "subject": subject, "files": files})
    why = []
    if found and not owner_repo:
        why.append("origin is not a github.com remote and the task's pr: is not a PR URL")
    if unlisted:
        why.append(f"{len(unlisted)} commit(s) in {tb[:12]}..{b[:12]} name no PR (pushed without one), listed in "
                   "`unlisted`, not in `landed`: " + "; ".join(f"{u['sha'][:12]} {u['subject']!r}" for u in unlisted))
    if not found or not owner_repo:
        return [], unlisted, "; ".join(why)
    index = _pr_index(tasks_dir, owner_repo)
    return [{"prUrl": f"https://github.com/{owner_repo}/pull/{n}", "title": subject, "files": files,
             "taskPath": index.get(n, "")} for n, subject, files in found], unlisted, "; ".join(why)


def _clean_tree(tree):
    """Abort a merge left in progress and stash tracked leftovers (never discard them)."""
    aborted, stashed = False, ""
    if rev(tree, "MERGE_HEAD"):
        p = git(tree, "merge", "--abort")
        if p.returncode != 0:
            raise TaskScoped(f"could not abort the merge left in progress in {tree}: {why(p)}")
        aborted = True
    if out_of(git(tree, "status", "--porcelain", "--untracked-files=no")):
        stashed = f"integration leftovers {rev(tree, 'HEAD')}"
        p = git(tree, "stash", "push", "--quiet", "-m", stashed)
        if p.returncode != 0 or out_of(git(tree, "status", "--porcelain", "--untracked-files=no")):
            raise TaskScoped(f"tracked changes in {tree} could not be stashed: {why(p)}")
    return aborted, stashed


def _own_tree(tree):
    """True when `tree` is a git worktree of its own (never a plain directory inside the main checkout)."""
    if not Path(tree).is_dir():
        return False
    top = out_of(git(tree, "rev-parse", "--show-toplevel"))
    return bool(top) and os.path.realpath(top) == os.path.realpath(tree)


def _tree_trouble(tree, br):
    """Why the task tree cannot carry a lead merge ('' when it can), after a fast-forward to origin/<branch>."""
    if not _own_tree(tree):
        return f"no task tree of its own at {tree}"
    cur = out_of(git(tree, "symbolic-ref", "-q", "--short", "HEAD"))
    if cur != br:
        return f"the task tree is on {cur or 'a detached HEAD'}, not {br}"
    ahead = out_of(git(tree, "rev-list", "--count", f"refs/remotes/origin/{br}..HEAD"))
    if ahead != "0":
        return f"the task tree has {ahead} commit(s) origin/{br} lacks"
    p = git(tree, "merge", "--ff-only", "--quiet", f"refs/remotes/origin/{br}")
    if p.returncode != 0:
        return f"could not fast-forward the task tree to origin/{br}: {why(p)}"
    return ""


# ---- the Mac verdict (p54-15, ADR 0084 Decided for you 1) ------------------------------------------------------

MAC_SUFFIX = ".mac.json"
MAC_STATES = ("pending", "green", "red", "stopped")
CASE_III_WHY = "case (iii): the lead merge was never verified green, so no green run stands"
# A holder (prepare's holder check): its pid file beside this task's integration stem <repo>/.claude/integration/<slug>,
# its script, and the argument that names that stem on its command line, so only this task's own run holds.
HOLDER_FILES = (("verify", ".pid", "lead-integrate.py", "--out {stem}"),
                ("merge-task", ".merge-task.pid", "merge-task.sh", "--mac {stem}" + MAC_SUFFIX))


def mac_path(repo, slug):
    """<repo>/.claude/integration/<slug>.mac.json: the lead's verdict on its Integration verify of one lead merge."""
    return Path(os.path.expanduser(str(repo))) / ".claude" / "integration" / f"{slug}{MAC_SUFFIX}"


def read_mac(repo, slug):
    """The Mac verdict as a dict, or None when it is absent, unreadable or no JSON object."""
    try:
        d = json.loads(mac_path(repo, slug).read_text())
    except (OSError, ValueError):
        return None
    return d if isinstance(d, dict) else None


def _mac_case(repo, slug, h, b):
    """Case (iii)'s verdict, {head, base, state}, when the Mac verdict reads pending or stopped for this slug and origin's
    head h, with a 40-hex base that origin/<default> (b) still contains; else None (today's routes stand)."""
    d = read_mac(repo, slug)
    if not d or d.get("state") not in ("pending", "stopped") or d.get("slug") != slug or d.get("head") != h:
        return None
    base = d.get("base") or ""
    if not re.fullmatch(r"[0-9a-f]{40}", base) or git(repo, "merge-base", "--is-ancestor", base, b).returncode != 0:
        return None
    return {"head": h, "base": base, "state": d["state"]}


def _holder(path, script, arg):
    """The pid in `path` when that process is alive and its command line runs `script` with `arg` (this task's own path)
    as a whole argument; else None (no file, an unparsable one, a dead pid, a pid reused by any other command, another
    task's or another repo's verify or merge-task included, or this process)."""
    try:
        pid = int(Path(path).read_text().strip())
    except (OSError, ValueError):
        return None
    if pid <= 0 or pid == os.getpid():
        return None
    try:
        os.kill(pid, 0)
    except PermissionError:
        pass
    except OSError:
        return None
    p = subprocess.run(["ps", "-ww", "-o", "command=", "-p", str(pid)], capture_output=True, text=True, env=ENV)
    cmd = f" {p.stdout.strip()} "
    return pid if p.returncode == 0 and script in cmd and f" {arg} " in cmd else None


def _live_holders(repo, slug):
    """[(kind, pid)] for an earlier verify (<slug>.pid, `verify --out <stem>`) or merge-task --mac (<slug>.merge-task.pid,
    `--mac <stem>.mac.json`) of this task that still runs, <stem> being <repo>/.claude/integration/<slug>."""
    stem = Path(os.path.expanduser(str(repo))) / ".claude" / "integration" / slug
    found = [(kind, _holder(f"{stem}{suffix}", script, arg.format(stem=stem))) for kind, suffix, script, arg in HOLDER_FILES]
    return [(kind, pid) for kind, pid in found if pid]


def cmd_mac(args):
    """The Mac verdict's one writer (tmp + rename). `pending` starts it from prepare's verify-route record; green, red
    and stopped only end a pending verdict for the same head."""
    path = mac_path(args.repo, args.slug)
    if args.state == "pending":
        rec = _read_prepared(args.repo, args.slug)
        if rec.get("route") != "verify":
            raise EnvError(f"prepare routed {json.dumps(rec.get('route'))}, not verify: no Mac verdict to start; nothing written")
        if rec.get("mergeCommit") != args.head:
            raise EnvError(f"prepare's mergeCommit is {json.dumps(rec.get('mergeCommit'))}, not {args.head}; nothing written")
        base = rec.get("mainSha") or ""
        if not re.fullmatch(r"[0-9a-f]{40}", base):
            raise EnvError(f"the prepare record's mainSha is {json.dumps(rec.get('mainSha'))}, not a 40-hex sha; nothing written")
    else:
        cur = read_mac(args.repo, args.slug)
        if cur is None:
            raise Refused(f"the verdict for {args.head} reads nothing (no {path})")
        if cur.get("head") != args.head or cur.get("slug") != args.slug:
            raise Refused(f"the verdict for {args.head} reads {cur.get('state')} for {cur.get('head')}")
        if cur.get("state") != "pending":
            raise Refused(f"the verdict for {args.head} reads {cur.get('state')}")
        base = cur.get("base") or ""
    said = args.why
    if said is None and args.state in ("green", "red"):
        # The verify's own rc (p70-5), so the lead types none: <repo>/.claude/integration/<slug>.rc, `rc absent` with none.
        try:
            said = f"rc {(path.parent / f'{args.slug}.rc').read_text().strip() or 'absent'}"
        except OSError:
            said = "rc absent"
    verdict = {"v": 1, "slug": args.slug, "head": args.head, "base": base, "state": args.state,
               "why": " ".join((said or "").split()), "at": rr._stamp(datetime.now())}
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        _write_atomic(path, json.dumps(verdict, ensure_ascii=False) + "\n")
    except OSError as e:
        raise EnvError(f"could not write the Mac verdict {path}: {e}")
    return verdict


def cmd_prepare(args):
    repo = Path(os.path.expanduser(args.repo))
    if not out_of(git(repo, "rev-parse", "--git-dir")):
        raise EnvError(f"{repo} is not a git repo")
    _path, note = _load_note(args.note)
    # The lane's stamp (p26-1): step 3 runs mark-integrating before prepare on every route into it, so a note with
    # no `integrating:` is a skipped stamp. Refuse before the fetch, the anchor, any ref deletion, stash or merge.
    if not rr._scalar(note.get("integrating")):
        raise Refused(f"[[{args.slug}]] carries no integrating: — run reconcile-rollout.py mark-integrating --tasks "
                      f"{args.slug} first (execute § 4.5 step 3); nothing fetched or merged")
    tasks_dir = Path(os.path.expanduser(args.tasks_dir)) if args.tasks_dir else _path.parent
    br, tree = branch_of(args.slug), worktree_dir(str(repo), args.slug)
    # The Integration's start (p70-5): log-integration's --started, stamped here so the lead types no stamp.
    started = rr._stamp(datetime.now())
    out = {"slug": args.slug, "default": None, "branch": br, "worktreePath": tree, "startedAt": started,
           "prHead": None, "anchor": None, "taskBase": None,
           "mainSha": None, "case": None, "route": None, "trouble": [], "reason": "", "landed": [], "unlisted": [],
           "mergeCommit": "", "sharedFiles": [], "conflictFiles": [], "staleRefDeleted": None,
           "abortedMerge": False, "stashed": "", "record": None, "note": "",
           "inert": _inert_off("no verify route: no verifier would run, so nothing to skip"), "commands": _no_commands()}
    # The holder check (p54-15): an earlier verify or merge-task of this task still running (a lost handle) routes
    # `wait`, before the record goes and before the fetch: nothing fetched, merged or written, so the waiting command's
    # own `call --after red` still finds the earlier route's record.
    holders = _live_holders(repo, args.slug)
    if holders:
        out.update(route="wait", reason=" / ".join(f"an earlier {k} (pid {pid})" for k, pid in holders)
                   + f" of [[{args.slug}]] still runs: wait for its notification")
        return out
    # The record `call` builds the integrate call from (p47-11): an earlier prepare's goes first, so a prepare that
    # stops on an exit 2 or 8 leaves none behind for `call` to read.
    record = prepared_path(repo, args.slug)
    try:
        record.unlink()
    except FileNotFoundError:
        pass
    except OSError as e:
        raise EnvError(f"could not remove the old prepare record {record}: {e}")
    # The verify values (p70-5), before any fetch: the verifier and env_bootstrap the Inert proof reads, and the rest of
    # the Integration verify's command, read from the rollout note now.
    vv = _verify_values(args, _path, note)
    try:
        out = _prepare_route(args, repo, note, tasks_dir, br, tree, out)
    except TaskScoped as e:
        # A failure that threatens only this task (its anchor, its worktree, its anchor ref): set aside, exit 0, so
        # the lane runs on (ADR 0048). The environment's own failures stay exit 2, the lead's Lane hold.
        out.update(route="set-aside", reason=str(e))
    out["commands"] = _commands(args, repo, _path, note, out, vv)
    try:
        record.parent.mkdir(parents=True, exist_ok=True)
        _write_atomic(record, json.dumps(out, ensure_ascii=False) + "\n")
    except OSError as e:
        # Never fails the verdict: `call` finds no record and exits 2, so no integrate call launches without one.
        print(f"lead-integrate prepare: WARN: the prepare record {record} was not written: {e}", file=sys.stderr)
    return out


def _prepare_route(args, repo, note, tasks_dir, br, tree, out):
    """cmd_prepare's route, once the note is read and `out` is built; a TaskScoped it raises routes `set-aside`."""
    for attempt in (1, 2):
        p = git(repo, "fetch", "--prune", "--quiet", "origin")
        if p.returncode == 0:
            break
        if attempt == 2:
            raise Retryable(f"fetch origin failed twice: {why(p)}")
    # origin's answer (p70-5), read once the fetch reached it, so every record past here names it.
    args.default = out["default"] = _origin_default(repo)
    h = rev(repo, f"refs/remotes/origin/{br}")
    if not h:
        out.update(route="set-aside", reason=f"origin/{br} does not exist — the PR branch is gone")
        return out
    b = rev(repo, f"refs/remotes/origin/{args.default}")
    if not b:
        raise EnvError(f"origin/{args.default} does not exist in {repo}")
    out.update(prHead=h, mainSha=b)

    kind, a = _anchor(repo, br, args.default, h)
    if kind == "stale-ref":
        p = git(repo, "update-ref", "-d", f"refs/integration-anchor/{br}", a)
        if p.returncode != 0:
            raise TaskScoped(f"could not delete the stale anchor ref refs/integration-anchor/{br} {a}: {why(p)}")
        out["staleRefDeleted"] = a
        kind, a = _anchor(repo, br, args.default, h)
        if kind != "anchor":
            raise TaskScoped(f"the anchor ref for {br} is still stale after its deletion ({a})")
    tb = out_of(git(repo, "merge-base", a, b))
    if not re.fullmatch(r"[0-9a-f]{40}", tb):
        raise TaskScoped(f"no merge-base of the anchor {a} and origin/{args.default}")
    out.update(anchor=a, taskBase=tb)
    landed, unlisted, note_why = _landed(repo, tb, b, _owner_repo(repo, note), tasks_dir)
    out.update(landed=landed, unlisted=unlisted, note=note_why)

    last = last_integration(note)
    # Only a complete `integrated` record can back case (ii): its head and base are the pair merge-task needs.
    record = last if (last and last.get("outcome") == "integrated" and re.fullmatch(r"[0-9a-f]{40}", last.get("head") or "")
                      and re.fullmatch(r"[0-9a-f]{40}", last.get("base") or "")) else None
    out["record"] = record
    if h == a:
        out["case"] = "i"
    elif record and record.get("head") == h:
        out["case"] = "ii"
    else:
        mac = _mac_case(repo, args.slug, h, b)
        if mac:
            out.update(case="iii", mac=mac)

    if _own_tree(tree):
        out["abortedMerge"], out["stashed"] = _clean_tree(tree)
    if out["case"] is None:
        out.update(route="trouble", reason=f"neither clean case: the PR head {h} is not the anchor {a} and "
                   + (f"the last Integration record is {last['outcome']}" if last else "no Integration is recorded")
                   + ("" if not record else f" at head {record.get('head')}"))
        return out
    base = {"i": tb, "ii": (record or {}).get("base") or "", "iii": (out.get("mac") or {}).get("base") or ""}[out["case"]]
    # The merge route touches no tree (merge-task merges origin's H onto `base`), so the tree's state is read
    # only when the lead must merge main into it: an agent runs only for real trouble (ADR 0030 decision 3). Case (iii)
    # never takes it: its pushed merge was never verified green.
    if out["case"] != "iii" and b == base:
        out.update(route="merge", reason=f"origin/{args.default} has not moved since {'the task base' if out['case'] == 'i' else 'the recorded Integration'}")
        return out
    bad = _tree_trouble(tree, br)
    if bad:
        out.update(route="trouble", reason=bad)
        return out
    if out["case"] == "iii" and b == base:
        # A re-verify of the pushed M, nothing merged: origin/<default> has not moved since its verdict's base, and
        # _tree_trouble has fast-forwarded the tree to origin's H.
        m = h
        reason = (f"case (iii): the lead merge {h[:12]} on origin/{br} was never verified green and "
                  f"origin/{args.default} has not moved since its base {base[:12]}: run the verifier on it again")
    else:
        p = git(tree, "merge", "--no-ff", "--no-edit", "-m", merge_message(args.default, br), b)
        if p.returncode != 0:
            if rev(tree, "MERGE_HEAD"):
                out["conflictFiles"] = [f for f in out_of(git(tree, "diff", "--name-only", "--diff-filter=U")).split("\n") if f]
                git(tree, "merge", "--abort")
                out.update(route="trouble", trouble=["conflict"], reason="merging origin/%s conflicts" % args.default)
            else:
                out.update(route="trouble", reason=f"git merge failed with no conflict: {why(p)}")
            return out
        m = rev(tree, "HEAD")
        reason = f"merged origin/{args.default} ({b[:12]}) into {br}: run the verifier on {m[:12]}"
    # The shared-file judge reads main's files since the base a green run last stood on: TB, or record.base in case (ii).
    # Case (iii) reads from TB too, never its verdict's base: that merge never read green, so main's TB..base was never judged.
    since = tb if out["case"] == "iii" else base
    task_files = set(f for f in out_of(git(tree, "diff", "--name-only", f"{b}...{h}")).split("\n") if f)
    main_files = set(f for f in out_of(git(tree, "diff", "--name-only", since, b)).split("\n") if f)
    shared = sorted(task_files & main_files)
    if out["case"] == "iii":
        inert = _inert_off(CASE_III_WHY)
    elif shared:
        inert = _inert_off(f"{len(shared)} shared file(s) ({', '.join(shared[:3])}): the verifier runs")
    else:
        inert = _inert(args, repo, tree, base, b, m, note)
    if inert["skip"]:
        out.update(route="skip", mergeCommit=m, sharedFiles=[], trouble=[], inert=inert,
                   reason=f"merged origin/{args.default} ({b[:12]}) into {br} as {m[:12]}; main moved only in Inert paths "
                   "and the Inert proof held: the green run stands (ADR 0045): push it and merge, no verifier")
        return out
    out.update(route="verify", mergeCommit=m, sharedFiles=shared, trouble=["shared-file"] if shared else [], inert=inert,
               reason=reason)
    return out


# ---- the commands prepare prints (p70-5, ADR 0085 d7's amendment) ----------------------------------------------------

HERE = Path(__file__).resolve()
RR_PY = HERE.parent / "reconcile-rollout.py"
MERGE_TASK_SH = HERE.parent / "merge-task.sh"
# commands.mac's keys: the state, and for stopped the --why each stop carries. Every stop has its own key, so a stopped
# verdict always names its cause (merge-task's exit 11 prints it): none is written bare.
MAC_COMMANDS = (("pending", "pending", None), ("green", "green", None), ("red", "red", None),
                ("stoppedPushRefused", "stopped", "push-refused"), ("stoppedNoslot", "stopped", "noslot"),
                ("stoppedBaseMoved", "stopped", "base-moved"), ("stoppedCanary", "stopped", "git-env-canary"),
                ("stoppedNoVerdict", "stopped", "no-verdict"), ("stoppedMergeTask", "stopped", "merge-task"))
# commands.call's keys and the --after each adds (None: the trouble route's, which takes none).
CALL_COMMANDS = (("trouble", None), ("red", "red"), ("pushRefused", "push-refused"), ("sharedGreen", "shared-green"))


def _no_commands():
    """prepare's `commands` with nothing to run: every command null (the wait and set-aside routes, and the start)."""
    return {"logIntegration": None, "verify": None, "mac": {k: None for k, _, _ in MAC_COMMANDS},
            "push": None, "undo": None, "call": {k: None for k, _ in CALL_COMMANDS}, "mergeTask": None}


def _verify_command(tree, out, timeout, slot_wait, rollout, slug, verifier, bootstrap, diff_base, named):
    """The Integration verify's whole command (*The background verify command*): the RACE re-verify's flags less
    --slots (verify reads verify_slots itself beside a lone --slot-wait, p34-1), each value shell-quoted, so no `$`,
    `$(…)`, backtick or backslash expands in the lead's shell. prepare prints it as commands.verify."""
    return shlex.join(["python3", str(HERE), "verify", "--tree", str(tree), "--out", str(out), "--timeout", str(timeout),
                       "--slot-wait", str(slot_wait), "--rollout", str(rollout), "--slug", slug,
                       *(["--bootstrap", bootstrap] if bootstrap else []), "--verifier", verifier, "--diff-base", diff_base,
                       *(["--named-rerun", named] if named else [])])


def _verify_values(args, path, note):
    """The verify values prepare reads (p70-5), before any fetch: {verifier, bootstrap, rollout, timeout, slotWait,
    namedRerun}, from the rollout note the task's `rollout:` names (its `verifier:` and `env_bootstrap:` through
    reconcile's command reader; its verify_timeout, and so slotWait; its named_rerun:). Any refusal is EnvError ending
    `nothing fetched or merged` (prepare prints the verify command, which needs them). args.verifier and args.bootstrap
    then hold the two commands, so the Inert proof reads them."""
    ro = _rollout_note_of(path, note)
    if ro is None:
        raise EnvError(f"no rollout note for [[{args.slug}]]: its rollout: names none beside {path}; nothing fetched "
                       "or merged")
    name = ro.path.stem
    try:
        verifier, boot = rr._command_value(ro, "verifier"), rr._command_value(ro, rr.ENV_BOOTSTRAP_KEY)
    except rr.CompletionValueError as e:
        raise EnvError(f"[[{name}]]: {e}; nothing fetched or merged")
    if not verifier:
        raise EnvError(f"[[{name}]] has no verifier: (execute § 3); nothing fetched or merged")
    timeout, err = rr._verify_timeout(ro)
    if err:
        raise EnvError(f"[[{name}]]: {err}; nothing fetched or merged")
    try:
        named = rr._named_rerun(ro)
    except rr.CompletionValueError as e:
        raise EnvError(f"[[{name}]]: {e}; nothing fetched or merged")
    args.verifier, args.bootstrap = verifier, boot
    return {"verifier": verifier, "bootstrap": boot, "rollout": os.path.abspath(str(ro.path)), "timeout": timeout,
            "slotWait": rr._slot_wait(timeout), "namedRerun": named}


def _commands(args, repo, path, note, out, vv):
    """prepare's `commands` (p70-5): each next command of its route whole, shell-quoted, with absolute paths, so the lead
    runs it as printed and types no flag. logIntegration on merge (i) (head prHead, base taskBase), verify and skip (M,
    mainSha); verify, mac.*, push, undo (null when M is the PR head: nothing to drop), call.red, call.pushRefused and
    call.sharedGreen (a shared file only) on verify; push, undo and call.pushRefused on skip; call.trouble on trouble;
    mergeTask on merge (record.base in case (ii)), skip, and verify with no shared file (with --mac). Every other route's
    commands are null."""
    c = _no_commands()
    route, case, slug = out.get("route"), out.get("case"), args.slug
    if route not in ("merge", "verify", "skip", "trouble"):
        return c
    r, note_path = str(repo), os.path.abspath(str(path))
    li = ["python3", str(HERE)]
    call = li + ["call", "--repo", r, "--slug", slug, "--note", note_path]
    if route == "trouble":
        c["call"]["trouble"] = shlex.join(call)
        return c
    pr = _note_pr_url(rr._pr(note), note, r)[0] or ""
    h, m, b = out.get("prHead"), out.get("mergeCommit"), out.get("mainSha")

    def log(head, base):
        return shlex.join(["python3", str(RR_PY), "log-integration", "--tasks", slug, "--tasks-dir",
                           os.path.dirname(note_path), "--started", out["startedAt"], "--anchor", out["anchor"],
                           "--head", head, "--base", base])

    if route == "merge":
        if case == "i":
            c["logIntegration"] = log(h, out["taskBase"])
            c["mergeTask"] = shlex.join([str(MERGE_TASK_SH), r, pr, h, out["taskBase"]])
        else:
            c["mergeTask"] = shlex.join([str(MERGE_TASK_SH), r, pr, h, (out.get("record") or {}).get("base") or ""])
        return c
    c["logIntegration"] = log(m, b)
    c["push"] = shlex.join(li + ["push", "--repo", r, "--slug", slug, "--head", m])
    c["undo"] = None if m == h else shlex.join(li + ["undo", "--repo", r, "--slug", slug, "--merge", m, "--to", h])
    c["call"]["pushRefused"] = shlex.join(call + ["--after", "push-refused"])
    if route == "skip":
        c["mergeTask"] = shlex.join([str(MERGE_TASK_SH), r, pr, m, b])
        return c
    for key, state, stop in MAC_COMMANDS:
        c["mac"][key] = shlex.join(li + ["mac", "--repo", r, "--slug", slug, "--head", m, "--state", state]
                                   + (["--why", stop] if stop else []))
    c["call"]["red"] = shlex.join(call + ["--after", "red"])
    if out.get("sharedFiles"):
        c["call"]["sharedGreen"] = shlex.join(call + ["--after", "shared-green"])
    else:
        c["mergeTask"] = shlex.join([str(MERGE_TASK_SH), "--mac", str(mac_path(r, slug)), r, pr, m, b])
    integ = Path(os.path.expanduser(r)) / ".claude" / "integration" / slug
    c["verify"] = _verify_command(out["worktreePath"], integ, vv["timeout"], vv["slotWait"], vv["rollout"], slug,
                                  vv["verifier"], vv["bootstrap"], b, vv["namedRerun"])
    return c


# ---- the Inert-path skip (ADR 0045, p29-3) -------------------------------------------------------------------

INERT_PATHS = 200
INERT_READERS = 20


def _inert_off(why):
    return {"skip": False, "why": why, "globs": [], "changed": [], "changedTotal": 0, "nonInert": [], "readers": []}


def _load_inert():
    """skills/_shared/scripts/inert-paths.py, loaded lazily (engine guard's pattern): only prepare's inert check reads it."""
    src = Path(__file__).resolve().parent.parent.parent / "_shared" / "scripts" / "inert-paths.py"
    spec = importlib.util.spec_from_file_location("thread_inert_paths", src)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _pick_readers(proof, failed, cap=INERT_READERS):
    """At most `cap` readers, each failed glob's first before any glob's second."""
    keys = ("glob", "path", "kind", "line", "text", "origin")
    queues = [list(proof[g]["readers"]) for g in failed]
    out = []
    while len(out) < cap and any(queues):
        for q in queues:
            if q and len(out) < cap:
                r = q.pop(0)
                out.append({k: r[k] for k in keys if k in r})
    return out


def _inert_event(note, slug, kind, fields):
    try:
        rr._event(rr._note_rollout(note), kind, slug, fields)
    except Exception:   # recording never breaks a verb
        pass


def _inert(args, repo, tree, base, b, m, note):
    """prepare's inert check, failing closed: {skip, why, globs, changed, changedTotal, nonInert, readers}."""
    out = _inert_off("")
    paths, repo_id = [], str(repo)
    try:
        ip = _load_inert()
        try:
            res = ip.RS.resolve(repo=str(repo))
        except ip.RS.SettingsError as e:
            out["why"] = f"rollout settings refused ({e}): the verifier runs"
            return out
        repo_id = res.get("repo") or ip.RS._origin_slug(str(repo)) or str(repo)
        globs = list(res["inert_paths"]["value"])
        if not globs:
            out["why"] = ("inert_paths is empty for this repo" if res["inert_paths"]["source"] == "file:repo" else
                          "no inert_paths for this repo in rollouts.toml") + ": the verifier runs"
            return out
        pt = ip.path_test(str(repo), base, b, globs)
        paths = pt["changed"]
        out.update(globs=pt["globs"], changed=paths[:INERT_PATHS], changedTotal=len(paths),
                   nonInert=pt["nonInert"][:INERT_READERS])
        if pt["nonInert"]:
            out["why"] = (f"{len(pt['nonInert'])} of {len(paths)} changed path(s) are not inert prose "
                          f"({', '.join(pt['nonInert'][:3])}): the verifier runs")
            return out
        proof = ip.prove(str(repo), m, pt["globs"], [("verifier", args.verifier or ""), ("bootstrap", args.bootstrap or "")],
                         places=[str(repo), str(tree)])
        failed = [g for g in pt["globs"] if not proof[g]["held"]]
        fields = {"repo": repo_id, "paths": paths[:INERT_PATHS], "pathsTotal": len(paths), "base": base, "main": b,
                  "head": m, "globs": pt["globs"]}
        if failed:
            readers = _pick_readers(proof, failed)
            first = readers[0] if readers else {"path": "?", "kind": "?"}
            out.update(readers=readers, why=(f"the Inert proof failed for {', '.join(failed)}: {first['path']}"
                                             + (f":{first['line']}" if first.get("line") else "")
                                             + f" ({first['kind']}{', ' + first['origin'] if first.get('origin') else ''})"
                                             + ": the verifier runs"))
            _inert_event(note, args.slug, "inert-proof-failed", dict(fields, readers=readers, failed=failed))
            return out
        out.update(skip=True, why=f"main moved only in Inert paths ({len(paths)} path(s)) and the Inert proof held on "
                                  f"{m[:12]} for {', '.join(pt['globs'])}: the green run stands, no verifier (ADR 0045)")
        _inert_event(note, args.slug, "verify-skipped", fields)
        return out
    except Exception as e:  # fail closed: any error in the check means a re-run, never a crash of prepare
        msg = f"inert check error: {type(e).__name__}: {e}".replace("\n", " ")[:200]
        try:
            print(f"lead-integrate prepare: WARN: {msg}: the verifier runs", file=sys.stderr)
        except Exception:
            pass
        _inert_event(note, args.slug, "inert-proof-failed", {"repo": repo_id, "paths": paths[:INERT_PATHS],
                                                             "pathsTotal": len(paths), "readers": [], "error": msg})
        off = _inert_off(msg)
        off.update(changed=paths[:INERT_PATHS], changedTotal=len(paths))
        return off


# ---- verify --------------------------------------------------------------------------------------------

KILL_GRACE = 10
SIGNALS = (signal.SIGTERM, signal.SIGINT, signal.SIGHUP)
TIMED_OUT = object()


class _Signalled(Exception):
    def __init__(self, signum):
        super().__init__(signum)
        self.signum = signum


_live = {"proc": None, "heat": None}   # the live step; "heat": the hold a stop read (verify-slot.py, contract 7)


def _on_signal(signum, _frame):
    raise _Signalled(signum)


def _kill_group(proc):
    """background_job.py's kill_group: SIGTERM the process group, wait up to KILL_GRACE for it to empty, then SIGKILL
    it and reap the step for up to 5 s. Kept by this name and signature because reconcile-rollout.py calls
    li._kill_group."""
    BJ.kill_group(proc, KILL_GRACE, reap=5)


def _run_step(cmd, tree, log, deadline, guard=False, slot=None, env=None):
    if guard:
        # The Heat hold's stop watches a step only while a slot is held: unslotted (a SlotDirError) it runs unwatched.
        return _run_guarded(cmd, tree, log, deadline, slot, heat=slot is not None, env=env)
    # The new group lives in its own session, so a signal that lands before `_live` holds it would leave it running
    # with no limit: hold SIGNALS until it does. The step itself starts with the caller's mask, not the held one.
    mask = signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
    try:
        proc = subprocess.Popen(["bash", "-c", cmd], cwd=tree, stdin=subprocess.DEVNULL, stdout=log,
                                stderr=subprocess.STDOUT, start_new_session=True, env=env or ENV,
                                preexec_fn=lambda: signal.pthread_sigmask(signal.SIG_SETMASK, mask))
        _live["proc"] = proc
    finally:
        signal.pthread_sigmask(signal.SIG_SETMASK, mask)
    try:
        return proc.wait(timeout=max(0.0, deadline - time.monotonic()))
    except subprocess.TimeoutExpired:
        _kill_group(proc)
        return TIMED_OUT
    finally:
        if proc.poll() is not None:
            _live["proc"] = None


def _run_guarded(cmd, tree, log, deadline, slot, heat=False, env=None):
    """A slotted step: `bash -c cmd` under verify-slot.py's guard, which shares the slot's lock and ends the step's
    group if verify dies by any means. Guarded holds SIGNALS across its spawn and records itself in `_live` inside
    that window (on_spawn), as the unslotted step does. A deadline stops it through the guard: TIMED_OUT. With
    `heat`, the Heat hold's stop (verify-slot.py contract 7, the Capacity stop's included) watches it too:
    VS.HEAT_STOPPED, the hold (the heat level, or the Capacity stop's label) in `_live["heat"]`."""
    g = VS.Guarded(["bash", "-c", cmd], hold=slot, on_spawn=lambda x: _live.__setitem__("proc", x), cwd=tree,
                   stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, env=env or ENV)
    try:
        if slot is not None:
            VS.write_holder(slot, {"pid": os.getpid(), "guard": g.pid, "group": g.group, "cwd": tree,
                                   "since": rr._stamp(datetime.now()), "kind": "verify"})
        got = g.watch(timeout=max(0.0, deadline - time.monotonic()), heat=heat)
        if got is None:
            g.stop()
            return TIMED_OUT
        if got is VS.HEAT_STOPPED:
            _live["heat"] = g.heat
            return VS.HEAT_STOPPED
        return got
    finally:
        if g.done():
            _live["proc"] = None


def _stop_live(live):
    """The signal path's kill of the live step: through its guard when slotted, else its process group."""
    if isinstance(live, VS.Guarded):
        live.stop()
    else:
        _kill_group(live)


def _write_atomic(path, text):
    """O.rc and O.outcome.json: tmp + rename, so a reader never sees half a file."""
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text)
    os.replace(tmp, path)


# The Flake check (ADR 0050, p29-9): verify --diff-base. A red first run whose failing ids rr.flake_verdict places in
# test files outside the task's diff re-runs them by name (--named-rerun), then confirms with one more verifier run on
# the same tree, under the same slot and guard: green is a Flake. Any other red stays red, with no re-run.
FLAKE_SUFFIX = ".flake.json"
FLAKE_RUN_LABELS = {"named": "named re-run", "confirm": "confirming run",   # the log's `== <label>:` sections
                    "alone": "alone re-run"}                                # the alone check's (verify --alone-rerun)
ALONE_SUFFIX = ".alone.json"
FLAKE_RUN_WORDS = {run: "the " + label for run, label in FLAKE_RUN_LABELS.items()}
HARNESS_ENV = "THREAD_VERIFY_HARNESS_S"   # tests only: shrinks the harness bound the Flake check's runs fit inside


def _harness_s():
    """The lead's harness bound on the background verify command (7200 s, rr.HARNESS_MAX_S); THREAD_VERIFY_HARNESS_S
    (tests) may only shrink it."""
    try:
        v = float(os.environ.get(HARNESS_ENV) or rr.HARNESS_MAX_S)
    except ValueError:
        v = rr.HARNESS_MAX_S
    return min(v, rr.HARNESS_MAX_S)


def _diff_files(tree, base):
    """The paths `git diff --name-only <base> HEAD` lists in the tree, or None when it cannot be read."""
    p = git(tree, "diff", "--name-only", "--no-renames", base, "HEAD")
    if p.returncode != 0:
        return None
    return {line for line in p.stdout.split("\n") if line}


class _FlakeHeatStop(Exception):
    """A heat stop (verify-slot.py contract 7) in the Flake check's named re-run or confirming run, or in the alone
    check's re-run: no verdict, so verify's pass goes back in line like a heat stop in the first run. `run` is named |
    confirm | alone."""

    def __init__(self, run):
        super().__init__(run)
        self.run = run


def _flake_record(sha, base, verdict, why="", failing=(), touched=(), flakes=(), timeout=None):
    """<out>.flake.json: {v, sha, diffBase, verdict: green | flake | red, why, failing, touched, flakes, timeout}."""
    return {"v": 1, "sha": sha, "diffBase": base, "verdict": verdict, "why": why, "failing": list(failing),
            "touched": list(touched), "flakes": list(flakes), "timeout": timeout}


def _alone_record(sha):
    """<out>.alone.json as it starts, unfinished: {v, sha, why: "signal", suites, files, unplaced}. _alone_check fills
    it in place, so a stop that raises out of a re-run leaves `signal` and the unrun files `rc: null`."""
    return {"v": 1, "sha": sha, "why": "signal", "suites": [], "files": [], "unplaced": []}


def _log_span(log_path, start, end):
    """The log's lines between two byte offsets verify itself took (os.fstat on its own handle): one step's own
    output, never found by a marker in text."""
    with open(log_path, "rb") as fh:
        fh.seek(start)
        return fh.read(max(0, end - start)).decode("utf-8", errors="replace").split("\n")


def _suite_record(args):
    """verify's suite in the Run record (p29-10, ADR 0051), or None with no --rollout: the rollout is the note's stem,
    the tasks dir its parent; by is completion with --outcome, race with --detach-at, else integration; runner lead."""
    if not args.rollout:
        return None
    note = Path(os.path.expanduser(args.rollout))
    by = "completion" if args.outcome else "race" if args.detach_at else "integration"
    return {"rollout": note.stem, "task": None if by == "completion" else args.slug, "by": by,
            "suite": rr.new_suite_id(), "tasks_dir": note.parent, "written": {}, "t0": None, "sha": None,
            "waited": None}


def _suite_pass(rec):
    """A fresh suite for verify's next pass (p29-10): the Heat hold's re-queue reruns every step from the beginning, so
    each pass that starts is its own suite-started and suite-ended pair."""
    rec.update(suite=rr.new_suite_id(), written={}, t0=None, sha=None, waited=None)


def _suite_end(rec, rc, result, log_path, args):
    """The suite-ended line: noslot, or heat when the Heat hold held it past the slot wait (no started line: it never
    ran), with its wait; else only after a started line landed: heat on a heat stop (`ended` heat-stop: no verdict, no
    rc, its step), stopped on a signal (no vault scan, no log read), green on the verifier's rc 0, timeout at the
    deadline (its --timeout and step), unrun when the env_bootstrap failed, red otherwise; failing read from the log
    (from `== verifier:` on) on red or timeout, and the run's selection (rr._selection_from, the same section, so a
    Flake check's later runs are never read; p64-8) on all four. Never raises."""
    try:
        ended = result.get("ended")
        common = (rec["rollout"], rec["task"], rec["suite"], rec["by"], "lead")
        if rc in ("noslot", "heat"):
            rr.suite_ended(*common, rc, 0, tasks_dir=rec["tasks_dir"], waited=rec["waited"],
                           sha=args.detach_at or None)
            return
        if not rec["written"].get("started") or rec["t0"] is None:
            return
        seconds = time.monotonic() - rec["t0"]
        if ended == "heat-stop":
            rr.suite_ended(*common, "heat", seconds, tasks_dir=rec["tasks_dir"], step=result.get("step"),
                           sha=rec["sha"])
            return
        extra = {"rc": rc if isinstance(rc, int) else None, "sha": rec["sha"]}
        if ended == "signal":
            rr.suite_ended(*common, "stopped", seconds, tasks_dir=rec["tasks_dir"], scan=False, **extra)
            return
        if ended == "done" and rc == 0:
            outcome = "green"
        elif ended == "deadline":
            outcome = "timeout"
            extra.update(timeout=args.timeout, step=result.get("step"))
        elif ended == "bootstrap":
            outcome = "unrun"
            extra["step"] = "env_bootstrap"
        else:
            outcome = "red"
        if outcome in ("red", "timeout"):
            try:
                with open(log_path, encoding="utf-8", errors="replace") as f:
                    extra["failing"] = rr._failing_ids(f)
            except OSError:
                pass
        try:
            with open(log_path, encoding="utf-8", errors="replace") as f:
                extra["selection"] = rr._selection_from(f)
        except OSError:
            pass
        rr.suite_ended(*common, outcome, seconds, tasks_dir=rec["tasks_dir"], **extra)
    except Exception:  # noqa: BLE001 — recording never changes verify's result
        pass


def cmd_verify(args):
    verify_t0 = time.monotonic()   # verify's own start: the Flake check's runs end by it + the harness bound - the margin
    out = Path(os.path.expanduser(args.out))
    rc_path, log_path = Path(f"{out}.rc"), Path(f"{out}.log")
    outcome_path = Path(f"{out}{rr.VERIFY_OUTCOME_SUFFIX}") if args.outcome else None
    flake_path = Path(f"{out}{FLAKE_SUFFIX}")
    alone_path = Path(f"{out}{ALONE_SUFFIX}")
    out.parent.mkdir(parents=True, exist_ok=True)
    for p in (rc_path, log_path, outcome_path, flake_path, alone_path):
        if p:
            p.unlink(missing_ok=True)
    # O.pid (p54-15): this run's pid, so `prepare` can tell a verify still running after a lost handle (_live_holders).
    # Dropped once verify ends, while it still holds this pid; a SIGKILL leaves a dead pid, which is no holder.
    pid_path = Path(f"{out}.pid")
    try:
        _write_atomic(pid_path, f"{os.getpid()}\n")
    except OSError:
        pid_path = None
    try:
        return _verify(args, verify_t0, rc_path, log_path, outcome_path, flake_path, alone_path)
    finally:
        if pid_path is not None:
            _drop_pid(pid_path)


def _drop_pid(path):
    try:
        if path.read_text().strip() == str(os.getpid()):
            path.unlink()
    except OSError:
        pass


def _verify(args, verify_t0, rc_path, log_path, outcome_path, flake_path, alone_path):
    """cmd_verify's run, once its old files are gone and O.pid is written."""
    if args.timeout <= 0:
        raise EnvError("--timeout must be a positive number of seconds")
    if args.diff_base is not None and args.outcome:
        # The completion verify keeps ADR 0052's own rule: its attempt 2 is the re-run, and there is no task diff.
        raise EnvError("--diff-base is refused with --outcome (the completion verify's Flake is its attempt 2)")
    if args.named_rerun is not None:
        if args.diff_base is None:
            raise EnvError("--named-rerun needs --diff-base (the Flake check)")
        if args.named_rerun.count(rr.NAMED_RERUN_SLOT) != 1:
            raise EnvError(f"--named-rerun must hold {rr.NAMED_RERUN_SLOT} exactly once (where the failing tests go)")
    if args.alone_rerun is not None:
        # The capture's alone check (p59-3) is neither the Flake check nor the completion verify's attempt 2.
        if args.diff_base is not None:
            raise EnvError("--alone-rerun is refused with --diff-base (the Flake check has its own named re-run)")
        if args.outcome:
            raise EnvError("--alone-rerun is refused with --outcome (the completion verify's re-run is its attempt 2)")
        if args.alone_rerun and args.alone_rerun.count(rr.NAMED_RERUN_SLOT) != 1:
            raise EnvError(f"--alone-rerun must hold {rr.NAMED_RERUN_SLOT} exactly once (where the test file goes), or "
                           "be empty (no command declared)")
    slotted = args.slots is not None or args.slot_wait is not None
    if args.slots is not None and args.slot_wait is None:
        raise EnvError("--slots needs --slot-wait (a lone --slot-wait takes its slots from rollouts.toml)")
    if args.slots is not None and args.slots < 1:
        raise EnvError("--slots must be an integer >= 1")
    if slotted and args.slot_wait < 0:
        raise EnvError("--slot-wait must be a number of seconds >= 0")
    if args.slug is not None and not args.rollout:
        raise EnvError("--slug goes with --rollout (the Run record's suite lines)")
    rec = _suite_record(args)
    tree = Path(os.path.expanduser(args.tree))
    added = False
    if args.detach_at:
        if not args.repo:
            raise EnvError("--detach-at needs --repo")
        if tree.exists():
            raise EnvError(f"{tree} already exists — refusing to reuse it for a detached verify")
        # A killed verify's registration, locked with its dead pid, outlives its directory: unlock and prune it, or
        # `worktree add` refuses a "missing but locked" path (completion-verify --run does the same for its tree).
        git(os.path.expanduser(args.repo), "worktree", "unlock", str(tree))
        git(os.path.expanduser(args.repo), "worktree", "prune")
        p = git(os.path.expanduser(args.repo), "worktree", "add", "--quiet", "--detach", str(tree), args.detach_at)
        if p.returncode != 0:
            raise EnvError(f"could not add a detached worktree at {tree} ({args.detach_at}): {why(p)}")
        added = True
    elif not tree.is_dir():
        raise EnvError(f"no tree at {tree}")
    rc = None
    slot = None
    result = {"v": 1, "id": rr._run_id(datetime.now(), os.getpid()), "sha": args.detach_at,
              "ended": "running"}
    # The Flake check's record, <out>.flake.json: written whenever --diff-base was given and the verifier step started
    # (never on noslot); a signal mid-check leaves it red, why `signal`.
    flake_on = args.diff_base is not None
    flake = None
    # The alone check's record, <out>.alone.json (--alone-rerun, p59-3): written whenever the verifier step started.
    alone_on = args.alone_rerun is not None
    alone = None
    tree_sha = (args.detach_at or rev(str(tree), "HEAD")) if flake_on or alone_on else ""
    try:
        for s in SIGNALS:   # inside the try, so a signal that lands at once still removes the tree
            signal.signal(s, _on_signal)
        if added:
            # Locked with this pid, best-effort as the engine's own tree lock is: the daily sweep's reaper skips a
            # tree locked by a live pid, so a RACE re-verify's tree is never removed under its suite. Inside the try,
            # so the finally's `remove --force --force` takes a tree a stop left locked.
            git(os.path.expanduser(args.repo), "worktree", "lock", "--reason", f"pid {os.getpid()}", str(tree))
        # The verify base (p34-3, ADR 0062): every step sees --diff-base resolved to its sha in T as THREAD_VERIFY_BASE,
        # so a fast tier's reach reads the task's diff even after origin/<default> moved (the RACE: merge-task refreshed
        # it to hold the merge). Without --diff-base, or when it does not resolve, the steps never see it, whatever the
        # caller's. Resolved once, before the Heat-hold loop, and inside the handlers: its rev-parse runs after
        # --detach-at's `worktree add`, so a stop that lands during it still takes the finally and removes the tree.
        step_env = {k: v for k, v in ENV.items() if k != VERIFY_BASE_ENV}
        verify_base = rev(str(tree), args.diff_base) if flake_on else ""
        if verify_base:
            step_env[VERIFY_BASE_ENV] = verify_base
        if outcome_path:
            _write_atomic(outcome_path, json.dumps(result) + "\n")
        with open(log_path, "ab", buffering=0) as log:
            note = lambda msg: log.write((msg + "\n").encode())  # noqa: E731
            if slotted and args.slots is None:
                # p34-1: a lone --slot-wait takes N from rollouts.toml `verify_slots`, read here, inside the handlers: a
                # stop takes the signal path below (its resolver child killed and reaped), and the read never counts
                # against W. Any other failure is the built-in 2, logged.
                args.slots, _source, warn = VS.configured_slots(reraise=(_Signalled,))
                if warn:
                    note(f"verify: WARN {warn}; using the built-in {args.slots} verify slots")
            if flake_on and not verify_base:
                note(f"verify: WARN --diff-base {args.diff_base} does not resolve in the tree; {VERIFY_BASE_ENV} not set")
            # The Heat hold (verify-slot.py contract 7): a step a heat stop ended goes back in line and every step
            # reruns from the beginning, under a fresh deadline. Every slot wait, heat hold and heat-stopped run counts
            # against W (t0 is taken before the first acquire), and a pass starts only while W remains.
            t0 = time.monotonic()
            why = {"heat": None}   # acquire's: the hold of its last poll (a heat level or a Capacity label), or None
            stopped = None         # the hold of the last stop (the heat level, or the Capacity stop's label)
            first = True
            while True:
                # Each pass starts clean: no verdict, no step or signal, no live step, no slot, no Flake record and no
                # alone record.
                rc = None
                flake = None
                alone = None
                result["ended"] = "running"
                result.pop("step", None)
                result.pop("signal", None)
                _live["proc"] = _live["heat"] = None
                if slot is not None:
                    slot.release()  # a close, never LOCK_UN (verify-slot.py's contract)
                    slot = None
                if slotted:
                    # The Integration priority (p23-4): wait for a verify slot BEFORE the deadline starts, so the wait
                    # never counts against --timeout. An unusable slots dir fails open: unslotted, still guarded, with
                    # no heat watch, and that pass is the last. The first pass always tries (a W of 0: one try); a
                    # re-queue only while W remains.
                    budget = args.slot_wait - (0.0 if first else time.monotonic() - t0)
                    tries, first = first or budget > 0, False
                    waiting = time.monotonic()
                    try:
                        # restart=stopped: after a Capacity stop the re-queue also waits for memory below warning
                        # (verify-slot.py contract 7's restart hold, p39-7), its waiter file dropped meanwhile.
                        slot = (VS.acquire(args.slots, max_wait=max(0.0, budget), priority=True, kind="verify", why=why,
                                           on_wait=lambda m: note(f"verify: {m}"), restart=stopped) if tries else None)
                    except VS.SlotDirError as e:
                        note(f"verify: WARN {e}; running unslotted")
                    else:
                        if slot is None:
                            if why["heat"] is not None or stopped is not None:
                                h = why["heat"] if why["heat"] is not None else stopped
                                note(f"verify: no verdict: {VS.while_words(h, hot='the Mac was too hot')} within "
                                     f"{args.slot_wait:g}s; verifier not run to a verdict (rc heat)")
                                rc = "heat"
                                result["ended"] = "heat"
                            else:
                                held = VS.held_by(args.slots) or "none read held"
                                note(f"verify: no verify slot within {args.slot_wait:g}s (held: {held}); "
                                     "verifier not run")
                                rc = "noslot"
                                result["ended"] = "noslot"
                            if rec is not None:
                                rec["waited"] = time.monotonic() - waiting
                            break
                        note(f"== verify slot {slot.index + 1} of {args.slots} after {slot.waited:.0f}s")
                        VS.write_holder(slot, {"pid": os.getpid(), "guard": None, "group": None, "cwd": str(tree),
                                               "since": rr._stamp(datetime.now()), "kind": "verify"})
                if rec is not None:
                    # p29-10: the suite's start, after the slot and before the deadline; a stop here takes the signal
                    # path below (reraise), and the record's own write never swallows it.
                    state = rr.tree_state(tree)
                    rec["sha"] = state.get("sha")
                    rec["t0"] = time.monotonic()   # before the write: a stop delivered as it ends still gets its end
                    rr.suite_started(rec["rollout"], rec["task"], rec["suite"], rec["by"], "lead", state,
                                     tasks_dir=rec["tasks_dir"], waited=slot.waited if slot is not None else None,
                                     reraise=(_Signalled,), written=rec["written"])
                deadline = time.monotonic() + args.timeout
                steps = ([("env_bootstrap", args.bootstrap)] if args.bootstrap else []) + [("verifier", args.verifier)]
                heat_step = heat_where = None
                for name, cmd in steps:
                    note(f"== {name}: {cmd}")
                    if name == "verifier" and flake_on:
                        flake = _flake_record(tree_sha, args.diff_base, "red", "signal")   # until the check decides
                    if name == "verifier" and alone_on:
                        alone = _alone_record(tree_sha)   # unfinished (`signal`) until the check decides
                    # The step's own output, by the log's size before it starts and as it returns: this pass's pair.
                    span0 = os.fstat(log.fileno()).st_size
                    got = _run_step(cmd, str(tree), log, deadline, guard=slotted, slot=slot, env=step_env)
                    span1 = os.fstat(log.fileno()).st_size
                    if got is VS.HEAT_STOPPED:
                        heat_step = name
                        break
                    if got is TIMED_OUT:
                        note(f"verify: timed out after {args.timeout:g}s during the {name}; killed its process group (rc 124)")
                        rc = 124
                        result.update(ended="deadline", step=name)
                        if alone is not None:
                            alone["why"] = "first-timeout"   # the verifier's own deadline: nothing to confirm
                        if flake is not None:
                            # A timeout names no failing test, so it is never a Flake: red, logged as load (ADR 0051).
                            flake = _flake_record(tree_sha, args.diff_base, "red", "timeout",
                                                  timeout={"run": "first", "seconds": max(1, int(round(args.timeout)))})
                        break
                    note(f"== {name} rc {got}")
                    if name == "env_bootstrap" and got != 0:
                        note("env_bootstrap failed; verifier not run")
                        rc = got
                        result["ended"] = "bootstrap"
                        break
                    if name == "verifier":
                        # Only the verifier's own rc is the verdict: a green bootstrap sets nothing, so a verifier
                        # step that never starts (a raise) leaves no rc, which reads as red.
                        rc = got
                        result["ended"] = "done"
                        if flake is not None:
                            try:
                                rc, flake = _flake_check(args, tree, tree_sha, log, log_path, note, slotted, slot, rc,
                                                         verify_t0, step_env)
                            except _FlakeHeatStop as h:
                                # A heat stop in the named re-run or the confirming run is no verdict, as in the first
                                # run: this pass goes back in line, and the next reruns every step from a clean result.
                                heat_step, heat_where = name, FLAKE_RUN_LABELS[h.run]
                            else:
                                if flake["timeout"] is not None:
                                    # A deadline in the named re-run or the confirming run: the suite ends timeout.
                                    result.update(ended="deadline", step=name)
                        if alone is not None:
                            if rc == 0:
                                alone["why"] = "green"
                            else:
                                try:
                                    _alone_check(args, tree, log, log_path, note, slotted, slot, rc, verify_t0,
                                                 step_env, alone, (span0, span1))
                                except _FlakeHeatStop as h:
                                    # A heat stop in an alone re-run is no verdict either: back in line, and the next
                                    # pass reruns every step with a fresh record and its own offsets.
                                    heat_step, heat_where = name, FLAKE_RUN_LABELS[h.run]
                if heat_step is None:   # only a watched step (a slot held) is ever heat-stopped
                    break
                stopped = _live["heat"]
                note(f"verify: {VS.stop_words(stopped)} during the {heat_where or heat_step}: stopped its process "
                     "group, no verdict; back in line")
                if rec is not None:
                    # p29-10: the heat-stopped pass's suite ends `heat` (no verdict, no rc) once its slot is released,
                    # with stops held for the write, so a stop meanwhile ends no suite twice; the next pass is a suite
                    # of its own.
                    with rr._signals_held():
                        if slot is not None:
                            slot.release()  # a close, never LOCK_UN (verify-slot.py's contract)
                            slot = None
                        _suite_end(rec, None, {"ended": "heat-stop", "step": heat_step}, log_path, args)
                        _suite_pass(rec)
    except _Signalled as s:
        if _live["proc"] is not None:
            _stop_live(_live["proc"])
        rc = 128 + s.signum
        result.update(ended="signal", signal=s.signum)
        try:
            with open(log_path, "ab") as log:
                log.write(f"verify: stopped by signal {s.signum}; killed the process group (rc {rc})\n".encode())
        except OSError:
            pass
    finally:
        for s in SIGNALS:
            signal.signal(s, signal.SIG_IGN)
        if slot is not None:
            slot.release()  # a close, never LOCK_UN (verify-slot.py's contract)
        if added:
            git(os.path.expanduser(args.repo), "worktree", "remove", "--force", "--force", str(tree))
            git(os.path.expanduser(args.repo), "worktree", "prune")
        if flake is not None:
            # Before the rc, which stays the last file written: a reader that sees the rc sees this run's record.
            try:
                _write_atomic(flake_path, json.dumps(flake, ensure_ascii=False) + "\n")
            except OSError:
                pass
        if alone is not None:
            # Before the rc too: the capture that sees the rc sees this run's record, finished or `signal`.
            try:
                _write_atomic(alone_path, json.dumps(alone, ensure_ascii=False) + "\n")
            except OSError:
                pass
        if rc is not None:
            if outcome_path:
                # --outcome's result is the outcome file alone: no O.rc, the file heartbeat clause (4) acts on.
                result["rc"] = rc
                _write_atomic(outcome_path, json.dumps(result) + "\n")
            else:
                _write_atomic(rc_path, f"{rc}\n")
        # p29-10: the suite's end, after the rc or outcome file, with signals ignored, so recording never delays the
        # result a caller waits on and only a SIGKILL cuts it (a started line with no ended line).
        if rec is not None:
            _suite_end(rec, rc, result, log_path, args)
    print(f"verify: rc={rc} (log {log_path})")
    if rc == "noslot":
        return 75
    if rc == "heat":
        return VS.HEAT_EXIT
    return rc if isinstance(rc, int) and 0 <= rc <= 255 else 1


def _flake_check(args, tree, sha, log, log_path, note, slotted, slot, rc, t0, env=None):
    """The Flake check on a finished first run (ADR 0050): (the final rc, the flake record). Green (rc 0) is green. A
    red reads its failing ids from the first run's log section (rr._failing_ids) and places them (rr.flake_verdict):
    anything but `candidates` is red at once; else, with --named-rerun, the named re-run, then one confirming verifier
    run, each under the slot and guard the first run held and its own deadline (_flake_deadline). The named re-run's
    red keeps its rc, the confirming run's red its own; the confirming run's green makes the rc 0 and each first-run
    id a Flake. A heat stop in either run raises _FlakeHeatStop: no verdict, and the caller's pass goes back in line.
    The ids are the last pass's first run's: rr._failing_ids reads the log's last `== verifier:` section. Both runs get
    `env`, the first run's step env, so they see the same THREAD_VERIFY_BASE and reach the same set (ADR 0062)."""
    base = args.diff_base
    if rc == 0:
        return 0, _flake_record(sha, base, "green")
    with open(log_path, errors="replace") as fh:
        ids = rr._failing_ids(fh)
    diff = _diff_files(str(tree), base) if ids else set()
    placed = rr.flake_verdict(ids, str(tree), diff)
    verdict = placed["verdict"]

    def red(why, code=rc, **kw):
        return code, _flake_record(sha, base, "red", why, ids, placed["touched"], **kw)

    if verdict != "candidates":
        note(f"verify: Flake check: red at once ({verdict}): " + (", ".join(ids[:10]) or "no failing test named"))
        return red(verdict)
    if not args.named_rerun:
        note("verify: Flake check: red (no --named-rerun, so the failing tests cannot be re-run by name)")
        return red("no-named-rerun")
    quoted = " ".join(shlex.quote(i) for i in ids)
    for run, cmd in (("named", args.named_rerun.replace(rr.NAMED_RERUN_SLOT, quoted)), ("confirm", args.verifier)):
        label = FLAKE_RUN_LABELS[run]
        deadline = _flake_deadline(args, t0)
        if deadline is None:
            note(f"verify: Flake check: red (no harness time left for {FLAKE_RUN_WORDS[run]})")
            return red("no-time")
        started = time.monotonic()
        note(f"== {label}: {cmd}")
        got = _run_step(cmd, str(tree), log, deadline, guard=slotted, slot=slot, env=env)
        if got is VS.HEAT_STOPPED:
            raise _FlakeHeatStop(run)
        if got is TIMED_OUT:
            secs = max(1, int(round(deadline - started)))
            note(f"verify: timed out after {secs}s during {FLAKE_RUN_WORDS[run]}; killed its process group (rc 124)")
            return red("timeout", 124, timeout={"run": run, "seconds": secs})
        note(f"== {label} rc {got}")
        if got != 0:
            note(f"verify: Flake check: red ({FLAKE_RUN_WORDS[run]} failed again)")
            return red("named-red" if run == "named" else "confirm-red", got)
    note("verify: Flake check: green on the confirming run; a Flake: " + ", ".join(ids))
    return 0, _flake_record(sha, base, "flake", "", ids, [], ids)


def _alone_check(args, tree, log, log_path, note, slotted, slot, rc, t0, env, rec, span):
    """The alone check on a red first run (--alone-rerun; ADR 0050's 2026-12-03 amendment, the header's paragraph):
    fills `rec`, the caller's <out>.alone.json dict, in place, and never changes verify's rc. It reads the verifier
    step's own output by `span`, the byte offsets verify took around the step (_log_span), places the failed suites
    (rr.section_ids, rr.failing_suites, rr.alone_plan) and, when every one is a test file and a command is declared,
    runs each file once more alone under the slot and guard the first run held, with `env`, its step env, and its own
    deadline (_flake_deadline). It ends at the first file that is not green alone; why is '' only when every file ran,
    exited 0 and printed its ok line (rr.alone_ran, on that re-run's own bytes). A heat stop raises
    _FlakeHeatStop("alone")."""
    lines = _log_span(log_path, *span)
    suites = rr.failing_suites(lines)
    plan = rr.alone_plan(rr.section_ids(lines), suites, str(tree), rc, args.alone_rerun)
    tests = {}
    for s in suites:
        f = rr.flake_file(s["label"], str(tree))
        if f is not None:
            tests.setdefault(f, [])
            tests[f] += [x for x in s["tests"] if x not in tests[f]]
    rec["suites"] = suites
    rec["unplaced"] = plan["unplaced"]
    rec["files"] = [{"file": f, "rc": None, "ran": False, "tests": tests.get(f, [])} for f in plan["files"]]
    if plan["why"]:
        rec["why"] = plan["why"]
        note(f"verify: alone check: nothing re-run ({plan['why']}): "
             + (", ".join(s["label"] for s in suites[:10]) or "no failed suite read"))
        return
    for entry in rec["files"]:
        f = entry["file"]
        deadline = _flake_deadline(args, t0)
        if deadline is None:
            rec["why"] = "no-time"
            note(f"verify: alone check: no harness time left for the alone re-run of {f}")
            return
        cmd = args.alone_rerun.replace(rr.NAMED_RERUN_SLOT, shlex.quote(f))
        started = time.monotonic()
        note(f"== {FLAKE_RUN_LABELS['alone']}: {cmd}")
        span0 = os.fstat(log.fileno()).st_size
        got = _run_step(cmd, str(tree), log, deadline, guard=slotted, slot=slot, env=env)
        span1 = os.fstat(log.fileno()).st_size
        if got is VS.HEAT_STOPPED:
            raise _FlakeHeatStop("alone")
        if got is TIMED_OUT:
            secs = max(1, int(round(deadline - started)))
            # Never `verify: timed out after …`: that line is the verifier's own deadline, which the capture reads.
            note(f"verify: alone re-run of {f} timed out after {secs}s; killed its process group")
            note(f"== {FLAKE_RUN_LABELS['alone']} rc timeout")
            entry["rc"] = "timeout"
            rec["why"] = "timeout"
            return
        note(f"== {FLAKE_RUN_LABELS['alone']} rc {got}")
        entry["rc"] = got
        if got != 0:
            rec["why"] = "red-again"
            note(f"verify: alone check: {f} failed again alone (rc {got})")
            return
        entry["ran"] = rr.alone_ran(_log_span(log_path, span0, span1), f)
        if not entry["ran"]:
            rec["why"] = "not-run"
            note(f"verify: alone check: the re-run exited 0 without the harness's `{f}: ok (<N>s)` line: not run")
            return
    rec["why"] = ""
    note("verify: alone check: green alone: " + ", ".join(e["file"] for e in rec["files"]))


def _flake_deadline(args, t0):
    """A Flake-check run's deadline: --timeout from now, capped where the lead's harness bound (less its margin) ends,
    counted from verify's own start; None when that leaves under a second."""
    cap = t0 + _harness_s() - rr.VERIFY_HARNESS_MARGIN
    now = time.monotonic()
    if cap - now < 1:
        return None
    return min(now + args.timeout, cap)


# ---- base-moved: why main moved (p29-10, ADR 0051) ---------------------------------------------------------------

FETCH_TIMEOUT = 60   # the line's caps are run_record.py's: MAX_MOVERS, MAX_NON_INERT and MAX_GLOBS


def _pr_number(value):
    """argparse type for base-moved --pr: a positive PR number (merge-task.sh normalises a URL to it first)."""
    if not re.fullmatch(r"[1-9][0-9]*", value or ""):
        raise argparse.ArgumentTypeError(f"not a PR number: {value!r}")
    return int(value)


def _merged_prs():
    """[(rollout, task, pr)] for every `merged` line carrying a pr in every rollout's Run record (the reserved files
    never read). Unscoped: _mover matches each pr, a URL on owner/name and a bare number on the PR index's task."""
    run_record = rr._run_record()
    try:
        base = run_record.events_dir()
        names = sorted(os.listdir(base))
    except (OSError, ValueError):
        return []
    out = []
    reserved = {r + ".jsonl" for r in run_record.RESERVED}
    for name in names:
        if not name.endswith(".jsonl") or name in reserved:
            continue
        try:
            lines = rr._record_lines(os.path.join(base, name))[0]
        except OSError:
            continue
        for d in lines:
            if d.get("kind") == "merged" and d.get("pr") not in (None, "") and isinstance(d.get("task"), str):
                out.append((d.get("rollout") or name[:-6], d["task"], d["pr"]))
    return out


def _mover(sha, n, owner_repo, index, merged):
    """One commit that moved main: a rollout's merge (source record: a `merged` line names its PR, a URL matched on
    owner/name ignoring case, or a bare number whose line's task is the PR index's task; source note: else the PR's
    task note carries `rollout:`), or a peer's push (anything else, a PR-less commit included)."""
    mover = {"sha": sha, "kind": "peer"}
    if not n:
        return mover
    mover["pr"] = int(n)
    index_task = Path(index[n]).stem.lower() if n in index else None
    for rollout, task, pr in merged:
        u = rr.PR_URL_RE.match(pr) if isinstance(pr, str) else None
        if u:
            hit = u.group(2) == n and bool(owner_repo) and u.group(1).lower() == owner_repo.lower()
        else:
            num = rr.PR_NUM_RE.match(str(pr))
            hit = bool(num) and num.group(1) == n and index_task is not None and task == index_task
        if hit:
            mover.update(kind="rollout", rollout=rollout, task=task, source="record")
            return mover
    if n in index:
        try:
            note = rr.Note(Path(index[n]))
        except (OSError, ValueError):
            return mover
        ro = rr._note_rollout(note)
        if ro:
            mover.update(kind="rollout", rollout=ro.lower(), task=Path(index[n]).stem.lower(), source="note")
    return mover


def cmd_base_moved(args):
    """merge-task.sh's exit-3 record (p29-10): find the task whose note's pr: names --pr, fetch origin's default, read
    the first-parent commits base..main and classify each (_mover), run the Inert path test over base..main, and
    record one base-moved line in the task's rollout record. Prints one JSON line; exit 0 always (2 on usage)."""
    repo = Path(os.path.expanduser(args.repo))
    out = {"written": False, "why": ""}
    try:
        url = out_of(git(repo, "remote", "get-url", "origin"))
        m = re.search(r"github\.com[:/]+([^/\s]+/[^/\s]+?)(?:\.git)?/*$", url)
        owner_repo = m.group(1) if m else ""
        tasks_dir = Path(os.path.expanduser(args.tasks_dir)) if args.tasks_dir else rr.DEFAULT_TASKS_DIR
        index = _pr_index(tasks_dir, owner_repo)
        path = index.get(str(args.pr))
        note = rr.Note(Path(path)) if path else None
        rollout = rr._note_rollout(note) if note is not None else None
        if not rollout:
            out["why"] = (f"no task note's pr: names #{args.pr}" if note is None
                          else f"{Path(path).stem} names no rollout")
            print(json.dumps(out))
            return 0
        fields = {"repo": owner_repo or str(repo), "pr": args.pr, "base": args.base, "main": args.main}
        error, movers, total, inert = None, [], 0, None
        run_record = rr._run_record()
        try:
            f = subprocess.run(["git", "-C", str(repo), "fetch", "--quiet", "origin", args.default], capture_output=True,
                               text=True, env=ENV, timeout=FETCH_TIMEOUT)
            if f.returncode != 0:
                error = f"git fetch origin {args.default} failed: {why(f)}"
        except subprocess.TimeoutExpired:
            error = f"git fetch origin {args.default} timed out after {FETCH_TIMEOUT} s"
        except OSError as e:
            error = f"git fetch origin {args.default} would not run: {e}"
        if error is None:
            p = git(repo, "rev-list", "--first-parent", "--reverse", f"{args.base}..{args.main}")
            if p.returncode != 0:
                error = f"main {args.main[:12]} is not readable here: {why(p)}"
            else:
                commits = out_of(p).split()
                total = len(commits)
                merged = _merged_prs()
                for c in commits[:run_record.MAX_MOVERS]:
                    subject = out_of(git(repo, "log", "-1", "--format=%s", c))
                    movers.append(_mover(c, _pr_of_subject(subject), owner_repo, index, merged))
        if error is None:
            try:
                ip = _load_inert()
                res = ip.RS.resolve(repo=str(repo))
                globs = list(res["inert_paths"]["value"])
                pt = ip.path_test(str(repo), args.base, args.main, globs)
                paths = pt["changed"]
                fields.update(pathsTotal=len(paths), nonInert=pt["nonInert"][:run_record.MAX_NON_INERT])
                if globs:
                    fields["globs"] = globs[:run_record.MAX_GLOBS]
                inert = bool(globs) and bool(paths) and not pt["nonInert"]
            except Exception as e:  # noqa: BLE001 — the settings or the test failed: null beside its error
                error = f"inert test: {type(e).__name__}: {e}"
        fields.update(inertOnly=inert, moversTotal=total, movers=movers)
        if error is not None:
            fields["error"] = error.replace("\n", " ")[:200]
        if args.refusal is not None and args.refusal >= 1:
            fields["refusal"] = args.refusal
        out.update(rollout=rollout.lower(), task=Path(path).stem.lower(), **fields)
        out["written"] = bool(rr._event(rollout, "base-moved", Path(path).stem, fields))
    except Exception as e:  # noqa: BLE001 — recording never changes merge-task's exit
        out["why"] = f"{type(e).__name__}: {e}"
    print(json.dumps(out))
    return 0


# ---- ci-headroom: each required job's time against its limit (ADR 0073 d5) -------------------------------------------

CI_GH_TIMEOUT = 20      # seconds per gh call: a bounded read, never a live poll
CI_MAX_RUNS = 4         # workflow runs read per merge: the worst case is 5 calls of CI_GH_TIMEOUT
GH_DEFAULT_TIMEOUT_MINUTES = 360   # GitHub's own limit for a job that declares no timeout-minutes
JOB_LINK_RE = re.compile(r"/actions/runs/([0-9]+)/job/([0-9]+)")
WORKFLOW_KEY_RE = re.compile(r"([A-Za-z_][A-Za-z0-9_-]*)\s*:\s*(?:#.*)?$")
WORKFLOW_FIELD_RE = re.compile(r"(name|timeout-minutes|if|needs)\s*:\s*(.*)$")
WORKFLOW_FIELDS = {"name": "name", "timeout-minutes": "timeout", "if": "if", "needs": "needs"}
EXPR_RE = re.compile(r"\$\{\{.*?\}\}")
# A roll-up check's job-level `if:` (p54-11): it runs whatever its needed jobs concluded, so its own result is theirs.
AGG_IF_RE = re.compile(r"\balways\s*\(\s*\)|!\s*cancelled\s*\(\s*\)")


def _yaml_scalar(text):
    """A one-line YAML scalar: its comment cut and its quotes taken off ("" for none)."""
    v = text.strip()
    if v[:1] in ("'", '"'):
        end = v.find(v[0], 1)
        return v[1:end] if end > 0 else v[1:]
    return re.split(r"\s+#", v, 1)[0].strip()


def _yaml_keys(text):
    """A job's one-line `needs:` value as its list of keys: a bare or quoted string, or a flow list (`[a, 'b']`, a
    trailing comment cut); [] for an empty value (a block list may follow); None when a flow list never closes."""
    v = text.strip()
    if v.startswith("["):
        end = v.find("]")
        if end < 0:
            return None
        return [k for k in (_yaml_scalar(x) for x in v[1:end].split(",")) if k]
    k = _yaml_scalar(v)
    return [k] if k else []


def _workflow_jobs(text):
    """(the workflow's top-level name or None, [{key, name, timeout, if, needs}]) of one workflow file, read line by line
    (stdlib only, no YAML parser): the keys one level under a top-level `jobs:`, and each job's own `name:`,
    `timeout-minutes:`, `if:` and `needs:` (the first level under its key; a step's are deeper, so never read). `needs`
    is a list of keys ([] when the job declares none): a bare or quoted string, a flow list, or a block list of `- a`
    lines under an empty `needs:`, at its indent or deeper, ended by the next line at that indent that is no `- ` item;
    None when it cannot be read (a flow list that never closes, a deeper line in a block list that is no item)."""
    name, jobs, in_jobs, job_indent, child_indent, cur, block = None, [], False, None, None, None, False
    for raw in text.splitlines():
        s = raw.strip()
        if not s or s.startswith("#"):
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        if indent == 0:
            in_jobs, job_indent, cur, block = bool(re.match(r"jobs\s*:\s*(?:#.*)?$", s)), None, None, False
            m = re.match(r"name\s*:\s*(.*)$", s)
            if m:
                name = _yaml_scalar(m.group(1)) or None
            continue
        if not in_jobs:
            continue
        if job_indent is None:
            job_indent = indent
        if indent == job_indent:
            m = WORKFLOW_KEY_RE.match(s)
            cur = {"key": m.group(1), "name": None, "timeout": None, "if": None, "needs": []} if m else None
            if cur is not None:
                jobs.append(cur)
            child_indent, block = None, False
            continue
        if cur is None or indent < job_indent:
            continue
        if child_indent is None:
            child_indent = indent
        if block:   # the `- a` items of a block-list `needs:`, at its indent or deeper
            if s.startswith("- ") and indent >= child_indent:
                k = _yaml_scalar(s[2:])
                if k and cur["needs"] is not None:
                    cur["needs"].append(k)
                continue
            if indent > child_indent:
                cur["needs"] = None   # a deeper line that is no item: not a list this reader can read
                continue
            block = False
        if indent == child_indent:
            m = WORKFLOW_FIELD_RE.match(s)
            if m:
                field = WORKFLOW_FIELDS[m.group(1)]
                if field == "needs":
                    cur["needs"] = _yaml_keys(m.group(2))
                    block = cur["needs"] == []
                else:
                    cur[field] = _yaml_scalar(m.group(2))
    return name, jobs


def _job_matches(job, check):
    """Whether a workflow job is the one a check names: its `name:` with each `${{ }}` expression matching any text,
    else its key; a name holding no expression may carry GitHub's ` (<matrix values>)` suffix. A name that is only
    expressions matches nothing (merge-gate.py's rule: a wildcard needs some literal text), so it never lends its limit,
    or its shape, to every check after it."""
    parts = EXPR_RE.split(job["name"] or job["key"])
    if len(parts) > 1 and not "".join(parts).strip():
        return False
    body = ".+?".join(re.escape(x) for x in parts)
    return re.fullmatch(body + ("" if len(parts) > 1 else r"(?: \(.*\))?"), check) is not None


def _rollup(wjobs, check):
    """The roll-up job a required check names in one workflow file (p54-11, ADR 0084 Decided for you 12): the one job
    that matches the check and has the aggregator shape, a readable non-empty `needs:` and a job-level `if:` holding
    `always()` or `!cancelled()`, so it runs whatever its needed jobs concluded and its own result is theirs. None when
    no job has that shape, or when more than one does (ambiguous: the check is read as itself, today's path)."""
    hits = [j for j in wjobs if j.get("needs") and AGG_IF_RE.search(j.get("if") or "") and _job_matches(j, check)]
    return hits[0] if len(hits) == 1 else None


def _needs_closure(wjobs, job):
    """(the workflow jobs a job's `needs:` reaches, transitively, in the same file, readable): breadth first in `needs:`
    order, a cycle guarded by a seen set, never the job itself, and a key the file lacks ignored. readable is False when
    the job's or a reached job's `needs:` could not be read."""
    by_key = {j["key"]: j for j in wjobs}
    seen, out, readable = {job["key"]}, [], job.get("needs") is not None
    todo = list(job.get("needs") or [])
    while todo:
        k = todo.pop(0)
        if k in seen:
            continue
        seen.add(k)
        j = by_key.get(k)
        if j is None:
            continue
        out.append(j)
        if j.get("needs") is None:
            readable = False
            continue
        todo.extend(j["needs"])
    return out, readable


def _stands_for(wjobs, roll, run_jobs, own_id):
    """([(run job, workflow job)], complete): the run's jobs a roll-up stands for, each mapped to the first job of the
    roll-up's needs closure whose `_job_matches` its name, never the roll-up's own run job (by databaseId). complete is
    False when the closure is unreadable or a closure job maps to no run job (a reusable workflow's `a / b` callee, a
    name that is only expressions, a renamed job): then nothing is proven of it."""
    closure, readable = _needs_closure(wjobs, roll)
    pairs, mapped = [], set()
    for rj in run_jobs:
        name = rj.get("name")
        if rj.get("databaseId") == own_id or not isinstance(name, str):
            continue
        hits = [i for i, wj in enumerate(closure) if _job_matches(wj, name)]
        if hits:
            pairs.append((rj, closure[hits[0]]))
            mapped.update(hits)
    return pairs, readable and len(mapped) == len(closure)


def _job_limit(job):
    """(timeoutMinutes, limitSource) for a matched workflow job: its own plain number, GitHub's default when it declares
    none, else (None, unread): an expression, or a value that is no whole number >= 1."""
    t = job["timeout"]
    if t is None or t == "":
        return GH_DEFAULT_TIMEOUT_MINUTES, "default"
    if re.fullmatch(r"[0-9]+", t) and int(t) >= 1:
        return int(t), "workflow"
    return None, "unread"


def _workflows(repo, shas):
    """[(name, path, jobs)] for each .github/workflows/*.yml|yaml at the first of shas this repo holds, the name
    GitHub shows (the file's `name:`, else its path); None when no sha resolves."""
    for sha in shas:
        if not sha or git(repo, "cat-file", "-e", f"{sha}^{{commit}}").returncode != 0:
            continue
        p = git(repo, "ls-tree", "--name-only", sha, "--", ".github/workflows/")
        out = []
        for path in out_of(p).splitlines() if p.returncode == 0 else []:
            if not path.endswith((".yml", ".yaml")):
                continue
            t = git(repo, "show", f"{sha}:{path}")
            if t.returncode == 0:
                name, jobs = _workflow_jobs(t.stdout)
                out.append((name or path, path, jobs))
        return out
    return None


def _gh(gh_bin, *argv):
    """One bounded gh read: (rc, stdout); a timeout or an unrunnable gh reads as rc None."""
    try:
        p = subprocess.run([gh_bin, *argv], capture_output=True, text=True, env=ENV, timeout=CI_GH_TIMEOUT,
                           stdin=subprocess.DEVNULL)
        return p.returncode, p.stdout
    except (OSError, subprocess.TimeoutExpired):
        return None, ""


def _job_seconds(job):
    """A job's seconds, completedAt - startedAt, or None when either is missing (GitHub's zero time included)."""
    try:
        a = datetime.fromisoformat(str(job.get("startedAt")).replace("Z", "+00:00"))
        b = datetime.fromisoformat(str(job.get("completedAt")).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None
    if a.year < 2000 or b.year < 2000 or b < a:
        return None
    return int((b - a).total_seconds())


def _required_checks(repo, args, out):
    """ci-headroom's and check-red's one opening (the module docstring's two commands): the PR's owner/repo from
    origin, the task note whose `pr:` names --pr and that note's rollout, then one bounded `gh pr checks N --required`
    read (the plain table off a TTY: name, state, elapsed, link, description). (owner/repo, rollout, task, gh's rc,
    [(check, state, run id, job id)] of each Actions row, the table's order), or None once out's `why` says why it
    stopped: no GitHub origin (before the vault walk: with no owner/repo, any repo's PR URL of this number would match),
    no note, or a note naming no rollout (no gh call)."""
    url = out_of(git(repo, "remote", "get-url", "origin"))
    m = re.search(r"github\.com[:/]+([^/\s]+/[^/\s]+?)(?:\.git)?/*$", url)
    owner_repo = m.group(1) if m else ""
    if not owner_repo:
        out["why"] = "no GitHub origin"
        return None
    tasks_dir = Path(os.path.expanduser(args.tasks_dir)) if args.tasks_dir else rr.DEFAULT_TASKS_DIR
    path = _pr_index(tasks_dir, owner_repo).get(str(args.pr))
    note = rr.Note(Path(path)) if path else None
    rollout = rr._note_rollout(note) if note is not None else None
    if not rollout:
        out["why"] = (f"no task note's pr: names #{args.pr}" if note is None
                      else f"{Path(path).stem} names no rollout")
        return None
    task = Path(path).stem.lower()
    out.update(rollout=rollout.lower(), task=task)
    rc, table = _gh(args.gh_bin, "pr", "checks", str(args.pr), "-R", owner_repo, "--required")
    rows = []
    for line in table.splitlines():
        cols = line.split("\t")
        link = JOB_LINK_RE.search(cols[3]) if len(cols) > 3 else None
        if cols[0].strip() and link:
            rows.append((cols[0].strip(), cols[1].strip(), int(link.group(1)), int(link.group(2))))
    return owner_repo, rollout, task, rc, rows


def _check_jobs(workflows, wf_name, check, run_jobs, job_id):
    """How one required check maps to the jobs that decide it, ci-headroom's and check-red's one reading (p54-11): in
    the first workflow file the run ran (its workflowName or path; any file when it names none) holding a job that
    `_job_matches` the check, (that job, pairs, complete). pairs is None when the check is no roll-up there (it stands
    for itself), else `_stands_for`'s [(run job, workflow job)] of the jobs it needs, and complete whether they are
    proven. (None, None, True) when no file holds a matching job."""
    for name, wpath, wjobs in workflows or []:
        if wf_name and wf_name not in (name, wpath):
            continue
        hit = next((j for j in wjobs if _job_matches(j, check)), None)
        if hit is None:
            continue
        roll = _rollup(wjobs, check)
        if roll is None:
            return hit, None, True
        pairs, complete = _stands_for(wjobs, roll, run_jobs, job_id)
        return hit, pairs, complete
    return None, None, True


def cmd_ci_headroom(args):
    """merge-task.sh's CI headroom record (ADR 0073 d5): one ci-headroom line per required Actions job of a merged PR in
    its task's rollout record (the module docstring's ci-headroom), a roll-up check's read from the slowest of the jobs
    it needs and itself (p54-11). Prints one JSON line; exit 0 always (2 on usage)."""
    repo = Path(os.path.expanduser(args.repo))
    out = {"written": 0, "why": "", "jobs": []}
    try:
        got = _required_checks(repo, args, out)
        if got is None:
            print(json.dumps(out))
            return 0
        owner_repo, rollout, task, rc, checks = got
        rows = [(c, r, j) for c, _state, r, j in checks]   # (check name, run id, job id)
        if not rows:
            out["why"] = f"no required Actions job read (gh pr checks rc {rc})"
            print(json.dumps(out))
            return 0
        run_record = rr._run_record()
        try:
            seen = {d.get("job") for d in rr._record_lines(run_record.record_path(rollout))[0]
                    if d.get("kind") == "ci-headroom" and d.get("task") == task and str(d.get("pr")) == str(args.pr)}
        except (OSError, ValueError):
            seen = set()
        workflows = _workflows(repo, [args.head, args.merge])
        runs, unread_why = {}, {}   # run id -> its JSON; run id -> why it was not read
        # Only a run with a job not yet recorded is read, so a re-run reads none once all are, and reaches the runs
        # an earlier pass left past CI_MAX_RUNS.
        for i, run_id in enumerate(sorted({r for c, r, _j in rows if c[:run_record.CI_JOB_MAX] not in seen})):
            if i >= CI_MAX_RUNS:
                unread_why[run_id] = f"past CI_MAX_RUNS ({CI_MAX_RUNS})"
                continue
            # jobs and workflowName only: gh 2.43.1 (merge-task's gh) refuses a field it lacks (`attempt`), rc 1.
            rc, text = _gh(args.gh_bin, "run", "view", str(run_id), "-R", owner_repo, "--json", "jobs,workflowName")
            try:
                run = json.loads(text) if rc == 0 else None
            except ValueError:
                run = None
            if isinstance(run, dict):
                runs[run_id] = run
            else:
                unread_why[run_id] = ("gh timed out or did not run" if rc is None else f"gh rc {rc}" if rc != 0
                                      else "its JSON did not parse")
        unread = []   # a job of an unread run: no line, so a re-run on the already-merged path can fill it
        for check, run_id, job_id in rows:
            key = check[:run_record.CI_JOB_MAX]   # the name as the line stores it, on both sides of the re-run test
            if key in seen:
                continue
            run = runs.get(run_id)
            if run is None:
                unread.append(f"{key} (run {run_id}: {unread_why.get(run_id, 'not read')})")
                continue
            jobs = [j for j in run.get("jobs") or [] if isinstance(j, dict)]
            job = next((j for j in jobs if j.get("databaseId") == job_id), None) or \
                next((j for j in jobs if j.get("name") == check), None) or {}
            wf_name = run.get("workflowName")
            hit, pairs, complete = _check_jobs(workflows, wf_name, check, jobs, job_id)
            limit, source = _job_limit(hit) if hit is not None else (None, "unread")
            seconds, conclusion, shard = _job_seconds(job), job.get("conclusion"), None
            if pairs is not None:
                # A roll-up check stands for the jobs it needs (p54-11): its line is the slowest of those jobs and itself,
                # against that job's own limit; nothing proven of them (one maps to no run job) reads unread.
                if not complete:
                    seconds, limit, source = None, None, "unread"
                else:
                    best, best_s = None, -2
                    for rj, wj in pairs + [(job, None)]:
                        s = _job_seconds(rj)
                        if (-1 if s is None else s) > best_s:
                            best, best_s = (rj, wj), (-1 if s is None else s)
                    if best[1] is not None:   # a needed job is the slowest; the required job itself keeps today's line
                        seconds, conclusion = _job_seconds(best[0]), best[0].get("conclusion")
                        limit, source = _job_limit(best[1])
                        shard = str(best[0].get("name"))[:run_record.CI_JOB_MAX]
            fields = {"repo": owner_repo, "pr": args.pr, "job": key,
                      "seconds": seconds, "timeoutMinutes": limit, "limitSource": source,
                      "conclusion": str(conclusion).lower()[:40] if conclusion else None, "runId": run_id}
            if isinstance(wf_name, str) and wf_name:
                fields["workflow"] = wf_name
            if shard is not None:
                fields["shard"] = shard
            if rr._event(rollout, "ci-headroom", task, fields):
                out["written"] += 1
            seen.add(key)
            out["jobs"].append(fields)
        if unread:
            out["why"] = (f"{len(unread)} required job(s) of an unread run not recorded, left for a re-run: "
                          + "; ".join(unread))
    except Exception as e:  # noqa: BLE001 — recording never changes merge-task's exit
        out["why"] = f"{type(e).__name__}: {e}"
    print(json.dumps(out))
    return 0


# ---- check-red: the suites a genuine red at merge names (p64-8, ADR 0088 d6) -----------------------------------------

# failed jobs whose logs one check-red reads: with CI_MAX_RUNS run reads, the worst case is 11 calls of CI_GH_TIMEOUT
CHECK_RED_MAX_JOBS = 6


def _red_job_suites(gh_bin, owner_repo, name, job_id):
    """The suites one failed job's log names (rr._job_suites over its kept tail), or its one `(log unreadable)` name."""
    with tempfile.TemporaryFile() as fh:
        rc, code, _out, _err = rr._master_gh(gh_bin, ["api", f"repos/{owner_repo}/actions/jobs/{job_id}/logs"],
                                             CI_GH_TIMEOUT, out=fh)
        if rc != 0:
            why = f"HTTP {code}" if code else ("gh timed out" if rc == "timeout" else f"gh rc {rc}")
            return [f"{name} (log unreadable: {why})"]
        fh.flush()
        text, _cut = rr._log_tail(fh, rr.MASTER_LOG_MAX_BYTES)
    return rr._job_suites(text, name)


def _red_jobs(gh_bin, repo, owner_repo, head, rows):
    """[(job name, job id)] whose logs name the red required checks' suites, each job once, in the table's order (the
    module docstring's check-red). A check that is a roll-up at head (_rollup, any workflow file) has its run read
    once (`gh run view <run> --json jobs,workflowName`, at most CI_MAX_RUNS runs) and stands, through _check_jobs, for
    the jobs it needs that did not pass (a conclusion outside SHARDS_NEUTRAL): a roll-up runs no tests, so its own log
    names none. Any other check stands for itself, and so does a roll-up whose run was not read, whose needed jobs are
    not proven, or none of whose needed jobs failed."""
    workflows = _workflows(repo, [head]) or []
    rolls = {c for c, _r, _j in rows if any(_rollup(wjobs, c) is not None for _n, _p, wjobs in workflows)}
    runs = {}
    for run_id in sorted({r for c, r, _j in rows if c in rolls})[:CI_MAX_RUNS]:
        rc, text = _gh(gh_bin, "run", "view", str(run_id), "-R", owner_repo, "--json", "jobs,workflowName")
        try:
            run = json.loads(text) if rc == 0 else None
        except ValueError:
            run = None
        if isinstance(run, dict):
            runs[run_id] = run
    out, seen = [], set()
    for check, run_id, job_id in rows:
        stands, run = [(check, job_id)], runs.get(run_id) if check in rolls else None
        if run is not None:
            jobs = [j for j in run.get("jobs") or [] if isinstance(j, dict)]
            _hit, pairs, complete = _check_jobs(workflows, run.get("workflowName"), check, jobs, job_id)
            red = [(str(rj.get("name")), rj["databaseId"]) for rj, _wj in pairs or []
                   if isinstance(rj.get("databaseId"), int)
                   and str(rj.get("conclusion") or rj.get("status") or "-").lower() not in SHARDS_NEUTRAL]
            if complete and red:
                stands = red
        for name, jid in stands:
            if jid not in seen:
                seen.add(jid)
                out.append((name, jid))
    return out


def cmd_check_red(args):
    """merge-task.sh's genuine-red record (the module docstring's check-red): one check-red line naming the suites the
    PR's failed required Actions jobs name (a roll-up's, the jobs it needs that failed), in its task's rollout record.
    Prints one JSON line; exit 0 always."""
    repo = Path(os.path.expanduser(args.repo))
    out = {"written": 0, "why": "", "failing": []}
    try:
        got = _required_checks(repo, args, out)
        if got is None:
            print(json.dumps(out))
            return 0
        owner_repo, rollout, task, rc, checks = got
        rows = [(c, r, j) for c, state, r, j in checks if state == "fail"]   # (check name, run id, job id)
        if not rows:
            out["why"] = f"no red required Actions job read (gh pr checks rc {rc})"
            print(json.dumps(out))
            return 0
        failing = []
        for i, (name, job_id) in enumerate(_red_jobs(args.gh_bin, repo, owner_repo, args.head, rows)):
            failing += (_red_job_suites(args.gh_bin, owner_repo, name, job_id) if i < CHECK_RED_MAX_JOBS
                        else [f"{name} (log not read)"])
        run_record = rr._run_record()
        failing = sorted({f[:run_record.FAILING_NAME] for f in failing})[:run_record.MAX_FAILING]
        fields = {"repo": owner_repo, "pr": args.pr, "sha": args.head, "failing": failing,
                  "runs": sorted({r for _n, r, _j in rows})[:run_record.MAX_CHECK_RED_RUNS]}
        if rr._event(rollout, "check-red", task, fields):
            out["written"] = 1
        out["failing"] = failing
    except Exception as e:  # noqa: BLE001 — recording never changes merge-task's exit
        out["why"] = f"{type(e).__name__}: {e}"
    print(json.dumps(out))
    return 0


# ---- shards: a required check read through the jobs it stands for (p54-11, ADR 0084 Decided for you 12) ------------

SHARDS_NAMED = 8          # needed jobs one `shards:` line names before `+N more`
SHARDS_NEUTRAL = ("success", "skipped")   # a needed job concluded so says nothing against the roll-up


def cmd_shards(args):
    """merge-task.sh's reader of a roll-up check (the module docstring's shards). --check prints the names that are
    roll-ups at the head (exit 0 always); --jobs prints {"jobs": [...]} and exits 0 (an id reduced), 3 (none), 1."""
    repo = Path(os.path.expanduser(args.repo))
    if args.check is not None:
        try:
            files = _workflows(repo, [args.head]) or []
            for c in dict.fromkeys(args.check):
                if any(_rollup(wjobs, c) is not None for _n, _p, wjobs in files):
                    print(c)
        except Exception as e:  # noqa: BLE001 — a reader that fails names no roll-up: the caller reads as today
            print(f"lead-integrate shards: {type(e).__name__}: {e}", file=sys.stderr)
        return 0
    try:
        run = json.loads(Path(args.jobs).read_text())
    except (OSError, ValueError) as e:
        print(f"lead-integrate shards: {args.jobs} unreadable: {e}", file=sys.stderr)
        return 1
    if not isinstance(run, dict) or not isinstance(run.get("jobs"), list):
        print(f"lead-integrate shards: {args.jobs} is not a run's jobs object", file=sys.stderr)
        return 1
    jobs = [j for j in run["jobs"] if isinstance(j, dict)]
    files = _workflows(repo, [args.head])
    wf_name = run.get("workflowName")
    if files is not None and isinstance(wf_name, str) and wf_name:
        files = [f for f in files if wf_name in (f[0], f[1])]
    keep, drop, reduced = set(), set(), False   # indices into jobs: what the ids stand for; reduced roll-ups' own jobs
    for jid in args.job_id:
        i = next((n for n, j in enumerate(jobs) if j.get("databaseId") == jid), None)
        if i is None:
            continue
        check = jobs[i].get("name")
        roll = next(((r, wjobs) for _n, _p, wjobs in files or []
                     for r in [_rollup(wjobs, check)] if r is not None), None) if isinstance(check, str) else None
        if roll is None:
            keep.add(i)
            continue
        pairs, complete = _stands_for(roll[1], roll[0], jobs, jid)
        if not complete:
            print(f"lead-integrate shards: {check} (job {jid}): a job it needs maps to no job of the run, or its "
                  "needs cannot be read: not proven", file=sys.stderr)
            return 1
        said = [(rj, str(rj.get("conclusion") or rj.get("status") or "-").lower()) for rj, _wj in pairs]
        if all(c in SHARDS_NEUTRAL for _rj, c in said):
            keep.add(i)   # every job it needs passed or was skipped: the red is its own (the fallback)
            continue
        reduced = True
        drop.add(i)
        keep.update(n for n, j in enumerate(jobs) if any(j is rj for rj, _c in said))
        named = ", ".join(f"{rj.get('name')} ({c})" for rj, c in said[:SHARDS_NAMED])
        more = f", +{len(said) - SHARDS_NAMED} more" if len(said) > SHARDS_NAMED else ""
        print(f"shards: {check} (job {jid}) stands for: {named}{more}", file=sys.stderr)
    picked = [j for n, j in enumerate(jobs) if n not in drop] if args.whole else \
        [j for n, j in enumerate(jobs) if n in keep]
    print(json.dumps({"jobs": picked}))
    return 0 if reduced else 3


# ---- push / undo ---------------------------------------------------------------------------------------

def _remote_head(tree, br):
    p = git(tree, "ls-remote", "origin", f"refs/heads/{br}")
    if p.returncode != 0:
        raise Refused(f"cannot read origin's {br}: {why(p)}")
    return (out_of(p).split() or [""])[0]


# A push that a server error refused (p39-1, found in chorus-rollout-2026-11-04: GitHub 500/502 on a plain fast-forward,
# four times) is tried again after each of these waits before it counts as refused. A genuine rejection (non-fast-forward,
# a protected branch, a declined hook, a denied permission) is read first and fails at once, whatever else its stderr
# says. Both are read from what git says of itself (_push_said): never from a branch, a tree or a URL in its stderr.
PUSH_BACKOFF = (2, 5, 15)
PUSH_BACKOFF_ENV = "THREAD_PUSH_BACKOFF_S"   # tests only: caps each wait (0 for none); it never lengthens one
# The push's whole budget, counted with time.monotonic() from its first try: a retry starts only while the time spent, its
# wait and a try as long as the longest so far stay under it. SKILL.md runs `push` with the Bash tool's default 120 s (no
# `timeout:`), so a slow failure on each try (a connect `timed out` near 75 s, a 504, a hung-up upload) still ends inside
# it, with its refusal printed and exit 1, never a cut call with no line (p39-1 review; prepare's PROOF_BUDGET_S is the
# same guard).
PUSH_BUDGET_S = 100
PUSH_BUDGET_ENV = "THREAD_PUSH_BUDGET_S"     # tests only: shortens the budget; it never lengthens it
_PUSH_REJECTED = re.compile(r"non-fast-forward|fetch first|stale info|protected branch|hook declined|\bGH0\d\d\b|"
                            r"permission|denied|not allowed|authenticat", re.I)
_PUSH_SERVER_ERROR = re.compile(r"\b(?:HTTP|error:?)\s*5\d\d\b|internal server error|bad gateway|service unavailable|"
                                r"gateway time-?out|connection reset|reset by peer|timed out|time-?out|early EOF|"
                                r"unexpected disconnect|remote end hung up|commit_refs", re.I)
_PUSH_QUOTED = re.compile(r"'[^'\s]*'")   # a quoted URL, path or ref: `to '<url>'`, `access '<url>'`, `repository '<url>'`
_PUSH_URL = re.compile(r"\b[a-z][a-z0-9+.-]*://\S+|\S+@[\w.-]+:\S+", re.I)   # a URL, or scp-like git@host:o/r.git


def _push_waits():
    try:
        cap = float(os.environ.get(PUSH_BACKOFF_ENV, ""))
    except ValueError:
        return PUSH_BACKOFF
    return tuple(min(w, max(cap, 0)) for w in PUSH_BACKOFF)


def _push_budget():
    """PUSH_BUDGET_S; THREAD_PUSH_BUDGET_S (tests) may only shorten it."""
    try:
        v = float(os.environ.get(PUSH_BUDGET_ENV) or PUSH_BUDGET_S)
    except ValueError:
        v = PUSH_BUDGET_S
    return min(v, PUSH_BUDGET_S)


def _push_said(p, refspec, tree):
    """What a failed push's stderr (and stdout) says of itself, with every name it carries taken out: the `To <url>` line,
    git's `hint:` advice, any quoted URL, path or ref and any bare URL, then both sides of the refspec, the branch's short
    name (refs/heads/ stripped) and the tree. A slug, a branch or a repo's name (`…-no-permission-…`, `…-timeout`) then
    never decides _server_error either way (p39-1 review)."""
    src, _, dst = refspec.partition(":")
    short = dst[len("refs/heads/"):] if dst.startswith("refs/heads/") else dst
    names = sorted({src, dst, short, str(tree)} - {""}, key=len, reverse=True)
    said = []
    for ln in f"{p.stderr or ''}\n{p.stdout or ''}".splitlines():
        s = ln.strip()
        if not s or s.startswith(("To ", "hint:")):
            continue
        s = _PUSH_URL.sub(" ", _PUSH_QUOTED.sub(" ", s))
        for name in names:
            s = s.replace(name, " ")
        said.append(s)
    return "\n".join(said)


def _server_error(p, refspec, tree):
    """True when a failed push's own words (_push_said) read as a server error (a 5xx, a connection reset, a timeout) and
    as no genuine rejection: the one failure worth trying again. Anything else (a missing repository, an unresolved host)
    is tried once."""
    text = _push_said(p, refspec, tree)
    return not _PUSH_REJECTED.search(text) and bool(_PUSH_SERVER_ERROR.search(text))


def _push(tree, refspec):
    """A plain `git push --quiet origin <refspec>` (never --force, never a `+`), tried again after each PUSH_BACKOFF wait
    while it fails on a server error and PUSH_BUDGET_S, from the first try, still holds the time spent, the wait and a try
    as long as the longest so far: (the last try's process, the retries spent, whether the budget stopped them)."""
    waits, budget = _push_waits(), _push_budget()
    t0, longest = time.monotonic(), 0.0
    for n in range(len(waits) + 1):
        t = time.monotonic()
        p = git(tree, "push", "--quiet", "origin", refspec)
        longest = max(longest, time.monotonic() - t)
        if p.returncode == 0 or n == len(waits) or not _server_error(p, refspec, tree):
            return p, n, False
        if time.monotonic() - t0 + waits[n] + longest >= budget:
            return p, n, True
        time.sleep(waits[n])


def _retried(n, spent):
    """A refusal's note on its retries: nothing for a push tried once on no server error, else how many, and whether
    PUSH_BUDGET_S ran out before the next try."""
    said = f"after {n} {'retry' if n == 1 else 'retries'} on a server error" if n else "on a server error"
    if spent:
        return f" ({said}; PUSH_BUDGET_S ({_push_budget():g} s) ran out before another try)"
    return f" ({said})" if n else ""


def cmd_push(args):
    br, tree = branch_of(args.slug), worktree_dir(os.path.expanduser(args.repo), args.slug)
    head = rev(tree, "HEAD")
    if head != args.head:
        raise Refused(f"the task tree {tree} is at {head or 'nothing'}, not {args.head}")
    p, retries, spent = _push(tree, f"{args.head}:refs/heads/{br}")
    if p.returncode != 0:
        raise Refused(f"push of {args.head} to origin/{br} refused{_retried(retries, spent)}: {why(p)}")
    got = _remote_head(tree, br)
    if got != args.head:
        raise Refused(f"origin/{br} reads {got or 'nothing'} after the push, not {args.head}")
    return {"pushed": args.head, "branch": br, "retries": retries}


def cmd_undo(args):
    br, tree = branch_of(args.slug), worktree_dir(os.path.expanduser(args.repo), args.slug)
    if out_of(git(tree, "symbolic-ref", "-q", "--short", "HEAD")) != br:
        raise Refused(f"the task tree {tree} is not on {br}")
    if rev(tree, "HEAD") != args.merge:
        raise Refused(f"the task tree is not at the merge {args.merge}")
    if rev(tree, f"{args.merge}^1") != args.to:
        raise Refused(f"{args.merge}'s first parent is not {args.to}")
    if _remote_head(tree, br) == args.merge:
        raise Refused(f"origin/{br} already holds {args.merge} — never undo a pushed merge")
    stashed = ""
    if out_of(git(tree, "status", "--porcelain", "--untracked-files=no")):
        stashed = f"integration leftovers {args.merge}"
        p = git(tree, "stash", "push", "--quiet", "-m", stashed)
        if p.returncode != 0:
            raise Refused(f"tracked changes in {tree} could not be stashed: {why(p)}")
    p = git(tree, "reset", "--keep", "--quiet", args.to)
    if p.returncode != 0:
        raise Refused(f"git reset --keep {args.to} failed: {why(p)}")
    return {"undone": args.merge, "head": args.to, "stashed": stashed}


# ---- revert: the RACE revert (ADR 0046; execute § 4.5 *The RACE revert*) -------------------------------------------

GH_TIMEOUT = 120
GH_DEFINITIVE_RE = re.compile(r"HTTP 404|HTTP 422|Could not resolve to a")
REVERT_RACE_SENTENCE = ("RACE (ADR 0046): its PR merged as a combination nobody verified, and the rollout verifier stayed "
                        "red on it after the Flake check, so the lead reverts it on main through this PR (merged only "
                        "through merge-task, never force-pushed) and sets the task aside for Lachy.")


def revert_branch(slug, merge):
    """The revert PR's branch: one per task and merge, so a re-run finds it."""
    return f"thread-revert/{slug}-{merge[:12]}"


def revert_tree(repo, slug):
    return Path(repo) / ".claude" / "worktrees" / f"revert-{slug}"


def _gh_json(gh_bin, argv, cwd):
    """(parsed JSON, None), or (None, (definitive, why)): definitive is a 404, a 422 or a GraphQL not-found."""
    try:
        p = subprocess.run([gh_bin, *argv], cwd=str(cwd), capture_output=True, text=True, env=ENV, timeout=GH_TIMEOUT)
    except (OSError, subprocess.SubprocessError) as e:
        return None, (False, f"{gh_bin}: {e}")
    if p.returncode != 0:
        text = (p.stderr or p.stdout or "").strip() or f"exit {p.returncode}"
        return None, (bool(GH_DEFINITIVE_RE.search(text)), text.splitlines()[-1])
    try:
        return json.loads(p.stdout), None
    except ValueError:
        return None, (False, f"gh {' '.join(argv[:2])} printed no JSON")


def _revert_guard(args, path, note):
    """The target guard (exit 1, before any fetch, gh call or push): (the task PR's number, the rollout note). The note is
    --slug's, its `rollout:` names --rollout, it holds the lane (`review` with a `pr:` and `integrating:`), the latest
    merge-task RACE line naming [[S]] with the note's PR number names --merge, a `revert started: <M>` line names [[S]],
    and no `revert did not land:` line does. A `reverted on main:` line never refuses: a re-run after a landing routes
    `reverted`."""
    slug, merge = args.slug, args.merge
    if path.stem != slug:
        raise Refused(f"--note {path} is not [[{slug}]]'s note; nothing fetched")
    ro_path = Path(os.path.expanduser(args.rollout))
    if (rr._wikilink_slug(rr._scalar(note.get("rollout"))) or "").lower() != ro_path.stem.lower():
        raise Refused(f"[[{slug}]]'s rollout: is not [[{ro_path.stem}]]; nothing fetched")
    try:
        ro_note = rr.Note(ro_path)
    except (OSError, ValueError) as e:
        raise EnvError(f"cannot read the rollout note {ro_path}: {e}")
    if rr._status(note) != "review" or not rr._pr(note) or not rr._scalar(note.get("integrating")):
        raise Refused(f"[[{slug}]] does not hold the lane (status {rr._status(note) or 'none'}, a pr: and integrating: "
                      "needed): only a RACE the lead still holds is reverted; nothing fetched")
    n = rr._pr_number(note.get("pr"))
    if n is None:
        raise Refused(f"[[{slug}]]'s pr: {rr._pr(note)!r} names no PR number; nothing fetched")
    race, started, failed = None, False, False
    for _stamp, s, rest in rr._race_log_entries(ro_note):
        if s.lower() != slug.lower():
            continue
        m = rr.RACE_LINE_RE.search(rest)
        if m and int(m.group(1)) == n:   # the task's own RACE line: one for another PR number is skipped
            race = m.group(2)
        if rest.startswith(rr.RACE_REVERT_STARTED_MARK) and rest[len(rr.RACE_REVERT_STARTED_MARK):].split()[:1] == [merge]:
            started = True
        if rest.startswith(rr.RACE_REVERT_FAILED_MARK):
            failed = True
    if race is None:
        raise Refused(f"no `RACE: PR #{n} merged as …` line names [[{slug}]] in {ro_path.stem}'s {rr.RACE_LOG_SECTION}; "
                      "nothing fetched")
    if race != merge:
        raise Refused(f"[[{slug}]]'s RACE line names merge {race}, not --merge {merge}; nothing fetched")
    if not started:
        raise Refused(f"no `revert started: {merge}` line names [[{slug}]]: append it first (execute § 4.5 *The RACE "
                      "revert*); nothing fetched")
    if failed:
        raise Refused(f"a `revert did not land:` line names [[{slug}]]: main is red until Lachy decides (/thread:repair); "
                      "nothing fetched")
    return n, ro_note


def _remove_tree(repo, tree):
    git(repo, "worktree", "unlock", str(tree))
    git(repo, "worktree", "remove", "--force", "--force", str(tree))
    git(repo, "worktree", "prune")
    shutil.rmtree(str(tree), ignore_errors=True)


def _is_ancestor(repo, a, b):
    p = git(repo, "merge-base", "--is-ancestor", a, b)
    if p.returncode not in (0, 1):
        return None
    return p.returncode == 0


def _restores(args, repo, place, merge, x, note):
    """Whether x (the revert's result) restores main to M^1's tree: (restores, restoresBy, inert). Exact tree equality
    first; else, with a verifier read, prepare's own Inert check (ADR 0045: the path test on M^1..x and the Inert proof
    re-run on x, its Run-record line with base M^1), failing closed to false."""
    p1 = rev(repo, f"{merge}^1")
    d = git(repo, "diff", "--quiet", p1, x)
    if d.returncode == 0:
        return True, "tree", _inert_off(f"x's tree is {p1[:12]}'s: restored by tree")
    if d.returncode != 1:
        raise EnvError(f"git diff {p1[:12]} {x[:12]} failed: {why(d)}")
    if not args.verifier:
        return False, None, _inert_off(args.verifier_why)
    inert = _inert(args, repo, place, p1, x, x, note)
    return (True, "inert", inert) if inert["skip"] else (False, None, inert)


def _landed_after(repo, merge, upto):
    return int(out_of(git(repo, "rev-list", "--count", "--first-parent", f"{merge}..{upto}")) or 0)


def _revert_tail(args, route, n, rpr, x, merge, restores, by, inert, landed_after, stale):
    """The landing tail's two texts, copied verbatim by the lead: the `reverted on main:` Race-log line and the
    set-aside reason."""
    p12, m12, b = rev(args.repo, f"{merge}^1")[:12], merge[:12], args.default
    if restores and by == "tree":
        phrase = f"main back at {p12}'s tree"
    elif restores:
        phrase = (f"main back at {p12}'s tree but for Inert paths ({inert['changedTotal']} path(s): "
                  f"{', '.join(inert['changed'][:3])})")
    else:
        phrase = f"{rr.RACE_REVERT_UNVERIFIED_MARK}: {landed_after} commit(s) landed after {m12}"
    stale_clause = (f"; stale revert PR #{stale['number']} ({stale['url']}) is still open and must not merge: close it"
                    if stale else "")
    if route == "reverted":
        body = f"revert PR #{rpr} of PR #{n}'s merge {m12}; {phrase}"
        reason = f"RACE: the re-verify was red after the Flake check; its merge {m12} is reverted on main by {x[:12]}"
    else:
        body = f"no revert needed: PR #{n}'s merge {m12}'s change is already gone from {b}; {phrase}"
        reason = (f"RACE: the re-verify was red after the Flake check; its merge {m12} needs no revert: its change is "
                  f"already gone from {b} at {x[:12]}")
    if not restores:
        reason += f"; {rr.RACE_REVERT_UNVERIFIED_MARK}: {landed_after} commit(s) landed after {m12}"
    line = (f"- {rr._stamp(datetime.now())} [[{args.slug}]] {rr.RACE_REVERTED_MARK} {x} ({body}){stale_clause}; "
            "set aside for Lachy")
    return {"line": line, "reason": reason + stale_clause, "unverified": not restores}


def cmd_revert(args):
    repo = Path(os.path.expanduser(args.repo))
    path, note = _load_note(args.note)
    n, ro_note = _revert_guard(args, path, note)   # exit 1 before any fetch, gh call or push
    # The rollout note's verifier and env_bootstrap (p70-5), read for the Inert check only, so a refused or absent one fails
    # safe (restores false), never the revert. The why names the key the reader refused.
    key, args.verifier_why = "verifier", ""
    try:
        args.verifier = rr._command_value(ro_note, key)
        key = rr.ENV_BOOTSTRAP_KEY
        args.bootstrap = rr._command_value(ro_note, key)
    except rr.CompletionValueError as e:
        args.verifier, args.verifier_why = "", f"rollout note's {key} refused ({e}): the verifier runs"
    else:
        if not args.verifier:
            args.verifier_why = f"no verifier: in [[{ro_note.path.stem}]]: the verifier runs"
    gh, merge, slug = args.gh_bin, args.merge, args.slug
    if not out_of(git(repo, "rev-parse", "--git-dir")):
        raise EnvError(f"{repo} is not a git repo")
    owner_repo = _owner_repo(repo, note)
    rflag = ["-R", owner_repo] if owner_repo else []
    view, err = _gh_json(gh, ["pr", "view", str(n), *rflag, "--json", "state,mergeCommit"], repo)
    if err:
        if err[0]:
            raise Refused(f"gh pr view {n}: {err[1]}")
        raise Retryable(f"gh pr view {n}: {err[1]}")
    oid = (view.get("mergeCommit") or {}).get("oid") if isinstance(view, dict) else None
    if not isinstance(view, dict) or str(view.get("state") or "").upper() != "MERGED" or oid != merge:
        raise Refused(f"PR #{n} is {(view or {}).get('state') or 'unknown'} with merge commit {oid or 'none'}, not MERGED "
                      f"as {merge}: nothing to revert")
    for attempt in (1, 2):
        p = git(repo, "fetch", "--quiet", "origin")
        if p.returncode == 0:
            break
        if attempt == 2:
            raise Retryable(f"fetch origin failed twice: {why(p)}")
    b_name = args.default = _origin_default(repo)   # after the fetch (p70-5): an origin that does not answer is exit 8
    b = rev(repo, f"refs/remotes/origin/{b_name}")
    if not b:
        raise EnvError(f"origin/{b_name} does not exist in {repo}")
    if not _is_ancestor(repo, merge, b):
        raise Refused(f"{merge} is not on origin/{b_name} ({b[:12]}): nothing to revert")
    branch = revert_branch(slug, merge)
    reverts = rr._race_reverts(ro_note).get(slug.lower()) or {}
    out = {"route": None, "pr": None, "url": None, "head": None, "base": b, "revertCommit": None, "branch": branch,
           "merge": merge, "conflictFiles": [], "openPr": None, "restores": None, "restoresBy": None,
           "restoredTo": rev(repo, f"{merge}^1"), "landedAfter": None, "inert": None,
           "raceLog": {"opened": reverts.get("opened"), "reverted": reverts.get("reverted")}, "tail": None}
    listing = ["--head", branch, "--json", "number,url,mergeCommit,headRefName"]
    merged, err = _gh_json(gh, ["pr", "list", *rflag, *listing[:2], "--state", "merged", *listing[2:]], repo)
    if err:
        raise Retryable(f"gh pr list --head {branch} --state merged: {err[1]}")
    opened, err = _gh_json(gh, ["pr", "list", *rflag, *listing[:2], "--state", "open", *listing[2:]], repo)
    if err:
        raise Retryable(f"gh pr list --head {branch} --state open: {err[1]}")
    stale = next(({"number": o["number"], "url": o["url"]} for o in (opened or []) if isinstance(o, dict)), None)
    # Landed already (a crash after merge-task's 0, or a re-run): the merged revert PR's commit on main.
    for pr in merged or []:
        x = ((pr or {}).get("mergeCommit") or {}).get("oid") if isinstance(pr, dict) else None
        if x and _is_ancestor(repo, x, b):
            restores, by, inert = _restores(args, repo, repo, merge, x, note)
            la = _landed_after(repo, merge, f"{x}^1")
            out.update(route="reverted", pr=pr.get("number"), url=pr.get("url"), revertCommit=x, openPr=stale,
                       restores=restores, restoresBy=by, inert=inert, landedAfter=la,
                       tail=_revert_tail(args, "reverted", n, pr.get("number"), x, merge, restores, by, inert, la, stale))
            return out
    tree = revert_tree(repo, slug)
    _remove_tree(repo, tree)
    tree.parent.mkdir(parents=True, exist_ok=True)
    p = git(repo, "worktree", "add", "--quiet", "--detach", "--lock", "--reason", f"pid {os.getpid()}", str(tree), b)
    if p.returncode != 0:
        raise EnvError(f"could not add the revert tree {tree}: {why(p)}")
    try:
        parents = out_of(git(repo, "rev-list", "--parents", "-n", "1", merge)).split()[1:]
        mflag = ["-m", "1"] if len(parents) > 1 else []
        p = git(tree, "revert", "--no-commit", *mflag, merge)
        if p.returncode != 0:
            files = [f for f in out_of(git(tree, "diff", "--name-only", "--diff-filter=U")).split("\n") if f]
            git(tree, "revert", "--abort")
            if not files:
                raise EnvError(f"git revert --no-commit {merge} failed with no conflict: {why(p)}")
            out.update(route="conflict", conflictFiles=files)
            return out
        if git(tree, "diff", "--cached", "--quiet", "HEAD").returncode == 0:
            # Nothing to revert: M's change is already gone from main (a hand revert, a later fix).
            restores, by, inert = _restores(args, repo, tree, merge, b, note)
            la = _landed_after(repo, merge, b)
            out.update(route="noop", openPr=stale, restores=restores, restoresBy=by, inert=inert, landedAfter=la,
                       tail=_revert_tail(args, "noop", n, None, b, merge, restores, by, inert, la, stale))
            return out
        ls = git(repo, "ls-remote", "origin", f"refs/heads/{branch}")
        if ls.returncode != 0:
            raise Retryable(f"cannot read origin's {branch}: {why(ls)}")
        remote = (out_of(ls).split() or [""])[0]
        if not remote:
            subject = out_of(git(repo, "log", "-1", "--format=%s", merge))
            msg = f'Revert "{subject}"\n\nThis reverts commit {merge}.\n\n{REVERT_RACE_SENTENCE}'
            p = git(tree, "commit", "--quiet", "-m", msg)
            if p.returncode != 0:
                raise EnvError(f"could not commit the revert of {merge}: {why(p)}")
            revert_commit = rev(tree, "HEAD")
        else:
            git(tree, "reset", "--hard", "--quiet", "HEAD")
            git(tree, "revert", "--quit")
            p = git(repo, "fetch", "--quiet", "origin", f"+refs/heads/{branch}:refs/remotes/origin/{branch}")
            if p.returncode != 0:
                raise Retryable(f"fetch of origin's {branch} failed: {why(p)}")
            rb = rev(repo, f"refs/remotes/origin/{branch}")
            revert_commit = next((c for c in out_of(git(repo, "rev-list", f"{b}..{rb}")).split()
                                  if f"This reverts commit {merge}" in out_of(git(repo, "log", "-1", "--format=%B", c))),
                                 None)
            if not revert_commit:
                raise Refused(f"origin's {branch} holds no commit in {b[:12]}..{rb[:12]} that says `This reverts commit "
                              f"{merge}`: not this revert's branch; nothing pushed")
            git(tree, "checkout", "--quiet", "--detach", rb)
            p = git(tree, "merge", "--no-edit", "--quiet", "-m", f"Merge origin/{b_name} into {branch}", b)
            if p.returncode != 0:
                files = [f for f in out_of(git(tree, "diff", "--name-only", "--diff-filter=U")).split("\n") if f]
                git(tree, "merge", "--abort")
                if not files:
                    raise EnvError(f"merging origin/{b_name} into {branch} failed with no conflict: {why(p)}")
                out.update(route="conflict", conflictFiles=files)
                return out
        head = rev(tree, "HEAD")
        if remote != head:
            p, retries, spent = _push(tree, f"HEAD:refs/heads/{branch}")   # never --force, never a `+`
            if p.returncode != 0:
                raise Retryable(f"push of {head[:12]} to origin's {branch} refused{_retried(retries, spent)}: {why(p)}")
            got = (out_of(git(repo, "ls-remote", "origin", f"refs/heads/{branch}")).split() or [""])[0]
            if got != head:
                raise Retryable(f"origin's {branch} reads {got or 'nothing'} after the push, not {head}")
        if stale:
            rpr, url = stale["number"], stale["url"]
        else:
            title = f'Revert "{out_of(git(repo, "log", "-1", "--format=%s", merge))}"'
            body = (f"This reverts commit {merge}, the merge of PR #{n} ([[{slug}]]).\n\n{REVERT_RACE_SENTENCE}\n")
            fd, body_file = tempfile.mkstemp(prefix="thread-revert-", suffix=".md")
            try:
                with os.fdopen(fd, "w") as fh:
                    fh.write(body)
                p = subprocess.run([gh, "pr", "create", *rflag, "--head", branch, "--base", b_name, "--title", title,
                                    "--body-file", body_file], cwd=str(repo), capture_output=True, text=True, env=ENV,
                                   timeout=GH_TIMEOUT)
            except (OSError, subprocess.SubprocessError) as e:
                raise Retryable(f"gh pr create: {e}")
            finally:
                try:
                    os.unlink(body_file)
                except OSError:
                    pass
            text = (p.stdout or "").strip()
            m = re.search(r"https://github\.com/[^\s]+/pull/(\d+)", text)
            if p.returncode != 0 or not m:
                said = (p.stderr or text or f"exit {p.returncode}").strip().splitlines()[-1]
                if GH_DEFINITIVE_RE.search(p.stderr or ""):
                    raise Refused(f"gh pr create: {said}")
                raise Retryable(f"gh pr create: {said}")
            rpr, url = int(m.group(1)), m.group(0)
        restores, by, inert = _restores(args, repo, tree, merge, head, note)
        out.update(route="pr", pr=rpr, url=url, head=head, revertCommit=revert_commit, restores=restores,
                   restoresBy=by, inert=inert, landedAfter=_landed_after(repo, merge, b))
        return out
    finally:
        _remove_tree(repo, tree)


# ---- inputs / set-aside --------------------------------------------------------------------------------

# ---- call: the integrate call's integration, whole (p47-11) -------------------------------------------------

PREPARED_SUFFIX = ".prepare.json"
# The routes whose run may end in an integrate call, and the --after each takes (None: prepare's own trouble).
CALL_AFTER = {"trouble": (None,), "verify": ("shared-green", "red", "push-refused"), "skip": ("push-refused",)}


def prepared_path(repo, slug):
    """<repo>/.claude/integration/<slug>.prepare.json: prepare's last verdict, the one source of the integrate call's
    anchor pair, base, landed list and trouble."""
    return Path(os.path.expanduser(str(repo))) / ".claude" / "integration" / f"{slug}{PREPARED_SUFFIX}"


def _read_prepared(repo, slug):
    p = prepared_path(repo, slug)
    try:
        rec = json.loads(p.read_text())
    except FileNotFoundError:
        raise EnvError(f"no prepare record at {p}: run prepare first (execute § 4.5 step 3); nothing launched")
    except (OSError, ValueError) as e:
        raise EnvError(f"the prepare record {p} is unreadable: {_one_line(e)}; run prepare again; nothing launched")
    if not isinstance(rec, dict) or rec.get("slug") != slug:
        got = rec.get("slug") if isinstance(rec, dict) else None
        raise EnvError(f"the prepare record {p} is {json.dumps(got)}'s, not {slug}'s; run prepare again; nothing launched")
    return rec


def _call_trouble(rec, after, mac=None):
    """(trouble, leadMerge or None) for the integrate call that follows prepare's route and the lead's --after; `mac`
    is the Mac verdict, which --after shared-green needs green for M (p54-15)."""
    route = rec.get("route")
    if route not in CALL_AFTER:
        raise EnvError(f"prepare routed {json.dumps(route)}, which launches no integrate call (execute § 4.5 step 3); "
                       "nothing launched")
    if after not in CALL_AFTER[route]:
        takes = " or ".join("no --after" if a is None else f"--after {a}" for a in CALL_AFTER[route])
        given = "no --after" if after is None else f"--after {after}"
        raise EnvError(f"prepare routed {route}, which takes {takes}, not {given}; nothing launched")
    for k in ("anchor", "taskBase", "mainSha"):
        if not re.fullmatch(r"[0-9a-f]{40}", rec.get(k) or ""):
            raise EnvError(f"the prepare record's {k} is {json.dumps(rec.get(k))}, not a 40-hex sha; run prepare "
                           "again; nothing launched")
    shared = bool(rec.get("sharedFiles"))
    if after is None:
        return list(rec.get("trouble") or []), None
    if after == "push-refused":
        return [], None
    if after == "red":
        return ["red"] + (["shared-file"] if shared else []), None
    m = rec.get("mergeCommit") or ""
    if not shared or not re.fullmatch(r"[0-9a-f]{40}", m):
        raise EnvError("--after shared-green needs prepare's verify route with a shared file and its merge commit; "
                       "nothing launched")
    if not mac or mac.get("state") != "green" or mac.get("head") != m:
        got = "no verdict" if not mac else f"{mac.get('state')} for {mac.get('head')}"
        raise EnvError(f"--after shared-green needs the Mac verdict green for M ({m}), not {got}; nothing launched")
    return ["shared-file"], {"mergeCommit": m, "headSha": m, "baseSha": rec["mainSha"], "verified": True}


# The three round budgets a launch carries (execute § 3), in § 3's order: the note's key and the args' task key.
BUDGET_KEYS = (("max_iterations", "maxIterations"), ("max_review_rounds", "maxReviewRounds"),
               ("max_plan_rounds", "maxPlanRounds"))
BASELINE_SECTION = "## Known baseline failures"


def _call_repo(repo):
    """--repo in the one spelling prepare records it in (cmd_prepare's Path(expanduser(R)): a trailing / or a /./ goes),
    so every path `call` prints, and the engine's worktreeDir(repoPath, slug), is built from the same string. An R that
    is not absolute after expanduser is EnvError: the engine and its agents take repoPath and every path built from it
    as printed, from their own cwd."""
    expanded = os.path.expanduser(repo)
    if not os.path.isabs(expanded):
        raise EnvError(f"--repo {repo} is not an absolute path; nothing launched")
    return str(Path(expanded))


def _budget_error(path, note):
    """§ 3's round-budget validation at the task level (ADR 0048): `invalid round budget: <key> on [[<slug>]] must be an
    integer >= 1, got '<raw>'` for the first of BUDGET_KEYS the task note carries that is not one (an empty value is
    present, and invalid), else ''. Read from the task note alone, before any read of the rollout note or the rollout
    settings, so a fault that is the task's own is never one of their exit 2s (a Lane hold)."""
    for key, _ in BUDGET_KEYS:
        raw = note.get(key)
        if raw is not None and rr._stamp_value(raw, 1) is None:
            return f"invalid round budget: {key} on [[{path.stem}]] must be an integer >= 1, got {raw!r}"
    return ""


def _budgets(note, rollout_note):
    """{maxIterations, maxReviewRounds, maxPlanRounds}: each key at the first level that carries it, task then rollout,
    else rollout-settings.py's resolved value for the Project root (a `scope: read-only` task's maxIterations: 1, nothing
    to retry). A rollout stamp that is not an integer >= 1 is
    EnvError naming [[<rollout>]] (it threatens every task); so is a resolver that will not answer."""
    out, res = {}, None
    for key, name in BUDGET_KEYS:
        for n in (note, rollout_note):
            raw = n.get(key)
            if raw is None:
                continue
            value = rr._stamp_value(raw, 1)
            if value is None:
                raise EnvError(f"invalid round budget: {key} on [[{n.path.stem}]] must be an integer >= 1, got {raw!r}; "
                               "nothing launched")
            out[name] = value
            break
        else:
            if key == "max_iterations" and rr._scope(note) == "read-only":
                out[name] = 1
                continue
            if res is None:
                res = rr._resolved_settings(rollout_note)
            entry = (res["settings"] or {}).get(key)
            if not isinstance(entry, dict) or type(entry.get("value")) is not int:
                raise EnvError(f"rollout settings refused: {res['error'] or f'no {key}'}; nothing launched")
            out[name] = entry["value"]
    return out


def _baseline(rollout_note):
    """The rollout's `## Known baseline failures` entries (schedule § 2.6): with HTML comments removed (across lines),
    every non-blank line, one leading `- ` stripped; a line reading `none` (any case) is skipped and no other is
    dropped. [] when the section is absent or nothing is left."""
    text = re.sub(r"<!--.*?-->", "", rollout_note.section_text(BASELINE_SECTION), flags=re.S)
    out = []
    for line in text.split("\n"):
        s = line.strip()
        if s.startswith("- "):
            s = s[2:].strip()
        if s and s.lower() != "none":
            out.append(s)
    return out


def _plan_gate(note, rollout_note):
    """execute § 3.5's task.planGate: `plan_approval` on the task, then the rollout, else scope-gated; off is false,
    required true, and scope-gated (or any other value) true only for `scope: cross-cutting`."""
    mode = rr._scalar(note.get("plan_approval")).lower() or rr._scalar(rollout_note.get("plan_approval")).lower()
    if mode == "off":
        return False
    if mode == "required":
        return True
    return rr._scope(note) == "cross-cutting"


def _approved_gates(note):
    """execute § 3.7's task.approvedGates: the note's `## Approved gates` bullets, each with its bullet marker and its
    `(approved …)` annotation stripped; None when the note has no such section (the key is then omitted)."""
    if not note.has_heading(rr.APPROVED_GATES_SECTION):
        return None
    out = []
    for line in note.section_text(rr.APPROVED_GATES_SECTION).split("\n"):
        m = re.match(r"^[-*]\s+(.*)$", line.strip())
        gate = rr.GATE_ANNOT_RE.sub("", m.group(1)).strip() if m else ""
        if gate:
            out.append(gate)
    return out


def _gate_pricer(note, rollout_note):
    """execute § 4's gatePricer for a plan-gated task's own call, as reconcile's `gate-pricer` reads it: gated_inputs.py's
    path while the task's standing approval is on, else ''. A limit that will not resolve, or no script, is '' and one
    stderr WARN: the check is off, and `approve-gates --standing` still prices fail-closed at sign-off."""
    limit, err = rr._standing_limit(note, rollout_note)
    if not err and not rr.GATED_INPUTS_PY.is_file():
        err = f"{rr.GATED_INPUTS_PY} not found"
    if err:
        print(f"WARN: call: no gatePricer: {err}", file=sys.stderr)
        return ""
    return str(rr.GATED_INPUTS_PY) if limit["value"] > 0 else ""


def _ladder_json():
    """ladder.py's engine_view() view, the object its CLI prints (execute § 3, read at this call's start; p46-10: its
    `share` the resolved Fable ceilings, rollouts.toml's over the ladder's [share] seed), so a seeded revise's and an
    integrate call's args.ladder equal the CLI's stdout. A rollouts.toml that gives no ceiling leaves `share` out, as the
    CLI does. Any failure of the ladder itself, a refused file or python < 3.11 among them, is EnvError `ladder file
    refused: <where>: <reason>`."""
    mod = None
    try:
        spec = importlib.util.spec_from_file_location("thread_ladder", rr.LADDER_PY)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod.engine_view()[0]
    except Exception as e:
        path = ""
        try:
            path = mod.default_path() if mod is not None else str(rr.LADDER_PY)
        except Exception:
            pass
        reason = str(getattr(e, "reason", "") or e) or type(e).__name__
        line = getattr(e, "line", None)
        where = path if line is None else f"{path}:{line}"
        raise EnvError(f"ladder file refused: {where}: {reason}; nothing launched")


def _run_default_branch(repo):
    """origin's default branch, asked of the remote through execute § 4's default-branch.sh with git's repo-local
    variables scrubbed, bounded at rr.ORIGIN_TIMEOUT (the script's own ls-remote bound sits under it): (name, None), or
    (None, (kind, why)) and never a guessed main. kind "unanswered" is origin's (an exit 1 that is not the script's
    `default-branch: cannot load`, an empty answer, or the bound reached); "broken" is the install's (an exit 2, any other
    exit, a `cannot load`, or bash not runnable). The one runner of `call`'s _default_branch and prepare's and revert's
    _origin_default, which differ only in what they raise."""
    try:
        p = subprocess.run(["bash", str(rr.DEFAULT_BRANCH_SH), str(repo)], capture_output=True, text=True, env=ENV,
                           timeout=rr.ORIGIN_TIMEOUT)
    except subprocess.TimeoutExpired as e:
        return None, ("unanswered", _one_line(e))
    except OSError as e:
        return None, ("broken", _one_line(e))
    name = p.stdout.strip()
    if p.returncode == 0 and name:
        return name, None
    if p.returncode in (0, 1) and "default-branch: cannot load" not in (p.stderr or ""):
        return None, ("unanswered", why(p))
    return None, ("broken", why(p))


def _default_branch(repo):
    """`call`'s default branch when prepare's record has none: EnvError on either kind of failure (its exit 2 is the
    Lane hold, execute § 4.5 step 3)."""
    name, err = _run_default_branch(repo)
    if err:
        raise EnvError(f"origin's default branch for {repo} did not resolve: {err[1]}; nothing launched")
    return name


def _origin_default(repo):
    """prepare's and revert's default branch (p70-5), asked once their fetch has reached
    origin: an origin that does not answer is Retryable (exit 8, their Backoff), a broken install EnvError (exit 2)."""
    name, err = _run_default_branch(repo)
    if err:
        msg = f"origin's default branch for {repo} did not resolve: {err[1]}"
        raise (Retryable if err[0] == "unanswered" else EnvError)(msg)
    return name


def _launch_args(repo, slug, path, note, default, form="integrate"):
    """The args every launch `call` builds shares (execute § 4, ADR 0085 d7), read from disk only, so the lead types
    none of them: rolloutSlug, repoPath, defaultBranch (omitted for main), verifier, date, knownBaselineFailures,
    envBootstrap, ladder, verifySlot, securityCheck and task. A `form` of "revise" (a seeded revise) or "own" (a task's own
    call, p83-3) also gives touched, unreachablePaths, task.arms and task.unreachable, which mode 'integrate' ignores, and
    "own" gatePricer and a `scope: read-only` task. Never progress. Every failure is EnvError: the rollout's or the
    machine's, but the refused `scope: read-only`."""
    ro = _rollout_note_of(path, note)
    if ro is None:
        raise EnvError(f"no rollout note for [[{slug}]]: its rollout: names none beside {path}; nothing launched")
    name = ro.path.stem
    root = rr._project_root(ro)
    if root is None or os.path.realpath(str(root)) != os.path.realpath(repo):
        raise EnvError(f"--repo {repo} is not [[{name}]]'s Project root ({root or 'none'}); nothing launched")
    try:
        verifier = rr._command_value(ro, "verifier")
        boot = rr._command_value(ro, rr.ENV_BOOTSTRAP_KEY)
    except rr.CompletionValueError as e:
        raise EnvError(f"[[{name}]]: {e}; nothing launched")
    if not verifier:
        raise EnvError(f"[[{name}]] has no verifier: (execute § 3); nothing launched")
    scope = rr._scope(note)
    if scope == "read-only" and form != "own":
        raise EnvError(f"[[{slug}]] is scope: read-only: it has no PR to integrate or revise; nothing launched")
    budgets = _budgets(note, ro)
    ladder = _ladder_json()
    slots, err = rr._verify_slots()
    if err:
        raise EnvError(f"rollout settings refused: {err}; nothing launched")
    if not rr.VERIFY_SLOT_PY.is_file():
        raise EnvError(f"{rr.VERIFY_SLOT_PY} not found; nothing launched")
    security, err = rr._security_check(ro)
    if err:
        raise EnvError(f"{rr.SECURITY_CHECKS_KEY}: {err}; nothing launched")
    out = {"rolloutSlug": name, "repoPath": repo}
    if default != "main":
        out["defaultBranch"] = default
    out.update(verifier=verifier, date=datetime.now().strftime("%Y-%m-%d"))
    baseline = _baseline(ro)
    if baseline:
        out["knownBaselineFailures"] = baseline
    if boot:
        out["envBootstrap"] = boot
    if form != "integrate":
        touched = rr._scalar(ro.get("touched"))
        if touched:
            out["touched"] = touched
        try:
            unreachable = rr._settings_module().resolve(repo=str(root))["unreachable_paths"]["value"]
        except Exception as e:
            raise EnvError(f"rollout settings refused: {_one_line(e)}; nothing launched")
        if unreachable:
            out["unreachablePaths"] = unreachable
    out.update(ladder=ladder, verifySlot={"script": str(rr.VERIFY_SLOT_PY), "slots": slots})
    if security:
        out["securityCheck"] = security
    task = {"slug": slug, "taskPath": os.path.abspath(path), "scope": scope, "planGate": _plan_gate(note, ro), **budgets}
    if rr._truthy_flag(note.get("ignore_gate")):
        task["ignoreGate"] = True
    rung = rr._scalar(note.get("rung"))
    if rr.is_rung_name(rung):
        task["rung"] = rung
    else:
        model = rr._scalar(note.get("model")) or rr._scalar(ro.get("model"))
        effort = rr._scalar(note.get("effort"))
        if model:
            task["model"] = model
        if effort:
            task["effort"] = effort
    gates = _approved_gates(note)
    if gates is not None:
        task["approvedGates"] = gates
    if form != "integrate":
        arms = rr._parse_arms(note.get(rr.ARMS_KEY))
        if arms:
            task["arms"] = arms
        if rr._truthy_flag(note.get(rr.UNREACHABLE_KEY)):
            task["unreachable"] = True
    if form == "own" and task["planGate"]:
        pricer = _gate_pricer(note, ro)
        if pricer:
            out["gatePricer"] = pricer
    out["task"] = task
    return out


def cmd_call(args):
    """A launch's whole args, which the lead passes verbatim and never assembles (ADR 0085 d7): the integrate call's (p47-11)
    from prepare's record, or from the note a seeded revise's (--revise) or a task's own call's (--own, p83-3)."""
    if args.own:
        return _call_own(args)
    if args.revise:
        return _call_revise(args)
    repo = _call_repo(args.repo)
    rec = _read_prepared(repo, args.slug)
    trouble, lead_merge = _call_trouble(rec, args.after, read_mac(repo, args.slug))
    path, note = _load_note(args.note)
    if path.stem != args.slug:
        raise EnvError(f"--note {path} is not {args.slug}'s task note; nothing launched")
    tree = worktree_dir(repo, args.slug)
    if rec.get("worktreePath") and os.path.realpath(rec["worktreePath"]) != os.path.realpath(tree):
        raise EnvError(f"the prepare record's worktreePath {rec['worktreePath']} is not {tree}: run prepare again; "
                       "nothing launched")
    inp = task_inputs(path, note, None, repo, args.row)
    got = inp["integrate"]
    out = {"args": None, "bindRun": None, "source": got["source"], "rungSource": got["rungSource"],
           "rowRefused": got["rowRefused"], "prUrlError": got["prUrlError"], "budgetError": _budget_error(path, note)}
    if out["prUrlError"] or out["budgetError"]:
        return out
    launch = _launch_args(repo, args.slug, path, note, rec.get("default") or _default_branch(repo))
    integration = {
        "prUrl": got["prUrl"], "branch": rec.get("branch") or branch_of(args.slug), "worktreePath": tree,
        "headSha": rec["anchor"], "taskBase": rec["taskBase"], "mainSha": rec["mainSha"],
        "prepared": {"anchor": rec["anchor"], "taskBase": rec["taskBase"]},
        "trouble": trouble, "landed": rec.get("landed") or [],
        "reviewHistory": got["reviewHistory"], "reviewRoundsUsed": got["reviewRoundsUsed"], "rung": got["rung"],
    }
    if lead_merge:
        integration["leadMerge"] = lead_merge
    if inp.get("readyAt"):
        integration["readyAt"] = inp["readyAt"]
    integration["startedAt"] = rr._stamp(datetime.now())
    out["args"] = {**launch, "mode": "integrate", "integration": integration}
    out["bindRun"] = rr._bind_command(path.parent, args.slug, "integrate")
    return out


def _call_revise(args):
    """`call --revise`: a seeded revise's whole args (execute § 4.5 step 1.2), with no prepare record: the launch args with
    revise's own keys and task.resume, built from `inputs`' read of the note. task.resume carries no plan (p47-17): the
    note's approved plan as reconcile wrote it is read-only here; the seeded reviser and the integrator read the
    section from the note (task.taskPath), so a plan of any size never enters the args."""
    repo = _call_repo(args.repo)
    path, note = _load_note(args.note)
    if path.stem != args.slug:
        raise EnvError(f"--note {path} is not {args.slug}'s task note; nothing launched")
    inp = task_inputs(path, note, None, repo)
    if inp["resumeAt"] != "revise":
        raise EnvError(f"[[{args.slug}]] reads resumeAt {inp['resumeAt']}, not revise: no seeded revise to build; "
                       "nothing launched")
    he = history_error(inp["history"], False)
    if he:
        raise EnvError(f"[[{args.slug}]]'s review history {he}, which the engine refuses; nothing launched")
    out = {"args": None, "prUrlError": inp["prUrlError"], "budgetError": _budget_error(path, note)}
    if out["prUrlError"] or out["budgetError"]:
        return out
    launch = _launch_args(repo, args.slug, path, note, _default_branch(repo), "revise")
    launch["task"]["resume"] = {"stage": "revise", "prUrl": inp["prUrl"], "branch": inp["branch"],
                                "worktreePath": worktree_dir(repo, args.slug), "reviewHistory": inp["history"],
                                "reviewRoundsUsed": inp["lastRound"]}
    out["args"] = launch
    return out


def _call_own(args):
    """`call --own` (p83-3): a task's own call's whole args (execute § 4.5 step 1.3), a start's or a restart's, from the notes
    alone, so a gate signed ahead under `## Approved gates` reaches every such call. Typed by hand, a restart's args once
    left task.approvedGates out, and the engine stopped the task on the signed gate again."""
    repo = _call_repo(args.repo)
    path, note = _load_note(args.note)
    if path.stem != args.slug:
        raise EnvError(f"--note {path} is not {args.slug}'s task note; nothing launched")
    out = {"args": None, "budgetError": _budget_error(path, note)}
    if not out["budgetError"]:
        out["args"] = _launch_args(repo, args.slug, path, note, _default_branch(repo), "own")
    return out


def _latest_run(note, heading):
    """{text, at} of a section's latest run (at: its heading's stamp, None for legacy text), or None."""
    found = note._section_bounds(heading)
    if found is None:
        return None
    runs = note.run_blocks(heading)
    if runs:
        top = rr._top_run(runs)
        m = rr.RUN_HEAD_RE.match(found[0][top["head"]])
        text, at = top["content"], rr._parse_ts(m.group(2)) if m else None
    else:
        text, at = note.latest_run_text(heading), None
    return {"text": text, "at": at} if text else None


def _one_line(e):
    return (str(e).strip().splitlines() or [e.__class__.__name__])[0]


def _read_row(spec, slug):
    """(row, why): the approving row `--row` names (a file, or - for stdin). An envelope {rolloutSlug, tasks}
    gives its one entry whose slug is the note's (case-insensitive); a bare row (an object with a slug and no
    tasks) is taken as it is. Anything unreadable is (None, a one-line reason), never an exit."""
    try:
        text = sys.stdin.read() if spec == "-" else Path(os.path.expanduser(spec)).read_text()
    except (OSError, UnicodeDecodeError) as e:
        return None, f"--row {spec} is unreadable: {_one_line(e)}"
    if not text.strip():
        return None, f"--row {spec} is empty"
    try:
        data = json.loads(text)
    except ValueError as e:
        return None, f"--row {spec} is not JSON: {_one_line(e)}"
    if not isinstance(data, dict):
        return None, f"--row {spec} is not a JSON object"
    if "tasks" in data:
        tasks = data["tasks"] if isinstance(data["tasks"], list) else []
        hits = [r for r in tasks if isinstance(r, dict) and isinstance(r.get("slug"), str)
                and r["slug"].casefold() == slug.casefold()]
        if len(hits) != 1:
            return None, f"--row {spec} holds {len(hits)} entries for {slug} in its tasks, not one"
        return hits[0], ""
    if "slug" in data:
        return data, ""
    return None, f"--row {spec} is neither an envelope {{rolloutSlug, tasks}} nor a row with a slug"


def _same_pr(url, pr):
    """True when the row's PR URL names the note's `pr:` (a URL, one trailing / and case ignored, or a bare #N)."""
    n = rr.PR_NUM_RE.match(pr)
    if n:
        return int(url.rsplit("/", 1)[1]) == int(n.group(1))
    return url.lower() == (pr[:-1] if pr.endswith("/") else pr).lower()


def _row_error(inp, note, row):
    """Why the approving row cannot back the integrate call ('' when it can): it must be this note's, approved
    (`review`), carry the note's PR as a PR URL, and pass the engine's args check on its history and rounds,
    with at least the note's `review_rounds_used`."""
    slug = row.get("slug")
    if not isinstance(slug, str) or slug.casefold() != inp["slug"].casefold():
        return f"the row's slug {json.dumps(slug)} is not {inp['slug']}"
    if row.get("status") != "review":
        return f"the row's status is {json.dumps(row.get('status'))}, not \"review\" (only an approving row is used)"
    url = row.get("prUrl")
    if not isinstance(url, str) or not ENGINE_PR_URL_RE.fullmatch(url):
        return f"the row's prUrl {json.dumps(url)} is not a PR URL (…/pull/<n>)"
    if not inp["pr"]:
        return "the note has no pr: to check the row's prUrl against"
    if not _same_pr(url, inp["pr"]):
        return f"the row's prUrl {url} is not the note's pr: {inp['pr']}"
    he = history_error(row.get("reviewHistory"), True)
    if he:
        return "the row's reviewHistory " + he
    h, used = row["reviewHistory"], row.get("reviewRoundsUsed")
    last = h[-1]["round"] if h else 0
    floor = rr._int_field(note.get("review_rounds_used"), 0)
    if not (type(used) is int and used >= 1 and used >= last and used >= floor):
        return (f"the row's reviewRoundsUsed {json.dumps(used)} is not an integer >= 1, >= its history's last round "
                f"({last}) and >= the note's review_rounds_used ({floor})")
    return ""


def _note_pr_url(pr, note, repo):
    """(url, why): the note's `pr:` as the PR URL the engine's args check (prIdentityError) takes (p17-1), for the
    two launches that pass the note's PR: execute § 4.5 step 1.2's seeded revise (`inputs`' prUrl) and step 3's
    integrate call when no row is accepted (the integrate record's). A URL the engine takes passes verbatim; a
    GitHub PR URL with a trailing / loses it; a bare number (`#N` or `N`, a hand-written form _same_pr accepts) is
    built on origin's owner/repo (_owner_repo, read in --repo). Otherwise (no pr:, another form, or a bare number
    with no --repo or no GitHub origin) the note's value stays and `why` says what the engine would refuse and
    the fix; '' when url passes."""
    if not pr:
        return pr, "the note has no pr:, so there is no PR to launch on: stamp the task's PR URL as its pr:"
    if ENGINE_PR_URL_RE.fullmatch(pr):
        return pr, ""
    m, n = rr.PR_URL_RE.match(pr), rr.PR_NUM_RE.match(pr)
    if m:
        return f"https://github.com/{m.group(1)}/pull/{m.group(2)}", ""
    if n:
        owner = _owner_repo(os.path.expanduser(repo), note) if repo else ""
        if owner:
            return f"https://github.com/{owner}/pull/{int(n.group(1))}", ""
        where = "no --repo was given" if not repo else f"--repo {repo} has no GitHub origin to build it on"
        return pr, (f"the note's pr: {pr} is a bare number and {where}, so no PR URL can be built from it: stamp "
                    f"the task's PR URL as its pr:")
    return pr, f"the note's pr: {pr} is not a PR URL (…/pull/<n>) or a PR number: stamp the task's PR URL as its pr:"


def integrate_record(inp, note, row, why):
    """The integrate call's prUrl, reviewHistory, reviewRoundsUsed and rung (execute § 4.5 step 3, p17-1): the
    approving row's (source "row") when it was read and _row_error passes, else the note's: `inputs`' prUrl (the
    note's pr: as a PR URL, _note_pr_url), history, reviewRoundsUsed and rung record (source "note"). An accepted row whose rung record fails rung_record_error keeps the row and takes the note's
    rung record (rungSource "note"). rowRefused is the one reason ('' with no --row, or when nothing was
    refused); prUrlError is why prUrl is no PR URL the engine takes ('' when it is: the lead launches nothing
    on a non-empty one)."""
    rec = {"prUrl": inp["prUrl"], "reviewHistory": inp["history"], "reviewRoundsUsed": inp["reviewRoundsUsed"],
           "rung": inp["rung"], "source": "note", "rungSource": "note", "rowRefused": "", "prUrlError": inp["prUrlError"]}
    if row is None and not why:
        return rec
    refused = why or _row_error(inp, note, row)
    if refused:
        rec["rowRefused"] = refused
        return rec
    rung = {k: row.get(k) for k in ("startRung", "rung", "climbs")}
    bad = rung_record_error(rung)
    rec.update(prUrl=row["prUrl"], reviewHistory=row["reviewHistory"], reviewRoundsUsed=row["reviewRoundsUsed"],
               source="row", prUrlError="")
    if bad:
        rec["rowRefused"] = f"the row's rung record is missing or malformed ({bad}): the note's is used"
    else:
        rec.update(rung=rung, rungSource="row")
    return rec


def task_inputs(path, note, max_rounds=None, repo=None, row=None):
    status = rr._status(note)
    blk = _latest_run(note, rr.BLOCKED_SECTIONS["blocked"])
    rvb = _latest_run(note, rr.BLOCKED_SECTIONS["review-blocked"])
    if blk and rvb:
        newer = blk["at"] is not None and (rvb["at"] is None or blk["at"] > rvb["at"])
        source, run = ("blocker", blk) if newer else ("review-blocked", rvb)
    elif blk or rvb:
        source, run = ("blocker", blk) if blk else ("review-blocked", rvb)
    else:
        source, run = "", None
    parsed = parse_integration_marker(run["text"] if run else "")
    history = parsed["history"]
    last_round = history[-1]["round"] if history else 0
    last = last_integration(note)
    last_outcome = last.get("outcome") if last else None
    if (parsed["stage"] == "revise" or source == "review-blocked") and last_outcome == "rejected":
        resume_at = "revise"
    elif (source and parsed["stage"] == "integrate") or (status == rr.GATE_PENDING_STATUS and last_outcome == "set-aside"):
        resume_at = "integration"
    else:
        resume_at = "own"
    # The note's rung (ADR 0029) as the integrate call's rung record: Integration runs on the ladder's Integration
    # rung (the highest rung that is not all-Fable, ADR 0079 decision 2) whatever this says, so a note with no valid
    # `rung:` gives the neutral record, never a guess.
    rung = rr._scalar(note.get("rung"))
    if not rr.is_rung_name(rung):
        rung = ""
    pr = rr._pr(note) or None
    pr_url, pr_url_error = _note_pr_url(pr, note, repo)
    out = {
        "slug": path.stem, "status": status or None, "scope": rr._scope(note) or None, "pr": pr,
        "prUrl": pr_url, "prUrlError": pr_url_error,
        "readyAt": rr._scalar(note.get("ready")) or None,
        "rung": {"startRung": "", "rung": rung, "climbs": []}, "branch": branch_of(path.stem),
        "source": source or None, "markerStage": parsed["stage"] if run else None,
        "markerReason": parsed["reason"] if run else "", "history": history, "lastRound": last_round,
        "reviewRoundsUsed": max(1, rr._int_field(note.get("review_rounds_used"), 0) or 0, last_round),
        "lastIntegration": last, "resumeAt": resume_at,
    }
    out["autoRevise"] = bool(max_rounds is not None and _revise_shaped(out) and last_round < max_rounds)
    if repo:
        out["worktreePath"] = worktree_dir(os.path.expanduser(repo), path.stem)
    got, why = _read_row(row, path.stem) if row is not None else (None, "")
    out["integrate"] = integrate_record(out, note, got, why)
    return out


def _revise_shaped(inp):
    """autoRevise but its round test: blocked, the source is the Blocker run, stage revise, markerReason empty, the
    last Integration line `rejected` and a non-empty history (a plain rejection step 1.2's seeded revise takes)."""
    last = inp.get("lastIntegration") or {}
    return bool(inp.get("status") == "blocked" and inp.get("source") == "blocker" and inp.get("markerStage") == "revise"
                and inp.get("markerReason") == "" and last.get("outcome") == "rejected" and inp.get("history"))


# ---- the automatic retry's verdict (p16-4, ADR 0033) and its Human fix (ADR 0035) ---------------------------------

AUTO_RETRY_KEYS = ("autoRetry", "autoRetryWhy", "autoRetryError", "autoRetryClass", "autoRetryBudget",
                   "autoRetriesUsed", "quotaRetriesUsed", "fingerprint", "autoRetryRaise", "autoRetryAfter",
                   "humanFix", "answerRecorded", "settingsBlock", "overtime", "takeOut")

# The fixed acts a Human fix names (ADR 0035 decision 1), one per refusal cause a person owns. auto_retry_verdict sets
# `humanFix.act` to one of these; execute § 6.5 (c), status's Needs-you block and repair § 2 print it and never
# re-derive a cause, so a new cause is one branch here plus one test.
HUMAN_FIX_ACTS = (
    "finish the recorded answer",                      # H0  an answer whose way back is more than a bare hand-back
    "sign off gated input",                            # H1  gate-pending
    "fix its rollout: or defer",                       # H2  no rollout note
    "decide RACE", "decide UNVERIFIED",                # H3  an undecided RACE or UNVERIFIED
    "answer the question",                             # H4  a `## Needs you` question
    "decide scope or defer",                           # H5  plan-blocked after a descope, or a refused descope; a
                                                       #     classifier stop (p47-12: rescope the brief or defer)
    "restore, recut or defer",                         # H6  at Integration with no pr: (repair § 4, or § 3c's merge)
                                                       # H8  the PR branch is gone
    "fix the note's pr: or defer",                     # H7  a pr: the engine refuses, on a way back that launches on it
    "raise max_plan_rounds, hand back or defer",       # H9  the run spent its own budget, and a stop his (causes 14,
                                                       #     15, 17, 19 to 21; a spent budget alone is the Overtime's)
    "raise max_review_rounds, hand back or defer",
    "raise max_iterations, hand back or defer",
    "hand back or defer",                              # H10 every other refusal; H11 a code-writing review with no PR
    "fix the round budget",                            # H12 an invalid budget stamp
    "change the merge setting, hand back or defer",    # H13 a settings block merge-settings.py left (ADR 0080)
)
# The fixed openings the engine, its prompts and the lead write for a code-writing task's own run. None of them spends a
# budget (a dead call, merge-task's exit 1, a dead agent, an allowance block (p46-3: its retry class is quota, so
# `autoRetryClass: quota` cools it down free), a classifier stop (p47-12: set aside for a person, cause 9a), a plan
# divergence, the engine's two fallbacks, the lead's own invalid round-budget row, execute § 3), so a run that starts with
# one never raises max_iterations: only the implementer's or reviser's own paragraph does.
NO_BUDGET_OPENINGS = ("workflow call failed:", "merge-task:", "transient infrastructure failure", "allowance refusal",
                      "classifier stop",
                      "plan-divergence:", "agent returned neither verified nor blocked", "workflow stage threw",
                      "invalid round budget:")
PLAN_BUDGET_OPENINGS = ("plan not approved after", "plan round budget exhausted")


def human_fix_label(note):
    """humanFix's label: `(<status>, <section> run <n>)`, the section the status writes and its top run (a legacy section
    with no run: `(<status>, <section>)`); `(review, no PR)` for a code-writing review note with no pr:; `(gate-pending)`
    for a gate. When k answers to the current block were spent by a hand-back it adds `, ask <k+1>`, so an identical
    re-block after a spent answer is a new item, listed again (ADR 0035 decision 3)."""
    status = rr._status(note)
    if status == rr.GATE_PENDING_STATUS:
        return "(gate-pending)"
    if status == "review" and not rr._pr(note):
        base = "(review, no PR"
    else:
        heading = rr.BLOCKED_SECTIONS.get(status)
        if heading is None:
            base = f"({status or 'no status'}"
        else:
            runs = note.run_blocks(heading)
            base = f"({status}, {heading[3:]}" + (f" run {rr._top_run(runs)['n']}" if runs else "")
    k = rr._spent_count(note, rr._block_fingerprint(note))
    return base + (f", ask {k + 1}" if k else "") + ")"


def _raise_field(note, inp, k, at):
    """The budget a refused block's source run spent (execute § 6.5's former (c) rule 3), or None. Never at Integration,
    and never on a note carrying a `## Needs you` question (the engine stops on the question, never on a budget run out).
    `max_plan_rounds` for a Plan-blocked run that starts `plan not approved after` or `plan round budget exhausted`;
    `max_review_rounds` for a review-blocked note, or a plain-rejection revise marker (markerStage revise, markerReason
    empty) with lastRound >= the resolved k; `max_iterations` for a code-writing task's own Blocker diagnosis run that
    starts with none of NO_BUDGET_OPENINGS (the implementer's or reviser's own paragraph)."""
    if at == "integration" or rr.needs_human(note):
        return None
    status = rr._status(note)
    if status == "plan-blocked":
        first = note.latest_run_text(rr.BLOCKED_SECTIONS["plan-blocked"]).split("\n", 1)[0].strip().lower()
        return "max_plan_rounds" if first.startswith(PLAN_BUDGET_OPENINGS) else None
    if status == "review-blocked":
        return "max_review_rounds"
    if status != "blocked" or inp.get("source") != "blocker":
        return None
    stage = inp.get("markerStage")
    if stage == "revise" and inp.get("markerReason") == "":
        return "max_review_rounds" if k is not None and inp.get("lastRound", 0) >= k else None
    if stage == "own" and rr._scope(note) != "read-only":
        text = note.latest_run_text(rr.BLOCKED_SECTIONS["blocked"])
        first = rr._lead_reason("own", text).split("\n", 1)[0].strip().lower()
        return None if first.startswith(NO_BUDGET_OPENINGS) else "max_iterations"
    return None


def _pending_gates(note):
    return [l.strip()[2:].strip() for l in note.section_text(rr.GATE_PENDING_SECTION).split("\n") if l.strip().startswith("- ")]


def _hold_line(rollout_note, slug, kind, note):
    """H3's detail: the latest `## Race log` line naming the task (a RACE), else its blocker's `UNVERIFIED:` line."""
    if kind == "RACE" and rollout_note is not None:
        lines = [l.strip() for l in rollout_note.section_text(rr.RACE_LOG_SECTION).split("\n")
                 if any((rr._wikilink_slug(m.group(1)) or "").lower() == slug.lower() for m in rr.WIKILINK_OPEN_RE.finditer(l))]
        if lines:
            return lines[-1]
    text = rr._blocker_summary(note)
    return next((l.strip() for l in text.split("\n") if rr.UNVERIFIED_MARK in l), text.split("\n", 1)[0].strip())


def auto_retry_verdict(path, note, inp, rollout_note, now, max_rounds_flag=None, engine_takes_out=True):
    """Whether execute's lead re-enters a set-aside task by itself (`reconcile-rollout.py auto-retry`), and, when it may
    not, the one Human fix that moves it (ADR 0035), as `inputs`' AUTO_RETRY_KEYS. The one decision function: `inputs`
    prints it to every caller and the verb re-runs it before it writes. `inp` is task_inputs' output for the note,
    `rollout_note` the rollout its `rollout:` names (None: no retry), `max_rounds_flag` inputs' --max-review-rounds
    (None: not given). `answerRecorded` (reconcile-rollout.py _answer_recorded) is read for every note.
    `engine_takes_out` False is a guard-exempt reader's (`moving`, unfinished-rollout.py needs-you) for a rollout whose
    engine predates p39-14 (reconcile-rollout.py _engine_reads_take_out): that engine's lead has no Overtime and no
    take-out, so each Overtime run and take-out below reads as it reads them, spent()'s H9 or H10, overtime and takeOut
    null (engine-snapshot.md § Cross-version state). The writing verbs run on the rollout's own engine and keep True.

    The core (_verdict) is an ordered list of causes; the first that refuses is `autoRetry: false` with its
    `autoRetryWhy` and its `humanFix` ({act, detail, handBack, label, raise}, act one of HUMAN_FIX_ACTS; handBack true
    only when, once Lachy has answered, a bare `hand-back` is the whole way back; raise the budget a H9 names, else
    null; label human_fix_label's), or a null humanFix when the way back is the lead's own:
      1. gate-pending: H1 `sign off gated input` (the pending gates);
      2. not set aside at its run or at Integration (running, queued, awaiting Integration, landed): null;
      3. a code-writing review note with no pr:: H11 `hand back or defer`, handBack true, label `(review, no PR)`;
      4. no rollout note: H2 `fix its rollout: or defer`;
      5. an undecided RACE or UNVERIFIED: H3 `decide RACE` / `decide UNVERIFIED` (the hold's line); then a note whose
         `pr:` the RACE revert reverted on main (reconcile-rollout.py _reverted_pr, ADR 0046): H7 `fix the note's pr: or
         defer` (its latest `## Race log` line), handBack false: a re-land needs a new `pr:`;
      6. a `## Needs you` question: H4 `answer the question` (the question), its handBack that of the first cause
         below that refuses (7 skipped), true when none;
      7. a recorded answer (answerRecorded non-null): `answered for this block (<form>, <stamp>): <the cause's why>`,
         its fix the answer overlay on the cause below (8 onwards): a `hand-back` answer is null when the cause's fix is
         null or has handBack true (the lead hands it back), else H0 `finish the recorded answer` (the entry); an
         `awaiting repair` answer is always H0; a `left` answer keeps its cause's fix, its detail prefixed `left on
         your answer of <stamp>` (H10 when the cause's fix is null). So an answered block is never retried. Both 6 and
         7 keep the cause's `autoRetryError` and `autoRetryClass` (_keep_cause_flags), so an invalid budget stamp is
         still flagged under a question or an answer;
      8. plan-blocked after an automatic descope (a descope marker and no `descope_armed:`): H5 `decide scope or defer`;
      9. a refused descope recorded for this block (_descope_refusal, never while `descope_armed:` stands: the armed
         descope's hand-back is its way back): H5 with the record as its detail;
     9a. a classifier stop (p47-12, reconcile-rollout.py _classifier_block: the engine's classifierDiagnosis, a safety
         classifier stopped one of the call's agents): H5 `decide scope or defer` (its first line), handBack true. Another
         run on the same brief meets the same classifier, so it is never re-entered unchanged and spends no budget:
         Lachy rescopes the brief (a `## Repair input`) and hands it back, or defers it;
     10. autoRevise under the resolved max_review_rounds: null (step 1.2's seeded revise), or H7 when `prUrlError` is
         non-empty (step 1.2 launches nothing on it);
     11. set aside at Integration with no pr:: H6 `restore, recut or defer` (repair § 4's restore, or § 3c's PR-less merge
         for a MERGED PR; never hand-back, which refuses it);
     12. a non-empty `prUrlError` (p17-1) on a way back that launches on the note's PR (resumeAt revise, or at
         Integration): H7 `fix the note's pr: or defer`, handBack false (the fix changes the note first);
     13. prepare's `the PR branch is gone`: H8 `restore, recut or defer`;
     14. a `--gated` decline; 15. a merge-task exit-1 reason whose own cause (reconcile-rollout.py _merge_task_cause,
         the reason from its last `ERROR:` line) holds no MERGE_TASK_FIXABLE text and is no stop on GitHub's side
         (reconcile-rollout.py _merge_task_infra_stop, ADR 0069: that one falls through, an infra block): H9 or H10
         (_raise_field gives none);
     16. an invalid budget stamp (any of the four keys, re-read live: _retry_budget's error, else
         reconcile-rollout.py _round_budget_error): `autoRetryError`, H12 `fix the round budget`, handBack false; once
         the stamp reads valid it falls through;
     17. an unresolvable budget (`overtime_runs` included): H9 or H10;
     19. no feedback fingerprint; 20. malformed counters (`overtime_used` included); 21. a malformed `auto_retry_at`:
         each H9 or H10, ahead of 18, since the Overtime and the take-out rest on them (ADR 0070 d4);
     18. `auto_retries: 0`: a take-out at once (takeOut cause no-overtime, below), except an infra block at Integration
         that is a settings block or the same stop (decision 4's, his): H10 `auto_retries is 0: automatic retries are off`;
     22. a quota block past its 5 free retries: QUOTA_COOLDOWN_MIN[-1] (480 minutes) of cool-down, then an Overtime run
         while `overtime_used` < `overtime_runs`, else the take-out (cause spent); 22a. a settings block (reconcile-rollout.py _settings_block, ADR 0080)
         whose merge setting merge-settings.py changed or cleared, its one re-entry not yet consumed: `autoRetry: true`
         at once, skipping 23, 24 and the cool-down once (the change is the new fact); then, for a settings block, the
         settings point, and only there: the same stop after one cool-down retry (23's _same_stop; ADR 0080 d2, a
         sleeping runner keeps its check through that retry), `settingsBlock.due` true: `unfreed` is a null humanFix,
         its why `settings block: merge-settings.py free changes the merge setting (ADR 0080); <23's why>`, with
         `autoRetryAfter` a `tried` row's retry (SETTINGS_RETRY_MIN after it, rounded up to the minute; `freeNow`
         false until then) or else the deadline, SETTINGS_FREE_DEADLINE_MIN after the latest of the block's run stamp,
         `auto_retry_at`, the last `re-entered` row and the last try, and at or past that deadline H10 `hand back or
         defer` (`settings repair did not run within 60 minutes of <anchor>: …`, `due` and `freeNow` still true);
         `left` is H13 `change the merge setting, hand back or defer` (its cause and why), handBack true; `changed`
         with its re-entry consumed is H10, `<23's why>; the merge setting changed for you on <stamp> did not free
         it`, or for a `cleared` row (no write) `<23's why>; merge-settings.py cleared it on <stamp> with no setting
         changed, and that did not free it: <its why>`. Before the settings point a settings block is retried as
         infra: with budget left today's path runs (24's budget, its cool-down); at its first sighting with the budget
         spent exactly (`auto_retries_used` equal to `auto_retries`) it gets that one cool-down retry free of the
         budget, INFRA_COOLDOWN_MIN[0] from the later of its run stamp and `auto_retry_at`, then `autoRetry: true` (the
         verb takes the counter one past the budget, as 22a's re-entry does, so a later first sighting past it is 24's
         H10); `due` stays false throughout;
     23. an infra block at Integration that repeats the stop last re-entered
         (reconcile-rollout.py _same_stop: a kill, a GitHub-side exit 1, a no-runner set-aside or an unreported-context
         set-aside whose _stop_key equals the `auto_retry_sha` run's, ADR 0033 d4 as amended 2026-11-12, ADR 0080),
         `same stop twice running at Integration: <its first line>`, then `; <its last real reason line>` when its
         run carries one (a settings block's same stop is its settings point, 22a above); 25 (ahead of 24). an agent
         block whose fingerprint equals `auto_retry_sha`: the take-out at once (cause same-feedback, ADR 0070's Decided
         for him), before the budget is spent or after; 24. an agent or infra block past its budget: an Overtime run
         while `overtime_used` < `overtime_runs` (an infra block first cools INFRA_COOLDOWN_MIN[-1], 240 minutes; an
         agent block has none), else the take-out (cause spent);
     and a quota block still cooling (QUOTA_COOLDOWN_MIN[quota_retries_used] from the later of the block's run stamp and
     `auto_retry_at`, setting `autoRetryAfter`) or an infra block still cooling (INFRA_COOLDOWN_MIN[auto_retries_used],
     the last repeating; no stamp fails closed; a stop on GitHub's side among them, reconcile-rollout.py _retry_class,
     ADR 0069) refuses with a null humanFix: the lead retries it once the cool-down ends.
    Otherwise `autoRetry: true`, with `autoRetryRaise` = lastRound + 1 when resumeAt is revise and the resolved
    max_review_rounds is <= lastRound (one round per retry).

    The Overtime (p39-14, ADR 0070 d1): an `autoRetry: true` past the normal budget carries `overtime` {used (the note's
    `overtime_used`, before this run), budget (the resolved `overtime_runs`), raise ({field, to} or null), label
    (human_fix_label's)}: the raise is the cap the stop spent (_raise_field), `to` lastRound + 1 for a revise re-entry
    with no round left, else the resolved cap + 1 (rr._resolved_cap; one that will not resolve is cause 17's spent()).
    The take-out (ADR 0070 d5): a refusal whose way out is the lead's `defer --take-out` carries `takeOut` {cause (spent
    | same-feedback | no-overtime), why, overtimeUsed, overtimeBudget, fingerprint, failures (the rollout's `take-out
    failed:` lines on this fingerprint, rr._take_out_failures), label} and a null humanFix, its why `<why>: the lead takes
    it out`; after its k-th failure (1 <= k < TAKE_OUT_TRIES) it cools TAKE_OUT_COOLDOWN_MIN[k-1] minutes from the
    latest (`autoRetryAfter`, why `take-out cool-down: retries at <stamp>`), and at TAKE_OUT_TRIES failures it is H10
    `hand back or defer`, detail `take-out failed <k> times (feedback <F>): <the last failure's why>`, takeOut kept for
    repair's route. Both are null under a question (cause 6) or a recorded answer (cause 7), and on every other cause.

    `settingsBlock` is null, or for a note with a settings block {kind, contexts, fingerprint, state (unfreed | changed |
    left), due, freeNow, why}: `due` and `freeNow` are false unless the verdict reached the settings point above, so a
    question, an answer or any of causes 1 to 22 leaves it false. merge-settings.py `free` acts only on a due one.

    --max-review-rounds is an overlay the core ignores, so humanFix never depends on a hand-resolved K: only with no
    answer recorded and the core past the budget point (autoRetryBudget non-null), a K other than the resolved one sets
    `autoRetry: false` with today's mismatch why and clears autoRetryAfter, autoRetryRaise, overtime and takeOut."""
    answer = rr._answer_recorded(note)
    out = _verdict(path, note, inp, rollout_note, now, answer, takes_out=engine_takes_out)
    budget = out["autoRetryBudget"]
    if answer is None and budget is not None and max_rounds_flag is not None:
        k = budget["maxReviewRounds"]["value"]
        if max_rounds_flag != k:
            out.update(autoRetry=False, autoRetryWhy=f"--max-review-rounds {max_rounds_flag} is not the resolved "
                                                     f"max_review_rounds {k}", autoRetryAfter=None, autoRetryRaise=None,
                       overtime=None, takeOut=None)
    return out


def cause_fix(path, note, inp, rollout_note, now):
    """The core's Human fix with the answer overlay skipped: the cause a recorded answer answers. record-answer reads it
    before its save to check a --raise against `humanFix.raise`."""
    return _verdict(path, note, inp, rollout_note, now, None)["humanFix"]


def _keep_cause_flags(out, cause):
    """Carry the cause's `autoRetryError` and `autoRetryClass` into a verdict that refuses above it (a `## Needs you`
    question, a recorded answer): an invalid budget stamp stays status's "invalid round budget" flag and H12's (c) item
    (execute § 6.5 (c)) whatever answers or asks the block."""
    out.update(autoRetryError=cause["autoRetryError"], autoRetryClass=cause["autoRetryClass"])


def _verdict(path, note, inp, rollout_note, now, answer, skip_needs=False, takes_out=True):
    """auto_retry_verdict's core (its docstring lists the causes). `answer` is the note's answerRecorded (None skips
    cause 7); `skip_needs` skips cause 6, for H4's handBack; `takes_out` is auto_retry_verdict's `engine_takes_out`."""
    out = {k: None for k in AUTO_RETRY_KEYS}
    out.update(autoRetry=False, autoRetryWhy="", answerRecorded=answer)
    used = rr._stamp_value(note.get(rr.AUTO_RETRIES_USED_KEY), 0) if note.get(rr.AUTO_RETRIES_USED_KEY) is not None else 0
    quota = rr._stamp_value(note.get(rr.QUOTA_RETRIES_USED_KEY), 0) if note.get(rr.QUOTA_RETRIES_USED_KEY) is not None else 0
    out.update(autoRetriesUsed=used, quotaRetriesUsed=quota, fingerprint=rr._block_fingerprint(note))
    sblock = rr._settings_block(note)
    if sblock is not None:
        out["settingsBlock"] = {"kind": sblock["kind"], "contexts": sblock["contexts"],
                                "fingerprint": sblock["fingerprint"], "state": sblock["state"], "due": False,
                                "freeNow": False, "why": sblock["why"]}
    label = human_fix_label(note)

    def fix(act, detail, hand_back, raise_=None):
        if act not in HUMAN_FIX_ACTS:  # the fixed vocabulary execute's dedupe and status's lines rely on
            raise ValueError(f"humanFix act {act!r} is not one of HUMAN_FIX_ACTS")
        return {"act": act, "detail": detail, "handBack": hand_back, "label": label, "raise": raise_}

    def no(why, human=None):
        out["autoRetryWhy"] = why
        out["humanFix"] = human
        return out

    status = rr._status(note)
    state, at = rr._queue_state(note)
    k = None

    def spent(why):
        """H9 when the source run spent its own budget (_raise_field), else H10; the detail is the why."""
        field = _raise_field(note, inp, k, at)
        if field:
            return no(why, fix(f"raise {field}, hand back or defer", why, True, field))
        return no(why, fix("hand back or defer", why, True))

    if state == "set-aside" and at == "gate":
        return no("gate-pending: sign-off is the human's (approve-gates)",
                  fix("sign off gated input", "; ".join(_pending_gates(note)), False))
    if state != "set-aside" or at not in ("run", "integration"):
        return no(f"not set aside ({state})")
    if status == "review":
        why = "approved without a PR: a code-writing review note with no pr: is repair's call"
        return no(why, fix("hand back or defer", why, True))
    if rollout_note is None:
        return no("no rollout note", fix("fix its rollout: or defer", "no rollout note: the note's rollout: names no "
                                         "readable rollout note", False))
    out["autoRetryClass"] = rr._retry_class(note)
    hold = rr._race_holds(rollout_note, [(path, note)]).get(path.stem.lower())
    if hold:
        return no(f"{hold[1]} undecided: only Lachy's RACE decided: line (through /thread:repair) releases it",
                  fix(f"decide {hold[1]}", _hold_line(rollout_note, path.stem, hold[1], note), False))
    if rr._reverted_pr(rollout_note, note):
        # The RACE revert undid this pr:'s merge on main (ADR 0046): re-entering would integrate or land a reverted PR.
        return no("its merge was reverted on main: re-land it through a new pr: or defer",
                  fix("fix the note's pr: or defer", _hold_line(rollout_note, path.stem, "RACE", note), False))
    question = rr.needs_human(note)
    if question and not skip_needs:
        below = _verdict(path, note, inp, rollout_note, now, None, skip_needs=True, takes_out=takes_out)
        _keep_cause_flags(out, below)
        return no("needs a human: the note's ## Needs you question",
                  fix("answer the question", question, below["humanFix"]["handBack"] if below["humanFix"] else True))
    if answer is not None:
        cause = _verdict(path, note, inp, rollout_note, now, None, skip_needs, takes_out)
        _keep_cause_flags(out, cause)
        cf, form, stamp = cause["humanFix"], answer["form"], answer["stamp"]
        if form == "hand-back":
            human = None if cf is None or cf["handBack"] else fix("finish the recorded answer", answer["line"], False)
        elif form == "awaiting repair":
            human = fix("finish the recorded answer", answer["line"], False)
        elif cf is None:
            human = fix("hand back or defer", f"left on your answer of {stamp}: {cause['autoRetryWhy'] or 'nothing else holds it'}",
                        True)
        else:
            human = dict(cf, detail=f"left on your answer of {stamp}: {cf['detail']}")
        return no(f"answered for this block ({form}, {stamp}): {cause['autoRetryWhy'] or 'nothing else holds it'}", human)
    plan_runs = note.run_blocks(rr.BLOCKED_SECTIONS["plan-blocked"]) if status == "plan-blocked" else []
    plan_n = rr._top_run(plan_runs)["n"] if plan_runs else "?"
    if status == "plan-blocked" and not rr._scalar(note.get(rr.DESCOPE_ARMED_KEY)) and any(
            rr.DESCOPE_MARK_RE.match(l.strip()) for l in note.section_text(rr.SCOPE_AUTO_SECTION).split("\n")):
        return no("plan-blocked again after an automatic descope: repair asks Lachy",
                  fix("decide scope or defer", f"plan-blocked again after an automatic descope (Plan-blocked feedback run "
                                               f"{plan_n})", True))
    refusal = rr._descope_refusal(note)
    if refusal is not None:
        return no(f"descope refused at Plan-blocked feedback run {refusal[0]}: Lachy decides the scope",
                  fix("decide scope or defer", refusal[1], True))
    if status == "blocked" and rr._classifier_block(rr._blocker_summary(note)):
        stop = rr._reason_of(rr._blocker_summary(note))[1].strip().split("\n", 1)[0].strip()
        return no("classifier stop: a safety classifier stopped an agent, and the same brief meets the same classifier: "
                  "Lachy rescopes the brief or defers it", fix("decide scope or defer", stop, True))
    budget = rr._retry_budget(note, rollout_note)
    k = budget["maxReviewRounds"]["value"] if budget["maxReviewRounds"] else None
    if k is not None and _revise_shaped(inp) and inp["lastRound"] < k:
        return no("autoRevise: step 1.2's seeded revise owns it",
                  fix("fix the note's pr: or defer", inp["prUrlError"], False) if inp.get("prUrlError") else None)
    kind, reason = rr._note_reason(note)
    first = reason.split("\n", 1)[0].strip()
    if at == "integration" and not rr._pr(note):
        return no("set aside at Integration with no pr: a human restores or recuts it",
                  fix("restore, recut or defer", f"{first}; restore finds its branch's PR (repair § 4), and a MERGED one is "
                                                 "§ 3c's PR-less merge", False))
    if inp.get("prUrlError") and (at == "integration" or inp.get("resumeAt") == "revise"):
        return no(f"the note's pr: gives no PR URL the engine takes, so no launch would go ahead: a human fixes it "
                  f"({inp['prUrlError']})", fix("fix the note's pr: or defer", inp["prUrlError"], False))
    if status == "blocked" and kind == "integration" and rr.BRANCH_GONE_MARK in reason:
        return no("the PR branch is gone: a human restores or recuts it", fix("restore, recut or defer", first, False))
    if status == "blocked" and rr.DECLINED_MARK in reason:
        return spent("merge declined at the --gated hold: a human's decision")
    if status == "blocked" and kind == "own" and first.lower().startswith("merge-task"):
        # The reason's own cause (ADR 0068 d4), the same text the Run record's reasonClass reads: a red-check line
        # printed before an infra rerun that a later `ERROR:` line follows is no fixable text of this stop.
        # A stop on GitHub's side (ADR 0069 d3: required checks that never appeared, or ADR 0073 d4: a CANCELLED
        # required check, no red check in the cause) is no human's either: it falls through to the budget and the infra
        # cool-down (_retry_class reads it infra).
        cause = rr._merge_task_cause(reason)
        if not any(f in cause for f in rr.MERGE_TASK_FIXABLE) and not rr._merge_task_infra_stop(reason):
            stop = cause.split("\n", 1)[0].strip()
            return spent(f"merge-task needs a human: {stop}")
    # Cause 16 (ADR 0048): an invalid round-budget stamp, re-read live on every call, so once Lachy fixes the stamp the
    # verdict falls through to the lead's own retry or to H10. All four keys: the two _retry_budget resolves, then
    # max_iterations and max_plan_rounds (_round_budget_error).
    bad = budget["error"] or rr._round_budget_error(note, rollout_note)
    if bad:
        out["autoRetryError"] = bad
        return no(f"invalid round budget: {bad}", fix("fix the round budget", bad, False))
    if budget["unresolved"]:
        return spent(f"auto_retries unresolved: {budget['unresolved']}")
    out["autoRetryBudget"] = {"autoRetries": budget["autoRetries"], "maxReviewRounds": budget["maxReviewRounds"],
                              "overtimeRuns": budget["overtimeRuns"]}
    n, ot_n = budget["autoRetries"]["value"], budget["overtimeRuns"]["value"]
    raw_ot = note.get(rr.OVERTIME_USED_KEY)
    ot_used = rr._stamp_value(raw_ot, 0) if raw_ot is not None else 0
    # The fail-closed states first (ADR 0070 d4): the Overtime and the take-out rest on the fingerprint, the counters and
    # the cool-down's stamp, so a note that cannot give them is his whatever the budget says, `auto_retries: 0` included.
    if not out["fingerprint"]:
        return spent("no feedback fingerprint: the block recorded no feedback")
    for key, value in ((rr.AUTO_RETRIES_USED_KEY, used), (rr.QUOTA_RETRIES_USED_KEY, quota), (rr.OVERTIME_USED_KEY, ot_used)):
        if value is None:
            return spent(f"malformed {key}: {note.get(key)!r} (fails closed)")
    last_at = rr._parse_ts(note.get(rr.AUTO_RETRY_AT_KEY)) if note.get(rr.AUTO_RETRY_AT_KEY) is not None else None
    if note.get(rr.AUTO_RETRY_AT_KEY) is not None and last_at is None:
        return spent(f"malformed {rr.AUTO_RETRY_AT_KEY}: {note.get(rr.AUTO_RETRY_AT_KEY)!r} (fails closed)")
    cls = out["autoRetryClass"]
    fp = out["fingerprint"]

    def cooling(minutes):
        """The cool-down's refusal while `now` is before the later of the block's run stamp and the last retry, plus
        `minutes` (setting `autoRetryAfter`), or None once it has passed. No stamp at all fails closed (H10)."""
        stamps = [s for s in (rr._block_stamp(note), last_at) if s is not None]
        if not stamps:
            return spent(f"{cls}: no block stamp to time the cool-down from (fails closed)")
        after = max(stamps) + timedelta(minutes=minutes)
        if now < after:
            out["autoRetryAfter"] = rr._stamp(after)
            return no(f"{cls} cool-down: retries at {out['autoRetryAfter']}")
        return None

    def take_out(cause, why):
        """The take-out point (ADR 0070 d5): every take-out passes through it. `takeOut` is set, and the humanFix stays
        null (the lead's `defer --take-out`), unless earlier tries of this take-out failed (rr._take_out_failures):
        after the k-th failure it cools TAKE_OUT_COOLDOWN_MIN[k-1] minutes, and at TAKE_OUT_TRIES it is Lachy's H10,
        takeOut kept for repair's route. On an engine from before p39-14 (`takes_out` False) it is spent(why), as
        that engine's lead reads it."""
        if not takes_out:
            return spent(why)
        failed = rr._take_out_failures(rollout_note, path.stem, fp)
        k_ = failed["count"]
        out["takeOut"] = {"cause": cause, "why": why, "overtimeUsed": ot_used, "overtimeBudget": ot_n, "fingerprint": fp,
                          "failures": k_, "label": label}
        if k_ >= rr.TAKE_OUT_TRIES:
            detail = f"take-out failed {k_} times (feedback {fp}): {failed['why']}"
            return no(detail, fix("hand back or defer", detail, True))
        if k_ and failed["last"] is not None:
            after = failed["last"] + timedelta(minutes=rr.TAKE_OUT_COOLDOWN_MIN[k_ - 1])
            if now < after:
                out["autoRetryAfter"] = rr._stamp(after)
                return no(f"take-out cool-down: retries at {out['autoRetryAfter']}")
        return no(f"{why}: the lead takes it out")

    def overtime(spent_why, wait=None):
        """An Overtime run (ADR 0070 d1) while overtime_used < overtime_runs: after `wait` minutes' cool-down (an infra
        or quota block), one more re-entry with the raise of the cap its stop spent (_raise_field; a revise re-entry
        raises max_review_rounds to lastRound + 1 when no round is left; else the resolved cap + 1); a cap that will
        not resolve is cause 17's spent(). Once the Overtime is spent, the take-out (cause spent). On an engine from
        before p39-14 (`takes_out` False) a spent budget is spent(spent_why) at once, cool-down and all, as there."""
        if not takes_out:
            return spent(spent_why)
        if ot_used >= ot_n:
            return take_out("spent", f"{spent_why}; overtime {ot_used}/{ot_n} used")
        if wait is not None:
            refused = cooling(wait)
            if refused:
                return refused
        field, raise_ = _raise_field(note, inp, k, at), None
        if field == "max_review_rounds" and inp.get("resumeAt") == "revise":
            if k is not None and k <= inp.get("lastRound", 0):
                raise_ = {"field": field, "to": inp["lastRound"] + 1}
        elif field:
            value, why = rr._resolved_cap(note, rollout_note, field)
            if value is None:
                return spent(f"{field} unresolved for the Overtime's raise: {why}")
            raise_ = {"field": field, "to": value + 1}
        out["overtime"] = {"used": ot_used, "budget": ot_n, "raise": raise_, "label": label}
        return None

    # Cause 18: `auto_retries: 0` turns every automatic retry off, so there is no Overtime either: a take-out at once,
    # except decision 4's stops, which are his (an infra settings block or the same stop at Integration: H10), and every
    # stop on an engine from before p39-14, whose lead reads `auto_retries: 0` as H9 or H10.
    if n == 0:
        if not takes_out or (at == "integration" and cls == "infra" and (sblock is not None or rr._same_stop(note))):
            return spent("auto_retries is 0: automatic retries are off")
        return take_out("no-overtime", "auto_retries is 0: automatic retries are off, so no Overtime")
    if cls == "quota":
        if quota >= len(rr.QUOTA_COOLDOWN_MIN):
            # Cause 22: past the five free retries, an Overtime run after the last cool-down (ADR 0070 d3).
            refused = overtime(f"quota: {quota}/{len(rr.QUOTA_COOLDOWN_MIN)} free retries outlasted",
                               rr.QUOTA_COOLDOWN_MIN[-1])
            if refused:
                return refused
        else:
            refused = cooling(rr.QUOTA_COOLDOWN_MIN[quota])
            if refused:
                return refused
    else:
        if at == "integration" and cls == "infra" and sblock is not None:
            settled = _settings_verdict(note, out, sblock, first, used, n, last_at, now, no, fix, cooling)
            if settled is not None:
                return settled
        # Cause 23 (ADR 0033 d4 as amended 2026-11-12): a held infra stop at Integration that repeats the stop last
        # re-entered spends no more retries, before the budget, so the why names the cause.
        if at == "integration" and cls == "infra" and rr._same_stop(note):
            carried = _carried_line(note.latest_run_text(rr.BLOCKED_SECTIONS["blocked"]))
            return spent(f"same stop twice running at Integration: {first}" + (f"; {carried}" if carried else ""))
        # Cause 25, ahead of 24: the same feedback again is taken out at once (ADR 0070's Decided for him), before the
        # budget is spent or after; infra and quota are exempt (a re-run is how they clear).
        if cls == "agent" and fp == rr._scalar(note.get(rr.AUTO_RETRY_SHA_KEY)):
            return take_out("same-feedback", "same feedback as the block last re-entered")
        if used >= n:
            # Cause 24: the normal budget spent, an Overtime run (an infra block after the last cool-down), else out.
            refused = overtime(f"budget: {used}/{n} used",
                               rr.INFRA_COOLDOWN_MIN[-1] if cls == "infra" else None)
            if refused:
                return refused
        elif cls == "infra":
            refused = cooling(rr.INFRA_COOLDOWN_MIN[min(used, len(rr.INFRA_COOLDOWN_MIN) - 1)])
            if refused:
                return refused
    if inp.get("resumeAt") == "revise" and k <= inp.get("lastRound", 0):
        out["autoRetryRaise"] = inp["lastRound"] + 1
    out["autoRetry"] = True
    return out


def _ceil_minute(t):
    """`t` rounded up to the whole minute (a stamp _stamp prints with minute precision never reads early)."""
    whole = t.replace(second=0, microsecond=0)
    return whole if whole == t else whole + timedelta(minutes=1)


def _settings_verdict(note, out, sblock, first, used, n, last_at, now, no, fix, cooling):
    """Cause 22a, a settings block's free cool-down retry and the settings point (ADR 0080; auto_retry_verdict's
    docstring), for an infra settings block at Integration: the verdict, or None when today's path (the budget, its
    cool-down) decides. The settings point is the same stop alone (_same_stop): a spent budget never makes a block due,
    so a rule that can still be met (a sleeping runner) keeps its one cool-down retry first (ADR 0080 d2)."""
    sb = out["settingsBlock"]
    if sblock["state"] == "changed" and sblock["reentry"]:
        out["autoRetry"] = True   # 22a: the change is the new fact, so this one re-entry skips 23, 24 and the cool-down
        return out
    if not rr._same_stop(note):
        if used != n:
            return None           # budget left: today's cool-down retry; one past it: 24's Overtime, then the take-out
        # The first sighting with the budget spent exactly: its one cool-down retry, free of the budget (the verb takes
        # the counter one past it, as 22a's re-entry does, so this is given once).
        refused = cooling(rr.INFRA_COOLDOWN_MIN[0])
        if refused:
            return refused
        out["autoRetry"] = True
        return out
    carried = _carried_line(note.latest_run_text(rr.BLOCKED_SECTIONS["blocked"]))
    why = f"same stop twice running at Integration: {first}" + (f"; {carried}" if carried else "")
    sb["due"] = True
    if sblock["state"] == "left":
        detail = f"{sblock['cause']}: {sblock['why']}"
        sb["why"] = detail
        return no(f"settings block left for you: {detail}",
                  fix("change the merge setting, hand back or defer", detail, True))
    if sblock["state"] == "changed":
        if sblock["cleared"] is not None:
            why = (f"{why}; merge-settings.py cleared it on {sblock['changedAt']} with no setting changed, and that "
                   f"did not free it: {sblock['cleared']}")
        else:
            why = f"{why}; the merge setting changed for you on {sblock['changedAt']} did not free it"
        sb["why"] = why
        return no(why, fix("hand back or defer", why, True))
    stamps = [t for t in (rr._block_stamp(note), last_at, rr._parse_ts(sblock["boundary"]) if sblock["boundary"] else None,
                          rr._parse_ts(sblock["lastTried"]) if sblock["lastTried"] else None) if t is not None]
    anchor = max(stamps) if stamps else now
    deadline = _ceil_minute(anchor + timedelta(minutes=rr.SETTINGS_FREE_DEADLINE_MIN))
    tried = rr._parse_ts(sblock["lastTried"]) if sblock["lastTried"] else None
    if tried is not None:
        retry = tried + timedelta(minutes=rr.SETTINGS_RETRY_MIN)
        sb["freeNow"] = now >= retry
        after = _ceil_minute(retry) if now < _ceil_minute(retry) else deadline
    else:
        sb["freeNow"] = True
        after = deadline
    if now >= deadline:
        detail = (f"settings repair did not run within {rr.SETTINGS_FREE_DEADLINE_MIN} minutes of {rr._stamp(anchor)}: "
                  f"/thread:repair runs merge-settings.py free (ADR 0080); {why}")
        sb["why"] = detail
        return no(detail, fix("hand back or defer", detail, True))
    out["autoRetryAfter"] = rr._stamp(after)
    sb["why"] = f"settings block: merge-settings.py free changes the merge setting (ADR 0080); {why}"
    return no(sb["why"])


def _rollout_note_of(path, note):
    """The rollout note the task's `rollout:` names, read beside the task note (<note dir>/<rollout>.md), or None."""
    slug = rr._wikilink_slug(note.get("rollout"))
    p = path.parent / f"{slug}.md" if slug else None
    try:
        return rr.Note(p) if p is not None and p.is_file() else None
    except (OSError, ValueError):
        return None


def cmd_inputs(args):
    path, note = _load_note(args.note)
    if args.max_review_rounds is not None and args.max_review_rounds < 1:
        raise EnvError("--max-review-rounds must be an integer >= 1")
    out = task_inputs(path, note, args.max_review_rounds, args.repo, args.row)
    # The verdict reads the rollout note and resolves the budget only for a note set aside at its run or at
    # Integration, so the restart and status reads of every other note stay cheap.
    state, at = rr._queue_state(note)
    ro = _rollout_note_of(path, note) if state == "set-aside" and at in ("run", "integration") else None
    out.update(auto_retry_verdict(path, note, out, ro, args.now or datetime.now().astimezone(), args.max_review_rounds))
    return out


def cmd_plan(args):
    path, note = _load_note(args.note)
    return {"slug": path.stem, "plan": rr.approved_plan(note)}


def _carried_line(text):
    """A diagnosis's second line when it is a carried last real reason (rr.LAST_REAL_REASON_MARK), else ''."""
    lines = (text or "").split("\n")
    second = lines[1].strip() if len(lines) > 1 else ""
    return second if second.startswith(rr.LAST_REAL_REASON_MARK) else ""


def _carried_reason(note):
    """The line a kill that names no wait carries (rr._kill_without_wait, ADR 0033 d4 as amended 2026-11-12): being
    killed mid-wait is no cause, so the diagnosis keeps the last real one, the block the task was last re-entered from
    (by the automatic retry or Lachy's hand-back). Only the `## Blocker diagnosis` top run, and only when it is an
    `integration:` run whose sha is the note's `auto_retry_sha`: an own-run block on top, a sha in another section or
    none carries nothing. A top run that is itself a kill without a wait re-carries its own carried line verbatim (its
    run number and stamp kept, so a chain of kills writes no new run), or nothing. Otherwise `last real reason (Blocker
    diagnosis run <n>, <its stamp>): <its first line, integration: stripped>`."""
    heading = rr.BLOCKED_SECTIONS["blocked"]
    runs = note.run_blocks(heading)
    sha = rr._scalar(note.get(rr.AUTO_RETRY_SHA_KEY))
    if not runs or not sha:
        return ""
    top = rr._top_run(runs)
    first = top["content"].split("\n", 1)[0].strip()
    if top["sha"] != sha or not first.lower().startswith(INTEGRATION_PREFIX):
        return ""
    if rr._kill_without_wait(first):
        return _carried_line(top["content"])
    m = rr.RUN_HEAD_RE.match(note._section_bounds(heading)[0][top["head"]])
    stamp = m.group(2) if m else "?"
    body = re.sub(r"^integration:\s*", "", first, flags=re.I)
    return f"{rr.LAST_REAL_REASON_MARK}Blocker diagnosis run {top['n']}, {stamp}): {body}"


# set-aside --merge-task (p55-3, ADR 0085 d8): merge-task's own sentinel and output, read by the engine so the lead types
# no code and no reason. MERGE_TASK_SENTINEL is merge-task.sh's result file under the Project root; the sentinel codes
# step 4's table sets a task aside on are MERGE_TASK_ASIDE_CODES (a missing file reads `missing`, a signal's re-run's).
MERGE_TASK_SENTINEL = (".claude", "merge-task.status")
MERGE_TASK_SIGNALS = ("143", "130", "129")
MERGE_TASK_ASIDE_CODES = (("failed:1", "failed:2", "failed:4", "failed:8") + tuple("failed:" + c for c in MERGE_TASK_SIGNALS)
                          + ("missing",))
SET_ASIDE_REASON_MARK = "set-aside reason: "                     # merge-task.sh's exit-4 line (its set_aside)
MERGE_TASK_ARGS_RE = re.compile(r"\s*(?:merge-task:\s*)?ERROR: merge-task args:")   # its four exit-2 argument texts
# A shell's notice that it killed a job (bash `… Terminated: 15 …`, zsh `zsh: terminated …`): never merge-task's last line.
KILL_NOTICE_RE = re.compile(r"(?:[\w./-]+: (?:line \d+: )?)?(?:\d+\s+)?(?:terminated|killed|hangup|interrupt)\b", re.I)


def _merge_task_reason(code, text, out):
    """(kind, reason) of step 4's merge-task set-aside, cut from merge-task's own output `text` (stdout and stderr
    together, CRLF and trailing blanks dropped) by the sentinel `code`, with reconcile-rollout.py's own constants:
      failed:1  the cause, from the last `ERROR:` line (rr.ERROR_LINE_RE) to the end; a stop on GitHub's side
                (rr._merge_task_infra_stop) is kind integration, `merge-task exit 1, GitHub-side: <cause>`
                (rr.MERGE_TASK_GITHUB_OPENING), else kind own, `merge-task: <cause>`;
      failed:2  the last `ERROR: merge-task args:` line, kind own, `merge-task: <it>`;
      failed:4  the text after the last `set-aside reason: `, kind integration (it starts `integration: `);
      failed:8  kind integration, `merge-task exit 8 three times: <the last non-blank line>`
                (rr.MERGE_TASK_EXIT8_OPENING);
      failed:143|130|129 or missing  kind integration, `merge-task signalled twice (<code>): <the last "last wait:"
                line, else the last non-blank line that is no shell kill notice>` (`(no output)` when there is none).
    An output that lacks the marker its code needs is a LeadError (`out` names the file)."""
    lines = [l.rstrip() for l in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    while lines and not lines[-1].strip():
        lines.pop()
    if code == "failed:1":
        at = [i for i, l in enumerate(lines) if rr.ERROR_LINE_RE.match(l)]
        if not at:
            raise LeadError(f"{out} holds no `ERROR:` line, which merge-task's failed:1 prints; pass its own output file")
        cause = "\n".join(lines[at[-1]:]).strip()
        if rr._merge_task_infra_stop(cause):
            return "integration", f"{rr.MERGE_TASK_GITHUB_OPENING} {cause}"
        return "own", cause if cause.lower().startswith("merge-task:") else f"merge-task: {cause}"
    if code == "failed:2":
        hits = [l.strip() for l in lines if MERGE_TASK_ARGS_RE.match(l)]
        if not hits:
            raise LeadError(f"{out} holds no `ERROR: merge-task args:` line: any other exit 2 is step 4's row 2 Lane "
                            "hold, never a set-aside")
        return "own", hits[-1] if hits[-1].lower().startswith("merge-task:") else f"merge-task: {hits[-1]}"
    if code == "failed:4":
        hits = [l[l.rfind(SET_ASIDE_REASON_MARK) + len(SET_ASIDE_REASON_MARK):].strip() for l in lines
                if SET_ASIDE_REASON_MARK in l]
        if not hits or not hits[-1]:
            raise LeadError(f"{out} holds no `{SET_ASIDE_REASON_MARK}` line, which merge-task's failed:4 prints; pass "
                            "its own output file")
        return "integration", hits[-1]
    if code == "failed:8":
        if not lines:
            raise LeadError(f"{out} holds no line, which merge-task's failed:8 prints; pass its own output file")
        return "integration", f"{rr.MERGE_TASK_EXIT8_OPENING} {lines[-1].strip()}"
    signal = code[len("failed:"):] if code.startswith("failed:") else code
    waits = [l.strip() for l in lines if l.strip().startswith(rr.MERGE_TASK_LAST_WAIT_MARK)]
    rest = [l.strip() for l in lines if l.strip() and not KILL_NOTICE_RE.match(l.strip())]
    last = waits[-1] if waits else rest[-1] if rest else "(no output)"
    return "integration", f"{rr.KILL_OPENING} ({signal}): {last}"


def _merge_task_set_aside(path, note, repo, out):
    """set-aside --merge-task's (kind, reason): --repo held to the rollout's Project root (as `call` holds it), the
    sentinel read from <repo>/.claude/merge-task.status (absent: `missing`) and the reason cut from the output file `out`
    (_merge_task_reason). Each mistake of the lead's typing is a LeadError: a --repo that is not the Project root, a
    sentinel code step 4's table sets nothing aside on (ok, 3, 5, 6, 7, 11, 12, failed:abort, failed:git-env:*), an
    output file it cannot read, an output that lacks its code's marker. No rollout note beside the task note is the
    rollout's fault, EnvError, as for `call`."""
    ro = _rollout_note_of(path, note)
    if ro is None:
        raise EnvError(f"no rollout note for [[{path.stem}]]: its rollout: names none beside {path}; nothing written")
    root = rr._project_root(ro)
    if root is None or os.path.realpath(str(root)) != os.path.realpath(os.path.expanduser(repo)):
        raise LeadError(f"--repo {repo} is not [[{ro.path.stem}]]'s Project root ({root or 'none'})")
    sentinel = Path(os.path.realpath(os.path.expanduser(repo))).joinpath(*MERGE_TASK_SENTINEL)
    try:
        code = sentinel.read_text(errors="replace").strip() or "missing"
    except FileNotFoundError:
        code = "missing"
    except OSError as e:
        raise EnvError(f"cannot read {sentinel}: {_one_line(e)}")
    if code not in MERGE_TASK_ASIDE_CODES:
        raise LeadError(f"{sentinel} reads {code!r}: step 4's table sets nothing aside on it; route its own row")
    try:
        text = Path(os.path.expanduser(out)).read_text(errors="replace")
    except OSError as e:
        raise LeadError(f"cannot read the merge-task output {out}: {_one_line(e)}; pass the file the harness named for "
                        "its launch")
    return _merge_task_reason(code, text, out)


def cmd_set_aside(args):
    path, note = _load_note(args.note)
    if args.merge_task is not None:
        # The kind is the sentinel's, read by the verb, so it stands in for --kind below (the row's leadSetAside too).
        args.kind, reason = _merge_task_set_aside(path, note, args.repo, args.merge_task)
    else:
        reason = sys.stdin.read().rstrip("\r\n")
        if not reason.strip():
            raise EnvError("set-aside: the reason (on stdin) is empty")
    inp = task_inputs(path, note)
    if args.kind == "integration":
        diag = integration_marker("set-aside", reason, inp["history"])
        # A kill that names no wait carries the last real reason as the diagnosis's SECOND line, so every first-line
        # reader (the retry class, the record's reasonClass, causes 13-15, integration_block, the engine's
        # parseIntegrationMarker) reads only the kill, and the history parser skips it (no `Round`, no `- `).
        carried = _carried_reason(note) if rr._kill_without_wait(reason) else ""
        if carried:
            head, sep, tail = diag.partition("\n")
            diag = head + "\n" + carried + sep + tail
    elif args.kind == "revise-stopped":
        diag = integration_marker("revise-stopped", reason, inp["history"])
    else:
        diag = own_run_diagnosis(reason)
    rollout = rr._wikilink_slug(note.get("rollout")) or ""
    return {"rolloutSlug": rollout, "tasks": [{
        "slug": path.stem, "taskPath": str(path), "scope": inp["scope"] or "", "status": "blocked",
        "prUrl": inp["pr"] or "", "blockerDiagnosis": diag, "reviewHistory": inp["history"],
        "leadSetAside": args.kind,
    }]}


# ---- CLI -----------------------------------------------------------------------------------------------

def _sha(value):
    if not re.fullmatch(r"[0-9a-f]{40}", value or ""):
        raise argparse.ArgumentTypeError(f"not a 40-hex commit sha: {value!r}")
    return value


# The verbs that act on one task of a rollout from the lead's root (ADR 0043): its Integration, its own set-aside row, its
# RACE revert and the launch args `call` prints (both forms), which carry paths built from this root (verifySlot.script,
# securityCheck.script), so a call from another root would launch the engine at the wrong copy. inputs and plan are
# readers (status reads inputs); verify, mac, push and undo (mac reads prepare's record) follow a guarded prepare in one
# flow.
GUARDED = ("prepare", "set-aside", "revert", "call")


def _engine_guard(note, tasks_dir):
    """engine-snapshot.py's guard_task() for the task note's rollout, loaded from this tree: its refusal, else None."""
    try:
        src = Path(__file__).resolve().parent.parent.parent / "_shared" / "scripts" / "engine-snapshot.py"
        spec = importlib.util.spec_from_file_location("thread_engine_snapshot", src)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
    except Exception:  # only positive evidence refuses
        return None
    return mod.guard_task(note, mod.ROOT, "skills/execute/scripts/lead-integrate.py", tasks_dir)


def main(argv=None):
    p = argparse.ArgumentParser(description="The lead's side of Integration (ADR 0030 decision 3, p12-9).")
    sub = p.add_subparsers(dest="cmd", required=True)

    pr = sub.add_parser("prepare", help="decide how one approved task integrates: merge, verify, skip, trouble, set-aside or wait")
    pr.add_argument("--repo", required=True)
    pr.add_argument("--slug", required=True)
    pr.add_argument("--note", required=True, help="the task note's path")
    pr.add_argument("--tasks-dir", default=None, help="where landed PRs' task notes are looked up (default: the note's dir)")

    vf = sub.add_parser("verify", help="run the env bootstrap and the verifier, bounded; the rc goes to <out>.rc")
    vf.add_argument("--tree", required=True)
    vf.add_argument("--out", required=True, help="<out>.rc and <out>.log are written")
    vf.add_argument("--timeout", required=True, type=float, help="seconds for bootstrap + verifier together")
    vf.add_argument("--bootstrap", default="")
    vf.add_argument("--verifier", required=True)
    vf.add_argument("--repo", default=None)
    vf.add_argument("--detach-at", default=None, type=_sha)
    vf.add_argument("--outcome", action="store_true",
                    help="completion-verify --run's: write <out>.outcome.json (its structured result) in place of <out>.rc")
    vf.add_argument("--slots", default=None, type=int, help="the machine's verify slots (rollouts.toml verify_slots); "
                    "with --slot-wait, wait for one first (verify-slot.py, p23-4); a lone --slot-wait reads it from "
                    "rollouts.toml (p34-1), else the built-in 2 with a WARN in the log")
    vf.add_argument("--slot-wait", default=None, type=float, help="seconds to wait for a verify slot (verify-timeout's "
                    "slotWait), heat holds and heat-stopped runs included; none in time is rc `noslot`, exit 75, or "
                    "`heat`, exit 76, when the Mac was too hot or the Capacity stopped suites")
    vf.add_argument("--rollout", default=None, help="the rollout note: record the suite in its Run record (p29-10)")
    vf.add_argument("--slug", default=None, help="with --rollout: the task the suite is for (none for a completion suite)")
    vf.add_argument("--diff-base", default=None, help="the Flake check (ADR 0050): the rev the task's diff is read from "
                    "(git diff --name-only REV HEAD in the tree); <out>.flake.json records the verdict. Every step sees REV resolved "
                    "to its sha as THREAD_VERIFY_BASE, a fast tier's reach base (ADR 0062); without it the steps never see it")
    vf.add_argument("--named-rerun", default=None, help="with --diff-base: the repo's runner for named tests, holding "
                    "{tests} exactly once (verify-timeout's namedRerun)")
    vf.add_argument("--alone-rerun", default=None, help="the baseline capture's alone check (p59-3): on a red that names "
                    "no test id, each failed test file runs once more alone through this command, which holds {tests} "
                    "exactly once (empty: read and record, re-run nothing); <out>.alone.json records it, the rc unchanged")

    bm = sub.add_parser("base-moved", help="record why main moved at a merge-task exit-3 refusal (p29-10): exit 0 always")
    bm.add_argument("--repo", required=True)
    bm.add_argument("--pr", required=True, type=_pr_number, help="the refused PR's number")
    bm.add_argument("--base", required=True, help="the refused integrated base")
    bm.add_argument("--main", required=True, help="the live origin/<default> merge-task read")
    bm.add_argument("--default", required=True, help="the repo's default branch")
    bm.add_argument("--refusal", default=None, type=int, help="merge-task's refusal count")
    bm.add_argument("--tasks-dir", default=None, help="the vault's task notes (default: reconcile's DEFAULT_TASKS_DIR)")

    ch = sub.add_parser("ci-headroom", help="record each required job's time, conclusion and limit at a merge (ADR 0073 "
                        "d5): exit 0 always")
    ch.add_argument("--repo", required=True)
    ch.add_argument("--pr", required=True, type=_pr_number, help="the merged PR's number")
    ch.add_argument("--head", required=True, help="the integrated head: its workflow files give each job's limit")
    ch.add_argument("--merge", default=None, help="the merge commit, read when the head is not in this repo")
    ch.add_argument("--tasks-dir", default=None, help="the vault's task notes (default: reconcile's DEFAULT_TASKS_DIR)")
    ch.add_argument("--gh-bin", default="gh")

    cr = sub.add_parser("check-red", help="record the suites a PR's red required checks name at merge (p64-8, ADR 0088 "
                        "d6): exit 0 always")
    cr.add_argument("--repo", required=True)
    cr.add_argument("--pr", required=True, type=_pr_number, help="the PR whose required checks went red")
    cr.add_argument("--head", required=True, type=_sha, help="the PR head the checks ran on")
    cr.add_argument("--tasks-dir", default=None, help="the vault's task notes (default: reconcile's DEFAULT_TASKS_DIR)")
    cr.add_argument("--gh-bin", default="gh")

    sh = sub.add_parser("shards", help="a required check read through the jobs it stands for (p54-11): which checks "
                        "are roll-ups at the head (--check), or what a run's required job ids stand for (--jobs)")
    sh.add_argument("--repo", required=True)
    sh.add_argument("--head", required=True, help="the integrated head: its workflow files say which jobs are roll-ups")
    shm = sh.add_mutually_exclusive_group(required=True)
    shm.add_argument("--check", nargs="+", default=None, metavar="NAME", help="print each NAME that is a roll-up check")
    shm.add_argument("--jobs", default=None, metavar="FILE", help="a `gh run view --json jobs,workflowName` object")
    sh.add_argument("--job-id", nargs="+", type=int, default=None, metavar="ID", help="with --jobs: the required jobs")
    sh.add_argument("--whole", action="store_true", help="with --jobs: the run's jobs minus each reduced roll-up's own")

    pu = sub.add_parser("push", help="a plain push of the tree's merge commit; the read-back must equal it")
    pu.add_argument("--repo", required=True)
    pu.add_argument("--slug", required=True)
    pu.add_argument("--head", required=True, type=_sha)

    mc = sub.add_parser("mac", help="write the Mac verdict on the lead's Integration verify of one lead merge (p54-15)")
    mc.add_argument("--repo", required=True)
    mc.add_argument("--slug", required=True)
    mc.add_argument("--head", required=True, type=_sha, help="the lead merge M the verdict is on")
    mc.add_argument("--state", required=True, choices=list(MAC_STATES))
    mc.add_argument("--why", default=None, help="one line: push-refused, base-moved, noslot, … (green and red with none "
                    "read the verify's own <slug>.rc)")

    ud = sub.add_parser("undo", help="drop the lead's unpushed merge commit")
    ud.add_argument("--repo", required=True)
    ud.add_argument("--slug", required=True)
    ud.add_argument("--merge", required=True, type=_sha)
    ud.add_argument("--to", required=True, type=_sha)

    ip = sub.add_parser("inputs", help="a task note's re-entry inputs (history, rounds, resumeAt, autoRevise)")
    ip.add_argument("--note", required=True)
    ip.add_argument("--max-review-rounds", type=int, default=None)
    ip.add_argument("--repo", default=None, help="also print the task tree's worktreePath")
    ip.add_argument("--row", default=None, help="the approving row's result JSON (file, or - for stdin): checked "
                    "against the note for the integrate record")
    ip.add_argument("--now", type=rr._iso_arg, default=None, help="the time a retry cool-down is read against (default: now)")

    cl = sub.add_parser("call", help="a launch's whole args: the integrate call's from prepare's record (p47-11), or with "
                        "--revise a seeded revise's, or with --own a task's own call's (ADR 0085 d7)")
    cl.add_argument("--repo", required=True)
    cl.add_argument("--slug", required=True)
    cl.add_argument("--note", required=True)
    cl.add_argument("--revise", action="store_true", help="a seeded revise's args (execute § 4.5 step 1.2): no prepare "
                    "record, no --row or --after")
    cl.add_argument("--own", action="store_true", help="a task's own call's args, a start's or a restart's (execute § 4.5 "
                    "step 1.3): no prepare record, no --revise, --row or --after")
    cl.add_argument("--row", default=None, help="the approving row's result JSON (file, or - for stdin), as inputs --row")
    cl.add_argument("--after", default=None, choices=["shared-green", "red", "push-refused"],
                    help="the verify or skip route's end that launches the call (none on the trouble route)")

    pl = sub.add_parser("plan", help="the note's approved plan as reconcile wrote it, read-only; no launch passes "
                        "it since p47-17: the seeded reviser and the integrator read the section from the note")
    pl.add_argument("--note", required=True)

    sa = sub.add_parser("set-aside", help="the lead's own set-aside row for reconcile --result -: --kind with the reason "
                        "on stdin, or --repo and --merge-task, merge-task's set-aside cut from its own output (p55-3)")
    sa.add_argument("--note", required=True)
    sa.add_argument("--kind", default=None, choices=["integration", "revise-stopped", "own"])
    sa.add_argument("--repo", default=None, help="with --merge-task: the rollout's Project root, whose "
                    ".claude/merge-task.status gives the code")
    sa.add_argument("--merge-task", default=None, metavar="F", help="merge-task's output file (stdout and stderr): the "
                    "verb reads the sentinel and cuts the reason itself (execute § 4.5 step 4)")

    rv = sub.add_parser("revert", help="the RACE revert (ADR 0046): open, find or land the revert PR of a RACE's merge")
    rv.add_argument("--repo", required=True)
    rv.add_argument("--slug", required=True)
    rv.add_argument("--merge", required=True, type=_sha, help="the RACE's merge commit M (its Race-log RACE line's)")
    rv.add_argument("--note", required=True, help="the task note's path")
    rv.add_argument("--rollout", required=True, help="the rollout note's path (its ## Race log)")
    rv.add_argument("--tasks-dir", default=None, help="the vault's task notes (the Engine snapshot guard)")
    rv.add_argument("--gh-bin", default="gh")

    sub.add_parser("stamp", help="now, in reconcile's _stamp form")

    argv = sys.argv[1:] if argv is None else list(argv)
    args, extras = p.parse_known_args(argv)
    if extras:
        # A flag the verb does not take (p70-5): named, with the one command to run instead when that is safe, before
        # the engine guard and any git call.
        hint = rr._run_instead(p, argv, extras, args, __file__)
        print(f"lead-integrate {args.cmd}: usage: unrecognized arguments: {' '.join(extras)}"
              + (f"; run instead: {hint}" if hint else ""), file=sys.stderr)
        return 2
    if args.cmd == "shards" and (bool(args.jobs) != bool(args.job_id) or (args.whole and not args.jobs)):
        sh.error("--job-id and --whole go with --jobs, and --jobs needs at least one --job-id")
    if args.cmd == "call" and args.own and (args.revise or args.row is not None or args.after is not None):
        cl.error("--own takes no --revise, --row or --after: a task's own call has no approving row and no Integration route")
    if args.cmd == "call" and args.revise and (args.row is not None or args.after is not None):
        cl.error("--revise takes no --row or --after: a seeded revise has no approving row and no Integration route")
    if args.cmd == "set-aside" and (args.kind is None) == (args.merge_task is None and args.repo is None):
        sa.error("give exactly one mode: --kind (the reason on stdin), or --repo and --merge-task")
    if args.cmd == "set-aside" and args.kind is None and (args.merge_task is None or args.repo is None):
        sa.error("--merge-task and --repo go together")
    if args.cmd in GUARDED:
        refusal = _engine_guard(args.note, getattr(args, "tasks_dir", None))
        if refusal:   # ADR 0043: before any git call; nothing fetched, merged or printed
            print(refusal, file=sys.stderr)
            return 2
    try:
        if args.cmd == "stamp":
            print(rr._stamp(datetime.now()))
            return 0
        if args.cmd == "verify":
            return cmd_verify(args)
        if args.cmd == "base-moved":
            return cmd_base_moved(args)
        if args.cmd == "ci-headroom":
            return cmd_ci_headroom(args)
        if args.cmd == "check-red":
            return cmd_check_red(args)
        if args.cmd == "shards":
            return cmd_shards(args)
        handler = {"prepare": cmd_prepare, "mac": cmd_mac, "push": cmd_push, "undo": cmd_undo, "inputs": cmd_inputs, "call": cmd_call,
                   "plan": cmd_plan, "set-aside": cmd_set_aside, "revert": cmd_revert}[args.cmd]
        emit(handler(args))
        return 0
    except Refused as e:
        print(f"lead-integrate {args.cmd}: refused: {e}", file=sys.stderr)
        return 1
    except LeadError as e:
        print(f"lead-integrate {args.cmd}: lead error: {e}", file=sys.stderr)
        return 2
    except EnvError as e:
        print(f"lead-integrate {args.cmd}: {e}", file=sys.stderr)
        return 2
    except Retryable as e:
        print(f"lead-integrate {args.cmd}: retryable: {e}", file=sys.stderr)
        return 8


if __name__ == "__main__":
    sys.exit(main())
