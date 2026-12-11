export const meta = {
  name: 'task',
  description: "Converge one rollout task: plan-gate → Ralph verify → master review; mode 'integrate' runs its Integration trouble path",
  phases: [
    { title: 'Plan-gate' },
    { title: 'Implement' },
    { title: 'Review' },
    { title: 'Integration' },
  ],
}

// =============================================================================
// task.workflow.js — the per-task convergence engine (protocol_version: 5)
//
// Invoked by the thread:execute lead via Workflow({ scriptPath, args }), ONE call per task: the
// engine converges exactly ONE task per call, and the lead holds the calls (ADR 0030, p12-5). The
// lead runs the queue: it fills slots up to `parallel_ceiling`, integrates each approved task with the
// latest main one at a time, and is the rollout's only merger. The lead owns vault I/O, the protocol
// gate, config resolution, status reconciliation, reporting, Integration, merging, the --gated merge
// hold, and the pause (a `pause_requested: true` flag on the rollout note is `reconcile-rollout.py
// next`'s drain — the engine never sees a pause, because the lead simply doesn't launch the next
// call). This script owns ONLY the three-layer convergence engine.
//
// args = {
//   rolloutSlug : string,            // e.g. "giflab-rollout"
//   repoPath    : string,            // absolute path to the project repo
//   verifier    : string,            // shell command that decides pass/fail in a worktree
//   date        : string,            // YYYY-MM-DD (passed in; Date.now() is unavailable here)
//   ladder      : object,            // the operator's ladder (ADR 0029), ladder.py's JSON as the lead resolved
//                                    //   it at THIS call's start: { source: <the file's path> | 'built-in',
//                                    //   rungs: [{ name, model, effort, judge, review[, plan] }, …][, roles:
//                                    //   { <LADDER_ROLES>: <model> }][, share: { <LADDER_SHARE_ROLES>: <0..1> }] },
//                                    //   bottom first (ADR 0079: a rung's plan model and the ladder's role models,
//                                    //   runOn; the share is the resolved Fable ceilings, rollouts.toml's
//                                    //   fable_ceiling_<role> / 100, else the ladder's [share] seed: ladder.py's
//                                    //   engine view, p46-10; reconcile draws by it, and the engine reads only its
//                                    //   master-review entry, for a doubled master review's first reviewer,
//                                    //   fableNamedForReview, p52-2). Fixed for the call: a
//                                    //   resume re-passes its call's own ladder, so an edit reaches a task at
//                                    //   its next call. Validated (ladderArgsError)
//                                    //   before any dispatch (argsRefused), in both modes. Absent ⇒ the built-in ladder (a
//                                    //   Lost-call resume of a call from before 3.0.0); that call's retired
//                                    //   tier-ceiling and judge-pin args are ignored, never an error.
//   knownBaselineFailures : string[],// optional; "test_id — reason" lines for tests already red on a
//                                    //   clean main. Threaded into every agent so they don't re-diagnose
//                                    //   them. Absent/empty ⇒ prompts render byte-identical to pre-item-2.
//   envBootstrap : string,           // optional; shell command run ONCE per worktree right after the agent
//                                    //   cd's in (env-bootstrap), e.g. "poetry env use 3.11 && poetry install".
//                                    //   Absent/empty ⇒ worktree setup renders byte-identical to pre-feature.
//   defaultBranch : string,          // optional; the target repo's origin default branch when it is NOT
//                                    //   'main' (e.g. "master"). Fresh worktrees branch from origin/<it>.
//                                    //   Absent/'main' ⇒ worktree setup renders byte-identical to pre-fix.
//   progress    : string,            // optional; a precomputed progress line — "progress: 2/6 merged,
//                                    //   1 running, 3 queued — 42m elapsed, ~50m remaining (rough)" — from
//                                    //   reconcile-rollout.py next / mark-started (skill §4.5 step 1). This
//                                    //   sandbox has no clock (Date.now() throws): the started:/merged:
//                                    //   stamps live on the task notes, the arithmetic lives in
//                                    //   reconcile-rollout.py, and the engine only RELAYS the line via
//                                    //   log() for live /workflows visibility. Absent/empty ⇒ no extra log
//                                    //   line (byte-identical).
//   verifySlot  : object,            // REQUIRED (p23-4; estate ADR 0009 d4); { script, slots }: the absolute path of
//                                    //   skills/execute/scripts/verify-slot.py and the machine's verify_slots
//                                    //   (execute § 3's verify-timeout `verifySlot`, copied verbatim). Set ⇒ every verifier line
//                                    //   the engine renders runs as `<scrub> python3 '<script>' run --slots N --
//                                    //   bash -c '<verifier>'` (slotted), so at most N suites run at once on the
//                                    //   machine, with SLOT_TEXT beside it; the four TASK_TREE_RULE agents and the
//                                    //   review judge carry slotRule after KILL_RULE; and the integrate call's line carries
//                                    //   `--priority` (engine-only: verifySlotArgsError refuses any key but script
//                                    //   and slots, so no lead can give a task call the Integration priority).
//                                    //   Absent/null is refused before any dispatch (argsRefused: the sentinel
//                                    //   thread:args-refused, execute § 4.5 *Args refusal*), in both modes (estate ADR
//                                    //   0009 d4: no lead passed it while it was optional). A resume re-passes
//                                    //   its call's own args on its own version-keyed engine, so a call launched
//                                    //   without it, on an engine that took it as optional, resumes there.
//   gatePricer  : string,            // optional (ADR 0038); the absolute path of the plugin's gated_inputs.py,
//                                    //   which `reconcile-rollout.py gate-pricer` prints. The lead passes it on
//                                    //   a task's own call (start or restart) with planGate, and only while the
//                                    //   task's standing approval is on (execute § 4). Fixed for the call: a
//                                    //   resume re-passes it with the rest of its args. Set, the plan judge's
//                                    //   prompt lists each parsed top-level spend gate with a ready
//                                    //   `exposure -` command (gatePricingBlock) and its schema gains gateBounce
//                                    //   (PLAN_JUDGE_PRICED); a gates-only `changes` then never climbs and
//                                    //   bounces at most once per call (planLoop), whatever each null-priced
//                                    //   gate's cap count, one naming no amount included (p56-7: a deliberate
//                                    //   resume-cache break for calls that pass it, the priced plan judge's prompt
//                                    //   and schema bytes; a resume re-passes its run's own scriptPath, ADR 0043).
//                                    //   Absent or '' ⇒ no fragment and PLAN_JUDGE's schema (byte-identical).
//                                    //   A value that is not an absolute path ending /gated_inputs.py (or
//                                    //   holds a quote, backslash or control character) is logged once and
//                                    //   read as absent, never an error.
//   touched     : string,            // optional (p31-1, estate ADR 0009 d1); the rollout's `touched:` key, a path
//                                    //   pattern naming one changed module's test files with `{module}` (e.g.
//                                    //   "tests/test_{module}.py"). The full suite (the verifier) runs at two
//                                    //   Checkpoints per task, a code-writing agent's last check before it opens
//                                    //   or updates its PR (the implementer's, and each reviser's) and Integration
//                                    //   before the merge; every other verify runs the touched tests, and this
//                                    //   pins how an agent finds them (touchedTests). Only task-mode prompts read
//                                    //   it (every task call and seeded revise); Integration's prompts never do.
//                                    //   Absent, '' or refused by touchedOf (not 1 to 200 characters of a path or
//                                    //   glob with `{module}` in it, or one starting with `-`, a runner option)
//                                    //   ⇒ no pin clause; a refused value is logged once in task mode and read
//                                    //   as absent, never an error.
//   securityCheck : object,          // optional (execute § 3 `security_checks`, the rollout's hand-set opt-in); { script }:
//                                    //   the absolute path of skills/execute/scripts/security-check.py, this entry's
//                                    //   verify-timeout `securityCheck`, copied verbatim on every task call, seeded
//                                    //   revise and integrate call. Set ⇒ the implementer, the approved-plan implementer
//                                    //   and the reviser carry securityCheckBlock right after FLAKE_CHECK_TASK (the scan
//                                    //   once the verifier is green, before any PR or push) and return
//                                    //   IMPL_RESULT_SECURED (its required newDependencies, the scan's brief lines); the
//                                    //   review judge carries securityReviewBlock (the agent's copy of the brief and its
//                                    //   own run of the same scan). On mode 'integrate' (p39-8) the integrator carries
//                                    //   integrationSecurityBlock right after INTEGRATION_PREFLIGHTS (`scan --anchor`,
//                                    //   before its push) and returns INTEGRATE_RESULT_SECURED, and the Integration judge
//                                    //   carries integrationSecurityReviewBlock (its own `--history-only` run) and returns
//                                    //   INTEGRATION_REVIEW_SECURED (p39-17: a fixable advisory on Integration's own
//                                    //   dependencies is the integrator's bump; every other finding is Lachy's).
//                                    //   Absent/null ⇒ every prompt and schema byte-identical.
//                                    //   Any other shape is refused before any dispatch (securityCheckArgsError,
//                                    //   argsRefused), in both modes.
//   unreachablePaths : string[],     // optional (p52-1, ADR 0081 d1); the repo's Unreachable surface, rollout-settings.py's
//                                    //   `unreachable_paths.value` for the Project root, verbatim: git pathspec globs
//                                    //   (`:(glob)`, read as inert-paths.py's glob_match reads them) naming code no check
//                                    //   in the verifier exercises. A task whose code-writing agents report a changed
//                                    //   path (IMPL_RESULT's changedFiles) one of them matches is marked whatever its plan
//                                    //   says (the row's `unreachable`). Absent, null or [] ⇒ no path backstop; prompts
//                                    //   and opts never read it. A value rollout-settings.py would refuse (not an array,
//                                    //   over 64 globs, a glob glob_problem refuses or with a class unreachableGlobRe
//                                    //   cannot compile, which glob_class_problem refuses too, one listed twice) is
//                                    //   refused before any dispatch (unreachablePathsError, argsRefused), in both
//                                    //   modes; mode 'integrate' ignores a usable one.
//   task        : {                  // exactly ONE task object. An args object carrying
//                                    //   `waves` (the pre-p12-5 shape) is refused before
//                                    //   any dispatch (argsRefused), as is a missing, null or array `task`.
//       slug            : string,    // task note basename, e.g. "giflab-fix-coalesce"
//       taskPath        : string,    // absolute path to the task note
//       scope           : "single-file" | "cross-cutting" | "read-only",
//       planGate        : boolean,   // resolved by the skill from plan_approval + scope
//       maxIterations   : number,    // Ralph verifier-retry budget
//       maxReviewRounds : number,    // master-review budget; an integer >= 1
//       maxPlanRounds   : number,    // plan-gate budget; an integer >= 1. Anything else (0, negative,
//                                    //   NaN, absent/null, fractional, a string) fails CLOSED per task:
//                                    //   plan-blocked / review-blocked naming the field, before dispatch
//                                    //   of the layer it would disable (roundBudgetDiagnosis, p12-2).
//       ignoreGate      : boolean,   // optional; true ⇒ inject an operator override of any human/release
//                                    //   gate in the note (per-task-override-channel). Absent/false ⇒ byte-identical.
//       rung            : string,    // optional; the task note's `rung:`, the rung it STARTS on (ADR 0029
//                                    //   decision 4; reconcile stamps the rung a task reached, so a
//                                    //   re-dispatch starts there). Absent or '' ⇒ the legacy fields below,
//                                    //   else the bottom rung. A name the ladder lacks (or a non-string)
//                                    //   is read as the TOP rung and reported as drift (the row's rungDrift).
//       arms            : object,    // optional (p46-2, ADR 0079 decisions 3 and 4); the task's stamped arms, the
//                                    //   JSON of `reconcile-rollout.py mark-started`'s `<slug>: arms {…}` line on a
//                                    //   fresh call (a resume re-passes its own): { <ARM_ROLES>: 'opus' | 'fable' |
//                                    //   'none' }. An opus or fable arm is that role's own model (armOf, runOn);
//                                    //   'none' or no entry takes the ladder's `roles`, then the rung. The planner,
//                                    //   the plan judge and the lead are refused, as is any other shape, before
//                                    //   any dispatch in both modes (taskArmsError, argsRefused); mode 'integrate'
//                                    //   ignores it. Absent ⇒ prompts, opts, logs and the row byte-identical.
//       unreachable     : boolean,   // optional (p52-2, ADR 0081 d2); true when the task note carries the sticky
//                                    //   `unreachable: true` stamp (an earlier call's mark, which reconcile stamps), from
//                                    //   `reconcile-rollout.py mark-started`'s `<slug>: unreachable true` line on a fresh
//                                    //   call (a resume re-passes its own); the lead omits the key otherwise. With this
//                                    //   call's own mark (the row's `unreachable.marked`), it doubles every master-review
//                                    //   round from the round it first holds (reviewLoop, doubledVerdict). Anything but
//                                    //   true, false or absent (null included) is refused before any dispatch in both modes
//                                    //   (taskUnreachableError, argsRefused); mode 'integrate' ignores a usable one.
//       model, effort   : string,    // optional, LEGACY: a note with no `rung:` passes its stale `model:`
//                                    //   and `effort:` stamps. They only choose the starting rung (p13-3's
//                                    //   mapping, startRung): `model: fable`, or `effort: xhigh | max`, starts
//                                    //   on the top rung; anything else on the bottom one. No dispatch ever
//                                    //   runs at the stamped model or effort; `rung` wins when both are set.
//       approvedGates   : string[],  // optional; gated inputs a human already signed off, resolved by the
//                                    //   skill from the task note's "## Approved gates" section (bullets,
//                                    //   "(approved …)" annotations stripped). The engine pauses a task
//                                    //   ONLY for declared gates NOT in this list (ADR 0008) — so
//                                    //   re-dispatches and resumes never re-ask. Omit/empty when none.
//                                    //   Never rendered into a prompt — the one arg the lead may ADD on a
//                                    //   resume (execute § 3.7: a signed gate resumes its gate-pending
//                                    //   call, and a replayed implementer/reviser stop for gates now all
//                                    //   approved gets a continuation per gate not yet passed there,
//                                    //   SIGNED_GATES_RESUME).
//       planSeed        : object,    // optional (p65-2); the plan a plan-gated task call had passed before a
//                                    //   dispatch died: { plan, planRoundsUsed, climbed, bounces: [{ gateBounce,
//                                    //   judged }], unreachable: { plan, judge }, from }, plan-seed.py's `seed`
//                                    //   over the run's journal. The lead adds it only on a resume of a plan-gated
//                                    //   task call (execute § 4.5 *Lost call*, § 3.7's signed-gate resume), and the
//                                    //   call's args carry it from then on. No plan-gate agent runs: seededPlan
//                                    //   settles the seed's plan as the approval did, replays the plan stage's climb
//                                    //   (climbed, and each bounce gateBounceOf would not take), then implement
//                                    //   runs. Absent ⇒ every prompt, opt and row byte-identical. Refused before any
//                                    //   dispatch (taskPlanSeedError, argsRefused) when malformed, with
//                                    //   task.resume, without planGate, or in mode 'integrate'.
//       resume          : object,    // optional (p12-6); the SEEDED REVISE after an Integration rejection:
//                                    //   { stage: 'revise', prUrl, branch, worktreePath, reviewHistory,
//                                    //   reviewRoundsUsed }. No plan (p47-17): the reviser reads the task
//                                    //   note's "## Approved plan" itself (task.taskPath), as the integrator
//                                    //   does since p27-1. A stray `plan` is tolerated and ignored, never
//                                    //   rendered (refusing it would be an Args refusal, a Lead error).
//                                    //   Plan and implement are skipped; the
//                                    //   review loop starts at round reviewRoundsUsed + 1 with one seeded
//                                    //   `revise:<slug> r<R+1>` (COLD ENTRY: it re-enters the tree with
//                                    //   branchTreeSetup, fast-forwards it to origin/<branch> and writes no
//                                    //   note), then the unchanged judge loop.
//                                    //   No round left ⇒ review-blocked with no dispatch. A seeded call that
//                                    //   stops blocked writes REVISE_MARKER + `revise stopped: <why>` + the
//                                    //   history. Validated (resumeArgsError) before any dispatch (argsRefused): the history
//                                    //   strictly ascending with at least one round that has feedback, its
//                                    //   last round = reviewRoundsUsed, branch/worktreePath the computed ones,
//                                    //   never a read-only task. A round with empty feedback (reviewLoop
//                                    //   records one for a `changes` verdict with no bullets) is accepted and
//                                    //   dropped (liveHistory), so the live row's history passes verbatim.
//   }
//   mode        : string,            // optional (p12-6); absent or 'task' ⇒ the task's own call, unchanged
//                                    //   (byte-identical prompts, labels and row). 'integrate' ⇒ Integration's
//                                    //   trouble path (ADR 0030 decision 3) with args.integration. Any other
//                                    //   value is refused before dispatch (argsRefused).
//   integration : object,            // mode 'integrate' only; validated (integrationArgsError) before any
//                                    //   dispatch (argsRefused) — a bad value is a lead bug, not a task block:
//       prUrl, branch, worktreePath  //   the task's PR; branch = audit-fix/<alias>, worktreePath = the task tree.
//       headSha         : string,    // the ANCHOR (40-hex) — always ANCHOR_RECIPE's output, never "the
//                                    //   approved head" by assumption (see the lead contract below).
//       taskBase        : string,    // git merge-base <anchor> origin/<default> (40-hex).
//       prepared        : object,    // { anchor, taskBase } (40-hex): prepare's own pair, as `lead-integrate.py
//                                    //   call` prints it (p47-11). headSha must equal prepared.anchor and taskBase
//                                    //   prepared.taskBase, else the call is refused before dispatch (argsRefused):
//                                    //   the lead passes the script's object whole and never retypes a sha.
//       mainSha         : string,    // origin/<default> as the lead last read it (40-hex), the end of the
//                                    //   range `landed` covers. The integrator integrates onto whatever its
//                                    //   fresh fetch gives; when that base is not mainSha, the integrator
//                                    //   (after its fetch) and the judge read `log --first-parent
//                                    //   mainSha..<base>` for the PRs that landed after the lead's read.
//       trouble         : string[],  // ⊆ conflict | red | shared-file, deduplicated; [] on a cold re-entry.
//       landed          : [{ prUrl, title, files: string[], taskPath }], // EVERY PR merged in taskBase..mainSha.
//                                    //   A commit pushed without a PR is in no entry (lead-integrate.py prepare's
//                                    //   `unlisted`): the integrator's and the judge's prompts send both to
//                                    //   `log --first-parent taskBase..mainSha` for those.
//       reviewHistory   : [{ round, feedback: string[], stage?: 'integration' }], // rounds strictly ascending; [] ok;
//                                    //   a round with empty feedback is accepted and dropped (liveHistory).
//       reviewRoundsUsed: number,    // >= 1 and >= the history's last round.
//       rung            : { startRung, rung, climbs }, // the task's own rung record, passed through to the row
//                                    //   (rungRecordError): rung names or '', climbs [{ stage, from, to }].
//                                    //   The neutral { startRung: '', rung: '', climbs: [] } when the note has
//                                    //   none, and a pre-3.0.0 tier record { model, escalated, escalatedAt,
//                                    //   tierCapped, tierCappedAt } reads as neutral. Integration itself runs
//                                    //   on the ladder's Integration rung (integrationRungOf: the highest rung
//                                    //   that is not all-Fable) whatever this record says (ADR 0029 decision 5,
//                                    //   as ADR 0079 decision 2 amends it).
//       leadMerge       : object,    // optional: { mergeCommit, headSha, baseSha, verified } — ONLY in a
//                                    //   shared-file-only case where the lead merged and verified green itself.
//       readyAt, startedAt : string, // optional ISO stamps for the merge-line metrics.
//   }
// }
//
// ---- The lead contract for Integration (execute § 4.5 is the lead's side) ----
// The Integration log. reconcile-rollout.py stamps `ready:` when a task's status changes to review, and
// appends one line per Integration call under the note's `## Integration log`, from this row's
// `integration` field: `<startedAt> <outcome> path=<p> pr=<n> anchor=<sha> head=<sha> base=<sha>
// wait=<n|-> duration=<n|-> triggers=<list|-> active=<n|->`. It is the durable record the clean path and the
// review-blocked rule below read. duration is metrics.durationMinutes, the wall time; active (p29-13) is
// reconcile's own, the wall less the stalls the Run record logs inside it, since this sandbox reads no record.
// The anchor (ADR 0030 decision 3: a merge already in the branch is still judged). Every Integration of a
// task pins one anchor: integration.headSha, with taskBase = merge-base(anchor, origin/<default>). The
// anchor is ALWAYS ANCHOR_RECIPE's output on the PR head (render the constant verbatim and pin the copy):
// `anchor <X>` (the recorded ref), `anchor <sha>` (no ref: the commit before the oldest first-parent merge
// of main, or the PR head), or `stale-ref <X>` — delete it with
// `git update-ref -d refs/integration-anchor/<branch> <X>` and run the recipe again. The anchor equals the
// approved head only when the own run never merged main and no Integration has run; passing the approved
// head of a task whose own run merged main STOPs naming the recipe's value. Every Integration call for the
// task (set-aside re-entries, the re-integration after a rejection and revise, every base-moved retry)
// passes the SAME anchor/taskBase pair; only mainSha, trouble, landed, leadMerge, reviewHistory /
// reviewRoundsUsed and the metric stamps are refreshed. The judge reads EVERY first-parent merge in
// anchor..head, so a merge an earlier Integration pushed but never had judged is judged by the next one.
// The ref's lifecycle. The merge step creates refs/integration-anchor/<branch> on the task's first
// Integration, create-only, never moved (local refs are shared by every worktree and survive the session).
// The lead deletes it, guarded by its old value, whenever the branch stops being this PR's: after the PR
// merges (merge-task.sh), when the PR is closed, when the task is re-dispatched from scratch or its branch
// recut (repair § 4), and on a set-aside whose reason starts `integration: merge step STOP: stale anchor ref`.
// Leftovers. A dead integrator (or a verifier that rewrites tracked files, or the env bootstrap) can leave
// tracked changes in the task tree. The merge step stashes them, never discards them (`stashed:
// integration leftovers <head>` in the merge log), so neither the in-run retry nor a re-entry wedges on
// them. Nobody pops that stash automatically: it stays in the repo's stash list for a human to inspect.
// The clean path is the lead's, never this call's, in two cases only: (i) the PR head equals the anchor;
// (ii) the task's latest Integration record is a completed Integration whose head equals the current PR
// head (a base-moved retry then checks shared files against that record's base). The durable record is the
// last `integrated` line of the Integration log. Anything else — a rejection and revise, a set-aside, a
// session that died mid-Integration — takes the trouble path, where `branch-moved` sends it to the judge.
// Inputs. `landed` lists every PR merged in taskBase..mainSha, so a task back from a rejection still lists
// the PRs behind it; the integrator and the judge read mainSha..<base> themselves for anything later. A commit
// pushed to the default branch without a PR is in no entry: a non-empty `landed` points the integrator and the
// judge at the first-parent log taskBase..mainSha for those (an empty one already sends both to the whole log).
// The whole object is `lead-integrate.py call`'s `integration` (execute § 4.5 step 3, p47-11), passed verbatim:
// headSha, taskBase, mainSha, landed and trouble from prepare's record, `prepared` its anchor pair
// (integrationArgsError holds headSha and taskBase to it), and `prUrl`, `reviewHistory`, `reviewRoundsUsed` and
// `rung` its `lead-integrate.py inputs --row` `integrate` record. That record uses the approving row the session
// holds only when that
// row matches the note (slug, `review`, the note's PR, at least its `review_rounds_used`) and its history and
// rounds pass this call's args check (historyError; a row whose rung record fails rungRecordError keeps the
// row and takes the note's rung record). Otherwise, or with no row, it falls back to the note: the cold
// history from the latest `## Blocker diagnosis` or `## Review-blocked feedback` run (parseIntegrationMarker:
// every engine-written rejected or set-aside marker carries it), else [], and `reviewRoundsUsed` the larger
// of the note's `review_rounds_used` and the history's last round. Rounds with empty feedback are dropped here
// (liveHistory). The note's `pr:` reaches prUrl as a PR URL (a bare `#N` built on origin's owner/repo); when
// it cannot, the record's prUrlError makes the lead set the task aside at Integration instead of launching
// this call. `readyAt` is when the approving own (or seeded
// revise) call returned — durable as the note's `ready:` stamp; none ⇒ waitMinutes
// null. `startedAt` is when the lead launches this call. Never integrate a read-only task; run one
// Integration at a time.
// Outcomes. `integrated` ⇒ row status review: hand integration.headSha and baseSha to merge-task.sh
// (execute § 4.5 step 4). `rejected` ⇒
// blocked with REVISE_MARKER (review-blocked when no review round is left): launch the seeded revise
// (task.resume, it holds a slot — ADR 0030 decision 3), then re-integrate on the same anchor. `set-aside` ⇒
// blocked with `integration: <reason>` (gate-pending for a gate): re-enter at Integration on the same anchor.
// Two set-asides are named (p27-4), only when the integrator's blockKind agrees with the merge step's log: an
// Integration conflict (`integration: conflict unresolved in <paths>`, then a resolution brief; its integration
// .triggers is ['conflict']) and a verifier red (`integration: verifier red: <why>`). Any other reason that would
// read as one is written `integration: set aside: <reason>`. Both re-enter at Integration like any set-aside there.
// Stage markers (ADR 0030 decision 4: a set-aside task resumes at the stage it stopped, and nothing already
// approved is redone). For a blocked task the FIRST line of the latest `## Blocker diagnosis` run decides —
// REVISE_MARKER ⇒ a seeded revise (reconcile-rollout.py reports it `setAsideAt: run`, the task's own lane), any other
// `integration: ` line ⇒ Integration, anything else ⇒ the own run (a task-mode diagnosis that would parse
// as a marker is written `own run: …`). A review-blocked task has no such run: reconcile writes its
// history under `## Review-blocked feedback` as plain `Round N:` groups, which drop the Integration stage.
// So a review-blocked task whose latest Integration log line is `rejected` — an Integration rejection on
// the last round, or a seeded revise that then ran out of rounds (a seeded revise writes no log line) —
// resumes, once max_review_rounds is raised, as a seeded `task.resume` revise: the PR, branch
// and tree from the note, the history from that section's latest run (parseIntegrationMarker reads the
// `Round N:` form), reviewRoundsUsed its last round; never a fresh plan or implement. No such line ⇒ the
// own run.
// "Committed" (the `committed` trigger) is a non-merge commit beyond the merge commit, or a conflict
// resolution; a clean, conflict-free merge commit alone is not code written (a clean merge touching a
// landed PR's files is caught by `shared-file`).
//
// Returns { rolloutSlug, tasks: [ONE row: { slug, scope, status, prUrl, branch, worktreePath,
//   reviewRoundsUsed, planRoundsUsed, blockerDiagnosis, reviewFeedback, reviewHistory,
//   approvedAtCeiling, summary, startRung, rung, climbs, rungDrift, ran, needsHuman, gatedInputs, plan,
//   reviewVerdicts, flakes, unreachable[, allowance][, replaced] }] }
// — the pre-p12-5 envelope with exactly one row, the called task's, the shape reconcile-rollout.py reads —
// where status ∈ review | review-blocked | blocked | plan-blocked | gate-pending. The rung record (ADR 0029
// decision 7): startRung is the rung the call started on, rung the one it ended on (reconcile stamps it as
// the note's `rung:`), climbs the stages that climbed this call, in order, as { stage: plan | implement |
// review, from, to } (from === to is a recorded no-op on the top rung), rungDrift the task's `rung:` when
// the ladder lacks it ('' otherwise), and ran every dispatch as { label, rung, model, effort }, in order. A doubled
// master review (p52-2, ADR 0081 d2) dispatches `first-review:<slug> r<N>` before each round's `review:<slug> r<N>`, and
// `first-review:<slug> r<N> on-rung` when its first reviewer on Fable died and ran once more on Opus (an allowance
// refusal, below). A dispatch that ran on Opus in Fable's place (p46-3, ADR 0079 d7: runAgent's allowance refusal) adds
// `asked: { model: 'fable', effort }` (what the engine asked) and `fellBack: true` to its entry, whose model and effort
// are what ran: the `<label> on-rung` rerun of a Fable dispatch that died twice, and each later Fable dispatch of the
// call, redirected under its own label. allowance (p46-3) is present only on a row whose call read an allowance
// refusal: { refused: [the label of the Fable dispatch that died twice], fellBack: the dispatches run on Opus in Fable's
// place, its retries never counted (>= 1) }; reconcile stamps the note `fell_back: <stamp>`. A call whose Opus rerun
// died too ends blocked with ALLOWANCE_DIAGNOSIS (an allowance block, retried as a quota block), never plan-blocked.
// replaced (p60-1, ADR 0086) is present only on a plan-blocked row whose two planner passes both blocked and named the
// same landed work (agreedClaim over replacedClaim): { by: [each PR as #N or its URL, each commit sha, sorted], for: [the
// dependants both passes checked that work serves, sorted] }, and the row's diagnosis ends with replacedLine's canonical
// line. A reviser's, the plan judge's, a transient and every fail-closed plan-blocked row never carry it. reconcile stamps
// it `replaced_claim:` under the first-block rule; `close-replaced` checks it before anything closes.
// A call one of whose agents a safety classifier stopped (p47-12, runAgent's classifier stop) ends at that dispatch,
// blocked with classifierDiagnosis (opening CLASSIFIER_MARK and naming the stage and the dispatch), never plan-blocked,
// with no climb or retry for it and no row key of its own.
// A block on the top rung is a wall at the operator's ceiling: raising it is an edit to the ladder file.
// gatedInputs lists the declared-but-unapproved gates when status is gate-pending
// (a declared gate always pauses for a human — ADR 0008). A plan-gate gate-pending that follows a plan judge's
// gates-only bounce (ADR 0038, planLoop) carries, after gateDiagnosis in blockerDiagnosis, a paragraph starting
// `bounced by the plan judge (ADR 0038):` (bounceNote) with the gates it flagged and that round's feedback; reconcile
// writes that paragraph under `## Gate bounce (awaiting sign-off)` beside the gate bullets, and while it stands
// `approve-gates --standing` signs nothing on the note (each gate an ASK). reviewHistory is the accumulated by-round
// review-judge rejection rationale ([{ round, feedback: [] }], empty when the PR approved first try);
// approvedAtCeiling marks an approval on the FINAL review round with actual rejection history —
// reconcile persists that history to the task note so ceiling approvals stay auditable.
// plan (p14-2) has three states, and only the task's own call settles it: the approved plan (a non-empty
// string) when the own call ran with one, '' when the own call ran without a plan-gate, and null when the
// call reached no plan outcome (plan-blocked, a plan-gate gate-pending, the pre-flight budget block, a
// converge that threw, every seeded-revise and integrate row). reconcile upserts the note's
// "## Approved plan" on a string, removes it on '', and leaves it on null.
// needsHuman (p16-3) is the exact question a person must answer before the task can go on, '' when there is
// none: a plan judge's or review judge's `changes`, or an implementer's, investigator's or reviser's block, that
// returned one (NEEDS_HUMAN_RULE, askOf). Such a stop is never evidence of hardness: no climb, no in-call
// retry, no further plan or review round (a plan judge's ends plan-blocked, a review judge's review-blocked).
// Unapproved gates still win (gate-pending), and a blocked result's question rides along. A value on an
// approve verdict, a verified result (gate-pending or not) or a one-shot red (escalate) is ignored; a review
// row always carries ''. A mode 'integrate' row carries null, like plan, except on a security set-aside (p39-8), where it
// carries the security scan's question (securityAskOf): reconcile upserts the note's "## Needs you" on a non-empty
// string, removes it on '', and leaves it on null.
// reviewVerdicts (p21-3) is [{ round, verdict, head, feedback }]: every master-review round this call judged, in
// order, each with its own bullets (an approve's are []), recorded as the judge returned, before any exit, so a
// call that stops after a `changes` round still carries that round; head is the PR head the judge returned (7-40
// hex, lowercased; '' when it gave none). A signed-gate resume replays the stopped call's rounds identically, and
// reconcile writes them once (one review-verdict Run-record event per verdict_key). [] when no round was judged
// (read-only, the pre-flight block, plan-blocked, a stop before the judge) and on every integrate row: an
// Integration re-review is not a master-review round.
// flakes (p29-9, ADR 0050) is [{ test, sha }]: every Flake this call's code-writing agents returned (an implementer's,
// a reviser's; an integrate row's, its integrator's), each a test whose verifier red outside the task's diff cleared
// on its named re-run and one confirming run on the same tree. Sanitised and deduped by flakesOf (a one-line test of
// at most 300 characters, a 7-40 hex sha lowercased, at most 20), kept on every status, a stage throw included; []
// when there are none (read-only, the pre-flight block, plan-blocked, a dead agent). reconcile logs each one and
// files it for its repo (one follow-up per test), never as the task's to fix.
// unreachable (p52-1, ADR 0081 d1) is the task's mark: { marked, by, paths }. by lists, in this order, what marked it:
// `plan` (the approved plan's own declaration, PLAN_VERDICT's unreachable), `plan-judge` (the approving plan judge's
// own reading of the plan's files, PLAN_JUDGE's unreachable: it checks the declaration, so a plan that forgot is
// still marked), `result` (a code-writing agent's declaration, IMPL_RESULT's unreachable, read only when this call
// settled no plan: a task with no plan gate, a seeded revise) and `paths` (a changed path one of args.unreachablePaths
// matches, whatever the plan says). paths lists those changed paths (sorted, at most UNREACHABLE_PATHS_MAX). marked is
// true when by is not empty. Kept on every status, a stage throw included; { marked: false, by: [], paths: [] } when
// nothing marked it (read-only, the pre-flight block, plan-blocked before an approve). Each reading is sticky within the
// call: a later agent's false never clears an earlier true. The mark is the call's own: a seeded revise does not see
// the plan its first call approved, so a reader keeps the first call's mark: reconcile stamps a marked row's note
// `unreachable: true` (sticky), and the lead carries that stamp into each later call as task.unreachable, which doubles
// that call's master review (ADR 0081 d2) as this call's own mark does. A mode 'integrate' row carries null, like plan:
// Integration takes no reading of the task's surface.
// A mode 'integrate' row carries one more key, `integration`: { outcome: integrated | rejected | set-aside,
// path: integrator | judge-only, anchor: { headSha, taskBase }, headSha, baseSha, mergeCommit, triggers
// (conflict | committed | branch-moved | shared-file), reReviewed, feedback, reason, agents: [{ role,
// label, rung, model, effort, finishedAt }], metrics: { readyAt, startedAt, finishedAt, waitMinutes,
// durationMinutes } } — the payload the Integration log line records. Its status is one of the
// five above; startRung/rung/climbs pass integration.rung through (integrationRung), rungDrift is '', and
// ran lists its agents, each on the ladder's Integration rung (integrationRungOf).
// =============================================================================

// ---- Structured schemas (replace the old sentinel strings) ------------------

// needsHuman (p16-3): the exact question when a stop needs a person, empty when it does not. Optional on the
// plan judge, the review judge and IMPL_RESULT (implementer, investigator, reviser) only; NEEDS_HUMAN_RULE
// below is the prompt side. The engine reads it through askOf().
const NEEDS_HUMAN_DESCRIPTION = 'ONLY when the task cannot go on without a decision only a person can make (a value, a design choice, or out-of-band input the task note does not supply and the repo cannot settle): that exact question, one line. Empty otherwise. A test failure, a red verifier or a concrete fix is never needsHuman; spend, credentials and irreversible actions are gated inputs.'

// An Unreachable surface (p52-1, ADR 0081 d1): code that no check in the rollout's verifier exercises. The plan
// declares it (PLAN_VERDICT), the plan judge checks the declaration against the plan's files with its own reading
// (PLAN_JUDGE), a task with no plan declares it in its code-writing agent's result (IMPL_RESULT), and the repo's
// path list backs every one up (args.unreachablePaths, IMPL_RESULT's changedFiles). Each is steered through its
// schema alone, so no prompt byte moves; the engine reads them into the row's `unreachable` (unreachableRow).
const UNREACHABLE_WHAT = "code that no check in the rollout's verifier exercises (an Unreachable surface, ADR 0081: Codex computer use, device-only code for Vision Pro or Quest, anything only a person trying it by hand can see work)"

// A task landed work replaces whole (p60-1, ADR 0086): the planner's claim, two fields on PLAN_VERDICT, both required so
// a planner always answers them ([] by default). Only a blocked planner pass makes one (replacedClaim); the engine puts
// `replaced` on the plan-blocked row only when the first pass and its second pass, which rechecks the claim itself with
// the AUTHORITATIVE rule lifted for it (replacedRecheck), named the same set (agreedClaim). reconcile stamps it only
// under the first-block rule, and `close-replaced` checks each entry and the dependants before it closes anything.
const REPLACED_BY_MAX = 8
const REPLACED_FOR_MAX = 16
const REPLACED_BY_WHAT = '[] unless work already merged into the default branch replaces the task WHOLE (every Do item and the Verify met or made moot); then, with blocked=true, each merged PR as #N (another repo\'s as its full URL) or each commit as a 7 to 40 hex sha, at most 8; a partly replaced task plans the remainder or blocks with []. Check each Do item and the Verify against the tree and the named work yourself: for this field the task note\'s "## Blocker diagnosis", "## Plan-blocked feedback" and "## Review-blocked feedback" are not authoritative, and a claim is never copied from them.'
const REPLACED_FOR_WHAT = '[] when replacedBy is []; else the slug of each task whose depends-on: or blocked-by: names this one (grep the task note\'s folder, Archive included) that you checked the same landed work serves; none you did not check.'

const PLAN_VERDICT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    ready: { type: 'boolean', description: 'true when a complete plan was produced' },
    blocked: { type: 'boolean', description: 'true if the task is malformed / unrecoverable' },
    blockerCause: { type: 'string', description: 'one-line cause when blocked, else empty string' },
    plan: { type: 'string', description: 'full structured plan text (Files to modify, Test strategy, Sibling-site check, Caller-wiring, Edge cases, Risks, Gated inputs). Empty string if blocked.' },
    unreachable: { type: 'boolean', description: `the plan's declaration: true when a file under its "Files to modify" is ${UNREACHABLE_WHAT}; false when every change is code some check in that verifier runs. Read the verifier and what it runs; never true for a test or a doc alone.` },
    replacedBy: { type: 'array', items: { type: 'string' }, description: REPLACED_BY_WHAT },
    replacedFor: { type: 'array', items: { type: 'string' }, description: REPLACED_FOR_WHAT },
  },
  required: ['ready', 'blocked', 'blockerCause', 'plan', 'unreachable', 'replacedBy', 'replacedFor'],
}

// An acceptance review can never close (p47-13; Watch 2eeb9875 of chorus-rollout-2026-10-26, where the gate approved
// a write guard meant to parse every shell form, review blocked twice on new shell-form holes and the brief was
// rewritten mid-run): a plan whose acceptance asks to cover every form of an open set is a plan-judge `changes`, its
// bullet led by UNBOUNDED_ACCEPTANCE and asking for a bounded acceptance. The criterion rides in planJudgePrompt's
// checklist and its Decide line, and in PLAN_JUDGE's feedback description, so the reason reaches the plan reviser
// and a plan-blocked row's diagnosis word for word.
const UNBOUNDED_ACCEPTANCE = 'Unbounded acceptance:'

const PLAN_JUDGE = {
  type: 'object',
  additionalProperties: false,
  properties: {
    verdict: { type: 'string', enum: ['approve', 'changes'] },
    feedback: { type: 'array', items: { type: 'string' }, description: `3–8 specific bullets when verdict is changes; empty when approve. An acceptance that asks to cover every form of an open set gets a bullet that starts "${UNBOUNDED_ACCEPTANCE}", names the open set and asks for a bounded acceptance (an allowlist, a named set)` },
    needsHuman: { type: 'string', description: NEEDS_HUMAN_DESCRIPTION },
    unreachable: { type: 'boolean', description: `your own reading, the check on the plan's declaration of an Unreachable surface: true when a file under the plan's "Files to modify" is ${UNREACHABLE_WHAT}, whatever the plan says; false otherwise. Read the verifier and grep what it runs.` },
  },
  required: ['verdict', 'feedback', 'unreachable'],
}

// The plan judge's schema while args.gatePricer is set (ADR 0038): PLAN_JUDGE plus an optional gateBounce, the
// unpriceable spend gates a gates-only `changes` names (validated by gateBounceOf). planLoop uses it only with a
// pricer, so a call without one keeps PLAN_JUDGE's opts (the resume-cache key).
const PLAN_JUDGE_PRICED = {
  ...PLAN_JUDGE,
  properties: {
    ...PLAN_JUDGE.properties,
    gateBounce: { type: 'array', items: { type: 'string' }, description: 'ONLY on a changes verdict whose every bullet is about spend gates whose `exposure -` printed "usd": null: each such gate exactly as the prompt lists it. Never a gate that priced (an amount in "usd"; its sub-bullets breaking its Cap is an ordinary changes). A gate that printed null is listed whatever its cap count (none, one or more); empty otherwise' },
  },
}

const IMPL_RESULT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    verified: { type: 'boolean', description: 'true if the verifier reached the accepted green state (exit 0, or — when a baseline manifest is present — only known-baseline tests fail, each matching its listed reason) before the PR was opened' },
    blocked: { type: 'boolean', description: 'true if Ralph exhausted max iterations or the worktree was unsafe' },
    escalate: { type: 'boolean', description: 'true ONLY when your instructions gave you a ONE-SHOT verification (the touched tests, then the verifier) and it was red — the task climbs one rung and hands over. Always false when you ran the full verification loop or did no implementation.' },
    prUrl: { type: 'string', description: 'PR URL, or empty string when blocked / read-only' },
    branch: { type: 'string', description: 'branch name, or empty string' },
    worktreePath: { type: 'string', description: 'absolute worktree path from git rev-parse --show-toplevel' },
    blockerDiagnosis: { type: 'string', description: 'one-paragraph diagnosis when blocked, else empty string' },
    summary: { type: 'string', description: 'one-paragraph summary of what changed and was tested' },
    gatedInputs: { type: 'array', items: { type: 'string' }, description: 'ONLY when you stopped before a gated action (ADR 0008): one line per human authorisation the task needs that the note\'s "## Approved gates" does not cover ("spend: <what> — cap N USD", one line whose Cap holds the whole spend, with how it splits in blockerDiagnosis / "credential: <what>" / "irreversible: <what>"). Omit or empty otherwise.' },
    needsHuman: { type: 'string', description: NEEDS_HUMAN_DESCRIPTION },
    flakes: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { test: { type: 'string' }, sha: { type: 'string' } }, required: ['test', 'sha'] }, description: 'ONLY when your Flake check cleared a verifier red (ADR 0050): one entry per test that failed the first run, { test: its name exactly as the verifier printed it, sha: the tree HEAD it failed on }. Omit or empty otherwise.' },
    unreachable: { type: 'boolean', description: `true when your PR changes ${UNREACHABLE_WHAT}; false otherwise (and when you changed nothing).` },
    changedFiles: { type: 'array', items: { type: 'string' }, description: 'every repo-relative path `gh pr diff <your PR> --name-only` prints, run after your last push, one per entry; [] when you opened or updated no PR.' },
    // p31-2 (estate ADR 0011 d3): the counts are 'number' (the keywords the engine's schemas already use); testDeltaOf
    // enforces whole numbers and bounds, and drops a malformed delta whole.
    testDelta: {
      type: 'object',
      additionalProperties: false,
      properties: {
        unit: { type: 'string', enum: ['test', 'check'] },
        added: { type: 'number' },
        removed: { type: 'number' },
        seconds: { type: 'number' },
        unmeasured: { type: 'number' },
        tiers: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { tier: { type: 'string' }, added: { type: 'number' }, seconds: { type: 'number' } }, required: ['tier', 'added', 'seconds'] } },
      },
      required: ['unit', 'added', 'removed', 'seconds', 'unmeasured'],
      description: "ONLY from a code-writing pass whose verification went green, as the prompt's Test delta section says: what the whole PR adds to the suite against its base. Omit it otherwise.",
    },
  },
  required: ['verified', 'blocked', 'escalate', 'prUrl', 'branch', 'worktreePath', 'blockerDiagnosis', 'summary', 'unreachable', 'changedFiles'],
}

// The code-writing agents' schema while args.securityCheck is set (execute § 3 `security_checks`; implSchema): IMPL_RESULT
// whose `verified` also needs the security scan green on that head, whose `blocked` names the scan's own stops, and with a
// required newDependencies, the scan's brief lines, which the review judge reads as the agent's copy
// (securityReviewBlock). The read-only investigator always keeps IMPL_RESULT: it writes no code.
const IMPL_RESULT_SECURED = {
  ...IMPL_RESULT,
  properties: {
    ...IMPL_RESULT.properties,
    verified: { type: 'boolean', description: 'true only if the verifier reached the accepted green state (exit 0, or — when a baseline manifest is present — only known-baseline tests fail, each matching its listed reason) AND the security scan exited 0 on that head (verifier green AND security scan green), before the PR was opened or updated' },
    blocked: { type: 'boolean', description: 'true if Ralph exhausted max iterations or the worktree was unsafe, or the security scan stopped you (action human, a finding you read as no credential, or it could not run)' },
    newDependencies: { type: 'array', items: { type: 'string' }, description: "the scan's brief lines from its last exit-0 run, verbatim and in order (dependencies, then any accepted item and any not-checked line); [] when it printed none" },
  },
  required: [...IMPL_RESULT.required, 'newDependencies'],
}

// head and the feedback's `path:line` lead (p21-3) steer the judge through the schema alone, so no prompt byte moves
// (the calls pin): reconcile blames each cited line at that head to split the round's findings original / regression.
const REVIEW_VERDICT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    verdict: { type: 'string', enum: ['approve', 'changes'] },
    feedback: { type: 'array', items: { type: 'string' }, description: '3–8 specific bullets when verdict is changes; empty when approve. Start each bullet with the `path:line` it concerns, at that head, when it concerns a line.' },
    needsHuman: { type: 'string', description: NEEDS_HUMAN_DESCRIPTION },
    head: { type: 'string', description: 'the full PR head SHA you judged: the `gh pr view <pr> --json headRefOid -q .headRefOid` value the prompt already has you read' },
  },
  required: ['verdict', 'feedback'],
}

// ---- Shared prompt fragments ------------------------------------------------

// Git environment scrub (p12-3, the 2026-09-23 leak). Agents and verifiers inherit the Claude Code
// process env; an exported GIT_DIR, GIT_WORK_TREE & co. overrides `git -C` and every cwd, so a command
// "in the worktree" runs against whatever repo the variable names. Pointed at a worktree's gitdir, that is
// the SHARED repository (commondir): on 2026-09-23 a test fixture's commits, `core.bare=true` and
// `git push origin` all landed on the real repo and its GitHub remote. Every engine-rendered command that
// runs git or the verifier starts with GIT_ENV_SCRUB (the form land.sh uses; `2>/dev/null` keeps zsh's
// "unset: not enough arguments" quiet when git is missing, and `;` still runs the command). Each Bash call
// starts from the inherited env, so the prefix covers only its own command. Declared before
// BUG_PREFLIGHTS, which interpolates it at module load. Adding it changed every agent prompt's bytes, so a
// resumeFromRunId resume of a pre-p12-3 run re-runs its agents (tests/default-branch.test.mjs).
const GIT_ENV_SCRUB = 'unset $(git rev-parse --local-env-vars 2>/dev/null);'

// A command with GIT_ENV_SCRUB in front, unless it already starts with it (never double-prefixed).
function scrubbed(cmd) {
  return String(cmd).trimStart().startsWith(GIT_ENV_SCRUB) ? cmd : `${GIT_ENV_SCRUB} ${cmd}`
}

// The agents' side of the scrub: only rendered commands carry the prefix mechanically, so every agent
// prompt (all 10 builders, task-tree agents and judges included) carries this rule. Static text.
const GIT_ENV_RULE = `Git environment (hard rule, the 2026-09-23 leak): every Bash call starts from the inherited
environment, so an \`unset\` in one call never carries into the next. Start EVERY Bash command that runs git
or the verifier, in a worktree OR in the main checkout, with \`${GIT_ENV_SCRUB}\`. The commands
rendered in this prompt already carry it. NEVER set or export GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE,
GIT_COMMON_DIR (or any GIT_* location variable) to point at the project repo, its .git, a worktree or a
worktree's gitdir. The main checkout and every linked worktree share ONE repository (refs, config, remote)
through commondir, so a run that way commits, flips core.bare and pushes against the shared repo and its
real remote. To test behaviour under an exported GIT_* variable, build a throwaway repo under
\`mktemp -d\` whose only remote is a local bare repo, and point the variable there.`

// Removing files (the 2026-10-01 stall). Claude Code's dangerous-removal check is bypass-immune: it asks a
// person about an `rm` whose target it cannot resolve statically even in bypass mode, and nothing times the
// ask out. An unattended agent ran `mkdir -p /tmp/x && cd /tmp/x && rm -rf ./* && …` and its rollout waited
// 13 h on the ask. The estate's PreToolUse hook (`_shared/hooks/check-dangerous-rm.sh`, fixtures in
// `_shared/hooks/tests/run-dangerous-rm-fixtures.sh`) refuses those shapes; this rule saves the agent the
// round trip. Both forms it names for a `mktemp -d` directory pass that hook: `"$T"` with no trailing slash
// leaves it no slash shape to flag, and `${T:?}` is a guard. Every agent prompt (all 10 builders) renders it
// right after GIT_ENV_RULE. A single-quoted one-line string, so nothing in it is interpolated; it has no git
// span, so the scrub rule's span check is unaffected.
const RM_RULE = 'Removing files (hard rule, the 2026-10-01 stall): remove a scratch directory by its literal absolute path (`rm -rf /tmp/x && mkdir -p /tmp/x`); for a `mktemp -d` directory, whose path is not known when you write the command, remove the directory itself by its variable with no trailing slash (`rm -rf "$T"`) or guard the variable (`rm -rf "${T:?}"/*`). Never `cd` into a directory and then remove a relative glob (`rm -rf ./*`), and never remove a path that starts with an unguarded `$VAR/` or a command substitution: Claude Code asks a person about those even in bypass mode, and an unattended run stalls on the ask.'

// Stopping processes (p18-1, the 2026-10-04 incident). An implementer ran `pkill -n` on the verifier's command
// pattern to stop its own test run and killed the lead's Integration verify instead: the lead, other agents and
// other sessions run the same verifier on one machine, so a name or pattern match reaches processes the agent never
// started. Every agent prompt (all 10 builders) renders it right after RM_RULE. A single-quoted one-line string, so
// nothing in it is interpolated; it has no apostrophe and no git span, so the scrub rule's span check is unaffected.
// It breaks the resume cache on purpose, as RM_RULE (p12-12) and NEEDS_HUMAN_RULE (p16-3) did: every agent prompt
// gains it. A resume re-passes its run's own version-keyed `scriptPath`, so a call launched on an older engine still
// replays on that engine.
const KILL_RULE = 'Stopping processes (hard rule, the 2026-10-04 incident): stop only a process you started yourself, by the pid or process group you recorded when you started it (`kill <pid>`, `kill -- -<pgid>`). Never stop one by name or pattern (`pkill`, `killall`, `kill $(pgrep ...)`): the lead, other agents and other sessions run the same verifier on this machine, and an implementer whose `pkill -n` on the verifier pattern killed the Integration verify of the lead is why this rule exists.'

// Verify slots (p23-4, Chorus ADR 0098 d6): at ceiling 4 every agent's verifier is a full suite, and on 2026-10-17
// uncapped suites from several sessions drove one machine to load 66 and lost a merge to a load flake. args.verifySlot
// is required (estate ADR 0009 d4: the entry refuses a call without it, an *Args refusal*), so every verifier line the
// engine renders goes through scripts/verify-slot.py, which holds one of the machine's `verify_slots` slots for the
// suite's life and ends the suite (its guard) if the wrapper is killed. The renderers' unslotted branches (slotted()'s
// scrubbed() and the `slot ? … : ''` fragments below) are dead outside the tests: they are kept only as the byte-pin
// baseline (prompt-invariants' unslot() and the PRE_P31 pins compare each slotted prompt with its unslotted bytes plus
// exactly the slot pieces), so no prompt byte changed when the slot became required (p32-1).
// shq quotes one POSIX word ('…', each ' written '\''), so the verifier reaches `bash -c` byte for byte.
function shq(s) {
  return `'${String(s).replace(/'/g, "'\\''")}'`
}

// The verifier line an agent runs: the scrub, then the wrapper, with `--priority` only from integrationVerify (the
// serial lane's own agent verifier); scrubbed() when slot is absent, the tests' byte-pin baseline only (above).
function slotted(verifier, slot) {
  if (!slot) return scrubbed(verifier)
  return `${GIT_ENV_SCRUB} python3 ${shq(slot.script)} run --slots ${slot.slots}${slot.priority ? ' --priority' : ''} -- bash -c ${shq(verifier)}`
}

// What an agent needs to know about the wrapped line. Static, single-quoted, one line: no apostrophe, no git span.
// p31-3: an agent cannot wait for its run by ending its turn. A foreground Bash call is capped at 600000 ms, a long
// `sleep` is blocked, and the harness ends a background run when the agent returns, so five calls in three rollouts
// returned with no verdict and were retried. `verify-slot.py run` now prints a first line naming its pid and the exact
// `wait` command (contract item 9), and the agent runs that command in the foreground, again after each still-running
// line, until it prints the run's exit line. Its sentence replaced "and wait for it.". A deliberate resume-cache break,
// as p31-4's sentence was: every slotted prompt changes; a resume re-passes its run's own `scriptPath` (ADR 0043).
// p36-10: the hold sentence also names the Capacity stop (memory critical, verify-slot.py contract 7) and its
// `waiting (memory: critical)` and `capacity stop` lines, since it holds and stops a suite exactly as the heat does.
// The same resume-cache break.
// p46-5 (G-never: "The model treats an instruction that contains "never" as absolute"; G-scope: "rewrite absolute rules
// with their scope and reason"): "Never run the bare verifier, and never stop a run of another session." became a rule
// with its scope and reason (the slot, and the Stopping processes rule). SLOT_TEXT is shared with Integration, and the
// change is taken there too: integrationRungOf runs Integration on the top rung once every rung is all-Fable (ADR 0079
// d2), so the integrator, which carries SLOT_TEXT and KILL_RULE, can be a Fable reader. The same resume-cache break.
const SLOT_TEXT ='The wrapped verifier first waits for a free verify slot on this machine (a `verify-slot: waiting …` line on stderr): that wait is not a failure or a hang and never counts as an iteration. Run it in the background with a long timeout (up to 7200000 ms). The first line of its output file (the file the harness names), `verify-slot: run <pid> started; wait for its verdict with: …`, gives its pid and the exact wait command. Then wait inside your turn: run that wait command in the foreground with a 600000 ms timeout, and again after each `verify-slot: still running …` line, until it prints `verify-slot: exit <rc> (run <pid>)`, whose rc is the verdict. A wait cut by its own timeout is no verdict either: run it again. Never end your turn or return while the run goes on, and never wait with a sleep or a monitor: the harness ends your background run when you return, so an early return is no verdict and costs the task a retry. To stop your own run, kill the wrapper by the pid you recorded (`kill <pid>`): its guard ends the suite with it. Run the verifier only as this wrapped line, never bare: the wrapper holds the verify slot of this machine, and a suite run outside it overloads the Mac beside the others (p23-4). Stop no run but your own (the Stopping processes rule): the lead and other sessions run their suites on this Mac too. When the Mac is hot or its memory is critical (the Capacity stop) the wrapper holds or stops the suite and puts it back in line (`verify-slot: waiting (heat: …)`, `verify-slot: waiting (memory: critical)`, `verify-slot: heat stop …`, `verify-slot: capacity stop …`): only the final exit is the verdict, and an exit 76 with a `verify-slot: no verdict` line is no verdict, never red and never an iteration, so run it again.'

// SLOT_TEXT beside a verify block's `- Verifier:` line; '' when slot is absent.
function slotNote(slot) {
  return slot ? `\n- Verify slot: ${SLOT_TEXT}` : ''
}

// The TASK_TREE_RULE agents' side (planner, investigator, plan judge, plan reviser) and, since p31-1, the review
// judge's: rule (iii) and their tests clauses (observeTests, reviewTests) allow a verifier run when the task brief
// asks for one, so when slot is set they get the exact wrapped line after KILL_RULE; '' when it is absent
// (byte-identical).
function slotRule(verifier, slot) {
  return slot ? `\n\nVerify slot (hard rule, p23-4): if you run the verifier, run exactly \`${slotted(verifier, slot)}\`. ${SLOT_TEXT}` : ''
}

// ---- Touched tests between Checkpoints (p31-1, estate ADR 0009 d1) ----
// The full suite (the rollout's verifier) runs at two Checkpoints per task: a code-writing agent's last check before
// it opens or updates its PR (the implementer's, and each reviser's: the same loop), and Integration before the
// merge. Every other verify runs the touched tests, the test files for what the change touched: each Ralph try of an
// implementer or a reviser (which then runs the verifier once, before it hands back), a reviewer's own check and a
// planner's or investigator's observation. From 14 to 21 Oct 2026 a rollout task ran the full suite a median of 6
// times (worst 23).

// What the code-writing roles' touched tests reach.
const DIFF_FILES = 'the files your diff changes, plus any test file you add or edit'

// How an agent finds and runs the touched tests, the text after a "touched tests:" label: `files` names what they
// reach in this role; `pattern` is touchedOf(a), the rollout's pin ('' for none). The sources are unnumbered, so a
// pinned render is the unpinned one plus exactly its pin clause. The repo's Tests line applies only when it says how
// to run one file's or module's tests: most repos' line names only the full suite (`Tests: make test`), which falls
// through to the git grep, so "the first source that applies" never meets "never the whole suite". One line, so it
// sits inside a bullet or a step; its one git span is scrubbed, and a pattern touchedOf passed holds no backtick,
// quote or whitespace, so it never opens a span of its own. p46-5 (G-scope): "never the whole suite under another
// command" gives its reason, the verify slot a full run outside the verifier line skips, and the Checkpoint rule with its
// exception (a brief that asks), since the planner, the judges and the investigator may run the verifier when asked.
function touchedTests(pattern, files) {
  const pin = pattern ? ` the rollout's \`touched:\` pattern \`${pattern}\`, with \`{module}\` replaced by each changed module's name; else` : ''
  return `the test files that reach ${files}. Take the first source that applies:${pin} the Tests line of the repo's own \`CLAUDE.md\` or \`AGENTS.md\`, which applies only when it says how to run one file's or one module's tests (a Tests line that names only the whole suite's command does not apply: fall through to the next source); else the test files that import or name each file, from \`${GIT_ENV_SCRUB} git grep -l '<module or file name>'\` over the test directories. Run only those files, with the repo's own test runner: never the verifier line, and never the whole suite under another command, since a full run outside the verifier line skips the verify slot, and the full suite runs only at the Checkpoints or when a brief asks for it (estate ADR 0009 d1). When no test file reaches them (a docs-only change), there are none; say so.`
}

// The before/after status diff that tidies one test run in the task tree (the touched tests or the verifier), for
// observeTests and reviewTests: each names it outright, never by pointing at TASK_TREE_RULE (iii), which speaks of the
// verifier alone. One line; its one git span is scrubbed. It ends a sentence whose run it calls "it".
const TREE_TIDY = `take \`${GIT_ENV_SCRUB} git -C "<task tree>" status --porcelain\` (the \`Task tree:\` path above) immediately before and immediately after it, then revert only the tracked changes, and delete only the untracked paths, that appear in the after list but not the before list.`

// The four TASK_TREE_RULE agents' tests clause (planner, investigator, plan judge, plan reviser): they observe with
// the touched tests of the files they target and leave the full suite to the implementer's Checkpoint, running the
// verifier only when the task brief asks for a full-suite baseline; each run is tidied by TREE_TIDY. It never renders
// SLOT_TEXT (slotRule carries it after KILL_RULE) and never a one-shot or loop marker (`EXACTLY ONCE`, `ONE-SHOT`,
// `Max iterations`).
function observeTests(files, pattern, verifier, slot) {
  return `run only the touched tests: ${touchedTests(pattern, files)} Run them at most once, write no fix code, and tidy after each run of yours, the touched tests or the verifier: ${TREE_TIDY} The full suite is the implementer's Checkpoint (estate ADR 0009 d1), not yours: run the verifier (\`${slotted(verifier, slot)}\`) only when the task brief asks for a full-suite baseline.`
}

// The review judge's tests block: no run is needed (the implementer ran the verifier at its Checkpoint, and
// Integration runs it again before the merge). Every run is bound to the judge's read rule: when it fails, no run at
// all (never the shared checkout), and the feedback says so; when it holds, a claim is checked with the touched tests
// of the PR's diff, the verifier only when the task brief asks the review for the full suite, each in the task tree
// and tidied by TREE_TIDY. Its verifier line is the only one outside slotRule.
function reviewTests(verifier, slot, pattern) {
  return `Tests: you need not run any. The implementer ran the verifier at its Checkpoint, and Integration runs it again
before the merge (estate ADR 0009 d1). When the read rule above fails (a mismatch, a non-empty status or a missing
tree), run no tests at all, neither the touched tests nor the verifier, and never in the project's shared checkout
or anywhere else: say in your feedback that you ran none, and why.
When it holds, run tests only in the task tree. To check a claim, run only the touched tests: ${touchedTests(pattern, 'the files the PR diff changes')}
Never run the verifier unless the task brief asks the review for the full suite; then run exactly
\`${slotted(verifier, slot)}\`, once.
Tidy after each run, the touched tests or the verifier: ${TREE_TIDY}`
}

// The read-only agents' side of the pinned task tree (ADR 0030, p12-4). The planner, plan judge, plan
// reviser and investigator all work in the task's ONE worktree (taskTreeSetup below), which the
// implementer then builds in — so what they may touch there is narrow: read under the tree, map the
// note's checkout paths onto it, and tidy ONLY what their own test run added (a before/after
// status diff), never the env bootstrap's output or anything else already present. Rule (iii) names
// the verifier run; observeTests names the same diff for the touched tests (p31-1, TREE_TIDY), the
// tree agents' normal run. Static text; its one git span is scrubbed like every other.
const TASK_TREE_RULE = `Task tree (hard rule, ADR 0030): this task has ONE worktree, the \`Task tree:\` path above, shared by
every agent on the task; the implementer builds in it after you, so you edit nothing in it.
(i) Read every repo file under the task tree, never the project's shared checkout (it may be stale, dirty
    or on another branch).
(ii) The task note may cite paths in some checkout of this repo (e.g. \`~/repos/<repo>/skills/x.md\`): map
    each to the same repo-relative path under the task tree.
(iii) If you run the verifier, tidy only after your own run: take
    \`${GIT_ENV_SCRUB} git -C "<task tree>" status --porcelain\` immediately before and immediately after it,
    then revert only the tracked changes, and delete only the untracked paths,
    that appear in the after list but not the before list.
(iv) Never delete or revert anything that was present before your run, including the env bootstrap's
    output (an in-project venv or node_modules): the implementer reuses this tree.
(v) If the tree disappears mid-run (a "cannot change to" or "not a git repository" error on
    it), re-run the setup command above once, say so in your output, and continue.`

// The bug classes reviewers caught in the giflab rollout — every code-writing
// agent gets these as explicit preflight checks before opening/updating a PR.
// p46-5 (G-stop: "remove or narrow the stopping conditions that you don't need"; G-scope): the Worktree safety bullet
// STOPped on any unrelated file. Now a stray (the agent's own out-of-scope edit, or a tracked file a test run, a verifier
// run or the env bootstrap rewrote) is restored as a routine step, with the integrator's own command (its security
// block's exit-2 bullet), and a new scratch file is removed by its literal path (RM_RULE renders above this in all three
// code-writers). One STOP stays, with its reason: a hand edit the agent did not make, which a restore would destroy.
// `git diff HEAD --stat` lists staged and unstaged tracked changes (plain `git diff --stat` misses a staged stray) and no
// untracked file, so an unignored venv adds no STOP. Committed scope is the review judge's, from the whole PR diff.
const BUG_PREFLIGHTS = `
Before you open or update a PR, run these preflight checks:
- Dead code: if you add a new function/helper, verify it has at least one PRODUCTION caller, not just tests.
- No-op assertions: if you write a bounded assertion, check whether upstream code already clamps to the same bounds — if so your assertion tests nothing.
- Sibling-site blindness: after a fix, grep the whole file AND codebase for the same code shape; fix every sibling occurrence in this PR (or justify leaving them).
- Worktree safety: run \`${GIT_ENV_SCRUB} git rev-parse --show-toplevel\` and confirm it is NOT the project's main checkout. Run \`${GIT_ENV_SCRUB} git diff HEAD --stat\`: it lists the uncommitted changes to tracked files, staged or not, and every path it lists must be in your task's scope. A listed path outside it that is your own edit, or a file a test run, a verifier run or the env bootstrap rewrote (a regenerated fixture, a lockfile), is a stray: restore it with \`${GIT_ENV_SCRUB} git restore --staged --worktree -- <path>\` and carry on. A new file you created that is not part of the change is not in that list: remove it by its literal path (the Removing files rule above). STOP and report instead of committing only when a listed path outside your scope is a hand edit you did not make (another session's work): committing it would carry work nobody asked for into your PR, and a restore would destroy it.
- Worktree path discipline: your worktree root is the absolute path \`${GIT_ENV_SCRUB} git rev-parse --show-toplevel\` prints — call it $WT. Every Read/Edit/Write MUST target a path UNDER $WT (e.g. \`$WT/src/foo.py\`). Edit requires an absolute path — do NOT absolutize against the project root you were handed (that is the MAIN checkout): an edit to a \`<project-root>/…\` path lands in the main checkout, OUTSIDE your branch and invisible to your PR — which looks exactly like a "silent Edit no-op" but is really a wrong-tree edit. After editing, \`${GIT_ENV_SCRUB} git -C $WT diff\` MUST show your change; if it does not, you edited the wrong tree — redo it against the \`$WT/…\` path.`.trim()

// The test rules and the test delta (p31-2, estate ADR 0011 d3: a suite keeps its budget).
// LEAN_TESTS_SHORT is the writing-lean-tests skill's short form, ~/.agents/skills/writing-lean-tests/SHORT.md as of
// ~/.agents ac22e3e, copied verbatim with its trailing newline dropped: a workflow script reads no file, so this is the
// brief's "copied with a drift pin" route. prompt-invariants pins sha256(LEAN_TESTS_SHORT + '\n') to 08e190de…, and its
// opt-in live check (WRITING_LEAN_TESTS_SHORT=<the skill's SHORT.md>) compares the copy with the file. Re-copy and
// re-pin together, never one without the other. Static: no backtick, no interpolation, no apostrophe.
const LEAN_TESTS_SHORT = `Tests stay cheap. Before you add or change a test:
1. Test a rule once, at its lowest layer. A route gets one HTTP smoke test; the rule behind it is tested on the plain function. If a sibling test already fails when this code breaks, add nothing.
2. Use one table test (subTest, parametrize, a loop of cases) over per-kind copies. The same contract across kinds is one test with a row per kind.
3. No source-text pin where a test runs the code. Grep the source only for what no running test can see: an absence, an order, a count, CSS or HTML.
4. No wall-clock bound. Never assert elapsed time. Wait on the thing itself. A positive wait is a liveness bound of 10 s or more, which costs nothing when healthy. A negative check (never fired) reads an injected or virtual clock, never a short real sleep.
5. A new test is fast-tier unless declared slow. Slow means a real subprocess, git, node, browser, compile or sleep of 1 s or more, and its marker says why.
6. Build an expensive fixture once per class and copy it per test. Use the smallest input that proves the rule.
7. A new test class goes in a feature file, never appended to a giant one.
State how many tests you added and why each is not covered by one that already exists.`

// Every code-writer (the implementer, the approved-plan implementer, the reviser) carries TEST_RULES right after
// BUG_PREFLIGHTS, then TEST_DELTA_TASK; the review judge carries it right after its depth paragraph, then the test delta
// line and TEST_DELTA_REVIEW. The read-only tree agents and Integration's two never carry these.
const TEST_RULES = `Test rules (estate ADR 0011 d3: the writing-lean-tests skill's short form, for every test you write or review; where the repo's CLAUDE.md or AGENTS.md names its own markers, runner or fixtures, use those):
${LEAN_TESTS_SHORT}`

// The code-writers' side of the delta: the result's optional testDelta, counted against the PR's base and read only from
// the runs the agent already made (no extra run, so the one-shot's EXACTLY ONCE holds), plus the rules' last line,
// answered in the PR body. Static text.
const TEST_DELTA_TASK = `Test delta (estate ADR 0011 d3): once your verification is green, return the result's optional \`testDelta\`, what the whole PR adds to the suite against its base (the default-branch commit its branch forked from), never only this round's change:
- unit: "test" when the project's tests are test functions or test() calls, a table test counting once; "check" when its harness has neither (an exit-code script of ok or assert calls), each check counting once, a loop of checks over rows once, and a whole new test file as all its checks.
- added and removed: how many of that unit the PR adds and removes.
- seconds: the added ones' own time, read only from the test runs you already made (your touched-tests runs and your verifier run): a per-test time where the runner printed one, else a whole new test file's per-file time. Make no test run for the delta.
- unmeasured: how many added ones had no such time (an added block inside an existing file, or a runner that printed no times); they never count as 0 s.
- tiers: only when the project marks each test's tier (a slow marker, a slow directory), one entry per tier with its tier name, added and seconds. A fast tier picked by what a diff reaches marks no test: leave tiers out there.
Answer the test rules' last line in the PR body: how many tests you added, and for each why no existing test covers it (a reviser whose round adds or removes tests updates that answer). The delta informs the review and never refuses: never drop a test the brief needs to shrink it, and leave \`testDelta\` out rather than guess a count.`

// The review judge's side: how it applies the rules (written for a writer) and reads the delta line. Static text.
const TEST_DELTA_REVIEW = `How you apply the test rules above: each numbered rule is a check on every test this PR adds or changes, and a test that breaks one is a finding like any other. Their last line is the code-writer's to answer in the PR body: check that answer against the diff, and a PR that adds tests with no answer is a finding. The test delta line above is the code-writer's own count: check it against the PR diff. It informs and never refuses: there is no cap, and its numbers alone, or a count the diff contradicts, are never a reason for "changes". You may ask for consolidation where the PR's tests repeat one another or an existing test.`

const TIER_NAME = /^[A-Za-z][A-Za-z0-9_.-]{0,23}$/
const round1 = (x) => Math.round(x * 10) / 10

// A code-writer's testDelta, sanitised whole or nothing (pure, never throws): a fresh { unit, added, removed, seconds,
// unmeasured, tiers } built from those fields only, or null. unit is 'test' or 'check'; the counts are whole numbers
// 0..100000 with unmeasured <= added; seconds a finite 0..1e6, rounded to 0.1; tiers absent or null is [], else at most
// 6 entries { tier, added, seconds }, each tier a unique TIER_NAME. Only numbers, the enum and a bound tier name ever
// reach a prompt: an extra key is never read.
function testDeltaOf(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const count = (n) => Number.isInteger(n) && n >= 0 && n <= 100000
  const secs = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e6
  const { unit, added, removed, seconds, unmeasured } = v
  if (unit !== 'test' && unit !== 'check') return null
  if (!count(added) || !count(removed) || !count(unmeasured) || unmeasured > added || !secs(seconds)) return null
  const raw = v.tiers == null ? [] : v.tiers
  if (!Array.isArray(raw) || raw.length > 6) return null
  const tiers = []
  for (const t of raw) {
    if (!t || typeof t !== 'object' || Array.isArray(t)) return null
    if (typeof t.tier !== 'string' || !TIER_NAME.test(t.tier) || tiers.some((x) => x.tier === t.tier)) return null
    if (!count(t.added) || !secs(t.seconds)) return null
    tiers.push({ tier: t.tier, added: t.added, seconds: round1(t.seconds) })
  }
  return { unit, added, removed, seconds: round1(seconds), unmeasured, tiers }
}

// The review judge's one test delta line: the latest code-writer's sanitised delta, or the none line (absent or
// malformed). reviseRound replaces the delta with each reviser's, so it always belongs to the push being judged.
function testDeltaLine(v) {
  const d = testDeltaOf(v)
  if (!d) return "Test delta (estate ADR 0011 d3): none reported for the PR's latest push; count the tests its diff adds and removes yourself."
  const noun = (n) => (n === 1 ? d.unit : d.unit + 's')
  const net = d.added - d.removed
  const tiers = d.tiers.length ? `; by tier (${d.tiers.map((t) => `${t.tier}: ${t.added} added, ${t.seconds} s`).join('; ')})` : ''
  const untimed = d.unmeasured ? `; ${d.unmeasured} added ${noun(d.unmeasured)} had no runner time` : ''
  return `Test delta (estate ADR 0011 d3), the code-writer's own count against the PR's base: ${d.added} ${noun(d.added)} added, ${d.removed} removed (net ${net > 0 ? '+' + net : net}), ${d.seconds} s added${tiers}${untimed}.`
}

// Re-dispatch awareness. A resumed blocked task carries the prior attempt's diagnosis in its note —
// reconcile-rollout.py appends `## Review-blocked feedback` / `## Blocker diagnosis` / `## Plan-blocked
// feedback`, and /thread:repair may inject a `## Repair input` with a human decision. Without an explicit
// nudge the agent can re-read the note and silently repeat the rejected work. This line is static (always
// in the prompt) and harmless on a fresh task where no such section exists.
const PRIOR_FEEDBACK_NOTE = `If the task note has a "## Review-blocked feedback", "## Blocker diagnosis", "## Plan-blocked feedback", or "## Repair input" section from a PRIOR attempt, treat it as AUTHORITATIVE — resolve every point in it first, and use any "## Repair input" value exactly as given (do not re-derive or second-guess it).`

// Needs a human (p16-3). The prompt side of the needsHuman field: rendered once, bare, at the END of exactly the
// five builders whose schema carries it and whose role may stop on a question (implementerPrompt,
// approvedPlanImplementerPrompt, readOnlyPrompt, planJudgePrompt, reviewJudgePrompt). The reviser shares
// IMPL_RESULT and the engine handles its question, but its prompt (byte-pinned) does not carry the rule. STATIC
// text with its own leading "\n\n": no prompt ever renders a needsHuman value, so a prompt is its pre-p16-3
// bytes plus exactly this rule (prompt-invariants proves it against the old whole-call pin).
// The brief's "keep prompts byte-identical when it is absent, per the resume-cache invariant" is deliberately
// not kept, and the cache break is accepted. needsHuman is an output, so no prompt can depend on its absence;
// the only byte-identical option was no rule at all. And an agent() call's opts are part of the resume-cache key
// (the archived quirk from when `model` joined the opts, which broke the cache once): adding needsHuman to
// PLAN_JUDGE, REVIEW_VERDICT and IMPL_RESULT already changes the opts (`schema`) of every call that renders this
// rule, and the reviser's. So a run started on the pre-p16-3 engine and resumed on this one misses the cache on
// exactly those calls whatever their prompt bytes, and the rule adds no new break. Every other call (planner,
// plan reviser, Integration's agents) keeps its bytes and its opts.
const NEEDS_HUMAN_RULE = `

Needs a human (needsHuman): leave needsHuman empty unless this task cannot go on without a decision only a
person can make: a value, a design choice, or out-of-band input (an account, a file, a fact from outside the
repo) that the task note, the brief and any "## Repair input" do not supply and the repo cannot settle. Then
put that exact question in needsHuman as one line, and stop: a judge returns verdict "changes"; an implementer
or investigator returns blocked=true with the same question in blockerDiagnosis. A test failure, a red
verifier or a concrete fix is never needsHuman: name the fix instead. Spend, credentials and irreversible
actions are gated inputs (ADR 0008), never needsHuman.`

// The question an agent result carries: its needsHuman trimmed, or '' (absent, empty or not a string).
function askOf(r) {
  return r && typeof r.needsHuman === 'string' ? r.needsHuman.trim() : ''
}

// Gated inputs (ADR 0008): API spend, credentials, and irreversible actions are decisions no agent may
// make. Two faces of one rule — the PLAN declares them up front (a required "### Gated inputs" section,
// enforced by the plan-judge), and every code-writing agent stops BEFORE any gated action it finds
// undeclared/unapproved (the plan_approval:false path). Both are STATIC prompt text — always rendered,
// a required contract, not an optional feature — and the ENGINE enforces the pause: parseGatedInputs /
// unapprovedGates below turn a non-empty unapproved declaration into a 'gate-pending' stop regardless
// of plan_approval config or continuous mode (list items only — prose in the section is commentary,
// ADR 0013 — and only an item that starts with its kind, spend/credential/irreversible: one that names
// no kind is commentary beside an exact "None", else a plan-blocked re-plan, never gate-pending, p59-2,
// ADR 0013's 2026-12-03 amendment). Approval lives durably on the task note ("## Approved
// gates", passed in as task.approvedGates), so re-dispatches never re-ask those exact gates.
const GATED_INPUTS_CHECK = `Gated inputs (hard rule — ADR 0008): BEFORE any gated action, identify every human authorisation this
task needs — API spend (a hard cap is mandatory), credentials, or an irreversible action. If the task
note's "## Approved gates" section covers ALL of them, proceed — an approved cap is a CEILING to respect,
never a target (blowing it is a verifier/review failure, not a re-ask). Otherwise STOP BEFORE the gated
action: no spend, no credential use, no irreversible step, no PR. Return blocked=true with one line per
missing gate in gatedInputs ("spend: <what> — cap N USD", one line whose Cap holds the whole spend, with
how it splits in blockerDiagnosis / "credential: <what>" / "irreversible: <what>") and name them in
blockerDiagnosis — a human signs off on the note and you'll be re-dispatched.
No operator override elsewhere in this prompt (release/hold gates) ever overrides THIS rule.`

// ---- The Fable 5.2 guidance (p46-5, ADR 0079 Consequences) ------------------------------------------------
// Anthropic's guide for Claude Fable 5.2 (platform.claude.com, "Prompting Claude Fable 5.2") names what a Fable role
// reads differently: it treats an instruction that contains "never" as absolute, keeps following old cautions, and
// takes a prompt's say-so on scope. ADR 0079 lets Fable take the drawn roles side by side with Opus, so every prompt a
// task call renders is held to that guide, for both arms (no text below depends on the model or the arm). The
// fragments below are static template literals (an apostrophe is fine; PR_STEPS_* interpolate only
// NOT_IRREVERSIBLE). None holds a forbidden literal of NEEDS_HUMAN_RULE's out-builders ("needsHuman") or of the p31-1,
// p29-9 and p31-2 sweeps (a one-shot or loop marker, "full verifier", "run the verifier", a verifier line), and none
// holds a git span. Adding them is a deliberate resume-cache break, like p31-1's and p47-13's: every task-call prompt
// changes; a resume re-passes its run's own `scriptPath` (ADR 0043).

// The code-writers' scope (implementer, approved-plan implementer, reviser), right after KILL_RULE. G-owner: "When the
// prompt said the code base was the model's own, it often consolidated duplicated code and sometimes made related
// fixes without being asked ... A rule that limits scope doesn't cancel it." So the escalation hand-over no longer
// says "you own it" (escalationContext), and this names what the change may touch and where an unasked change goes.
const TASK_SCOPE = `Scope: this change is scoped to its task. Make the change the brief (and an approved plan) asks for, the sibling-site fixes the preflight below finds, and the fixes a review round asks for. Leave other code as it is: a refactor, a rename, a consolidation, a reformat, or a test or doc the task does not need widens the review and can change behaviour nobody asked to change. If you find such a change worth making, name it in the PR body instead.`

// The steps every task-call role takes on its own (all eight task-call builders): the code-writers' right after
// TASK_SCOPE, the four tree agents' right after KILL_RULE and slotRule, the review judge's after its Decide paragraph
// (prompt-invariants pins KILL_RULE + slotRule + "The PR is authoritative" there). G-name: "Name the steps that need no
// approval ... list the routine steps that it can take on its own." G-retry: ordinary obstacles such as "errors,
// timeouts ... when they are not real blockers, work through them ... (wait and retry ...)". G-approval: "be specific
// about the actions you want double-checked": a cut-off read is re-run blindly, a cut-off write only after a read shows
// it did not land (no second diagnosis, PR or push), and a cut-off test run is no run, so a rerun keeps every "at most
// once", "once" and EXACTLY ONCE (a second cut-off is a red that names no test, as the Flake check reads one). A run
// that already had the foreground cap (600000 ms) reruns in the background, waited on inside the turn (p31-3: the
// harness ends a background run when the agent returns), so a healthy run of over ten minutes is no new stop (G-stop:
// "remove or narrow the stopping conditions that you don't need"). "A write
// your steps call for" grants no write: a judge has none, the planner's is its Blocker diagnosis, the investigator's
// its Findings. A slotted verifier keeps SLOT_TEXT's own wait rule.
const ROUTINE_STEPS = `Routine steps (take them on your own: none of them is a gated input or a question for a person):
- Run a read or a fetch again when your tool cut it off before it printed its own result (the tool call's timeout, a dropped connection, a transient tool or \`gh\` error): neither changes the branch, the PR or the task note, so running it again is safe.
- A write your steps call for (a commit, a push, a \`gh pr\` command that writes, a write to the task note) that was cut off that way may already have taken effect. Check with a read first (the branch's log, \`gh pr view\`, the task note itself), and run it again only when that read shows it did not take effect.
- A test run cut off that way is no run. Run it again once, with a longer timeout (up to 600000 ms), or, when it already had 600000 ms, in the background with a long timeout (up to 7200000 ms), waited on inside your turn until it prints its result (the harness ends a background run when you return): the run that prints its result is the one run your test instructions count, so this rerun keeps every rule on how many times you run tests. If that run is cut off too, take it as a red that names no failing test.
- A test run that printed its result gave a verdict, a failure that names a timeout or a hang included: run it again only as your test instructions allow.
- A verifier run through the verify slot follows the Verify slot text in this prompt instead: its wait has its own rule.`

// What the routine PR steps are not (PR_STEPS_*). G-irrev: "Keep your own confirmation step for risky or irreversible
// actions." GATED_INPUTS_CHECK stops before an irreversible action and is left as it is (the integrator and P23_1 pin
// it), so this defines the word for the code-writers: the task's own push and PR are carved out, and a merge into the
// default branch stays in (the lead is its only merger, ADR 0030). No "open": the reviser renders it too.
const NOT_IRREVERSIBLE = `None of these is an irreversible action under the Gated inputs rule below: that rule means an action no later commit on this branch can undo, such as a force-push, a merge into the default branch (the lead is its only merger), deleting a remote branch, a release, a deploy, or a write to a live external service other than this task's branch and PR.`

// The implementers' PR steps (implementer, approved-plan implementer), right after ROUTINE_STEPS. G-name, G-irrev.
const PR_STEPS_OPEN = `Also routine, whenever your steps call for them: a commit on your task branch, a plain push of it, opening the task PR with the title and body your steps name, and removing a scratch file you created by its literal path. ${NOT_IRREVERSIBLE}`

// The reviser's PR steps (seeded and unseeded), right after ROUTINE_STEPS: it updates the open PR and never opens one
// (its "do NOT open a new PR" stays), so this holds no "open"; the PR-body edit is the one TEST_DELTA_TASK and a
// step-back round ask of it. G-name, G-irrev.
const PR_STEPS_UPDATE = `Also routine, whenever your steps call for them: a commit on this branch, a plain push of it (the PR updates itself), an edit to this PR's body your steps ask for (the test delta's answer, a step-back's declared changes), and removing a scratch file you created by its literal path. ${NOT_IRREVERSIBLE}`

// The review judge reads the diff, never the summary (reviewJudgePrompt only), between its "Read `gh pr diff …` and the
// task brief." and its Decide line. G-summary: "A closing PR summary from Claude Fable 5.2 often left out small
// changes, so review the reported diff and the summary."
const REVIEW_READS_DIFF = `Judge every hunk of the diff itself: the PR body and the code-writer's summary are claims, not evidence, and a summary can leave small changes out, so a change the diff shows and the body does not mention is still one you judge.`

// Parse the plan's "### Gated inputs" section (any ##–#### level). Only TOP-LEVEL markdown list items
// ("- " / "* " / "+ " / "1. " / "1) ") count as declarations — prose, footnotes, and nested sub-bullets
// are commentary, never a gate (observed live 2026-09-01: a planner footnote after bullets restating
// approved gates was captured as a phantom gate and paused a fully signed-off task; ADR 0013). Indentation
// is counted in columns (col: a space adds 1, a tab advances to the next multiple of 4), so a tab
// sub-bullet is nested. A list item at column 0 is a declaration; at column 2 or more it is commentary.
// At column 1 (a sloppy one-space nest, ADR 0038: how a spend splits goes in sub-bullets under its gate)
// it is commentary only while `underGate` holds — the last column-0 declaration was a real gate — AND its
// text does not start with a gate kind (GATE_KIND); otherwise it is a declaration exactly as at column 0.
// Fail-closed: a None, prose, an empty item or a doubled heading never makes a column-1 item commentary,
// and a gate-labelled column-1 item is always a gate (Obsidian renders a one-space bullet as a sibling, so
// it looks like a gate to Lachy). A column-1 declaration never sets `underGate`. A blank line keeps it (a
// loose list). A non-list line at column 2 or more directly under a gate is a soft-wrap continuation and
// is joined back on, so a wrapped spend gate never loses its mandatory cap. "None" counts only when a line (or
// bullet) is EXACTLY "None" — an embellished "None yet, but …" is not a clean declaration. Returns
// null when the section is MISSING or carries no parseable declaration — no top-level list items and
// no exact "None" — so a gate written ONLY as prose can never silently pass: the caller fails closed
// to plan-blocked and a re-plan under the bullets-only prompt self-heals. Returns [] for an explicit
// "None", else the declared gate lines (markers stripped, wraps rejoined). A doubled heading — another
// Gated inputs heading inside the section, at any ##–#### level (chorus-rollout-2026-10-06: "## Gated inputs"
// then "### Gated inputs" / "None" read as no declaration and plan-blocked an approved plan) — is the
// same section, not its end: parsing carries on, so the None counts and no gate on either side drops.
// A top-level item is a gate only when its text starts with a gate kind (GATE_KIND: `spend:`, `credential:` or
// `irreversible:`), an allowlist (p59-2, ADR 0013's 2026-12-03 amendment; live 2026-11-28: a retry plan's feedback map,
// `- **Round 1**` to `- **Round 3**` after an exact None, paused p47-16 gate-pending with nothing to sign). A top-level
// item that names no kind is never a gate: beside an exact "None" it is commentary (dropped), otherwise the declaration
// is unparseable and parseGatedInputs returns null, so the approve path fails closed to plan-blocked (a re-plan), never
// gate-pending. The one exception: a kindless item that restates a line of the note's "## Approved gates" (`approved`,
// matched by normalizeGate) is that signed gate, so "restate approved gates verbatim" never loops a task.
// readGatedInputs is the one reader of the section; parseGatedInputs applies the rule to it, and the plan judge's
// pricing (gatePricingBlock) and bounce (gateBounceOf) read its kinded items alone (kindedGates), never approvals.
const GATED_HEADING = /^#{2,4}\s+gated inputs\b/i
// A list item's text that names a gate kind: at column 1 it is always a declaration (ADR 0038), and at the top level
// only a kinded item is a gate (p59-2). gated_inputs.py's names_kind is its Python reading (tests/gated-inputs.test.mjs).
const GATE_KIND = /^(?:spend|credential|irreversible)\s*:/i
// The one exception to "every top-level Gated inputs bullet starts with its kind" (p59-2), told to the planner, the plan
// reviser and the plan judge in this one shared clause so the three cannot drift. Static: it renders no
// task.approvedGates, so a signed-gate resume replays byte-identical prompts (approved-gates-resume.test.mjs).
const APPROVED_GATE_RESTATED = 'except a bullet that restates, verbatim and without its "(approved …)" annotation, a line of the task note\'s "## Approved gates"'
// A line's leading whitespace in columns: a space adds 1, a tab advances to the next multiple of 4.
function col(raw) {
  let c = 0
  for (const ch of raw) {
    if (ch === ' ') c += 1
    else if (ch === '\t') c += 4 - (c % 4)
    else break
  }
  return c
}
// The section as read: null when it is missing, else { items: [{ text, kind }], none } in document order, each item's
// text its marker stripped and its soft-wraps rejoined, kind whether that text starts with a gate kind (GATE_KIND), and
// none whether an exact "None" stands anywhere in it. The column, soft-wrap, doubled-heading and underGate rules above
// are this reader's: underGate is set by any non-empty column-0 item, kinded or not, so a one-space item under a
// kindless column-0 item is still its sub-bullet.
function readGatedInputs(planText) {
  const lines = (planText || '').split('\n')
  const start = lines.findIndex((l) => GATED_HEADING.test(l.trim()))
  if (start === -1) return null
  const items = []
  let sawNone = false
  let open = false // the previous consumed line was a gate (or its wrap) — continuation may attach
  let underGate = false // the last column-0 declaration was a real gate — a column-1 unlabelled item is its commentary
  for (let i = start + 1; i < lines.length; i++) {
    const raw = lines[i]
    const line = raw.trim()
    if (GATED_HEADING.test(line)) { open = false; underGate = false; continue } // a doubled heading — same section
    if (/^#{1,6}\s/.test(line)) break // next heading ends the section
    if (!line) { open = false; continue } // a blank line ends any soft-wrap; underGate stays (a loose list)
    const c = col(raw)
    const m = line.match(/^(?:[-*+]|\d+[.)])\s+(.*)$/)
    const nested = m && (c >= 2 || (c === 1 && underGate && !GATE_KIND.test(m[1].trim())))
    if (m && !nested) { // top-level list item — a declaration (or an explicit None)
      const bare = m[1].trim()
      if (/^none\.?$/i.test(bare)) { sawNone = true; open = false; if (c === 0) underGate = false; continue }
      if (bare) { items.push({ text: bare, kind: GATE_KIND.test(bare) }); open = true } else open = false
      if (c === 0) underGate = !!bare // a column-1 declaration never sets (or clears) it
      continue
    }
    if (!m && c >= 2 && open) { items[items.length - 1].text += ' ' + line; continue } // soft-wrap — keep the cap
    // everything else — prose, footnotes, nested sub-bullets — is commentary, never a gate
    if (/^none\.?$/i.test(line)) sawNone = true
    if (!m && c === 0) underGate = false // column-0 prose (or a bare None) ends "under a gate"
    open = false
  }
  return { items, none: sawNone }
}

// The read section under the kind rule (p59-2), with `approved` (task.approvedGates, or nothing): { declared, stray,
// dropped }. declared is null when the section is missing, holds no item and no exact None (today's rule), or holds a
// top-level item that names no kind and no approval signs while no exact None stands (stray: those items' text); else
// the kinded items plus each kindless item an approval signs, in order, and dropped the kindless items an exact None
// makes commentary (no approval counted among them).
function gatedOf(read, approved) {
  if (read === null) return { declared: null, stray: [], dropped: [] }
  if (!read.items.length && !read.none) return { declared: null, stray: [], dropped: [] } // no items, no exact None
  const signed = new Set((approved || []).map(normalizeGate))
  const isSigned = (i) => signed.has(normalizeGate(i.text))
  const kindless = read.items.filter((i) => !i.kind && !isSigned(i)).map((i) => i.text)
  if (kindless.length && !read.none) return { declared: null, stray: kindless, dropped: [] }
  return { declared: read.items.filter((i) => i.kind || isSigned(i)).map((i) => i.text), stray: [], dropped: kindless }
}

// The declared gates (null fails closed upstream to plan-blocked, same as a missing section), else [] for an explicit
// "None" (its kindless neighbours commentary) or the declared gate lines (markers stripped, wraps rejoined): exactly
// the reading settle (planLoop) applies, gatedOf over readGatedInputs, whose stray and dropped items settle also needs
// for its diagnosis and its log line. The one-call form the parser tests read (prompt-invariants, gated-inputs).
function parseGatedInputs(planText, approved) {
  return gatedOf(readGatedInputs(planText), approved).declared
}

// The section's kinded items alone, in order ([] when it is missing): what the plan judge prices and a bounce names. It
// reads no approval, so a signed-gate resume replays the pricing fragment and the bounce identically.
function kindedGates(planText) {
  const read = readGatedInputs(planText)
  return read ? read.items.filter((i) => i.kind).map((i) => i.text) : []
}

// The plan-blocked diagnosis for top-level bullets that name no gate kind with no exact None beside them (p59-2): every
// remedy, then the bullets, one line each, cut at 120 characters, the first 5, then `(+N more)`.
function strayGateDiagnosis(stray) {
  const shown = stray.slice(0, 5).map((s) => '- ' + cutEcho(flattenLine(s), 120))
  if (stray.length > 5) shown.push(`(+${stray.length - 5} more)`)
  return 'plan was approved with a top-level "### Gated inputs" bullet that names no gate kind, and no exact "None" stands — a gate starts "spend:", "credential:" or "irreversible:" (a line of the note\'s "## Approved gates" restated verbatim is the one exception); how a spend splits is nested two or more spaces under its gate, never a bullet of its own; a plan with no gate says exactly "None"; and a feedback map or any other list goes directly under the "Planned on:" line, never under "### Gated inputs" (fail-closed, ADR 0008, ADR 0013) — re-plan. The bullets:\n'
    + shown.join('\n')
}

// A gate matches an approval on normalized text (whitespace-collapsed, case-insensitive, any
// "(approved …)" annotation stripped). Deliberately EXACT beyond that: a changed cap is a NEW gate.
function normalizeGate(s) {
  return String(s || '')
    .replace(/^[-*]\s+/, '')
    .replace(/\s*\(approved [^)]*\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function unapprovedGates(declared, approved) {
  const ok = new Set((approved || []).map(normalizeGate))
  return (declared || []).filter((g) => !ok.has(normalizeGate(g)))
}

function gateDiagnosis(gates) {
  return 'gated inputs await human sign-off (a declared gate always pauses — ADR 0008):\n'
    + gates.map((g) => '- ' + g).join('\n')
}

// ---- A Cap is a promise (ADR 0038): the plan judge prices each spend gate ----
// A spend gate is ONE line, `spend: <what> — cap N USD`, whose Cap holds the whole spend; how it splits goes in
// sub-bullets under it (parseGatedInputs reads them as commentary). While the lead passes args.gatePricer (only
// with the task's standing approval on, execute § 4), the plan judge's prompt lists each top-level spend gate the
// engine parsed, each with a ready `exposure -` command (gatePricingBlock), and its schema gains gateBounce
// (PLAN_JUDGE_PRICED). The judge runs the pricer because this sandbox has only agent() and log(): no process.
// A `changes` whose every bullet is about spend gates the pricer could not price (`"usd": null`) names them in
// gateBounce, whatever each gate's cap count (p56-7: a gate naming no amount goes back to its planner once to restate
// it with one; the reworded fragment and schema are a deliberate resume-cache break for calls that pass a gatePricer,
// a resume re-passing its run's own scriptPath, ADR 0043); a gate that prices but whose sub-bullets break its Cap is
// an ordinary, climbing `changes`. gateBounceOf validates the claim against the parse, and planLoop sends such a plan
// back once with no climb, then takes the approve path, so the gates reach Lachy as gate-pending (with bounceNote),
// never plan-blocked. The engine cannot see the pricer's output, so it trusts the judge's usd-null claim; reconcile
// persists bounceNote under `## Gate bounce (awaiting sign-off)`, and while that section stands
// `approve-gates --standing` signs nothing on the note (each gate an ASK), so a gate the judge flagged never reaches
// the standing approval's signature.

// The parsed gates whose kind (the text before the first `:`, trimmed, lowercased) is `spend`.
function spendGates(declared) {
  return (declared || []).filter((g) => {
    const i = String(g).indexOf(':')
    return i > 0 && g.slice(0, i).trim().toLowerCase() === 'spend'
  })
}

// args.gatePricer when usable, else '': a string that is an absolute path ending /gated_inputs.py, with no `'`,
// backslash or control character (it is rendered single-quoted into a shell command).
function pricerOf(a) {
  const p = a && a.gatePricer
  if (typeof p !== 'string' || !p.startsWith('/') || !p.endsWith('/gated_inputs.py')) return ''
  return /['\\\u0000-\u001f\u007f]/.test(p) ? '' : p
}

// args.touched when usable, else '' (p31-1, estate ADR 0009 d1): the rollout's `touched:` pattern, one changed
// module's test files with `{module}` in it. A path or glob, never a command: 1 to 200 characters, `{module}` among
// them, every one from the allowlist below, so no whitespace, quote, `$`, `;`, `|`, `&`, backslash, backtick or
// control character; and never a leading `-`, so never a test-runner option (`--deselect={module}`, which would
// hide failures, or `-k{module}`). It renders in a code span (touchedTests) and never forms a git span.
const TOUCHED_PATTERN = /^(?!-)[\w./*?{}\[\]@+,=:~-]+$/
function touchedOf(a) {
  const t = a && a.touched
  if (typeof t !== 'string' || t.length < 1 || t.length > 200 || !t.includes('{module}')) return ''
  return TOUCHED_PATTERN.test(t) ? t : ''
}

// The plan judge's pricing fragment, rendered into planJudgePrompt right after its Gated inputs bullet: '' without a
// usable pricer or with no parsed spend gate (so the prompt is byte-identical), else this text with its own leading
// "\n\n". The gates are the engine's parse of the plan text (its kinded items, kindedGates: the same set and order as
// before p59-2 for every plan), never task.approvedGates; each goes on stdin through a quoted heredoc, where `$` and
// backticks stay literal (a gate starts with its kind, so it is never `EOF`).
// p46-5 (G-scope): "never as a shell argument" says why (what the shell would expand).
function gatePricingBlock(a, planText) {
  const pricer = pricerOf(a)
  if (!pricer) return ''
  const gates = spendGates(kindedGates(planText))
  if (!gates.length) return ''
  const blocks = gates.map((g) => "```bash\npython3 -I '" + pricer + "' exposure - <<'EOF'\n" + g + '\nEOF\n```').join('\n')
  return `

Spend gate pricing (ADR 0038; the standing approval is on for this task): a spend gate is ONE line,
\`spend: <what> — cap N USD\` (optionally \`total\`, a month, or \`per Login per month across K Logins\`), whose
Cap holds the whole spend; how it splits goes in sub-bullets nested under it. The engine parsed these
top-level spend gates from the plan's "### Gated inputs" (soft-wraps joined, list markers stripped). Price
each EXACTLY as shown, the gate on stdin, never as a shell argument (a gate line can hold a \`$\`, a quote or a backtick the shell would expand):
${blocks}
It prints one JSON line {"usd": "<amount>" | null, "why": "<reason>"}. Skip a gate the task note's
"## Approved gates" section already holds (its "(approved …)" annotation stripped, whitespace and case
aside): it is signed. Any other gate needs "changes" when its "usd" is null (quote its "why" verbatim and
ask for one Cap that holds the whole spend), or when its sub-bullets name spend its Cap does not hold (a
per-call limit × a count above it, a USD amount not folded in, a recurring or per-unit qualifier, a
widening word such as soft, plus tax or fees, or more). gateBounce is ONLY for gates whose "usd" printed
null: when such gates are your ONLY reason for "changes", list each in gateBounce exactly as shown above;
the engine sends the plan back once without a climb, and a gate still unpriced after that goes to Lachy
for sign-off, never to the standing approval. Never list a gate whose "usd" is an amount: a gate that
prices but whose sub-bullets name spend its Cap does not hold is an ordinary "changes" (its planner
raises the Cap or trims the split), never a bounce. List a gate whose "usd" is null whatever its own
line holds: no amount at all (\`spend: some API\`, \`cap TBD\`), one cap the pricer cannot read, or a
split it cannot sum. With pricing on, the automatic "changes" above for a spend gate without a cap is
this bounce, so its planner restates the gate once with an amount and only a gate still unpriced asks
Lachy. Never return "changes" over a gate whose "usd" is an amount for its format alone: a split of two
or more caps prices at their sum (\`cap 10 USD; cap 5 USD\` prints 15), the amount the standing approval
signs, so sending it back only adds a round. The pricer prices a cap in another currency at its ceiling
rate (\`cap 30 AUD\` prints an amount); one it still cannot read, such as \`cap 30 AUD per run\`, which
it reports as "no cap clause", may be listed. Leave gateBounce empty
otherwise.`
}

// The validated gates-only bounce of a plan judge's verdict, or null (an ordinary `changes`): null without a usable
// pricer, on any verdict but `changes`, when gateBounce (non-strings and blanks dropped) is empty, or when it names a
// gate that is not among the plan's parsed spend gates (normalizeGate). A null-priced gate bounces whatever its cap
// count: none (a gate naming no amount), one the pricer cannot read, or a split it cannot sum (p56-7, ADR 0034's
// 2026-11-29 amendment; before it a cap-count backstop kept a gate without exactly one cap on ADR 0008's climbing
// `changes`). Whether the pricer printed `"usd": null` for each is still the judge's claim (the fragment allows
// nothing else): the engine cannot run it, so a priced gate the judge wrongly lists still bounces here, an over-ask,
// never a signature: reconcile's `## Gate bounce (awaiting sign-off)` keeps it from the standing approval. Returns the
// plan's own lines for the named gates, deduped, in the judge's order. It reads only args, the cached verdict and the
// cached plan's parse, never task.approvedGates, so a signed-gate resume replays it identically.
function gateBounceOf(a, verdict, declared) {
  if (!pricerOf(a) || !verdict || verdict.verdict !== 'changes') return null
  const named = (Array.isArray(verdict.gateBounce) ? verdict.gateBounce : []).filter((g) => typeof g === 'string' && g.trim())
  if (!named.length) return null
  const own = new Map(spendGates(declared).map((g) => [normalizeGate(g), g]))
  const lines = []
  for (const g of named) {
    const line = own.get(normalizeGate(g))
    if (line === undefined) return null
    if (!lines.includes(line)) lines.push(line)
  }
  return lines
}

// The paragraph a bounce override adds to the gate-pending row's blockerDiagnosis, after gateDiagnosis: it starts
// BOUNCE_MARK (reconcile-rollout.py's GATE_BOUNCE_MARK finds it there and writes it, to the end, under `## Gate bounce
// (awaiting sign-off)`), then names the flagged gates and that round's feedback, one line per bullet.
const BOUNCE_MARK = 'bounced by the plan judge (ADR 0038):'
function bounceNote(round, verdict, already, gates) {
  const feedback = (Array.isArray(verdict && verdict.feedback) ? verdict.feedback : []).filter((f) => typeof f === 'string')
  return '\n\n' + BOUNCE_MARK + ' it still read these gates as unpriceable ' +
    (already ? 'after one bounce' : 'on the last plan round') + ', so they go to sign-off as written, never to the standing approval:\n' +
    gates.map((g) => '  - ' + flattenLine(g)).join('\n') + '\nits round-' + round + ' feedback:\n' +
    feedback.map((f) => '  - ' + flattenLine(f)).join('\n')
}

// The signed-gate continuation (p12-14, execute § 3.7). After `approve-gates`, the lead resumes the
// gate-pending call with resumeFromRunId and task.approvedGates added, so every agent() up to the stop
// replays from cache, up to the first dispatch that died; a plan that had passed rides in as task.planSeed
// (p65-2, seededPlan) — the stopped implementer or reviser included, with its cached
// { blocked: true, gatedInputs: [G] }. Every G is now approved, so that block is neither a gate stop nor
// hardness (a gate stop never climbs, §3.7): the stopped prompt is re-dispatched, on the same rung (its
// model and effort), schema and phase, with this STATIC block appended. It carries no gate text, so
// approvedGates still never reaches a prompt (pinned by approved-gates-resume.test.mjs). The same continuation answers a
// fresh run whose agent stops for gates the note already approved (ADR 0008's agent-fixable slip).
// Bounded per site by the gates already continued past there, not by a count: an agent can find gates one
// after another (A stops for G; G signed; B's continuation stops for G2; G2 signed; C replays both stops
// from cache), so a signed stop that names a gate not yet passed at this site gets one more continuation —
// at most one per distinct approved gate. A signed stop that repeats only gates already passed takes the
// old path: it is the stage's evidence of hardness, so it climbs (a no-op on the top rung) and retries once.
const SIGNED_GATES_RESUME = `RESUMED AFTER SIGN-OFF (ADR 0008): an earlier dispatch of this same prompt stopped before a gated
action. A human has since signed those gates off: re-read the task note's "## Approved gates" section, then
do the work. Each approved cap is a ceiling, never a target. A gate that section does not cover still stops
you, exactly as the gated-inputs rule above says.`

// A stop for gated inputs every one of which the note has since approved.
function signedStop(task, r) {
  return !!r && !r.__dead && !!r.blocked && Array.isArray(r.gatedInputs) && r.gatedInputs.length > 0 &&
    unapprovedGates(r.gatedInputs, task.approvedGates).length === 0
}

// r unchanged, unless it is a signedStop: then continuations past the sign-off while each stop names a gate
// not yet passed at this site (see above). The n-th is labelled `<label> signed` (n = 1) or
// `<label> signed <n>`; each carries the same bytes, the stopped prompt plus SIGNED_GATES_RESUME. st (the
// rung state) records each continuation in the row's `ran`.
async function pastSignedGates(task, r, prompt, opts, st) {
  const passed = new Set()
  for (let n = 1; signedStop(task, r) && r.gatedInputs.some((g) => !passed.has(normalizeGate(g))); n++) {
    for (const g of r.gatedInputs) passed.add(normalizeGate(g))
    log(`${opts.label}: stopped for gates already signed off — continuation ${n} past the sign-off (ADR 0008)`)
    r = await runAgent(prompt + '\n\n' + SIGNED_GATES_RESUME, { ...opts, label: opts.label + (n === 1 ? ' signed' : ` signed ${n}`) }, st)
  }
  return r
}

// Known-baseline-failures manifest (item 2). When the rollout declares tests that already fail on a clean
// `main` for environmental reasons, every agent gets this so N agents don't each independently re-diagnose
// the same reds. Returns "" when empty so the surrounding prompt is BYTE-IDENTICAL to pre-item-2 behaviour
// (the resume-cache invariant) — the non-empty string carries its OWN leading "\n\n", so callers
// interpolate it bare (`${BUG_PREFLIGHTS}${baselineManifest(a)}`) with no surrounding whitespace.
// integration (p31-1): only integratorPrompt passes true, and gets the pre-p31-1 text byte for byte (Integration
// runs the full verifier, a Checkpoint). Every task call runs touched tests between its Checkpoints, so its text
// rules out skipping the reds from any run, touched or full, and never tells it to keep running the full verifier.
function baselineManifest(a, integration) {
  const reds = a.knownBaselineFailures
  if (!reds || !reds.length) return ''
  const tail = integration
    ? `Do NOT try to fix them, do NOT flag them as findings, and do NOT \`--deselect\`/skip them (that would hide a
real regression). Keep running the full verifier; only a NEW failure — or a baseline test failing in a way
that does not match its listed reason — is yours to act on.`
    : `Do NOT try to fix them, do NOT flag them as findings, and do NOT \`--deselect\`/skip them
from any run, touched or full (that would hide a real regression). Only a NEW failure — or a baseline test
failing in a way that does not match its listed reason — is yours to act on.`
  return `

This repo has KNOWN BASELINE FAILURES — tests that already fail on a clean \`main\` for pre-existing,
environmental reasons. They are NOT in your scope:
${reds.map((b) => '- ' + b).join('\n')}
${tail}`
}

// Per-task human/release gate override (per-task-override-channel). Some task notes carry a prose gate
// ("don't action until a release ships", "hold for sign-off"); without a structured override an agent may
// refuse mid-dispatch. When the skill resolves ignore_gate for a task, the engine tells the agent that gate
// is deliberately overridden for THIS run. Empty when unset ⇒ prompts render BYTE-IDENTICAL to pre-feature
// behaviour (resume-cache invariant); the non-empty string carries its OWN leading "\n\n" so callers
// interpolate it bare (`…${baselineManifest(a)}${gateOverride(task)}`).
function gateOverride(task) {
  if (!task.ignoreGate) return ''
  return `

OPERATOR OVERRIDE: this task note may carry a human/release gate (e.g. "do not action until a release ships",
"hold for sign-off"). For THIS run that gate is EXPLICITLY OVERRIDDEN by the operator — do not refuse or pause
on account of it; proceed with the task as specified.`
}

// The Ralph loop of the task calls (p31-1, estate ADR 0009 d1): each try runs the touched tests, and the verifier
// runs once, when they pass, as the last check before the PR (the implementer's Checkpoint). A verifier red adds the
// test files it failed in to the touched tests, so the next try re-runs them before the verifier runs again: the one
// more round d1 accepts. touched is touchedOf(a) ('' or absent: no pin clause). Step d keeps its note-write sentence
// verbatim, because coldEntryBlock overrides it. It never renders `EXACTLY ONCE` (the one-shot's marker).
// baseline (item 2): array of "test_id — reason" lines, or empty/undefined; its green criterion covers every run.
function ralphLoop(verifier, maxIterations, baseline, slot, touched) {
  const lines = `- Touched tests: ${touchedTests(touched, DIFF_FILES)}
- Verifier: ${slotted(verifier, slot)}${slotNote(slot)}
- Max iterations: ${maxIterations}`
  if (baseline && baseline.length) {
    return `
Verification loop (Ralph-style):
${lines}
- KNOWN BASELINE FAILURES (pre-existing, environmental — NOT yours; do NOT \`--deselect\`/skip them
  from any run, touched or full — that hides real regressions):
${baseline.map((b) => '  - ' + b).join('\n')}
- GREEN CRITERION (baseline-aware), for every run below, touched or full: a run is green when EVERY failing
  test is in the known-baseline set above (fewer is fine — a baseline red going green is GOOD, never a
  failure; a baseline entry absent from this run is simply ignored).
- For i = 1 .. ${maxIterations}:
  a. Run the touched tests, never the verifier here.
  b. When they are green, run the verifier ONCE, as your last check before you open or update the PR (a
     Checkpoint, estate ADR 0009 d1). If it is green, stop the loop: the work is verified.
  c. On a REAL failure of either — a test OUTSIDE the baseline set fails, OR a baseline test fails in a way
     that does NOT match its listed reason (when unsure whether it matches, treat it as a NEW failure:
     fail-closed): when the verifier failed, first add the test files it failed in to your touched tests.
     Then read the output, diagnose the ROOT cause (not the surface symptom), apply a targeted fix, and
     commit it on the branch (so history records each attempt).
  d. If i == ${maxIterations} and a REAL (non-baseline) failure still remains in the touched tests or the verifier:
     do NOT open/update a PR. Return a result with blocked=true, verified=false, and a one-paragraph
     blockerDiagnosis of what you tried and why it did not converge. Also append that diagnosis to the task note under a "## Blocker diagnosis" heading.`.trim()
  }
  return `
Verification loop (Ralph-style):
${lines}
- For i = 1 .. ${maxIterations}:
  a. Run the touched tests, never the verifier here.
  b. When they pass, run the verifier ONCE, as your last check before you open or update the PR (a
     Checkpoint, estate ADR 0009 d1). If it passes (exit 0), stop the loop: the work is verified.
  c. On a failure of either: when the verifier failed, first add the test files it failed in to your
     touched tests. Then read the output, diagnose the ROOT cause (not the surface symptom), apply a
     targeted fix, and commit it on the branch (so history records each attempt).
  d. If i == ${maxIterations} and the touched tests or the verifier still fail: do NOT open/update a PR. Return a
     result with blocked=true, verified=false, and a one-paragraph blockerDiagnosis of what you tried and why
     it did not converge. Also append that diagnosis to the task note under a "## Blocker diagnosis" heading.`.trim()
}

// Integration's loop (p31-1): the pre-p31-1 ralphLoop, verbatim, the verifier on every try. Its only caller is
// integrationVerify: Integration runs the full suite before the merge, a Checkpoint, so its prompts never change.
// baseline (item 2): array of "test_id — reason" lines, or empty/undefined. When empty the returned text is
// BYTE-IDENTICAL to the pre-item-2 template (resume-cache invariant — do NOT edit the empty branch below).
function fullSuiteLoop(verifier, maxIterations, baseline, slot) {
  if (baseline && baseline.length) {
    return `
Verification loop (Ralph-style):
- Verifier: ${slotted(verifier, slot)}${slotNote(slot)}
- Max iterations: ${maxIterations}
- KNOWN BASELINE FAILURES (pre-existing, environmental — NOT yours; keep running the full verifier, do NOT
  \`--deselect\`/skip them — that hides real regressions):
${baseline.map((b) => '  - ' + b).join('\n')}
- For i = 1 .. ${maxIterations}:
  a. Run the verifier.
  b. GREEN CRITERION (baseline-aware): the work is verified when EVERY failing test is in the known-baseline
     set above (fewer is fine — a baseline red going green is GOOD, never a failure; a baseline entry absent
     from this run is simply ignored). Treat that state as "pass" and stop the loop.
  c. On a REAL failure — a test OUTSIDE the baseline set fails, OR a baseline test fails in a way that does
     NOT match its listed reason (when unsure whether it matches, treat it as a NEW failure: fail-closed) —
     read the output, diagnose the ROOT cause (not the surface symptom), apply a targeted fix, and commit it
     on the branch (so history records each attempt).
  d. If i == ${maxIterations} and a REAL (non-baseline) failure still remains: do NOT open/update a PR.
     Return a result with blocked=true, verified=false, and a one-paragraph blockerDiagnosis of what you
     tried and why it did not converge. Also append that diagnosis to the task note under a "## Blocker diagnosis" heading.`.trim()
  }
  return `
Verification loop (Ralph-style):
- Verifier: ${slotted(verifier, slot)}${slotNote(slot)}
- Max iterations: ${maxIterations}
- For i = 1 .. ${maxIterations}:
  a. Run the verifier.
  b. If it passes (exit 0): stop the loop, the work is verified.
  c. On failure: read the output, diagnose the ROOT cause (not the surface symptom),
     apply a targeted fix, and commit it on the branch (so history records each attempt).
  d. If i == ${maxIterations} and it still fails: do NOT open/update a PR. Return a result with
     blocked=true, verified=false, and a one-paragraph blockerDiagnosis of what you tried and why
     it did not converge. Also append that diagnosis to the task note under a "## Blocker diagnosis" heading.`.trim()
}

// A first pass below the top rung does NOT iterate — one try, then either green or a hand-over one rung up.
// Iteration is evidence of hardness, and iteration runs on the rung above (see The ladder below). The try is the
// touched tests once, then the verifier once (the implementer's Checkpoint) only when they are green (p31-1,
// estate ADR 0009 d1), so a touched red escalates without spending a full suite. baseline: same "test_id —
// reason" array as ralphLoop; the green criterion stays baseline-aware for both runs. touched: as ralphLoop's.
function oneShotVerify(verifier, baseline, slot, touched) {
  const green = baseline && baseline.length ? `
- KNOWN BASELINE FAILURES (pre-existing, environmental — NOT yours; do NOT \`--deselect\`/skip them
  from any run, touched or full — that hides real regressions):
${baseline.map((b) => '  - ' + b).join('\n')}
- GREEN CRITERION (baseline-aware), for each run, touched or full: a run is green when EVERY failing test is
  in the known-baseline set above (fewer is fine — a baseline red going green is GOOD, never a failure; a
  baseline entry absent from this run is simply ignored).` : `
- GREEN CRITERION, for each run: it exits 0.`
  return `
Verification (ONE-SHOT first pass — you do NOT iterate):
- Touched tests: ${touchedTests(touched, DIFF_FILES)}
- Verifier: ${slotted(verifier, slot)}${slotNote(slot)}
- Run the touched tests EXACTLY ONCE. If they are green, run the verifier EXACTLY ONCE (a Checkpoint,
  estate ADR 0009 d1); if they are red, do NOT run the verifier.${green}
- If both are green: the work is verified — proceed.
- If either is red (any failure outside the green criterion): do NOT attempt a fix, do NOT run either again,
  and do NOT open/update a PR. Commit your work so far on the branch (so the next rung inherits it),
  append a one-paragraph diagnosis of the failure to the task note under a "## Blocker diagnosis"
  heading, and return escalate=true, verified=false, blocked=false with the same diagnosis in
  blockerDiagnosis. The next rung up (a stronger model or more effort) picks up your worktree and
  iterates from there.`.trim()
}

// Rung-selected verification block for code-writing prompts (ADR 0029 decision 3): the implement stage's
// first pass BELOW the top rung gets the one-shot (hand over one rung up on the first red); the retry after
// the stage's climb, and every pass on the top rung, get the full Ralph loop — on the top there is no rung
// to hand to. A builder on its own model (fixedPass, ADR 0079 decision 4) has no stronger pass to hand to either,
// so it gets the full loop on every rung. touched: touchedOf(a), passed through to either.
function verifyBlock(st, verifier, maxIterations, baseline, slot, touched) {
  return !onTop(st) && !climbOf(st, 'implement') && !fixedPass(st, 'builder')
    ? oneShotVerify(verifier, baseline, slot, touched)
    : ralphLoop(verifier, maxIterations, baseline, slot, touched)
}

// The Flake check (ADR 0050, p29-9): every verifier run in a rollout, an agent's included. A red that names only tests
// outside the task's diff re-runs those tests by name first (any red again is real), then the same verifier line once
// more on the same tree: green there is verified, each first-run failure a Flake the agent returns in `flakes` and
// never fixes. A red that names no test, or one that cannot be placed in a test file, or one in the diff, is real at
// once. `diff` names what the diff is for the role: DIFF_FILES for the code-writing task calls (FLAKE_CHECK_TASK),
// the merge step's `task file:` lines plus the integrator's own commits for Integration (FLAKE_CHECK_INTEGRATION).
// Static text appended right after each code-writing prompt's verification block (implementer, approved-plan
// implementer, reviser) and after integrationVerify in the integrator, never inside a loop renderer, so ralphLoop,
// oneShotVerify, fullSuiteLoop, verifyBlock and integrationVerify keep their own bytes. It names the verifier line
// without rendering it, never says `run the verifier`, `EXACTLY ONCE` or `ONE-SHOT`, and its one git span is scrubbed.
// A deliberate resume-cache break, like p31-1's: every code-writing prompt and both result schemas change.
function flakeCheck(diff) {
  return `Flake check (ADR 0050), before any verifier red above counts as red, the one-shot's included:
- Read the failing tests' names from the verifier's output, outside the known-baseline set when one is listed.
- The red is real at once, with no re-run, when it names no failing test (a timeout, or a lint, typecheck or build
  step), when a failing test cannot be placed in a test file, or when a failing test's file is among ${diff}.
- Otherwise re-run only those named tests, alone, with the repo's own test runner, on the same tree: no commit or
  edit in between, and no verify slot. If any of them fails again, the red is real.
- If they all pass, run the same verifier line above once more on the same tree. Red: the red is real. Green: the
  work is verified, and each test that failed the first run is a Flake: return each in \`flakes\` as { test, sha },
  the sha from \`${GIT_ENV_SCRUB} git rev-parse HEAD\`.
- These re-runs belong to the try that went red: they never count as an iteration or as a second one-shot try.
- Never fix a Flake inside this task: the lead logs it and files it for its repo.`
}
const FLAKE_CHECK_TASK = flakeCheck(DIFF_FILES)
const FLAKE_CHECK_INTEGRATION = flakeCheck("the merge step's `task file:` lines, plus every file your resolution and fix commits change")

// ---- The Security check (execute § 3 `security_checks`, the rollout's hand-set opt-in) ----
// args.securityCheck is { script }: this entry's verify-timeout `securityCheck`, the absolute path of security-check.py.
// Set, the three code-writing builders carry securityCheckBlock right after FLAKE_CHECK_TASK, so they run the scan once
// the verifier is green and before any PR or push, and return IMPL_RESULT_SECURED; the review judge carries
// securityReviewBlock after reviewTests, with the agent's copy of the brief and its own run of the same scan. A red the
// agent can fix fails the try like a verifier red; a red no commit can clear is the scan's question for Lachy
// (needsHuman), and his answer clears it only as a `security-accept` token the scan reads from the task note's
// `## Repair input`. Integration scans too (p39-8): the integrator carries integrationSecurityBlock right after
// INTEGRATION_PREFLIGHTS (`scan --anchor <anchor>`, its own commits and every merge's resolution since the anchor, before
// its push) and returns INTEGRATE_RESULT_SECURED; the Integration judge carries integrationSecurityReviewBlock (its own
// `--history-only` run) and returns INTEGRATION_REVIEW_SECURED. There (p39-17) an advisory with a fixed release on a
// dependency Integration's own resolution or fix commits add or change is the integrator's bump (`action` fix); every
// other finding is Lachy's question (`action` human), which rides the row's needsHuman. Absent ⇒ '' and IMPL_RESULT
// (INTEGRATE_RESULT, INTEGRATION_REVIEW), so every prompt and schema is byte-identical; set ⇒ a deliberate resume-cache
// break for the implement, revise and Integration calls.

// args.securityCheck: '' when absent (or null) or usable, else why not. Exactly { script }: the absolute, single-line path
// of security-check.py, never under a bare /skills/ (an unexported plugin root). A bad value is a lead bug, refused before
// any dispatch (argsRefused).
function securityCheckArgsError(v) {
  if (v === undefined || v === null) return ''
  if (typeof v !== 'object' || Array.isArray(v)) return `must be one object { script }, got ${refusedEcho(v)}`
  const keys = Object.keys(v)
  if (keys.length !== 1 || keys[0] !== 'script') return `must hold exactly script, got keys ${refusedEcho(keys)}`
  if (typeof v.script === 'string' && v.script.startsWith('/skills/')) return `script ${refusedEcho(v.script)} sits under a bare /skills/: CLAUDE_PLUGIN_ROOT was empty (re-run by plugin-root.md rule 4)`
  if (typeof v.script !== 'string' || !v.script.startsWith('/') || /[\r\n]/.test(v.script) || v.script.split('/').pop() !== 'security-check.py') {
    return `script must be the absolute, single-line path of security-check.py, got ${refusedEcho(v.script)}`
  }
  return ''
}

// The call's securityCheck, or null when it is off (absent, null, or a value the entry would refuse).
function securityOf(a) {
  return a && a.securityCheck && !securityCheckArgsError(a.securityCheck) ? a.securityCheck : null
}

// The code-writing agents' schema: IMPL_RESULT_SECURED while the Security check is on, else IMPL_RESULT.
function implSchema(a) {
  return securityOf(a) ? IMPL_RESULT_SECURED : IMPL_RESULT
}

// The scan the task's code-writing agents and the review judge run, identical for both: scrubbed, every value shq'd,
// the base named outright. Integration's integrator adds `--anchor <the anchor>` (its own commits and merge resolutions
// since it), and Integration's judge adds `--history-only` too (its read-only run, committed history only); the
// two-argument form is byte-identical.
function securityScanCmd(a, task, anchor, historyOnly) {
  return `${GIT_ENV_SCRUB} python3 ${shq(securityOf(a).script)} scan --tree ${shq(worktreeDir(a.repoPath, task.slug))} --base ${shq('origin/' + defaultBranch(a))} --accepts-from ${shq(task.taskPath)}` +
    (anchor ? ` --anchor ${shq(anchor)}` : '') + (anchor && historyOnly ? ' --history-only' : '')
}

// The security scan's question an Integration agent returned: askOf(r) when it names a `security-accept` token (every
// scan `why` names one), else ''. So an integrate row only ever carries the scan's question, never another needsHuman.
const SECURITY_ACCEPT_TOKEN = /security-accept (?:secret|config|advisory):[0-9a-f]{12}/
function securityAskOf(r) {
  const q = askOf(r)
  return SECURITY_ACCEPT_TOKEN.test(q) ? q : ''
}

// The code-writing agents' side, its own leading "\n" ('' when off), right after FLAKE_CHECK_TASK. It never renders a
// loop or one-shot marker, and every git span is scrubbed. p46-5: four of its "never" rules give their reason (G-scope),
// and a tracked file a test run, a verifier run or the env bootstrap rewrote is restored, never committed, so its
// "commit every change" never sweeps a stray into a commit before the Worktree safety preflight sees it.
function securityCheckBlock(a, task) {
  if (!securityOf(a)) return ''
  const wt = shq(worktreeDir(a.repoPath, task.slug))
  return `
Security check (execute § 3 \`security_checks\`, this rollout's opt-in): \`${securityScanCmd(a, task)}\`
- Run it only once the touched tests and the verifier are green, before you open or update the PR and before any push. The Flake check never applies to it: the scan reads committed history, so a re-run gives the same answer.
- It reads commits only, so commit every change before it runs, new files included: \`${GIT_ENV_SCRUB} git -C ${wt} add -A\`, then commit, never only \`commit -a\`, which leaves a new file untracked. Remove a new file that is not part of the change rather than commit it. Restore a tracked file a test run, a verifier run or the env bootstrap rewrote, rather than commit it (Worktree safety, below).
- Exit 0. Copy its \`brief\` lines, verbatim and in order, into \`newDependencies\` ([] when it printed none).
- Exit 1 with \`action\` fix uses up its try. For a secret: \`${GIT_ENV_SCRUB} git -C ${wt} reset --soft <rewriteFrom>\`, take the secret out and make one commit, and do not push it: push plainly (never a force-push) only once the next try's verifier and this scan are green. A force-push would rewrite history the PR and Integration read (ADR 0030). Build any test data that must look like a secret at run time. For an advisory: move to a version it reports fixed, or drop the dependency only when the task brief does not need it. Then the next try runs the touched tests, the verifier, its Flake check, then this scan again.
- On the last try, or in a one-shot: blocked=true and verified=false (escalate=true in a one-shot), with rule, file and commit named in blockerDiagnosis, never a value: the value is the secret, and blockerDiagnosis is written to the task note.
- If you judge a reported secret not a credential the task needs as written (test data, a hash, a public id), return blocked with needsHuman: "The secret scan reports <rule> in <file>, commit <sha7>, line <n>, which reads as not a credential: <reason>. Accept it (answer \`security-accept <its accept>\`), or say how the task should change it?", the accept copied from that entry's \`accept\`. Several such findings go in that one question, each named with its own accept, so one answer can settle them all.
- Exit 1 with \`action\` human: return blocked=true and verified=false, with its \`why\`, verbatim, as needsHuman. Push nothing more. An advisory with no fixed release is the scan's question, never a drop.
- Never create, edit or leave an uncommitted \`.gitleaks.toml\` or \`.gitleaksignore\` to clear a finding: that hides it from every later scan instead of fixing it. A change the task brief itself asks for is made and committed, and goes to Lachy through the scan's question.
- The command reads the task note's \`## Repair input\` itself: never write a \`## Repair input\` entry or a \`security-accept\` token yourself, anywhere.
- Exit 2 whose ERROR line says "commit them" (tracked changes or untracked files): commit every change, new files included, or remove a new file that is not part of the change, then run it again within the same try. A tracked file a test run, a verifier run or the env bootstrap rewrote is restored, never committed (Worktree safety, below). Any other exit 2 is blocked, with its ERROR line.
- Set verified=true only when the verifier is green AND this scan exited 0 on that head.`
}

// Integration's side (p39-8), the integrator's own scan, its own leading "\n\n" ('' when off): rendered right after
// INTEGRATION_PREFLIGHTS (their sibling-site fix can add a commit) and before Step 4's push. An `action` fix (only
// advisories with a fixed release, p39-17) is the integrator's bump, one fix commit, at most twice; an `action` human
// is Lachy's (Integration never rewrites a commit): the integrator pushes nothing and returns the scan's `why` as
// needsHuman, which integrationCheck carries to the row (securityAskOf). Every git span is scrubbed.
function integrationSecurityBlock(a, task, I) {
  if (!securityOf(a)) return ''
  const wt = worktreeDir(a.repoPath, task.slug)
  return `

Security check (execute § 3 \`security_checks\`, this rollout's opt-in): \`${securityScanCmd(a, task, I.headSha)}\`
- It reads Integration's own commits and every merge's resolution since the anchor ${I.headSha}. Run it after Step 3 (whether or not the verify was required) and after the preflights above, before Step 4's push. Its last run must be on the head you push: after any later commit (a preflight's sibling fix included), run Step 3's verifier and this scan again.
- Exit 0: securityClean=true.
- Exit 1 with \`action\` fix (only advisories with a fixed release, on dependencies your resolution or fix commits add or change): move each to a version it reports fixed in one fix commit, its lockfile too when the repo keeps one beside it (list it in fixCommits). Never drop a dependency the task or a landed PR needs. Then run Step 3's verifier and this scan again. A scan still \`action\` fix after your second such commit: push nothing, return blocked=true with blockKind "stop", securityClean=false and a blockerDiagnosis naming each advisory's id, package, version and fixed releases.
- Exit 1 with \`action\` human: every finding here is Lachy's: Integration never rewrites a commit. Push nothing. Return blocked=true with blockKind "stop" and securityClean=false, its \`why\`, verbatim, as needsHuman, and a blockerDiagnosis naming each secret's rule, file and commit, never a value, and each advisory's id and package.
- Exit 2 whose ERROR line says "tracked changes are uncommitted": a change that is part of your resolution or fix is committed as a fix commit (list it in fixCommits), then run Step 3's verifier and this scan again; a tracked file the verifier or the env bootstrap rewrote is restored with \`${GIT_ENV_SCRUB} git -C "${wt}" restore --staged --worktree -- <path>\`. Never \`commit -a\`, and never \`add -A\` a stray.
- Exit 2 whose ERROR line says "untracked files": a new file that is part of your resolution or fix is added by its path and committed as a fix commit (then Step 3's verifier and this scan again); a file the verifier or the bootstrap left (this call's, or the lead's verify before it) is removed by its literal path (the removal rule above), never committed. Then run this scan again.
- Any other exit 2, or a "commit them" you cannot settle that way: push nothing, and return blocked=true with blockKind "stop", securityClean=false and its ERROR line as blockerDiagnosis.
- Never create, edit or leave an uncommitted \`.gitleaks.toml\` or \`.gitleaksignore\`. The command reads the task note's \`## Repair input\` itself: never write a \`## Repair input\` entry or a \`security-accept\` token yourself, anywhere.`
}

// Integration's judge side (p39-8), its own leading "\n\n" ('' when off): rendered after Step 2's reads and the
// history, before Step 3. Its run is --history-only, so what a verifier left in the tree (P1's lead verify included)
// never stops it; its read rule is only that the tree's HEAD is the integrated head. It fails closed: a scan that
// could not run is unreadable, never an approve. An `action` fix (a fixable advisory the integrator left, p39-17) is a
// plain "changes" with no needsHuman, so integrate() reads it as a rejection and the revise bumps it.
function integrationSecurityReviewBlock(a, task, I, j) {
  if (!securityOf(a)) return ''
  const wt = worktreeDir(a.repoPath, task.slug)
  return `

Security check (execute § 3 \`security_checks\`, this rollout's opt-in): run \`${securityScanCmd(a, task, I.headSha, true)}\` yourself, only when \`${GIT_ENV_SCRUB} git -C "${wt}" rev-parse HEAD\` prints ${j.headSha}. It reads Integration's own commits and every merge's resolution since the anchor ${I.headSha}, from committed history only (\`--history-only\`), so what a verifier left in the tree never stops it. It is read-only.
- Exit 0: decide Step 3 as written.
- Exit 1 with \`action\` human: verdict "changes", with its \`why\`, verbatim, in needsHuman, and one bullet naming each secret's rule, file and commit, never a value.
- Exit 1 with \`action\` fix (only advisories with a fixed release): verdict "changes", no needsHuman, and one bullet per advisory: "move <ecosystem> <name> <version> to a fixed release (<fixed>): advisory <id>". The bullets are the revise's work order.
- Exit 2, or a HEAD that is not ${j.headSha}: verdict "changes", unreadable=true, and one bullet "cannot run the security scan: <its ERROR line, or the HEAD you read>". This overrides Step 3's unreadable=false. Never approve what the scan did not read.`
}

// The agent's newDependencies as the judge sees them: strings only, each on one line of at most DEP_LINE_MAX characters,
// at most DEPS_SHOWN lines, the rest counted in a final `(<n> more lines cut)`. DEPS_SHOWN holds the scan's whole brief
// in practice: its MAX_DEPS (200) dependency lines and 50 accepted, not-checked or not-read lines after them
// (prompt-invariants P6 pins it to MAX_DEPS + 50). A brief longer still, or a line cut with `…`, is not compared past
// the cut (securityReviewBlock says so), so no judge asks for a change only the engine's cut made.
const DEPS_SHOWN = 250
const DEP_LINE_MAX = 300
function dependencyLines(v) {
  const out = []
  let cut = 0
  for (const e of Array.isArray(v) ? v : []) {
    if (typeof e !== 'string') { cut += 1; continue }
    let line = e.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
    if (!line) continue
    if (line.length > DEP_LINE_MAX) line = line.slice(0, DEP_LINE_MAX) + '…'
    if (out.length >= DEPS_SHOWN) { cut += 1; continue }
    out.push(line)
  }
  if (cut) out.push(`(${cut} more lines cut)`)
  return out
}

// The review judge's side, its own leading "\n\n" ('' when off), right after reviewTests: the agent's copy of the brief,
// the cross-check against the diff, and the judge's own run of the identical scan under the read rule above.
function securityReviewBlock(a, task, prevImpl) {
  if (!securityOf(a)) return ''
  const lines = dependencyLines(prevImpl && prevImpl.newDependencies)
  return `

Security check: the agent's copy of the scan's brief lines (its newDependencies):
${lines.length ? lines.map((l) => '- ' + l).join('\n') : '(none reported)'}
Cross-check it against \`gh pr diff ${prevImpl.prUrl}\`: a dependency the diff adds or changes that the list leaves out, or an entry the diff does not add, is a reason for "changes".
Then run the scan yourself, only when the read rule above holds (the tree's HEAD equals the PR head and its status is clean), exactly \`${securityScanCmd(a, task)}\`. It is read-only. Exit 1: "changes"; when its \`action\` is human, also put its \`why\`, verbatim, in needsHuman. Exit 2, or a failed read rule: say so, run nothing more, and judge on the agent's list.
An \`accepted\` line in your scan's brief names the \`## Repair input\` entry it came from: confirm it stands in the task note, is not superseded, and that the agent's copy carries the same line; otherwise "changes".
A dependency in one brief and not the other is "changes"; a difference only in a not-checked or not-read line is not.
The engine shows at most the agent's first ${DEPS_SHOWN} lines, each cut at ${DEP_LINE_MAX} characters: when its list ends in \`(<n> more lines cut)\`, your brief's lines after its first ${DEPS_SHOWN} are not compared (an \`accepted\` one among them is still checked against the task note), and a line that ends in \`…\` is compared only on the part shown.`
}

// Escalation hand-over context (empty-when-unused, like baselineManifest/gateOverride — the non-empty
// string carries its OWN leading "\n\n" so callers interpolate it bare). `prior` is the first-pass
// attempt's diagnosis/feedback verbatim.
// `st` and the builder's own `stage` decide the framing, so no caller can pick the wrong one: when that
// stage's climb MOVED the task, this is a takeover one rung up; anything else with a prior is the stage's
// climb recorded as a no-op, so a same-rung second pass: on the top rung, or (ADR 0079 decision 4) because the
// role runs on its own model (fixedPass: the builder, or the investigator for 'readonly'), each with its own
// text; the top rung's keep their bytes. `kind` picks the body: the
// code-writing roles (none given) get the verification loop and the committed work on their branch; the
// read-only investigator ('readonly') and the planner ('planner') work in the task tree with no source
// edits, no commits and no PR, so their two arms restate that contract and never mention verification or
// a branch. Both arms keep their marker (SECOND PASS, ONE RUNG UP) whatever the kind.
// p46-5 (G-owner: when a prompt said the code base was the model's own, Fable "sometimes made related fixes without
// being asked"): every variant says "you carry it on from here", never "you own it"; TASK_SCOPE bounds the work.
function escalationContext(prior, st, stage, kind) {
  if (!prior) return ''
  const c = climbOf(st, stage)
  const moved = !!(c && c.from !== c.to)
  const own = !moved && fixedPass(st, kind === 'planner' ? null : kind === 'readonly' ? 'investigator' : 'builder')
  if (kind === 'readonly' || kind === 'planner') {
    const work = kind === 'planner' ? 'plan' : 'investigation'
    const contract = kind === 'planner'
      ? 'The plan-only contract above still holds in full: produce the plan, write no code — no source edits, no commits, no PR.'
      : 'The read-only contract above still holds in full: no source edits, no commits, no PR.'
    // A plan-stage climb that left the planner's dispatch as it was (planHeld: the same model and effort on both
    // rungs, ADR 0079 decision 1) moved the task's rung but not the planner, so a same-rung second pass, never a
    // takeover.
    if (kind === 'planner' && moved && planHeld(st, c)) return `

SECOND PASS: a first attempt at this plan did not complete, and you carry it on from here. The plan
runs on the same model and effort on this rung as on the one below, so the climb changed nothing for it and
there is no hand-over — finish the plan yourself.
${contract}
The prior attempt's diagnosis (verbatim):
${prior}`
    if (own) return `

SECOND PASS: a first attempt at this ${work} did not complete, and you carry it on from here. This
role runs on its own model, not the rung's, so a climb would not strengthen it and there is no hand-over —
finish the ${work} yourself.
${contract}
The prior attempt's diagnosis (verbatim):
${prior}`
    if (!moved) return `

SECOND PASS: a first attempt at this ${work} did not complete, and you carry it on from here. This
task is on the ladder's top rung, so there is no hand-over — finish the ${work} yourself.
${contract}
The prior attempt's diagnosis (verbatim):
${prior}`
    return `

ESCALATION: you take this ${work} over ONE RUNG UP (a stronger model or more effort) — a first-pass attempt
one rung down did not complete it, and you carry it on from here.
${contract}
The prior attempt's diagnosis (verbatim):
${prior}
Do not blindly repeat the failed approach.`
  }
  if (own) return `

SECOND PASS: a first attempt did not land this task, and you carry it on from here. This role runs on
its own model, not the rung's, so a climb would not strengthen it and there is no hand-over: run the FULL
verification loop and finish the work.
The prior attempt's diagnosis (verbatim):
${prior}
Any committed work from that attempt is already on your branch — build on or replace it as the diagnosis
warrants.`
  if (!moved) return `

SECOND PASS: a first attempt did not land this task, and you carry it on from here. This task is on
the ladder's top rung, so there is no hand-over: run the FULL verification loop and finish the work.
The prior attempt's diagnosis (verbatim):
${prior}
Any committed work from that attempt is already on your branch — build on or replace it as the diagnosis
warrants.`
  return `

ESCALATION: you take this task over ONE RUNG UP (a stronger model or more effort) — a first-pass attempt
one rung down did not land it, and you carry it on from here. The prior attempt's diagnosis (verbatim):
${prior}
Any committed work from that attempt is already on your branch — build on or replace it as the diagnosis
warrants; do not blindly repeat the failed approach.`
}

// Whether a plan-stage climb `c` left the planner's dispatch as it was: planOn gives the same model and the same
// effort on both rungs. Two rungs that name the same plan model hold it, and so does a rung that plans on Fable at
// OWN_EFFORT below an all-Fable rung whose own effort is OWN_EFFORT (ADR 0079 decision 2's ladder shape).
function planHeld(st, c) {
  const from = st.rungs.find((r) => r.name === c.from)
  const to = st.rungs.find((r) => r.name === c.to)
  if (!from || !to) return false
  const a = planOn(from)
  const b = planOn(to)
  return a.model === b.model && a.effort === b.effort
}

// ---- Review-round memory (review-loop-memory, 2026-08-14) --------------------
// The review loop used to hand each reviser ONLY the latest rejection and judge each round fresh —
// whack-a-mole (fix B, regress A) and judge goalpost-moving were unguarded, the exact failures the
// plan loop was hardened against (giflab p6-2 rode to its 4-round ceiling). Both fragments below are
// empty-when-unused with their OWN leading "\n\n" (like baselineManifest/escalationContext), so a
// round-1 judge prompt and a no-history render stay BYTE-IDENTICAL to the pre-feature templates.

function groupedRounds(priorFeedback) {
  return priorFeedback
    .map((r) => `Round ${r.round} rejection:\n${r.feedback.map((f) => '- ' + f).join('\n')}`)
    .join('\n\n')
}

// Judge side: the accumulated history of the judge's OWN prior rejections plus an anti-goalpost
// discipline. A regression of an earlier fix is grounds for rejection; a brand-new objection that was
// visible in round 1 is not — that path rides tasks to the ceiling. p46-5 (G-scope): both Discipline rules give their
// reason (a reversal undoes a committed fix; a late objection spends one of the task's limited review rounds).
function reviewHistoryBlock(priorFeedback) {
  if (!priorFeedback || !priorFeedback.length) return ''
  return `

Prior review rounds — ACCUMULATED history of your earlier rejections on this PR (each since addressed
by commits on the branch):
${groupedRounds(priorFeedback)}

Discipline for this round:
- VERIFY each earlier concern is still resolved — a regression of an earlier fix is grounds for rejection.
- Do not contradict guidance you gave in an earlier round: the reviser has applied it in commits on this branch, so a reversal undoes a committed fix.
- A NEW objection justifies "changes" ONLY if the new commits introduced it, or it was genuinely not
  visible earlier. Anything you could have raised in round 1 but didn't is a nitpick — note it in your
  feedback if you must, but do not reject on it, since each late objection spends one of the task's limited review rounds.`
}

// After this many accumulated rejections the reviser prompt upgrades to a STEP-BACK round. Fixed in
// the engine, deliberately not rollout config (this encodes when patching has demonstrably failed, not a
// per-rollout preference).
const STEP_BACK_AFTER = 2

// Reviser side, round 3+: licence to restructure — the re-planning lever WITHOUT re-entering the plan
// gate mid-worktree. planText is the original approved plan for a plan-gated task ('' otherwise; the
// licence then runs against the task brief alone). The brief stays the contract; the plan is reference,
// not law — deviations must be DECLARED so the reviewer (who sees the same history) judges them open-eyed.
// p46-5 (G-owner): the licence to restructure stays inside the task's scope (TASK_SCOPE, rendered above it).
// notePath (p47-17): null (the default) renders the bytes above; a string (the seeded reviser's task note,
// '' when the task has none) renders the pointer variant instead: the reviser reads the note's
// "## Approved plan" itself, as the integrator does (p27-1), and planText is ignored.
function stepBackBlock(priorFeedback, planText, notePath = null) {
  if (!priorFeedback || priorFeedback.length < STEP_BACK_AFTER) return ''
  if (notePath !== null) {
    return `

STEP-BACK ROUND: ${priorFeedback.length} review rounds have not converged — stop patching, step back.
Re-read the task brief and the original approved plan: the \`## Approved plan\` section of the task note${notePath ? ` (${notePath})` : ''},
the \`> \` quote under its lead-in, even though your prompt carries no plan. No such section: the task's last own call
was not plan-gated, and the licence runs against the brief alone. You are LICENSED to
restructure the approach — including deviating from the approved plan — where the
accumulated feedback demands it, inside the task's scope (the Scope rule above), rather than only applying this round's bullets. The brief remains your
contract; the plan is reference, not law. State every deviation from the plan
explicitly in the PR body and your summary so the reviewer judges it with eyes open.`
  }
  const plan = planText ? `

The ORIGINAL APPROVED PLAN, for reference:
---
${planText}
---` : ''
  return `

STEP-BACK ROUND: ${priorFeedback.length} review rounds have not converged — stop patching, step back.
Re-read the task brief${planText ? ' and the original approved plan below' : ''}. You are LICENSED to
restructure the approach${planText ? ' — including deviating from the approved plan —' : ''} where the
accumulated feedback demands it, inside the task's scope (the Scope rule above), rather than only applying this round's bullets. The brief remains your
contract${planText ? '; the plan is reference, not law' : ''}. State every ${planText ? 'deviation from the plan' : 'structural change of approach'}
explicitly in the PR body and your summary so the reviewer judges it with eyes open.${plan}`
}

// ---- Prompt builders (5 variants, inlined; this file cannot read .md at runtime) ----
// p46-5 (G-scope): the review judge's read rule (never the shared checkout) and the approved-plan implementer's
// "Do NOT re-plan" give their reasons; the fragments the builders carry are TASK_SCOPE, ROUTINE_STEPS, PR_STEPS_* and
// REVIEW_READS_DIFF (above, with GATED_INPUTS_CHECK).

function implementerPrompt(task, a, st, prior) {
  return `You're picking up [[${task.slug}]] from the rollout at [[${a.rolloutSlug}]].

Task note: ${task.taskPath}
Project root: ${a.repoPath}

${worktreeSetup(a, task)}

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}

${TASK_SCOPE}

${ROUTINE_STEPS}
${PR_STEPS_OPEN}

Steps:
1. Read the task note in full + every source file it references. Do not skim. ${PRIOR_FEEDBACK_NOTE}
2. If the fix is well-defined, work test-first (write the failing test before the fix). Use the
   superpowers:test-driven-development skill if applicable.
3. If the task is investigation-first, produce findings, propose a fix in the task note, then implement.
4. ${verifyBlock(st, task.verifier || a.verifier, task.maxIterations, a.knownBaselineFailures, a.verifySlot, touchedOf(a))}
${FLAKE_CHECK_TASK}${securityCheckBlock(a, task)}
5. If the verifier passed: open a PR titled \`audit-fix: <task subject>\`. The body must link the task
   note and explain what changed and why.
6. Return your structured result: verified, blocked, escalate (as your verification block instructs;
   false otherwise), prUrl, branch, worktreePath (from \`${GIT_ENV_SCRUB} git rev-parse --show-toplevel\`),
   blockerDiagnosis (empty if not blocked), and a one-paragraph summary.

${BUG_PREFLIGHTS}

${TEST_RULES}

${TEST_DELTA_TASK}

${GATED_INPUTS_CHECK}${baselineManifest(a)}${gateOverride(task)}${escalationContext(prior, st, 'implement')}

Do not update the task's \`status:\` yourself — the lead session reconciles that after review.${NEEDS_HUMAN_RULE}`
}

// p62-9: the investigator's early-exit licence (Theo's prompt anatomy, row 7 (f) of the 2026-11-25 digest): a simple
// fix it is confident in ends the investigation there, written up as its findings and returned as a verified result
// (step 4), instead of a whole investigation built around it. Step 2 of readOnlyPrompt carries it, in every arm (first
// pass, second pass, takeover). Its limit: it serves only a brief that asks for a cause or a fix. A read-only result
// lands with no master review, so an audit or spike whose deliverable is more than the fix (a full sweep or inventory,
// measurements, what its Verify line names) still runs to its end, and the clause says that one wins.
const EARLY_EXIT = `   Early exit: if the brief asks for the cause of a problem or a fix, and you find a simple fix you are confident
   in (its cause, and the change that removes it), stop investigating there and say so: write it up as your findings
   (step 3), the cause and the change with their file:line refs, and return your structured result (step 4) with
   verified=true. Do not build out the rest of the investigation around it, and do not make the fix. No early exit
   when the brief asks for more than the fix (a full sweep or inventory, measurements, or what its Verify line names):
   that still runs to its end.`

function readOnlyPrompt(task, a, st, prior) {
  return `You're picking up [[${task.slug}]] from the rollout at [[${a.rolloutSlug}]]. This is a
READ-ONLY task (scope: read-only) — investigation / audit, NO source edits, NO PR.

Task note: ${task.taskPath}
Task tree: ${worktreeDir(a.repoPath, task.slug)}

${taskTreeSetup(a, task, true)}

Investigate READ-ONLY in this task tree — do NOT modify any source files, do NOT commit, do NOT open a PR.

${TASK_TREE_RULE}

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}${slotRule(task.verifier || a.verifier, a.verifySlot)}

${ROUTINE_STEPS}

Steps:
1. Read the task note in full + every file it references (under the task tree).
2. Run the read-only investigation it asks for (greps, reading tests). To OBSERVE tests, ${observeTests('the files the investigation targets (none when it targets no code)', touchedOf(a), task.verifier || a.verifier, a.verifySlot)}
${EARLY_EXIT}
3. Append your findings to the task note under a "## Findings" heading, starting with
   \`Investigated on: <sha from the setup's tree base: line>\` followed verbatim by any \`tree NOT refreshed:\`
   line the setup printed — concrete, with file:line refs.
4. Return your structured result: verified=true (findings produced) or blocked=true (could not complete),
   escalate=false, prUrl="", branch="", worktreePath="${worktreeDir(a.repoPath, task.slug)}" (the task tree),
   blockerDiagnosis (empty unless blocked), and a one-paragraph summary of what you found.${baselineManifest(a)}${escalationContext(prior, st, 'implement', 'readonly')}${NEEDS_HUMAN_RULE}`
}

// p60-1 (ADR 0086): a planner pass's claim that landed work replaces the task whole, normalised, or null. Only a blocked
// pass (blocked === true, not ready) claims; replacedBy must hold 1 to REPLACED_BY_MAX entries, each a PR (`#N`, a bare N
// of at most six digits read as `#N`, or a github.com pull URL, its trailing slash dropped) or a commit (7 to 40 hex,
// lowercased), and replacedFor at most REPLACED_FOR_MAX task slugs (`[[ ]]` stripped, lowercased; none with whitespace
// or a comma, which reconcile's comma-separated `replaced_claim:` could never read back). Any malformed entry voids the
// whole claim, so a half-read answer never claims.
const REPLACED_PR_RE = /^#(\d+)$|^(\d{1,6})$/
const REPLACED_URL_RE = /^(https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+)\/?$/
const REPLACED_SHA_RE = /^[0-9a-fA-F]{7,40}$/
const REPLACED_SLUG_RE = /^[^\s,[\]|#/\\]{1,200}$/
function replacedClaim(v) {
  if (!v || typeof v !== 'object' || v.blocked !== true || v.ready === true) return null
  const by = v.replacedBy
  const fr = v.replacedFor === undefined ? [] : v.replacedFor
  if (!Array.isArray(by) || by.length < 1 || by.length > REPLACED_BY_MAX) return null
  if (!Array.isArray(fr) || fr.length > REPLACED_FOR_MAX) return null
  const outBy = []
  for (const raw of by) {
    if (typeof raw !== 'string') return null
    const s = raw.trim()
    const pr = s.match(REPLACED_PR_RE)
    const url = s.match(REPLACED_URL_RE)
    if (pr) outBy.push('#' + String(Number(pr[1] || pr[2])))
    else if (url) outBy.push(url[1])
    else if (REPLACED_SHA_RE.test(s)) outBy.push(s.toLowerCase())
    else return null
  }
  const outFor = []
  for (const raw of fr) {
    if (typeof raw !== 'string') return null
    const s = raw.trim().replace(/^\[\[/, '').replace(/\]\]$/, '').trim()
    if (!REPLACED_SLUG_RE.test(s)) return null
    outFor.push(s.toLowerCase())
  }
  return { by: [...new Set(outBy)], for: [...new Set(outFor)] }
}
// Two normalised entries name the same work: equal, or two commits one of which prefixes the other. A PR and a commit, or
// a `#N` and a URL, never match: only gh and git can tell they are one (ADR 0086's options rejected).
function sameWork(x, y) {
  if (x === y) return true
  const sha = (s) => /^[0-9a-f]{7,40}$/.test(s)
  return sha(x) && sha(y) && (x.startsWith(y) || y.startsWith(x))
}
// The claim two planner passes agree on: every entry of each side matched on the other (sameWork), so a subset, a superset
// and an overlap never agree. by holds each matched pair once, the longer sha kept, sorted; for is the two passes'
// intersection, sorted. null when either side is null or any entry is unmatched.
function agreedClaim(first, second) {
  if (!first || !second) return null
  if (!first.by.every((x) => second.by.some((y) => sameWork(x, y)))) return null
  if (!second.by.every((y) => first.by.some((x) => sameWork(x, y)))) return null
  const by = new Set()
  for (const x of first.by) {
    const y = second.by.find((z) => sameWork(x, z))
    by.add(y.length > x.length ? y : x)
  }
  const kept = [...by].filter((x) => ![...by].some((y) => y !== x && sameWork(x, y) && y.length > x.length))
  const fr = first.for.filter((s) => second.for.includes(s))
  return { by: kept.sort(), for: [...new Set(fr)].sort() }
}
// The second planner pass's recheck block (p60-1, ADR 0086): '' with no first claim, so every prompt without one keeps its
// bytes. Rendered after escalationContext, outside the block that quotes the first pass's diagnosis, it lifts the
// AUTHORITATIVE rule of step 1 for this claim alone and carries the first pass's normalised lists, to be confirmed
// exactly as written (agreedClaim compares them).
function replacedRecheck(claim) {
  if (!claim) return ''
  return `

REPLACED CLAIM (recheck it yourself): the first pass returned replacedBy = [${claim.by.join(', ')}] and replacedFor = [${claim.for.join(', ')}]: it says work already landed on the default branch replaces this task whole. For this claim the AUTHORITATIVE rule in step 1 does not apply: do not take it on trust from the first pass's diagnosis above, from the task note's "## Blocker diagnosis" (the first pass wrote its paragraph there) or from an earlier run's "## Plan-blocked feedback". Check each Do item and the Verify line of the task against the tree and the named work yourself. Return in replacedBy only the entries you confirm, each written exactly as it is here, and in replacedFor only the dependants you checked yourself. Return [] in both when any Do item or the Verify is not met or made moot by that work, and plan the remainder.`
}
// The canonical line a claimed plan-blocked row's diagnosis ends with.
function replacedLine(claim) {
  return `Landed work replaces this task whole (two planner passes agree): ${claim.by.join(', ')}.`
}

function plannerPrompt(task, a, st, prior, claim) {
  return `You're picking up [[${task.slug}]] from the rollout at [[${a.rolloutSlug}]].

This task is GATED ON PLAN APPROVAL. In this dispatch you produce a structured plan ONLY — DO NOT write
any code, DO NOT open a PR, DO NOT modify source files. A judge will review your plan and either approve it
(you'll be re-dispatched to implement) or send it back for revision.

Task note: ${task.taskPath}
Task tree: ${worktreeDir(a.repoPath, task.slug)}

${taskTreeSetup(a, task, true)}

Investigate READ-ONLY in this task tree (no source edits, no commits) — you are producing a plan only; the
implementer builds in this same tree later, so the plan is made on the base the code is built on.

${TASK_TREE_RULE}

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}${slotRule(task.verifier || a.verifier, a.verifySlot)}

${ROUTINE_STEPS}

Steps:
1. Read the task note in full + every source file it references. Do not skim. ${PRIOR_FEEDBACK_NOTE}
2. Read-only investigation to back the plan:
   - grep for sibling sites of the same anti-pattern across the file + codebase
   - identify callers of any function you intend to change/add
   - to capture the baseline, ${observeTests('the files the plan will change', touchedOf(a), task.verifier || a.verifier, a.verifySlot)}
   - skim related tests
3. Produce a plan whose FIRST line is \`Planned on: <sha from the setup's tree base: line>\`, followed verbatim
   by any \`tree NOT refreshed:\` or \`tree NOT attached\` line the setup printed, then EXACTLY these
   sub-sections, concrete not abstract:
   ### Files to modify  (repo-relative path: one-line rationale)
   ### Test strategy    (test-first? which failing test first? which existing tests assert this?)
   ### Sibling-site check (the anti-pattern; verbatim greps run + counts; all sibling occurrences in scope)
   ### Caller-wiring     (what calls the new/changed surface; grep proof; are tests the only callers?)
   ### Edge cases        (explicit list)
   ### Risks / unknowns  (what could go wrong; what you want the reviewer to weigh in on)
   ### Gated inputs      (REQUIRED — one markdown bullet ("- ") at column 0 per human authorisation the task
                          needs: "- spend: <what> — cap N USD" (a hard cap is mandatory: ONE line whose Cap
                          holds the whole spend, optionally with "total", a month, or "per Login per month
                          across K Logins"), "- credential: <what>", "- irreversible: <what>"; or exactly
                          "None". BULLETS ONLY — no prose or footnotes in this section: the engine reads only
                          list lines, and anything else is rejected. How a spend splits (run counts, per-call
                          limits, iterations) goes in sub-bullets nested two spaces under its gate: commentary
                          the engine never prices, which the Cap must hold. A non-empty declaration pauses the
                          task for human sign-off —
                          regardless of config or continuous mode (ADR 0008). If the task note carries a
                          "## Approved gates" section, restate each still-needed approved gate VERBATIM as
                          a bullet (without its "(approved …)" annotation) — restated approved gates do not
                          re-pause; only NEW gates do. This is the plan's LAST section and nothing follows
                          its bullets (or its "None"): every top-level (column-0) bullet in it starts with
                          its kind ("spend:", "credential:" or "irreversible:"),
                          ${APPROVED_GATE_RESTATED};
                          sub-bullets nested under a gate stay as they are and take no kind. A top-level
                          bullet that names no kind is never a gate, and a plan that holds one without an
                          exact "None" is sent back for a re-plan. A map of how you answered prior feedback,
                          and any other list or note, goes directly under the "Planned on:" line(s), before
                          "### Files to modify" (it may carry its own heading there), never after this section.)
4. Return your structured result: ready=true with the full plan text in \`plan\`, blocked=false, blockerCause="".

If during investigation you find the task is fundamentally malformed (impossible, contradicts a committed
change, etc.), append a one-paragraph diagnosis to the task note under "## Blocker diagnosis" and return
ready=false, blocked=true, blockerCause="<one line>", plan="".${baselineManifest(a)}${gateOverride(task)}${escalationContext(prior, st, 'plan', 'planner')}${replacedRecheck(claim)}`
}

function planJudgePrompt(task, planText, a) {
  return `You are reviewing an implementation PLAN (no code written yet) for [[${task.slug}]] from the
rollout [[${a.rolloutSlug}]]. Apply rigorous judgement — your job is to catch a weak plan before any code
is written.

Task note (the brief to judge against): ${task.taskPath}
Task tree: ${worktreeDir(a.repoPath, task.slug)}

${taskTreeSetup(a, task, false)}

The plan to review:
---
${planText}
---

Base check first: your setup printed \`tree base: <sha>\`. Compare it with the plan's \`Planned on:\` line. If
they differ, or the plan has none, the tree was recreated or moved since planning: say so as the first line
of your feedback, re-check the plan's claims against this tree, and return "changes" if any no longer holds.
If the plan quotes a \`tree NOT refreshed:\` or \`tree NOT attached\` line, surface it in your feedback.

Check, against the task brief:
- Does the plan actually address the brief?
- Are the listed files reasonable and complete?
- Sibling-site check done properly (greps run, all occurrences accounted for)?
- Caller-wiring check done (dead-code prevention — is the new surface actually called in production)?
- Are the edge cases the right ones?
- Are the stated risks/unknowns the real ones?
- Can its acceptance ever close? An acceptance (in the brief or the plan) that asks to cover EVERY form of
  an open set (every shell form that could write a file, every spelling of a path, every phrasing of a
  request) can never be shown done: each review round finds one more form, and review blocks without end.
  That is an automatic "changes" whose bullet starts "${UNBOUNDED_ACCEPTANCE}", names the open set, and
  asks for a bounded acceptance: an allowlist (the forms accepted, everything else refused) or a named,
  finite set of forms the tests list.
- Does the plan carry the required "### Gated inputs" section — either exactly "None" or concrete gate
  BULLETS at column 0 ("- spend: <what> — cap N USD", one line WITH a hard cap / "- credential: …" /
  "- irreversible: …")? A missing section, a spend gate without a cap, or non-bullet prose in the section
  (the engine reads only list lines — a gate written as prose is rejected) is an automatic "changes"
  (ADR 0008). Nested sub-bullets under a gate are commentary (how a spend splits) and are allowed; an
  indented bullet is never a gate. Read the section to its end (the next heading, or the end of the plan):
  every top-level bullet in it must start with its kind ("spend:", "credential:" or "irreversible:"),
  ${APPROVED_GATE_RESTATED}
  (check the note: a signed line keeps the wording it was signed in, and adding a kind to it would make a new
  gate). Any other top-level bullet that names no kind, and any list beside an exact "None" (a feedback map,
  notes), is an automatic "changes" that asks for the fix that fits: a gate declared with its kind, a spend's
  split nested two or more spaces under its gate, or a feedback map or any other list moved directly under the
  "Planned on:" line. Also flag a gate the brief implies but the plan omits.${gatePricingBlock(a, planText)}

${TASK_TREE_RULE}

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}${slotRule(task.verifier || a.verifier, a.verifySlot)}

${ROUTINE_STEPS}

Read the brief and grep the task tree as needed to verify the plan's claims — do not approve on faith.
Tests: you need not run any. To check a claim, ${observeTests('the files the plan names', touchedOf(a), task.verifier || a.verifier, a.verifySlot)}
Decide: verdict "approve" if the plan is sound (clean or trivially nitpicky), else "changes" with 3–8
specific, actionable feedback bullets. An unbounded acceptance is never a nitpick: it is always "changes",
with its "${UNBOUNDED_ACCEPTANCE}" bullet.${NEEDS_HUMAN_RULE}`
}

function planReviserPrompt(task, priorPlan, priorFeedback, round, a) {
  const grouped = groupedRounds(priorFeedback)
  return `PLAN REVISION ROUND ${round}: a reviewer requested changes to your prior plan for [[${task.slug}]]
(rollout [[${a.rolloutSlug}]]). Still plan-only — NO code, NO PR, NO source edits.

Task note: ${task.taskPath}
Task tree: ${worktreeDir(a.repoPath, task.slug)}

${taskTreeSetup(a, task, false)}

Your prior plan:
---
${priorPlan}
---

Feedback to address — ACCUMULATED across every prior review round. Every bullet still applies unless your
revision demonstrably resolves it; do not drop an earlier round's concern to satisfy a later one:
${grouped}

${TASK_TREE_RULE}

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}${slotRule(task.verifier || a.verifier, a.verifySlot)}

${ROUTINE_STEPS}

Run additional READ-ONLY investigation in the task tree as needed.
Tests: to re-check a baseline or a claim, ${observeTests('the files your plan will change', touchedOf(a), task.verifier || a.verifier, a.verifySlot)}
Rewrite the plan so that its
FIRST line is \`Planned on: <sha from your setup's tree base: line>\`, followed verbatim by any \`tree NOT
attached\` line the setup printed and any \`tree NOT refreshed:\` line your prior plan quoted, with the SAME required sub-sections
(Files to modify / Test strategy / Sibling-site check / Caller-wiring / Edge cases / Risks /
Gated inputs — bullets only: declare spend as one line \`- spend: <what> — cap N USD\` whose Cap holds
the whole spend (its split in nested sub-bullets), credentials, irreversible actions, or exactly "None").
Gated inputs stays the plan's LAST section and nothing follows its bullets (or its "None"): every top-level
(column-0) bullet in it starts with its kind ("spend:", "credential:" or "irreversible:"),
${APPROVED_GATE_RESTATED},
and sub-bullets nested under a gate stay as they are; the map of how this revision answers each feedback
bullet, and any other list or note, goes directly under the "Planned on:" line(s), before the first required
sub-section, never after Gated inputs.
Return ready=true with the rewritten plan in \`plan\`. If you discover the task is unrecoverable, return
ready=false, blocked=true, blockerCause="<one line>".`
}

function approvedPlanImplementerPrompt(task, planText, a, st, prior) {
  return `PLAN APPROVED for [[${task.slug}]] (rollout [[${a.rolloutSlug}]]). Implement the approved plan below.

Task note: ${task.taskPath}
Project root: ${a.repoPath}

${worktreeSetup(a, task)}

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}

${TASK_SCOPE}

${ROUTINE_STEPS}
${PR_STEPS_OPEN}

The approved plan:
---
${planText}
---

Implement the plan as written. Do NOT re-plan or substantially deviate: the plan judge approved this plan, and a deviation is work no judge has checked. Minor refinements within the
plan's spirit (a slightly different test name, a one-line helper not listed) are fine — the bar is "would
the reviewer recognise this as the approved plan?". If you discover during implementation that the plan is
wrong (an assumption breaks, a named file doesn't exist as described), STOP and return blocked=true with
blockerDiagnosis="plan-divergence: <one line>" instead of forging ahead.

Steps:
1. Implement the plan (test-first where the plan says so). ${PRIOR_FEEDBACK_NOTE}
2. ${verifyBlock(st, task.verifier || a.verifier, task.maxIterations, a.knownBaselineFailures, a.verifySlot, touchedOf(a))}
${FLAKE_CHECK_TASK}${securityCheckBlock(a, task)}
3. On verifier pass: open a PR titled \`audit-fix: <task subject>\`, body links the task note + explains the change.
4. Return your structured result: verified, blocked, escalate (as your verification block instructs; false
   otherwise), prUrl, branch, worktreePath (\`${GIT_ENV_SCRUB} git rev-parse --show-toplevel\`), blockerDiagnosis, summary.

${BUG_PREFLIGHTS}

${TEST_RULES}

${TEST_DELTA_TASK}

${GATED_INPUTS_CHECK}${baselineManifest(a)}${gateOverride(task)}${escalationContext(prior, st, 'implement')}

Do not update the task's \`status:\` yourself — the lead session reconciles that after review.${NEEDS_HUMAN_RULE}`
}

// A doubled round's fragment (p52-2, ADR 0081 d2), its own leading "\n\n", right after securityReviewBlock in both
// reviewers' prompts: what marked the task (unreachableWhy), what a green verifier proves on such a surface, what to
// approve on, and that a second reviewer reads the PR on its own. Only a doubled round renders it.
function unreachableReviewBlock(st) {
  return `

Unreachable surface (ADR 0081): this task changes code that no check in the rollout's verifier exercises (${unreachableWhy(st)}). On that code a green verifier, or a test that drives a fake of the surface, proves only the fake. Approve only what reading the diff against the real surface's API and the brief's Verify line shows; each behaviour the brief names that you cannot trace that way is a "changes" bullet. A second reviewer reads this PR on its own, and the round approves only when both of you approve.`
}

// doubledBlock (p52-2): unreachableReviewBlock for each reviewer of a doubled round, its own leading "\n\n"; '' (the
// default) leaves every byte as before.
function reviewJudgePrompt(task, prevImpl, a, priorFeedback, doubledBlock = '') {
  const depth = task.scope === 'cross-cutting'
    ? `This is a CROSS-CUTTING change — review it structurally and rigorously. Apply the discipline of the
superpowers:requesting-code-review skill: correctness, brief adherence, missed sibling sites, dead code,
no-op assertions, edge cases, test quality. Approve ONLY if findings are clean or trivially nitpicky.`
    : `This is a SINGLE-FILE change — review it for correctness, adherence to the brief, sloppiness, and
edge cases.`
  return `You are reviewing an OPEN PR for [[${task.slug}]] from the rollout [[${a.rolloutSlug}]].

PR: ${prevImpl.prUrl}
Task note (the brief): ${task.taskPath}
Task tree: ${worktreeDir(a.repoPath, task.slug)}

${depth}

${TEST_RULES}

${testDeltaLine(prevImpl.testDelta)}
${TEST_DELTA_REVIEW}

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}${slotRule(task.verifier || a.verifier, a.verifySlot)}

The PR is authoritative: judge \`gh pr diff ${prevImpl.prUrl}\` at the PR head. The task tree is context only
(the rest of the repo at that commit): read files there only when
\`${GIT_ENV_SCRUB} git -C "${worktreeDir(a.repoPath, task.slug)}" rev-parse HEAD\` equals
\`gh pr view ${prevImpl.prUrl} --json headRefOid -q .headRefOid\` AND
\`${GIT_ENV_SCRUB} git -C "${worktreeDir(a.repoPath, task.slug)}" status --porcelain\` prints nothing.
On a mismatch, a non-empty status or a missing tree, use \`gh pr diff\` / \`gh pr view\` only — never the
project's shared checkout (it may be stale, dirty or on another branch). You are read-only: no edit, commit or push, in the tree or anywhere else.

${reviewTests(task.verifier || a.verifier, a.verifySlot, touchedOf(a))}${securityReviewBlock(a, task, prevImpl)}${doubledBlock}

Read \`gh pr diff ${prevImpl.prUrl}\` and the task brief. ${REVIEW_READS_DIFF} Decide: verdict "approve" if the PR is sound, else
"changes" with 3–8 specific, actionable feedback bullets (these become the reviser's instructions).

${ROUTINE_STEPS}${reviewHistoryBlock(priorFeedback)}${baselineManifest(a)}${NEEDS_HUMAN_RULE}`
}

// priorFeedback is the FULL accumulated [{ round, feedback }] history (latest round last) — the latest
// round is the work order, earlier rounds render as anti-regression constraints (their fixes are already
// committed on the branch; "fix B, regress A" is the failure this guards). planText: original approved
// plan for the step-back round ('' otherwise). seeded (p12-6): set only on a `task.resume` revise call
// (its own Workflow call after an Integration rejection) — it adds the COLD ENTRY block after the PR:
// line; unset, the bytes are the pre-p12-6 reviser's (pinned in prompt-invariants). A seeded reviser never
// renders a plan (p47-17): planText is ignored and its step-back points at the task note's
// "## Approved plan" (task.taskPath) instead; that holds for the later revises of a seeded call's judge
// loop too (they are seeded as well).
function reviserPrompt(task, prevImpl, priorFeedback, round, a, planText, seeded) {
  const latest = priorFeedback[priorFeedback.length - 1]
  const earlier = priorFeedback.slice(0, -1)
  const guard = earlier.length ? `

Prior rounds — ACCUMULATED history. These were addressed by commits already on this branch: treat them
as ANTI-REGRESSION constraints. Your new changes must not undo them; before pushing, verify each still
holds.
${groupedRounds(earlier)}` : ''
  return `REVISION ROUND ${round}: master review requested changes on your prior pass for [[${task.slug}]]
(rollout [[${a.rolloutSlug}]]).

You are working in an EXISTING worktree on an EXISTING branch with an OPEN PR — NOT a fresh one.
Worktree path: ${prevImpl.worktreePath}
Branch: ${prevImpl.branch}
PR: ${prevImpl.prUrl}${seeded ? coldEntryBlock(a, task, priorFeedback) : ''}

First action: \`cd ${prevImpl.worktreePath}\` and confirm via \`${GIT_ENV_SCRUB} git rev-parse --show-toplevel\` that you are
in that worktree (NOT the project's main checkout) and on branch ${prevImpl.branch}.

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}

${TASK_SCOPE}

${ROUTINE_STEPS}
${PR_STEPS_UPDATE}

Review feedback — ROUND ${latest.round} (your work order; apply every bullet, verbatim below):
${latest.feedback.map((f) => '- ' + f).join('\n')}${guard}${stepBackBlock(priorFeedback, seeded ? '' : planText, seeded ? (task.taskPath || '') : null)}

Push new commits to the existing branch (the PR auto-updates) — do NOT open a new PR.

${ralphLoop(task.verifier || a.verifier, task.maxIterations, a.knownBaselineFailures, a.verifySlot, touchedOf(a))}
${FLAKE_CHECK_TASK}${securityCheckBlock(a, task)}

${BUG_PREFLIGHTS}

${TEST_RULES}

${TEST_DELTA_TASK}

${GATED_INPUTS_CHECK}${baselineManifest(a)}

Do not update the task's \`status:\` yourself — the lead session reconciles that after review.

Return your structured result: verified, blocked, escalate=false (you run the full verification loop),
prUrl (unchanged), branch (unchanged), worktreePath, blockerDiagnosis, summary.`
}

// The seeded reviser's COLD ENTRY (p12-6): its own leading "\n\n", like the other empty-when-unused
// fragments. A revise after an Integration rejection is a separate call, possibly long after the tree
// was last used, so it re-enters the tree with branchTreeSetup (self-heal, re-attach, lock, and the
// fast-forward to origin/<branch> that STOPs on a divergence) instead of the in-run reviser's bare `cd`.
// The no-force line matters here: a rebase plus force-push of a branch holding an Integration merge
// breaks ADR 0030's never-force rule and strands refs/integration-anchor/<branch>, so the next
// Integration STOPs. The note-write override keeps the engine's stage marker the only diagnosis a
// stopped revise leaves (ADR 0030 decision 4).
function coldEntryBlock(a, task, history) {
  const last = history[history.length - 1]
  const integ = history.filter((r) => r.stage === 'integration').map((r) => r.round)
  return `

COLD ENTRY (ADR 0030 decision 3): this revise is its own call, launched after the Integration re-review
rejected this approved branch${integ.length ? ` (round ${integ.join(', ')})` : ''}, possibly long after the tree was last used.
${branchTreeSetup(a, task, true, true)}
The latest round below ${last && last.stage === 'integration' ? "is the Integration re-review's" : 'follows an Integration re-review rejection'}: fix it on the branch and push; never merge
origin/${defaultBranch(a)} yourself — the lead re-integrates.
The branch may carry an Integration merge, and every later Integration pins its anchor on this history:
push plainly; never rebase or force-push; a rejected push returns blocked.
Do not write the task note in this call — this overrides the verification loop's last step; return the
diagnosis, and the engine records it with its stage marker.`
}

// ---- Helpers ----------------------------------------------------------------

function shortAlias(slug) {
  // drop a leading "<project>-" segment for the branch name, mirroring the prose skill
  const i = slug.indexOf('-')
  return i === -1 ? slug : slug.slice(i + 1)
}

// Worktrees are created EXPLICITLY under the TARGET repo, not via isolation:'worktree'.
// Rationale: the harness's isolation:'worktree' worktrees the *session's* git root (proven
// empirically — from an ops/vault session it grabs ~/repos/workspaces, the wrong repo, and
// ignores repoPath). Anchoring the worktree on a.repoPath makes the engine correct from ANY
// launch location and places worktrees under <repoPath>/.claude/worktrees/ (where the daily
// reaper finds them). Cleanup is the reaper's job, not the harness's.
// ONE tree per task (ADR 0030, p12-4): this path is the task's tree for EVERY agent on it. The task's
// first agent creates it — the planner of a plan-gated task (taskTreeSetup), else the investigator of
// a read-only task (taskTreeSetup) or the implementer (worktreeSetup) — and every later agent reuses it;
// the review judge is handed the same path as context. taskTreeSetup locks it with the session's pid,
// which the reaper's live-pid check honours, so a plan-gated or read-only task's tree is never reaped
// mid-run. An ungated code-writing task's tree is created by worktreeSetup, which never locks it.
function worktreeDir(repoPath, slug) {
  return `${repoPath}/.claude/worktrees/${slug}`
}

// Optional per-rollout env bootstrap (env-bootstrap): a command run once, right after the agent enters its
// worktree, so every agent starts from a working interpreter + deps instead of each independently
// rediscovering an env fix (e.g. `poetry env use 3.11 && poetry install`). Empty/unset ⇒ returns '' so
// worktreeSetup renders BYTE-IDENTICAL to pre-feature behaviour (resume-cache invariant), exactly like
// baselineManifest / gateOverride. It runs in every arm (fresh OR reused worktree) — it's idempotent env
// setup, not a git op, so it does not touch the "reuse arms must not re-fetch/rebase" invariant below.
// taskTreeSetup renders the same command line inside its guarded block (it runs in the task tree or not
// at all); worktreeSetup keeps it after the toplevel check, where its GOLDEN bytes put it.
function envBootstrapStep(a) {
  if (!a.envBootstrap) return ''
  return `
  ${a.envBootstrap}   # one-time env bootstrap from the rollout (env_bootstrap): establish interpreter + deps`
}

// The branch the rollout builds on (args.defaultBranch): the repo's GitHub default, which the skill
// resolves from the remote and passes only when it is not 'main'. Fresh worktrees are cut from
// origin/<it>; `gh pr create` already targets that same default, so PRs need no explicit base.
// Unset/'main' renders every prompt BYTE-IDENTICAL to the pre-fix engine (resume-cache invariant), so
// each rollout that predates this argument replays from cache. The name is interpolated into bash, so
// it must be a plain ref name git would accept — a safe charset plus git's check-ref-format rules (no
// empty or dot-led component, no '..', no '.lock' component end, no trailing '/' or '.') — refused
// rather than quoted, so a bad value fails the run once instead of every task's worktree setup.
// Not named `baseBranch`: protocol 4 owns that name.
const BRANCH_NAME = /^(?!-)(?!\/)(?!.*\/\/)(?!.*\.\.)(?!\.)(?!.*\/\.)(?!.*\.lock(?:\/|$))(?!.*[/.]$)[A-Za-z0-9._\/-]+$/
function defaultBranch(a) {
  const b = a.defaultBranch || 'main'
  if (typeof b !== 'string' || !BRANCH_NAME.test(b)) {
    throw new Error(`defaultBranch: refusing ${refusedEcho(b)} — not a valid branch name`)
  }
  return b
}

// Bash the code-writing agents run as their FIRST action to enter an isolated worktree of the
// target repo. Resume-safe: reuse the dir if it exists, attach an existing branch, else create.
// On a plan-gated task the planner has usually created this tree already (taskTreeSetup), so arm 1
// reuses it; on an ungated one the implementer is the task's first agent and creates it. The bytes
// are GOLDEN-pinned (tests/default-branch.test.mjs): the lock, attach and refresh steps live in
// taskTreeSetup, never here.
function worktreeSetup(a, task) {
  const wt = worktreeDir(a.repoPath, task.slug)
  const br = `audit-fix/${shortAlias(task.slug)}`
  const base = `origin/${defaultBranch(a)}`
  return `First, set up your ISOLATED worktree of the TARGET repo (NOT the session repo). Run exactly, as ONE Bash command (the \`unset\` on its first line covers only that command):
  ${GIT_ENV_SCRUB} WT="${wt}"; BR="${br}"
  if [ -d "$WT" ]; then cd "$WT";
  elif git -C "${a.repoPath}" show-ref --verify --quiet "refs/heads/$BR"; then git -C "${a.repoPath}" worktree add "$WT" "$BR" && cd "$WT";
  else git -C "${a.repoPath}" fetch origin --quiet && git -C "${a.repoPath}" worktree add "$WT" -b "$BR" ${base} && cd "$WT"; fi
  git rev-parse --show-toplevel   # MUST print "$WT" (your worktree), NOT ${a.repoPath} (the main checkout) — STOP if it doesn't${envBootstrapStep(a)}
Work only inside this worktree: every git / edit / verifier / PR command runs from here. ALL file-tool
paths (Read/Edit/Write) must be under "$WT" — e.g. "$WT/src/foo.py". NEVER edit a "${a.repoPath}/…" path:
that is the MAIN checkout, and an edit there lands outside your branch, invisible to your PR — the failure
that looks like a "silent Edit no-op" but is really a wrong-tree edit. After any edit, confirm \`${GIT_ENV_SCRUB} git -C "$WT" diff\` shows it.
A FRESH worktree is branched from a freshly-fetched ${base} (NOT local HEAD) so it includes every
task that has already merged. The two reuse arms above are unchanged — they must NOT re-fetch or
rebase an in-flight branch on resume.`
}

// Bash the READ-ONLY agents (planner, plan judge, plan reviser, investigator) run as their FIRST action to
// enter the task's tree (ADR 0030, p12-4) — the same worktreeDir path worktreeSetup uses, so every agent on
// a task shares one tree and the plan is made on the base the code is built on. A code-writing task's tree
// is its audit-fix/<alias> branch (the same WT/BR lines and arms as worktreeSetup); a read-only task's is
// detached at origin/<base>.
// - self-heal (before the arms): when "$WT" is missing, unlock + prune its registration. A tree this setup
//   locked and someone then `rm -rf`'d stays registered, `worktree prune` skips locked entries, and every
//   later `worktree add` for the slug fails "missing but locked" — so without this, TASK_TREE_RULE (v)'s
//   re-run could never recover it.
// After the arms, guarded so nothing touches the main checkout when "$WT" is a stale plain directory or
// an arm failed (the shell must be IN "$WT" and "$WT" must be its own toplevel):
// - lock: unlock + lock with `pid $PPID` — the Bash tool's shell's parent is the long-lived claude session,
//   and the daily reaper skips a tree whose lock names a live pid (unlocking stale ones). Re-locking each
//   render refreshes the pid; `lock` on a locked tree exits 128, hence the unlock first.
// - attach (code-writing only): a detached tree (a read-only → code-writing scope flip) is put on $BR —
//   the existing branch, else a new one at HEAD — so no commit is lost.
// - refresh (refresh=true: planner, investigator): fetch first (a failure skips every later check), then
//   fast-forward to origin/<base> only when the tree has no tracked changes and HEAD is an ancestor (no
//   commits of its own); the command is picked at run time — `merge --ff-only` on a branch, `checkout
//   --detach` only when already detached — so a branch tree is never detached. Untracked files (a verifier
//   artefact, an in-project venv) do not block it; one in the way makes git refuse, and that is reported.
//   Any skip prints `tree NOT refreshed: <why>; N behind origin/<base> as last fetched` for the agent to
//   quote. The judge and reviser (refresh=false) never move the tree to a new commit.
// - `tree base: <sha>`: the commit the agent is reading — the planner's `Planned on:`, which the plan judge
//   compares with its own to catch a tree recreated or moved since planning.
// - env bootstrap (refresh=true only): last inside the guard, so it runs in "$WT" or not at all — never in
//   the caller's cwd after a failed fetch/add, nor in a stale plain dir where `poetry install` / `npm
//   install` would walk up to the main checkout's project.
// The implementer prompts do not call this (their worktreeSetup bytes are GOLDEN-pinned). With no
// a.repoPath (the cap sweep's call shape) it still renders; a bad defaultBranch throws, as there.
// The self-heal and lock lines are shared with branchTreeSetup (p12-6) through treeSelfHeal and
// treeLockLines; this setup's bytes are pinned (prompt-invariants), so the refactor moved no byte.
function taskTreeSetup(a, task, refresh) {
  const wt = worktreeDir(a.repoPath, task.slug)
  const br = `audit-fix/${shortAlias(task.slug)}`
  const base = `origin/${defaultBranch(a)}`
  const code = task.scope !== 'read-only'
  const g = 'git -C "$WT"'
  const skip = 'why="fast-forward refused (untracked file in the way?)"'
  const cmd = [
    code ? `${GIT_ENV_SCRUB} WT="${wt}"; BR="${br}"` : `${GIT_ENV_SCRUB} WT="${wt}"`,
    treeSelfHeal(a),
    'if [ -d "$WT" ]; then cd "$WT";',
    ...(code ? [`elif git -C "${a.repoPath}" show-ref --verify --quiet "refs/heads/$BR"; then git -C "${a.repoPath}" worktree add "$WT" "$BR" && cd "$WT";`] : []),
    code
      ? `else git -C "${a.repoPath}" fetch origin --quiet && git -C "${a.repoPath}" worktree add "$WT" -b "$BR" ${base} && cd "$WT"; fi`
      : `else git -C "${a.repoPath}" fetch origin --quiet && git -C "${a.repoPath}" worktree add --detach "$WT" ${base} && cd "$WT"; fi`,
    `if [ -d "$WT" ] && [ "$(${g} rev-parse --show-toplevel 2>/dev/null)" = "$(pwd -P)" ]; then`,
    ...treeLockLines(g),
    ...(code ? [`  if ! ${g} symbolic-ref -q HEAD >/dev/null; then { if ${g} show-ref --verify --quiet "refs/heads/$BR"; then ${g} checkout --quiet "$BR"; else ${g} checkout --quiet -b "$BR"; fi; } || echo "tree NOT attached to $BR: checkout failed"; fi`] : []),
    ...(refresh ? [
      '  why=""',
      `  if ! ${g} fetch origin --quiet; then why="fetch failed"`,
      `  elif [ -n "$(${g} status --porcelain --untracked-files=no)" ]; then why="dirty (tracked changes)"`,
      `  elif ! ${g} merge-base --is-ancestor HEAD ${base}; then why="own commits"`,
      `  elif ${g} symbolic-ref -q HEAD >/dev/null; then ${g} merge --ff-only --quiet ${base} || ${skip}`,
      `  else ${g} checkout --quiet --detach ${base} || ${skip}; fi`,
      `  [ -z "$why" ] || echo "tree NOT refreshed: $why; $(${g} rev-list --count HEAD..${base}) behind ${base} as last fetched"`,
    ] : []),
    `  echo "tree base: $(${g} rev-parse HEAD)"`,
    ...(refresh && a.envBootstrap ? ['  ' + envBootstrapStep(a).trimStart()] : []),
    'fi',
    `git rev-parse --show-toplevel   # MUST print "$WT" (the task tree), NOT ${a.repoPath} (the main checkout) — STOP if it doesn't`,
  ]
  const kind = code
    ? `on branch ${br} (the implementer builds on it later)`
    : 'detached for this read-only task (a tree an earlier code-writing scope left on its branch stays there)'
  const moves = refresh
    ? `fast-forwards it to ${base} only when it has no tracked changes and no commits of its own, and otherwise
prints a \`tree NOT refreshed: <why>; N behind ${base} as last fetched\` line — quote that line verbatim
where your instructions below say so`
    : `never moves it to a new commit`
  return `First, enter this task's tree (ADR 0030). Run exactly, as ONE Bash command (the \`unset\` on its first line covers only that command):
${cmd.map((l) => '  ' + l).join('\n')}
This is the ONE worktree every agent on this task shares, ${kind}, first cut from a freshly fetched ${base}.
The setup reuses an existing tree and ${moves}. It locks the tree against the daily worktree reaper and
ends by printing \`tree base: <sha>\`, the commit you are reading. Every repo read and command runs in this
tree, never in the project's shared checkout at "${a.repoPath}", which may be stale.`
}

// The self-heal both tree setups run before their arms (see taskTreeSetup): a locked tree someone
// `rm -rf`'d stays registered, and every later `worktree add` for the slug fails "missing but locked".
function treeSelfHeal(a) {
  return `[ -d "$WT" ] || { git -C "${a.repoPath}" worktree unlock "$WT" 2>/dev/null; git -C "${a.repoPath}" worktree prune; }`
}

// The reaper lock both tree setups take inside their guard (see taskTreeSetup), indented for it.
function treeLockLines(g) {
  return [
    `  ${g} worktree unlock "$WT" 2>/dev/null`,
    `  ${g} worktree lock --reason "pid $PPID thread:execute task tree" "$WT" 2>/dev/null || echo "tree NOT locked against the daily reaper"`,
  ]
}

// Bash the agents that work on an APPROVED task's existing PR branch run first (p12-6): the integrator
// and the Integration judge, and the seeded (cold-entry) reviser. Unlike taskTreeSetup it never cuts a
// branch from origin/<default>: the branch is the PR's, so the arms reuse "$WT", re-attach the local
// $BR, or track origin/$BR after a fetch, and otherwise print a STOP. Inside the same guard as
// taskTreeSetup: the pid lock, the tree put on $BR (a detached or wrong-branch tree), `tree head:`, and
// the env bootstrap last (bootstrap=true: the code-writing agents; the judge only reads).
// ff=true (the seeded reviser only): after the checkout, fetch and fast-forward $BR to origin/$BR, so a
// tree reused as it was (or a local $BR left behind) never misses commits an Integration pushed since. A
// divergence is a STOP, never a rebase or a force; local commits origin lacks (a dead reviser's unpushed
// work) stay, and the plain push carries them. `--no-autostash` (p14-3, as merge-task.sh's): under
// `merge.autoStash=true` a modified tracked file the fast-forward touches would be stashed, the tree moved
// and the edit re-applied on top, so the reviser would build on a change silently carried across; with it
// git refuses and the STOP line prints, the tree and the edit left as they were. A modified file the
// fast-forward does not touch stays in place, as on any checkout. The integrator gets no fast-forward
// here: its merge step stashes leftovers first, then fast-forwards under the same divergence STOP.
// p46-5 (G-scope): its shared-checkout rule gives the reason taskTreeSetup and TASK_TREE_RULE (i) give. It renders in the
// seeded reviser, a builder that can draw a Fable arm, and in Integration's two prompts, where the change is taken too.
function branchTreeSetup(a, task, bootstrap, ff) {
  const wt = worktreeDir(a.repoPath, task.slug)
  const br = `audit-fix/${shortAlias(task.slug)}`
  const g = 'git -C "$WT"'
  const cmd = [
    `${GIT_ENV_SCRUB} WT="${wt}"; BR="${br}"`,
    treeSelfHeal(a),
    'if [ -d "$WT" ]; then cd "$WT";',
    `elif git -C "${a.repoPath}" show-ref --verify --quiet "refs/heads/$BR"; then git -C "${a.repoPath}" worktree add "$WT" "$BR" && cd "$WT";`,
    `elif git -C "${a.repoPath}" fetch origin --quiet && git -C "${a.repoPath}" show-ref --verify --quiet "refs/remotes/origin/$BR"; then git -C "${a.repoPath}" worktree add --track -b "$BR" "$WT" "origin/$BR" && cd "$WT";`,
    'else echo "tree NOT attached: neither $BR nor origin/$BR exists — STOP"; fi',
    `if [ -d "$WT" ] && [ "$(${g} rev-parse --show-toplevel 2>/dev/null)" = "$(pwd -P)" ]; then`,
    ...treeLockLines(g),
    `  if [ "$(${g} symbolic-ref -q --short HEAD)" != "$BR" ]; then { if ${g} show-ref --verify --quiet "refs/heads/$BR"; then ${g} checkout --quiet "$BR"; else ${g} checkout --quiet --track -b "$BR" "origin/$BR"; fi; } || echo "tree NOT on $BR: checkout failed — STOP"; fi`,
    ...(ff ? [
      `  if [ "$(${g} symbolic-ref -q --short HEAD)" = "$BR" ]; then`,
      `    if ! ${g} fetch origin --quiet; then echo "tree NOT fast-forwarded: fetch origin failed — STOP"`,
      `    elif ! ${g} show-ref --verify --quiet "refs/remotes/origin/$BR"; then echo "tree NOT fast-forwarded: origin/$BR does not exist — STOP"`,
      `    elif ! ${g} merge-base --is-ancestor HEAD "origin/$BR" && ! ${g} merge-base --is-ancestor "origin/$BR" HEAD; then echo "tree NOT fast-forwarded: $BR has diverged from origin/$BR — never rebase or force-push; STOP"`,
      `    elif ! ${g} merge --ff-only --no-autostash --quiet "origin/$BR"; then echo "tree NOT fast-forwarded to origin/$BR: local changes in the way — STOP"; fi`,
      '  fi',
    ] : []),
    `  echo "tree head: $(${g} rev-parse HEAD)"`,
    ...(bootstrap && a.envBootstrap ? ['  ' + envBootstrapStep(a).trimStart()] : []),
    'fi',
    `git rev-parse --show-toplevel   # MUST print "$WT" (the task tree), NOT ${a.repoPath} (the main checkout) — STOP if it doesn't`,
  ]
  return `Enter this task's tree (ADR 0030) first. Run exactly, as ONE Bash command (the \`unset\` on its first line covers only that command):
${cmd.map((l) => '  ' + l).join('\n')}
This is the task's ONE worktree, on its PR branch ${br}. The setup reuses it, re-attaches the local branch,
or tracks origin/${br} after a fetch; it never cuts a new branch from the default branch. It locks the tree
against the daily worktree reaper, puts it on ${br}${ff ? `, fast-forwards it to origin/${br} (never past a divergence)` : ''} and prints \`tree head: <sha>\`. Any printed line that
ends in STOP (or a toplevel that is not the task tree) means: change nothing, and return blocked with that
line as your diagnosis. Every repo read and command runs in this tree, never in the project's shared
checkout at "${a.repoPath}", which may be stale, dirty or on another branch.`
}

// ---- The ladder (ADR 0029, as amended by ADR 0079) ----------------------------
// The operator's ladder is the ONE place models and efforts live: named rungs, bottom first, each a model
// (a tier alias, never a version) plus the efforts of the code-writing roles (`effort`: planner, plan
// reviser, implementer, reviser, read-only investigator), the plan-gate judge (`judge`) and the master
// review (`review`). Rungs may share a model, so an effort step and a model step are the same kind of move.
// The top rung is the ceiling: there is no other cap, and a quota that runs out is an edit to the file.
// - Plan model (ADR 0079 decision 1): a rung may name `plan`, the model its planner, plan reviser and plan
//   judge run on, at OWN_EFFORT; the judge rides with the planner. A rung that names none plans on its own model
//   at its own `effort` (planOn). A plan-stage climb still moves the rung (so implement and review start higher)
//   and leaves the planner's dispatch as it was only when planOn gives the same model and effort on both rungs.
// - Role models (decision 3): the ladder's optional `roles` gives a role (LADDER_ROLES) its own model in place
//   of the rung's: at OWN_EFFORT when it differs from the rung's model, at the rung's own effort for that role
//   when it names it. On an all-Fable rung (allFable) the rung wins for every role (decision 4, settled #3).
// - runOn(st, role) is the one place a dispatch reads its model and effort; integrationRungOf picks the rung
//   Integration runs on: the highest one that is not all-Fable, the top when every rung is (decision 2).
// - Arms and no-op climbs (decisions 3 and 4, p46-2): args.task.arms is the task's stamped arms (reconcile draws them
//   by the task's name at its first dispatch; the engine never draws). armOf is the one place an arm is read: an
//   opus or fable arm is the role's own model and wins over `roles`, below an all-Fable rung (ownModel). A role on
//   its own model that is not the rung's (fixedPass: a Fable arm, or a `roles` model) has no stronger pass to climb
//   to: the stage's climb that would strengthen it is recorded as a no-op { stage, from, to: from } and the rung
//   stays (escalate), its retry gets CAPPED_RETRY_ITERATIONS, and the builder's first pass runs the full loop.
//
// Per call, no snapshot (decision 6). The lead runs ladder.py at each call's start and passes its JSON (its engine
// view: share is the resolved Fable ceiling, p46-10) as args.ladder; the call keeps it to the end, and a resume
// re-passes it. With none, BUILT_IN_LADDER applies
// (ladder.py's built-in, pinned equal by tests/ladder.test.mjs): two Opus rungs, nothing above Opus, no max.
//
// A task's state (rungState) is mutable and shared by every layer of the call: the rung it STARTED on, the
// rung it is AT, the stages that CLIMBED and every dispatch it RAN.
// - Start (decision 4): the task's `rung:` names its starting rung (default the bottom one). A name the
//   ladder lacks is read as the top rung and reported as drift. A note with no `rung:` still carries the
//   pre-3.0.0 stamps, so the legacy `model: fable` or `effort: xhigh | max` starts on the top rung (p13-3's
//   mapping; one place, startRung, for the lead's args and for an old call's resume alike).
// - Climb (decision 3): each stage — plan, implement, review — climbs one rung at its FIRST evidence of
//   hardness, once per call, never past the top: a planner that produced no plan, a plan-judge `changes`, a
//   red one-shot or a blocked first implementer pass, a blocked investigator, a review-judge `changes`. On
//   the top rung the climb is recorded as a no-op. A gate stop and a dead agent are never evidence, and nor
//   is a plan judge's gates-only bounce (ADR 0038, planLoop).
// - Effort and judges: every dispatch reads the CURRENT rung (runOn, through implEffort and judgeEffort), so a
//   climb carries the model and every role's effort at once, judges included, but for a plan or role model.
// - Verify shape: below the top, the implement stage's first pass verifies one-shot (verifyBlock); the retry
//   after a real climb keeps the full max_iterations, which is what the hand-over buys. On the top rung
//   every pass runs the full loop, so its first pass has ALREADY spent a full budget: its same-rung retry
//   gets CAPPED_RETRY_ITERATIONS, never a second full one.
// - Record (decision 7): rungRecord → the row's startRung, rung and climbs; reconcile stamps `rung:` with
//   the rung reached, so a re-dispatch starts there and never re-pays the lower rungs.
const LADDER_MODELS = ['opus', 'fable']   // ladder.py's MODELS (tests/ladder.test.mjs pins them equal)
const LADDER_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']
// ladder.py's ROLES (tests/ladder.test.mjs pins them equal): the roles args.ladder.roles may give their own model.
const LADDER_ROLES = ['master-review', 'builder', 'investigator']
// ladder.py's SHARE_ROLES (tests/ladder.test.mjs pins them equal): the roles args.ladder.share may give a Fable share,
// each its resolved Fable ceiling (p46-10: rollouts.toml's fable_ceiling_<role> / 100, else the ladder's [share] seed).
// The engine never draws (reconcile-rollout.py does, at a task's first dispatch, and stamps `arms:`): it validates the
// share, and reads only share['master-review'], as the operator's files naming Fable for a doubled master review's first
// reviewer (fableNamedForReview, p52-2).
const LADDER_SHARE_ROLES = ['master-review', 'builder', 'investigator', 'lead']
// The roles args.task.arms may place in an arm (ADR 0079 decision 3): the drawn roles the engine dispatches. Never the
// planner or the plan judge (planning is never drawn) and never the lead (no dispatch the engine makes).
const ARM_ROLES = ['master-review', 'builder', 'investigator']
// An arm: the role's own model for this task, or `none` (in no arm: it takes `roles`, then the rung).
const ARM_VALUES = ['opus', 'fable', 'none']
// The effort a model of its own runs at: a rung's plan model, and a role model that is not the rung's (ADR 0079,
// "Fable's effort is high on every rung").
const OWN_EFFORT = 'high'
// A rung name is written raw into YAML frontmatter (`rung: <name>`), so it is a plain lowercase token that
// YAML reads back as the same string: ladder.py's NAME_RE and YAML_WORDS, and reconcile-rollout.py's
// is_rung_name (tests/ladder.test.mjs L9 feeds all three the same names and pins that they agree).
const LADDER_NAME = /^[a-z][a-z0-9._-]*$/
const LADDER_YAML_WORDS = ['true', 'false', 'yes', 'no', 'on', 'off', 'y', 'n', 'null']
const BUILT_IN_LADDER = {
  source: 'built-in',
  rungs: [
    { name: 'opus-high', model: 'opus', effort: 'high', judge: 'high', review: 'xhigh' },
    { name: 'opus-xhigh', model: 'opus', effort: 'xhigh', judge: 'high', review: 'xhigh' },
  ],
}
const STAGES = ['plan', 'implement', 'review']
// The top-rung retry's budget: one fix-and-re-verify cycle. See implement().
const CAPPED_RETRY_ITERATIONS = 2

function rungName(s) {
  return typeof s === 'string' && LADDER_NAME.test(s) && !LADDER_YAML_WORDS.includes(s)
}

// The args refusal (p32-1, execute § 4.5 *Args refusal*). Every refusal the entry makes before any dispatch (args
// that are not JSON or not one object, a bad defaultBranch, the pre-p12-5 shape, task, mode, ladder, verifySlot,
// securityCheck, integration or task.resume) is thrown as argsRefused(why): its message starts with ARGS_REFUSED, so a notification the runtime wraps
// (`Error: …`) or cuts still carries it, and the lead matches it by contains. Such a call dispatched nothing and the
// same args are refused again, so the lead never reads it as a *Lost call* (a resume, a dead-call set-aside, an
// automatic retry): it drops the runId and redoes the launch as a Lead error (a halt only at its bound). A throw after
// dispatch is caught into a row instead.
const ARGS_REFUSED = 'thread:args-refused'
function argsRefused(why) {
  return new Error(`${ARGS_REFUSED}: ${why}`)
}

// A refused value, as a refusal or a refusing log line echoes it (p32-1): its JSON, exactly as JSON.stringify writes
// it up to 200 characters; a longer one is cut there, marked `…` and its full length given, so one bad value never
// floods the line the lead prints verbatim (§ 4.5 *Args refusal* step (5)). A value JSON cannot write (undefined)
// echoes as its type.
function refusedEcho(v) {
  let s
  try { s = JSON.stringify(v) } catch (e) { s = undefined }
  if (s === undefined) return typeof v
  return cutEcho(s, 200)
}
// An echo's text cut at `max` characters, marked `…` and its full length given; a shorter one as it is.
function cutEcho(s, max) {
  return s.length > max ? `${s.slice(0, max)}… (${s.length} characters)` : s
}

// args.ladder: '' when usable (or absent), else why not. A bad value is a lead bug: the orchestration
// refuses it before any dispatch (argsRefused), in both modes.
function ladderArgsError(l) {
  if (l === undefined || l === null) return ''
  if (!l || typeof l !== 'object' || Array.isArray(l)) return `must be one object { source, rungs }, got ${refusedEcho(l)}`
  if (typeof l.source !== 'string' || !l.source) return `source must be a non-empty string, got ${refusedEcho(l.source)}`
  if (!Array.isArray(l.rungs) || !l.rungs.length) return 'rungs must be a non-empty array, bottom rung first'
  const seen = []
  for (let i = 0; i < l.rungs.length; i++) {
    const r = l.rungs[i]
    const at = `rung ${i + 1}`
    if (!r || typeof r !== 'object' || Array.isArray(r)) return `${at} must be an object { name, model, effort, judge, review }`
    if (!rungName(r.name)) return `${at}: name ${refusedEcho(r.name)} must be lowercase [a-z][a-z0-9._-]* and not a YAML word`
    if (seen.includes(r.name)) return `${at}: duplicate name ${refusedEcho(r.name)}`
    seen.push(r.name)
    if (!LADDER_MODELS.includes(r.model)) return `${at} (${r.name}): unknown model ${refusedEcho(r.model)} (known: ${LADDER_MODELS.join(', ')})`
    for (const k of ['effort', 'judge', 'review']) {
      if (!LADDER_EFFORTS.includes(r[k])) return `${at} (${r.name}): ${k} ${refusedEcho(r[k])} is not one of ${LADDER_EFFORTS.join(', ')}`
    }
    if (r.plan !== undefined && !LADDER_MODELS.includes(r.plan)) return `${at} (${r.name}): unknown plan model ${refusedEcho(r.plan)} (known: ${LADDER_MODELS.join(', ')})`
  }
  if (l.roles !== undefined) {
    if (!l.roles || typeof l.roles !== 'object' || Array.isArray(l.roles)) return `roles must be one object { <role>: <model> }, got ${refusedEcho(l.roles)}`
    for (const k of Object.keys(l.roles)) {
      if (!LADDER_ROLES.includes(k)) return `roles: unknown role ${refusedEcho(k)} (known: ${LADDER_ROLES.join(', ')})`
      if (!LADDER_MODELS.includes(l.roles[k])) return `roles: ${k}: unknown model ${refusedEcho(l.roles[k])} (known: ${LADDER_MODELS.join(', ')})`
    }
  }
  if (l.share !== undefined) {
    if (!l.share || typeof l.share !== 'object' || Array.isArray(l.share)) return `share must be one object { <role>: <number> }, got ${refusedEcho(l.share)}`
    for (const k of Object.keys(l.share)) {
      if (!LADDER_SHARE_ROLES.includes(k)) return `share: unknown role ${refusedEcho(k)} (known: ${LADDER_SHARE_ROLES.join(', ')})`
      const v = l.share[k]
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) return `share: ${k}: ${refusedEcho(v)} is not a number in [0, 1]`
    }
  }
  return ''
}

// args.task.arms (ADR 0079 decision 3, p46-2): '' when absent (or null) or usable, else why not. One object of
// { <ARM_ROLES>: opus | fable | none }: the stamp reconcile-rollout.py mark-started prints as the task's arms line.
// The planner, the plan judge and the lead are refused. A bad value is a lead bug, refused before any dispatch in both
// modes (argsRefused); mode 'integrate' then ignores it.
function taskArmsError(arms) {
  if (arms === undefined || arms === null) return ''
  if (typeof arms !== 'object' || Array.isArray(arms)) return `must be one object { <role>: ${ARM_VALUES.join(' | ')} }, got ${refusedEcho(arms)}`
  for (const k of Object.keys(arms)) {
    if (!ARM_ROLES.includes(k)) return `unknown role ${refusedEcho(k)} (known: ${ARM_ROLES.join(', ')}; the planner, the plan judge and the lead take no arm here)`
    if (!ARM_VALUES.includes(arms[k])) return `${k}: ${refusedEcho(arms[k])} is not one of ${ARM_VALUES.join(', ')}`
  }
  return ''
}

// args.task.unreachable (p52-2, ADR 0081 d2): '' when absent, true or false, else why not. The lead passes true from
// mark-started's `<slug>: unreachable true` line (the note's sticky stamp) and omits the key otherwise, so null is refused
// with any other shape. A bad value is a lead bug, refused before any dispatch in both modes (argsRefused); mode
// 'integrate' then ignores it.
function taskUnreachableError(v) {
  if (v === undefined || v === true || v === false) return ''
  return `must be true or false, or left out, got ${refusedEcho(v)}`
}

// args.task.planSeed (p65-2): '' when absent (undefined), else why not, in this order: any seed in mode 'integrate'; not
// one object (null included); a task call that is not plan-gated; a seeded revise (task.resume); an unknown key; then
// each field's shape, plan-seed.py's `seed` as it prints it. A bad value is a lead bug, refused before any dispatch
// (argsRefused). No reason echoes the plan text (plan, a bounce's judged), and every other echo is refusedEcho's, so the
// refusal stays one short line.
const PLAN_SEED_KEYS = ['plan', 'planRoundsUsed', 'climbed', 'bounces', 'unreachable', 'from']
// plan-seed.py's BOUNCES_MAX.
const PLAN_SEED_BOUNCES_MAX = 8
// A Workflow runId with no `..` (reconcile-rollout.py BIND_RUN_ID_RE, which plan-seed.py checks its --run-id against).
const PLAN_SEED_RUN_ID = /^wf_[A-Za-z0-9][A-Za-z0-9_.-]*$/
function taskPlanSeedError(task, mode) {
  const s = task.planSeed
  if (s === undefined) return ''
  if (mode === 'integrate') return "only in a task call, never mode 'integrate'"
  if (!s || typeof s !== 'object' || Array.isArray(s)) return `must be one object { ${PLAN_SEED_KEYS.join(', ')} }, got ${refusedEcho(s)}`
  if (task.planGate !== true) return 'only on a plan-gated task call (task.planGate true)'
  if (task.resume !== undefined) return 'never with task.resume (a seeded revise takes no plan)'
  const unknown = Object.keys(s).find((k) => !PLAN_SEED_KEYS.includes(k))
  if (unknown !== undefined) return `unknown key ${refusedEcho(unknown)} (known: ${PLAN_SEED_KEYS.join(', ')})`
  if (typeof s.plan !== 'string' || !s.plan.trim()) return `plan must be a non-empty string, got ${typeof s.plan === 'string' ? 'a blank string' : s.plan === null ? 'null' : typeof s.plan}`
  if (!Number.isInteger(s.planRoundsUsed) || s.planRoundsUsed < 1) return `planRoundsUsed must be an integer >= 1, got ${refusedEcho(s.planRoundsUsed)}`
  if (typeof s.climbed !== 'boolean') return `climbed must be true or false, got ${refusedEcho(s.climbed)}`
  const b = s.bounces
  const bounceOk = (x) => !!x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).every((k) => k === 'gateBounce' || k === 'judged') &&
    Array.isArray(x.gateBounce) && x.gateBounce.length > 0 && x.gateBounce.every((g) => typeof g === 'string') && typeof x.judged === 'string'
  if (!Array.isArray(b) || b.length > PLAN_SEED_BOUNCES_MAX || !b.every(bounceOk)) {
    return `bounces must be an array of at most ${PLAN_SEED_BOUNCES_MAX} { gateBounce: a non-empty array of strings, judged: the plan text it judged }, got ` +
      (!Array.isArray(b) ? (b === null ? 'null' : typeof b) : b.length > PLAN_SEED_BOUNCES_MAX ? `${b.length} entries` : `a bad entry at ${b.findIndex((x) => !bounceOk(x))}`)
  }
  const u = s.unreachable
  if (!u || typeof u !== 'object' || Array.isArray(u) || Object.keys(u).length !== 2 || typeof u.plan !== 'boolean' || typeof u.judge !== 'boolean') {
    return `unreachable must be exactly { plan: true|false, judge: true|false }, got ${refusedEcho(u)}`
  }
  if (typeof s.from !== 'string' || !PLAN_SEED_RUN_ID.test(s.from) || s.from.includes('..')) {
    return `from must be the Workflow runId the seed was read from (wf_[A-Za-z0-9][A-Za-z0-9_.-]*, no ..), got ${refusedEcho(s.from)}`
  }
  return ''
}

// args.unreachablePaths (p52-1, ADR 0081 d1): '' when absent (or null) or usable, else why not. The repo's
// `unreachable_paths` exactly as rollout-settings.py resolves it: an array of at most UNREACHABLE_GLOBS_MAX globs, each
// one unreachableGlobProblem passes (rollout-settings.py's glob_problem, ported), none twice. A bad value is a lead bug,
// refused before any dispatch in both modes (argsRefused): the list is a backstop, so it is never read as absent.
const UNREACHABLE_GLOBS_MAX = 64   // rollout-settings.py's MAX_INERT_GLOBS
function unreachableGlobProblem(g) {
  if (typeof g !== 'string') return `is not a string (got ${refusedEcho(g)})`
  if (!g) return 'is empty'
  if (g.length > 200) return `is ${g.length} characters (at most 200)`
  if (g !== g.trim()) return 'has leading or trailing whitespace'
  if (/[\u0000-\u001f\u007f]/.test(g)) return 'holds a control character'
  if (g.includes('\\')) return 'holds a backslash'
  if ('/:!'.includes(g[0])) return `starts with ${JSON.stringify(g[0])} (a glob is repo-relative, with no pathspec magic or negation)`
  if (g.endsWith('/')) return `ends in / (write ${JSON.stringify(g + '**')})`
  if (g.split('/').some((seg) => seg === '' || seg === '.' || seg === '..')) return 'has an empty, . or .. segment'
  return ''
}
function unreachablePathsError(v) {
  if (v === undefined || v === null) return ''
  if (!Array.isArray(v)) return `must be an array of git pathspec globs (rollout-settings.py's unreachable_paths.value), got ${refusedEcho(v)}`
  if (v.length > UNREACHABLE_GLOBS_MAX) return `holds ${v.length} globs (at most ${UNREACHABLE_GLOBS_MAX})`
  for (const g of v) {
    const why = unreachableGlobProblem(g)
    if (why) return `the glob ${refusedEcho(g)} ${why}`
    // A class git reads but a regex cannot (a range out of order): refused, never matched as nothing. The reader refuses
    // it first (rollout-settings.py's glob_class_problem builds each class as this port does), naming the file's line.
    try { unreachableGlobRe(g) } catch (e) { return `the glob ${refusedEcho(g)} cannot be read as a glob (${(e && e.message) || e})` }
  }
  const dup = v.find((g, i) => v.indexOf(g) !== i)
  if (dup !== undefined) return `the glob ${refusedEcho(dup)} is listed twice`
  return ''
}
// git's `:(glob)` match of `glob` against a repo-relative `path`: inert-paths.py's glob_match, ported (wildmatch with
// pathname semantics). A `**` segment matches any run of directories (the last one, everything below), `*` any run of
// characters but `/`, `?` one, `[…]` a class (`!` or `^` negates it); anything else is literal.
function unreachableGlobRe(glob) {
  const seg = (s) => {
    let out = ''
    for (let i = 0; i < s.length; i++) {
      const c = s[i]
      if (c === '*') out += '[^/]*'
      else if (c === '?') out += '[^/]'
      else if (c === '[' && s.indexOf(']', i + 2) >= 0) {
        const j = s.indexOf(']', i + 2)
        let body = s.slice(i + 1, j)
        const neg = body[0] === '!' || body[0] === '^'
        if (neg) body = body.slice(1)
        out += '[' + (neg ? '^' : '') + body.replace(/[\\\]\[^]/g, (m) => '\\' + m) + ']'
        i = j
      } else out += c.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')
    }
    return out
  }
  const segs = glob.split('/')
  const parts = segs.map((s, k) => {
    const last = k === segs.length - 1
    if (s === '**') return last ? '.*' : '(?:[^/]*/)*'
    return seg(s) + (last ? '' : '/')
  })
  return new RegExp('^' + parts.join('') + '$', 's')
}
function unreachableGlobMatch(glob, path) {
  return unreachableGlobRe(glob).test(path)
}

// args.verifySlot (p23-4): '' when usable, else why not. Required (estate ADR 0009 d4): absent or null is refused.
// Exactly { script, slots }: the absolute, single-line path of verify-slot.py (never under a bare /skills/, an
// unexported plugin root) and an integer >= 1. Any other key (`priority` included: only integrationVerify sets
// it, on its own copy) is a lead bug, refused before any dispatch in both modes (argsRefused, execute § 4.5 *Args refusal*).
function verifySlotArgsError(v) {
  if (v === undefined || v === null) return `is required (estate ADR 0009 d4): pass this entry's verify-timeout verifySlot, verbatim (execute § 4)`
  if (typeof v !== 'object' || Array.isArray(v)) return `must be one object { script, slots }, got ${refusedEcho(v)}`
  const keys = Object.keys(v).sort()
  if (keys.length !== 2 || keys[0] !== 'script' || keys[1] !== 'slots') return `must hold exactly script and slots, got keys ${refusedEcho(Object.keys(v))}`
  if (typeof v.script === 'string' && v.script.startsWith('/skills/')) return `script ${refusedEcho(v.script)} sits under a bare /skills/: CLAUDE_PLUGIN_ROOT was empty (re-run by plugin-root.md rule 4)`
  if (typeof v.script !== 'string' || !v.script.startsWith('/') || /[\r\n]/.test(v.script) || v.script.split('/').pop() !== 'verify-slot.py') {
    return `script must be the absolute, single-line path of verify-slot.py, got ${refusedEcho(v.script)}`
  }
  if (!Number.isInteger(v.slots) || v.slots < 1) return `slots must be an integer >= 1, got ${refusedEcho(v.slots)}`
  return ''
}

// The call's ladder: the one the lead passed, else the built-in one.
function ladderOf(a) {
  return a && a.ladder !== undefined && a.ladder !== null ? a.ladder : BUILT_IN_LADDER
}

// { index, drift }: where the task starts on `ladder`, and its `rung:` when the ladder lacks it ('' else).
function startRung(task, ladder) {
  const names = ladder.rungs.map((r) => r.name)
  const top = names.length - 1
  const want = task ? task.rung : undefined
  if (want !== undefined && want !== null && want !== '') {
    const i = typeof want === 'string' ? names.indexOf(want) : -1
    return i >= 0 ? { index: i, drift: '' } : { index: top, drift: typeof want === 'string' ? want : JSON.stringify(want) }
  }
  const legacy = (v) => (v === undefined || v === null ? '' : String(v).trim().toLowerCase())
  const model = legacy(task && task.model)
  const effort = legacy(task && task.effort)
  return { index: model === 'fable' || effort === 'xhigh' || effort === 'max' ? top : 0, drift: '' }
}

// The task's rung state for one call (see above). Logs the drift once, when there is one.
function rungState(task, a) {
  const L = ladderOf(a)
  const s = startRung(task, L)
  if (s.drift) {
    log(`rung drift: ${task.slug}'s rung: ${s.drift} is not on the ladder (${L.source}) — read as the top rung ${L.rungs[L.rungs.length - 1].name}`)
  }
  // verdicts (p21-3): every master-review round this call judged, pushed by reviewLoop (reviewVerdictOf).
  // flakes (p29-9): every Flake the call's code-writing agents returned, pushed by runAgent (flakesOf).
  // arms (p46-2): the task's stamped arms (args.task.arms), read only through armOf.
  // unreachable (p52-1): the call's readings of an Unreachable surface, set by planLoop (plan, judge, planned) and runAgent
  // (result, paths), against args.unreachablePaths' globs; unreachableRow reads them into the row.
  // share (p52-2): args.ladder.share, the resolved Fable ceilings (p46-10), read only by fableNamedForReview. doubled (p52-2): set by reviewLoop at a round's
  // start once this call's mark or task.unreachable holds, sticky for the call; armOf reads it.
  // allowance (p46-3, ADR 0079 d7): absent until runAgent reads an allowance refusal, then { refused, fellBack } for the
  // rest of the call (every later Fable dispatch runs on Opus); rowRecord copies it onto the row.
  const arms = task && task.arms && typeof task.arms === 'object' ? { ...task.arms } : {}
  const globs = a && Array.isArray(a.unreachablePaths) ? a.unreachablePaths.slice() : []
  return {
    source: L.source, rungs: L.rungs, roles: L.roles || {}, share: L.share || {}, arms, start: s.index, at: s.index, climbs: [], ran: [], drift: s.drift, verdicts: [], flakes: [],
    unreachable: { globs, plan: false, judge: false, planned: false, result: false, paths: [] }, doubled: false,
  }
}

function cur(st) { return st.rungs[st.at] }
function onTop(st) { return st.at === st.rungs.length - 1 }
function climbOf(st, stage) { return st.climbs.find((c) => c.stage === stage) || null }
function rungRecord(st) {
  return { startRung: st.rungs[st.start].name, rung: cur(st).name, climbs: st.climbs.map((c) => ({ ...c })) }
}
// The record plus the call's drift and its dispatches: the row's five rung keys, the call's judged review
// rounds (p21-3) and its Flakes (p29-9), so every task-mode row carries them, a stage throw included. The call's
// allowance refusal (p46-3) only when it read one: a call that asked no Fable, or whose Fable ran, carries no key.
function rowRecord(st) {
  return {
    ...rungRecord(st), rungDrift: st.drift,
    ran: st.ran.map((x) => (x.asked ? { ...x, asked: { ...x.asked } } : { ...x })),
    reviewVerdicts: (st.verdicts || []).map((v) => ({ ...v, feedback: [...v.feedback] })),
    flakes: (st.flakes || []).map((f) => ({ ...f })),
    unreachable: unreachableRow(st),
    ...(st.allowance ? { allowance: { refused: [...st.allowance.refused], fellBack: st.allowance.fellBack } } : {}),
  }
}

// One judged master-review round as the row's reviewVerdicts entry (p21-3): its own bullets (a `changes` verdict's
// strings; an approve carries none) and the head the judge returned, a 7-40 hex string lowercased, else ''.
function reviewVerdictOf(round, verdict) {
  const h = typeof verdict.head === 'string' && /^[0-9a-f]{7,40}$/i.test(verdict.head) ? verdict.head.toLowerCase() : ''
  const feedback = verdict.verdict === 'changes' && Array.isArray(verdict.feedback) ? verdict.feedback.filter((f) => typeof f === 'string') : []
  return { round, verdict: verdict.verdict, head: h, feedback }
}

// The stage's climb (see above): once per stage per call, never past the top, where it is recorded as a
// no-op. Returns whether the rung MOVED. `role` is the role a climb would strengthen (the implement stage's builder
// or investigator, the review stage's reviser, the builder; none for the plan stage): when it runs on its own model
// (fixedPass), a climb would not strengthen it, so the climb is recorded as a no-op and the rung stays (ADR 0079
// decision 4). Prompt framing does not read this return: every builder derives its own from `st` and its stage
// (escalationContext off the stage's climb and fixedPass, verifyBlock off onTop, the implement climb and fixedPass).
// The one live consumer of the return is implement()'s retry budget.
function escalate(st, slug, stage, role) {
  if (climbOf(st, stage)) return false
  const from = cur(st).name
  if (fixedPass(st, role)) {
    st.climbs.push({ stage, from, to: from })
    log(`climb: ${slug} stays on ${from} (${stage}, a recorded no-op: ${role} runs on its own model)`)
    return false
  }
  if (!onTop(st)) st.at += 1
  const to = cur(st).name
  st.climbs.push({ stage, from, to })
  log(from === to
    ? `climb: ${slug} stays on the top rung ${to} (${stage}, a recorded no-op)`
    : `climb: ${slug} → ${to} (${stage})`)
  return from !== to
}

// The code-writing roles' effort, and a judge's ('judge' the plan gate, 'review' the master review), on
// the task's CURRENT rung.
function implEffort(st) { return cur(st).effort }
function judgeEffort(st, role) { return cur(st)[role] }

// A rung on which every role runs on Fable (ADR 0079 decision 2): its model is fable and it names no other plan model.
function allFable(rung) {
  return rung.model === 'fable' && (rung.plan === undefined || rung.plan === 'fable')
}
// The planner's { model, effort } on `rung` (plan and plan-revise): the rung's plan model at OWN_EFFORT when it names
// one, else the rung's own model at its own `effort`. runOn reads it for the planner, and planHeld on both rungs of a
// plan-stage climb.
function planOn(rung) {
  return rung.plan !== undefined ? { model: rung.plan, effort: OWN_EFFORT } : { model: rung.model, effort: rung.effort }
}
// The task's arm for a drawn `role` (args.task.arms, stamped by reconcile at the task's first dispatch): 'opus' or
// 'fable', or '' when the role sits in no arm (`none`, or no entry). The one place the engine reads an arm, so the
// exclusion from the draw is built here: a doubled master review (p52-2, ADR 0081 d2: an Unreachable surface) sits
// outside ADR 0079's draw, so its reviewers take the ladder's `roles`, then the rung.
function armOf(st, role) {
  if (role === 'master-review' && st.doubled) return ''
  const arms = st.arms || {}
  const v = Object.prototype.hasOwnProperty.call(arms, role) ? arms[role] : undefined
  return v === 'opus' || v === 'fable' ? v : ''
}
// The model `role` names for itself on the task's CURRENT rung, or undefined when it takes the rung's: on an all-Fable
// rung the rung wins for every role (decision 4); below it the role's arm wins, then the ladder's role model (st.roles).
function ownModel(st, role) {
  if (allFable(cur(st))) return undefined
  const arm = armOf(st, role)
  if (arm) return arm
  const roles = st.roles || {}
  return Object.prototype.hasOwnProperty.call(roles, role) ? roles[role] : undefined
}
// Whether `role` runs on its own model, not the rung's, below an all-Fable rung: a Fable arm on an Opus rung, or a
// `[role]` model that is not the rung's. A climb would not strengthen it, so escalate records the climb as a no-op,
// and its first pass runs the full verification loop (verifyBlock). No role (the plan stage) is never fixed.
function fixedPass(st, role) {
  if (!role) return false
  const own = ownModel(st, role)
  return own !== undefined && own !== cur(st).model
}
// { model, effort } for a dispatch `role` on the task's CURRENT rung, the one place a task-mode dispatch takes them
// (see the section header). role: 'planner' (plan and plan-revise), 'plan-judge', 'builder' (implement and
// revise), 'investigator' (the read-only task's agent) or 'master-review'. The planner runs on planOn, and the plan
// judge rides with it when the rung names a plan model; a role's own model (ownModel: its arm, then st.roles) wins
// below an all-Fable rung; else the rung's own model at its own effort for that role (implEffort, judgeEffort).
function runOn(st, role) {
  const rung = cur(st)
  if (role === 'planner' || (role === 'plan-judge' && rung.plan !== undefined)) return planOn(rung)
  const own = ownModel(st, role)
  if (own !== undefined && own !== rung.model) return { model: own, effort: OWN_EFFORT }
  const effort = role === 'plan-judge' ? judgeEffort(st, 'judge') : role === 'master-review' ? judgeEffort(st, 'review') : implEffort(st)
  return { model: rung.model, effort }
}
// A doubled master review (p52-2, ADR 0081 d2). Whether the operator's files name Fable for the master review: the
// ladder's `roles` gives the master review Fable, or its resolved Fable ceiling (args.ladder.share, p46-10: rollouts.toml's
// fable_ceiling_master_review, else the ladder's [share] seed) is above 0. Never on an all-Fable rung, where the
// rung runs every role. The engine cannot see the Login's room: a first reviewer on Fable that dies twice is read as an
// allowance refusal (p46-3, runAgent), so it reruns once on Opus and every later Fable dispatch of the call, a `[role]`
// second reviewer's included, runs on Opus at once.
function fableNamedForReview(st) {
  if (allFable(cur(st))) return false
  const roles = st.roles || {}
  const share = st.share || {}
  return roles['master-review'] === 'fable' || Number(share['master-review']) > 0
}
// The first reviewer's { model, effort }: Fable at OWN_EFFORT, outside the draw, when the file names it; else the task's
// own rung, as the second reviewer runs (runOn: review #6, never the Top rung).
function firstReviewerOn(st) {
  return fableNamedForReview(st) ? { model: 'fable', effort: OWN_EFFORT } : runOn(st, 'master-review')
}
// What marked the task, for a doubled round's prompt: this call's own mark (unreachableRow), else the stamp an earlier
// call left (task.unreachable).
function unreachableWhy(st) {
  const u = unreachableRow(st)
  if (!u.marked) return 'marked by an earlier call of this task'
  return `marked by ${u.by.join(', ')}${u.paths.length ? ': ' + u.paths.join(', ') : ''}`
}
// The rung Integration runs on (ADR 0079 decision 2, amending ADR 0029 decision 5): the highest rung that is not
// all-Fable, else (every rung is) the top. It takes no plan or role model: Integration keeps the rung's own.
function integrationRungOf(L) {
  for (let i = L.rungs.length - 1; i >= 0; i--) if (!allFable(L.rungs[i])) return L.rungs[i]
  return L.rungs[L.rungs.length - 1]
}

// ---- Dispatch resilience: transient agent death -----------------------------
// A terminal API/connection error (observed 2026-07-18: "API Error: Connection closed mid-response") kills
// the agent process mid-run, and the Workflow `agent()` global surfaces that as a `null` return. Left
// unguarded that null propagates into a later stage and throws (e.g. `null is not an object (evaluating
// 'prevImpl.prUrl')` when a dead implementer's null reaches reviewLoop), and the task is reported with the
// useless generic "workflow stage threw" diagnosis. runAgent() centralises the guard: it does ONE automatic
// in-run retry (connection deaths are near-always transient — the manual re-dispatch recovered first-try in
// every observed case), and if the agent is STILL dead it returns a distinguished `{ __dead: true }`
// sentinel instead of a raw null. Every layer below checks `.__dead` immediately after the call and converts
// it into a CLEAN transient block, so no stage ever dereferences a null and the cause is CLASSIFIED —
// reconcile then writes an actionable "re-dispatch cleanly" note instead of the generic stage-threw string.
//
// The Fable case (p46-3, ADR 0079 d7: an allowance refusal). A Login whose Fable allowance is spent refuses every Fable
// dispatch ("You've reached your Fable limit"), and the Workflow `agent()` hands the script the same bare null, twice
// (the journal's workflowProgress entry holds the text, readable only after the fact: reconcile's fold reads it as
// `refused`). So a Fable dispatch still dead after its retry is read as an allowance refusal: it runs once more on Opus
// (fallbackOn), labelled `<label> on-rung`, and every later Fable dispatch of the call runs on Opus at once under its own
// label, each recorded as fell back (`asked`, `fellBack` on its `ran` entry; the row's `allowance`). Only that rerun's
// own death is an allowance block (ALLOWANCE_DIAGNOSIS: the Login's general allowance is likely spent too); a redirected
// dispatch that dies is the plain transient block, most likely a connection drop. Nothing locks: it is never plan
// feedback and never a stop.
//
// A dead dispatch ends a resume's replay (p65-2). The Workflow cache is positional: on a resume the longest unchanged
// prefix of a call's agent() calls returns cached results, and the first edited, new, failed or never-started call and
// everything after it runs live. Each attempt is a call of its own (a key hashes the prompt, the opts and the call's
// occurrence count), so a death, runAgent's in-run retry of it included, sits in the prefix as a failed call, and a
// Fable planner that died and was redone on Opus leaves every later agent, the approving plan judge included, to run
// again. So the lead reads a plan that had passed out of the run's journal (plan-seed.py) and resumes with it as
// task.planSeed: seededPlan settles it, no plan-gate agent runs again, and the call goes on at implement.
const TRANSIENT_DIAGNOSIS =
  'transient infrastructure failure — the agent process died mid-run on a terminal API/connection error ' +
  '(e.g. "Connection closed mid-response"), NOT a task-authored blocker. Re-dispatch cleanly: the worktree ' +
  'and any committed work are reusable and a fresh dispatch of the same prompt should proceed normally.'
// ALLOWANCE_DIAGNOSIS opens with ALLOWANCE_MARK, reconcile-rollout.py's ALLOWANCE_MARK (reasonClass allowance, retry class
// quota) and lead-integrate.py's NO_BUDGET_OPENINGS entry. It holds no `transient infrastructure failure`, `quota`,
// `usage limit` or double quote, so neither a TRANSIENT_MARK reader nor a QUOTA_RE reader misreads it, and the lead can
// copy it into a ROLLOUT-STATUS reason.
const ALLOWANCE_MARK = 'allowance refusal'
const ALLOWANCE_DIAGNOSIS =
  'allowance refusal — a dispatch on Fable died twice, read as its Login\'s Fable allowance refused (ADR 0079 d7), ' +
  'and its rerun on Opus died too, so the Login\'s general allowance is likely spent as well. NOT a task-authored ' +
  'blocker and never plan feedback: the task re-enters by the automatic retry after its long cool-down; the worktree, ' +
  'branch and any PR are reusable.'
// The rerun's label suffix: reconcile-rollout.py's ON_RUNG_SUFFIX (both pinned by tests/contracts/execute-needs-you.test.mjs).
const FALLBACK_SUFFIX = ' on-rung'

// The classifier stop (p47-12, Watch ef8ad104 of chorus-rollout-2026-10-26: a safety classifier stopped one planner five
// times on exploit forms, each read as plan-rejected and re-entered). The allowance refusal's sibling: the model
// declined. A safety classifier that stops or withholds an agent's response leaves the agent running, and it returns
// its own block in its own words ("A safety classifier stopped this planning round partway through …"). Another pass
// on the same brief meets the same classifier, so the stop is never evidence of hardness and never retried in the call:
// runAgent reads it off the agent's own failure (classifierStopOf) and ends the call at once, `blocked` (never
// plan-blocked, never plan feedback) with classifierDiagnosis, which names the stage and the dispatch it stopped. No
// climb, no second pass, no plan revise, no review round. reconcile reads it as reasonClass `classifier`, and the
// automatic retry spends nothing on it: it is set aside for a person (lead-integrate.py's verdict, H5 `decide scope or
// defer`). A rescoped brief is a later dispatch's, never this one's retry. Task mode only: Integration reads none.
// CLASSIFIER_MARK is reconcile-rollout.py's CLASSIFIER_MARK and lead-integrate.py's NO_BUDGET_OPENINGS entry (pinned by
// tests/contracts/execute-needs-you.test.mjs).
const CLASSIFIER_MARK = 'classifier stop'
// The agent's own words, read only at their opening: a safety (or usage-policy) classifier named first and a stop verb in
// the same sentence. A block that names a classifier anywhere later (a verifier red quoting a test named for this rule,
// merge-task's infra classifier) is the agent's own block, and so is one that opens with the engine's bare mark but names
// no classifier stopping it (a red on a task about this rule, `classifier stop tests fail`): no prompt asks an agent to
// write the mark, so only the engine's own diagnosis carries it.
const CLASSIFIER_OPENING_RE = /^\W*(?:(?:an?|the)\s+)?(?:safety|usage[- ]policy)\s+classifier\b[^.\n]*?\b(?:stopped|stops|withheld|withholds|blocked|blocks|flagged|halted|cut|ended|refused)/i
const CLASSIFIER_TEXT_MAX = 400
// The stage a dispatch's label names (AUTO_RETRY_STAGES' words): the planner, its reviser and the plan judge plan; the
// builder and the investigator implement; the reviser and the master reviewers review.
function classifierStageOf(label) {
  const kind = String(label || '').split(':')[0]
  if (kind === 'plan' || kind === 'plan-revise' || kind === 'plan-judge') return 'plan'
  if (kind === 'revise' || kind === 'review' || kind === 'first-review') return 'review'
  return 'implement'
}
// The agent's own failure text when it reads as a classifier stop, else ''. Read from the field its schema gives a
// failure: a planner's blockerCause (blocked or no plan), a code-writing agent's or the investigator's
// blockerDiagnosis (blocked), a judge's first `changes` bullet, and any agent's needsHuman.
function classifierStopOf(r) {
  if (!r || typeof r !== 'object') return ''
  const texts = []
  if (r.blocked === true || r.ready === false) texts.push(r.blockerCause, r.blockerDiagnosis)
  if (r.verdict === 'changes' && Array.isArray(r.feedback)) texts.push(r.feedback[0])
  texts.push(r.needsHuman)
  const hit = texts.find((t) => typeof t === 'string' && CLASSIFIER_OPENING_RE.test(t.trim()))
  return hit ? hit.trim() : ''
}
// The row's diagnosis for a classifier stop at `stage`, by the dispatch `label`, with the agent's own words (one line,
// double quotes dropped so the lead can copy it into a ROLLOUT-STATUS reason, cut at CLASSIFIER_TEXT_MAX). Its fixed text
// holds no `transient infrastructure failure`, `quota`, `usage limit` or `allowance refusal`.
function classifierDiagnosis(c) {
  const said = cutEcho(String(c.text || '').replace(/"/g, '').replace(/\s+/g, ' ').trim(), CLASSIFIER_TEXT_MAX)
  return `${CLASSIFIER_MARK} at ${c.stage} (${c.label}) — a safety classifier stopped the agent (p47-12). NOT a ` +
    'task-authored blocker and never plan feedback: another pass on the same brief meets the same classifier, so the ' +
    'call ended without a retry, and the task waits for a person to rescope the brief or defer it. The agent said: ' + said
}

// { model: 'opus', effort } a dispatch labelled `label` runs on in Fable's place: the task's current rung, or the
// Integration rung (integrationRungOf) when the current rung is all-Fable, at the effort its role reads there (the plan
// judge's `judge`, a master reviewer's `review`, every other role's `effort`). So a fallback runs as it would if the
// rung named no plan model and the role had no model of its own.
function fallbackOn(st, label) {
  const R = allFable(cur(st)) ? integrationRungOf({ rungs: st.rungs }) : cur(st)
  const kind = String(label || '').split(':')[0]
  const effort = kind === 'plan-judge' ? R.judge : kind === 'review' || kind === 'first-review' ? R.review : R.effort
  return { model: 'opus', effort }
}

// p29-9 (ADR 0050): the Flakes an agent's Flake check returned, sanitised onto `have` (the call's list so far): each
// entry { test, sha } with test a non-empty one-line string of at most FLAKE_TEST_MAX characters (trimmed) and sha
// 7-40 hex (lowercased), deduped by both, at most FLAKES_MAX in all. Anything dropped is logged once per result, with
// its label; a result with no `flakes` adds nothing. reconcile-rollout.py's _flake_entry keeps the same rule.
const FLAKES_MAX = 20
const FLAKE_TEST_MAX = 300
function flakesOf(r, have, label) {
  const raw = r && r.flakes
  if (raw === undefined || raw === null) return have
  if (!Array.isArray(raw)) {
    log(`flakes: ${label}: not an array (${typeof raw}); dropped`)
    return have
  }
  const out = have.slice()
  let bad = 0
  let over = 0
  for (const e of raw) {
    const test = e && typeof e.test === 'string' ? e.test.trim() : ''
    const sha = e && typeof e.sha === 'string' ? e.sha.trim().toLowerCase() : ''
    if (!test || test.length > FLAKE_TEST_MAX || /[\u0000-\u001f\u007f]/.test(test) || !/^[0-9a-f]{7,40}$/.test(sha)) { bad += 1; continue }
    if (out.some((f) => f.test === test && f.sha === sha)) continue
    if (out.length >= FLAKES_MAX) { over += 1; continue }
    out.push({ test, sha })
  }
  if (bad || over) {
    log(`flakes: ${label}: ` + [bad ? `dropped ${bad} malformed flakes entr${bad === 1 ? 'y' : 'ies'}` : '', over ? `${over} past the cap of ${FLAKES_MAX}` : ''].filter((x) => x).join('; '))
  }
  return out
}

// p52-1 (ADR 0081 d1): a code-writing agent's result read into the call's Unreachable-surface readings (st.unreachable).
// Its own declaration (`unreachable` true; unreachableRow counts it only when the call settled no plan) and every
// changedFiles entry one of args.unreachablePaths' globs matches: a one-line string of at most UNREACHABLE_PATH_MAX
// characters, trimmed, else dropped with one log line per result. Sticky: a later false or [] clears nothing.
const UNREACHABLE_PATHS_MAX = 20
const UNREACHABLE_PATH_MAX = 300
function noteUnreachable(st, r, label) {
  const u = st.unreachable
  if (!u) return
  if (r.unreachable === true) u.result = true
  const raw = r.changedFiles
  if (raw === undefined || raw === null || !u.globs.length) return
  if (!Array.isArray(raw)) {
    log(`unreachable: ${label}: changedFiles is not an array (${typeof raw}); dropped`)
    return
  }
  let bad = 0
  for (const e of raw) {
    const p = typeof e === 'string' ? e.trim() : ''
    if (!p || p.length > UNREACHABLE_PATH_MAX || /[\u0000-\u001f\u007f]/.test(p)) { bad += 1; continue }
    if (!u.paths.includes(p) && u.globs.some((g) => unreachableGlobMatch(g, p))) u.paths.push(p)
  }
  if (bad) log(`unreachable: ${label}: dropped ${bad} malformed changedFiles entr${bad === 1 ? 'y' : 'ies'}`)
}
// The row's `unreachable` (the header's row docs): { marked, by, paths }.
function unreachableRow(st) {
  const u = st.unreachable || { plan: false, judge: false, planned: false, result: false, paths: [] }
  const by = []
  if (u.plan) by.push('plan')
  if (u.judge) by.push('plan-judge')
  if (u.result && !u.planned) by.push('result')
  if (u.paths.length) by.push('paths')
  return { marked: by.length > 0, by, paths: u.paths.slice().sort().slice(0, UNREACHABLE_PATHS_MAX) }
}

// st (optional): a task-mode call's rung state. Each dispatch is recorded on st.ran BEFORE it runs, so a
// stage that throws still reports what it dispatched (ADR 0029 decision 7). The integrate mode passes none:
// it records its agents on its own trace, also before each runs (integrate()).
// p29-9: the one push site of a task call's Flakes (st.flakes): an IMPL_RESULT (or IMPL_RESULT_SECURED) agent's that returned (never a dead
// one's), the read-only investigator's never (its prompt has no Flake check). A signed-gate replay dedupes.
// p46-3 (ADR 0079 d7, the dispatch-resilience section above): only with st. While st.allowance stands, a dispatch whose
// opts.model is 'fable' is redirected at once to fallbackOn under its own label; a dead one is the plain { __dead: true }.
// Otherwise a Fable dispatch still dead after its retry sets st.allowance and runs once more on fallbackOn as
// `<label> on-rung`, with its own one retry; still dead, it returns { __dead: true, allowance: true }. Each Opus dispatch
// in Fable's place is pushed on st.ran before it runs, with `asked` and `fellBack`, and counts once in
// st.allowance.fellBack (its retry never does). The Flake and Unreachable bookkeeping reads the opts that ran: the label's
// prefix and the schema are kept.
// p47-12 (the classifier stop above): only with st, an agent that returned its own block reading as a classifier stop
// (classifierStopOf) returns { __dead: true, classifier: { stage, label, text } } at once, unbooked and never retried, so
// every layer's `.__dead` check ends the call there (deadDiagnosis, transientPlanBlock).
async function runAgent(prompt, opts, st) {
  const label = (opts && opts.label) || ''
  const declined = (r, o) => {
    const text = st && r != null ? classifierStopOf(r) : ''
    if (!text) return null
    const at = (o && o.label) || label
    log(`classifier stop: ${at} — a safety classifier stopped the agent; the call ends here with no retry (p47-12)`)
    return { __dead: true, classifier: { stage: classifierStageOf(at), label: at, text } }
  }
  const attempt = async (o) => {
    let r = await agent(prompt, o)
    if (r == null) {
      log(`agent death (null return) on ${(o && o.label) || '?'} — one automatic retry`)
      r = await agent(prompt, o)
    }
    return r
  }
  const fellBackOn = (o) => {
    const on = fallbackOn(st, o.label)
    st.ran.push({ label: o.label, rung: cur(st).name, model: on.model, effort: on.effort, asked: { model: 'fable', effort: opts.effort }, fellBack: true })
    st.allowance.fellBack += 1
    return { ...o, ...on }
  }
  const book = (r, o) => {
    if (r != null && st && o && (o.schema === IMPL_RESULT || o.schema === IMPL_RESULT_SECURED) && !String(o.label || '').startsWith('investigate:')) {
      st.flakes = flakesOf(r, st.flakes || [], o.label || '?')
      noteUnreachable(st, r, o.label || '?')
    }
  }
  const fable = !!st && !!opts && opts.model === 'fable'
  if (fable && st.allowance) {
    const o = fellBackOn({ ...opts, label })
    log(`allowance: ${label} asked fable — on opus at ${o.effort} (Fable is out for the rest of this call)`)
    const r = await attempt(o)
    const stop = declined(r, o)
    if (stop) return stop
    book(r, o)
    return r == null ? { __dead: true } : r
  }
  if (st) st.ran.push({ label, rung: cur(st).name, model: opts && opts.model, effort: opts && opts.effort })
  const r = await attempt(opts)
  if (r == null && fable) {
    st.allowance = { refused: [label], fellBack: 0 }
    const o = fellBackOn({ ...opts, label: label + FALLBACK_SUFFIX })
    log(`allowance: ${label} on fable died twice — read as its Login's Fable allowance refused (ADR 0079 d7); once more on opus at ${o.effort}, and Fable is out for the rest of this call`)
    const again = await attempt(o)
    const stop = declined(again, o)
    if (stop) return stop
    book(again, o)
    return again == null ? { __dead: true, allowance: true } : again
  }
  const stop = declined(r, opts)
  if (stop) return stop
  book(r, opts)
  return r == null ? { __dead: true } : r
}

// Layer-appropriate clean blocks for a dead agent (see runAgent). The specific diagnosis is what makes the
// transient case cheap: reconcile writes "re-dispatch cleanly" and the lead auto-retries instead of
// hand-diagnosing an infra blip from the <failures> block. deadDiagnosis (p46-3) reads which death it was: an
// allowance block (runAgent's Opus rerun of a refused Fable dispatch died too) is ALLOWANCE_DIAGNOSIS, which is never
// plan feedback, so the plan stage's block is `blocked` (reconcile's `## Blocker diagnosis`), never `plan-blocked`. A
// plain death keeps today's row byte for byte. A classifier stop (p47-12, runAgent's `classifier`) is its
// classifierDiagnosis, `blocked` at every stage the same way.
function deadDiagnosis(r) {
  if (r && r.classifier) return classifierDiagnosis(r.classifier)
  return r && r.allowance ? ALLOWANCE_DIAGNOSIS : TRANSIENT_DIAGNOSIS
}
function transientPlanBlock(task, rounds, dead) {
  if (dead && (dead.allowance || dead.classifier)) return { task, blocked: true, status: 'blocked', blockerDiagnosis: deadDiagnosis(dead), planRoundsUsed: rounds }
  return { task, blocked: true, status: 'plan-blocked', blockerDiagnosis: TRANSIENT_DIAGNOSIS, planRoundsUsed: rounds }
}
function transientImplBlock(extra, dead) {
  return { blocked: true, blockerDiagnosis: deadDiagnosis(dead), ...(extra || {}) }
}

// Round budgets (p12-2). planLoop and reviewLoop are bounded `while (round <= budget)` loops whose only
// returns sit inside the body, so a budget that is 0, negative, NaN, undefined/null (an omitted or empty
// YAML key), fractional or a numeric string would either never enter the loop or never hit the strict
// `round === budget` ceiling, and fall off the end returning undefined. For planLoop that is a fail-OPEN
// on ADR 0008 (implement() reads an undefined plan result as "no gate"). Only an integer >= 1 is a budget;
// anything else fails CLOSED with a diagnosis naming the frontmatter field. Strings are rejected rather
// than coerced: args built from YAML ints are numbers, so a string is itself a config error. The text is
// kept free of double quotes because the lead copies it into a ROLLOUT-STATUS reason (Stop-hook regex). A bad value
// is shown bounded (p32-1): cut at ROUND_BUDGET_ECHO characters as refusedEcho cuts (cutEcho), since integrationArgsError
// throws this text as an args.integration refusal, the line § 4.5 *Args refusal* step (5) prints verbatim, and the
// fixed text around it leaves the line under 400 characters only with a short echo.
const ROUND_BUDGET_FIELDS = { maxPlanRounds: 'max_plan_rounds', maxReviewRounds: 'max_review_rounds' }
const ROUND_BUDGET_ECHO = 60
function roundBudgetDiagnosis(task, keys) {
  const cut = (v) => cutEcho(String(v).replace(/"/g, ''), ROUND_BUDGET_ECHO)
  const show = (v) => (typeof v === 'string' ? `'${cut(v)}' (a string)` : cut(v))
  const bad = keys.filter((k) => !(Number.isInteger(task[k]) && task[k] >= 1))
  if (!bad.length) return ''
  return 'invalid round budget: ' + bad.map((k) => `${ROUND_BUDGET_FIELDS[k]} = ${show(task[k])}`).join(', ') +
    ' — each must be an integer >= 1. Fix the task (or rollout) frontmatter and re-dispatch; the engine ' +
    'fails closed rather than skip a plan or review layer (ADR 0008).'
}
// The review-blocked shape for a bad review budget. The diagnosis goes in reviewFeedback as well as
// blockerDiagnosis: reconcile writes bullets(reviewFeedback) for review-blocked when reviewHistory is empty.
function reviewBudgetBlock(prev, diag) {
  return { ...(prev || {}), blocked: true, status: 'review-blocked', blockerDiagnosis: diag, reviewFeedback: [diag], reviewHistory: [], reviewRoundsUsed: 0 }
}

// ---- The three convergence layers -------------------------------------------

// The plan stage's approve path on `plan` (the plan-stage result it settles: { plan, unreachable }), at round `at`:
// the judge's approve, a gates-only bounce it overrides (ADR 0038, with `note` added to the gate-pending diagnosis),
// or a plan seed (p65-2, seededPlan, which passes the approving verdict's unreachable as `verdict`). planLoop's settle
// until p65-2 moved it here, its body unchanged: planLoop's shim reads its current plan at call time.
function settlePlan(task, st, plan, at, note, verdict) {
  // p52-1 (ADR 0081 d1): the approved plan's declaration and the approving judge's own reading of its files.
  st.unreachable.planned = true
  if (plan.unreachable === true) st.unreachable.plan = true
  if (verdict && verdict.unreachable === true) st.unreachable.judge = true
  // Gated inputs (ADR 0008): a declared gate always pauses for a human — regardless of
  // plan_approval config or continuous mode. Gates already approved on the note
  // (task.approvedGates) are skipped, so re-dispatches never re-ask those exact gates.
  // Only a top-level item that starts with its kind is a gate (p59-2): a kindless one an
  // approval signs is that signed gate; any other is commentary beside an exact "None",
  // else the declaration fails closed below.
  const gated = gatedOf(readGatedInputs(plan.plan), task.approvedGates)
  const declared = gated.declared
  if (declared === null) {
    // The judge approved a plan WITHOUT the required section, or with a section carrying no
    // parseable declaration — no list items, no "None" (its checklist forbids both, ADR 0013),
    // or a top-level bullet that names no gate kind with no exact "None" beside it (p59-2).
    // Fail closed — but to plan-blocked, not gate-pending: there is nothing concrete for a
    // human to sign, and a re-plan under the current prompt self-heals with a declaration.
    return {
      task, blocked: true, status: 'plan-blocked', planRoundsUsed: at,
      blockerDiagnosis: gated.stray.length ? strayGateDiagnosis(gated.stray) : 'plan was approved without a parseable "### Gated inputs" section — gates must be markdown bullets ("- spend/credential/irreversible: …") or exactly "None" (fail-closed, ADR 0008) — re-plan and declare each gate as a bullet or an explicit "None"',
    }
  }
  if (gated.dropped.length) {
    log(`plan-gate:${task.slug}: ${gated.dropped.length} bullet(s) under "### Gated inputs" name no gate kind beside an exact "None" — read as commentary, never a gate (ADR 0013)`)
  }
  const gates = unapprovedGates(declared, task.approvedGates)
  if (gates.length) {
    return {
      task, blocked: true, status: 'gate-pending', gatedInputs: gates,
      planRoundsUsed: at, blockerDiagnosis: gateDiagnosis(gates) + note,
    }
  }
  return { task, blocked: false, plan: plan.plan, planRoundsUsed: at }
}

async function planLoop(task, st, a) {
  // Entry guard BEFORE the planner dispatch: an unusable budget must never reach implement() as "no gate".
  const badBudget = roundBudgetDiagnosis(task, ['maxPlanRounds'])
  if (badBudget) return { task, blocked: true, status: 'plan-blocked', blockerDiagnosis: badBudget, planRoundsUsed: 0 }
  let plan = await runAgent(plannerPrompt(task, a, st, ''), {
    label: `plan:${task.slug}`, phase: 'Plan-gate', schema: PLAN_VERDICT, ...runOn(st, 'planner'),
  }, st)
  if (plan.__dead) return transientPlanBlock(task, 0, plan)
  // p60-1 (ADR 0086): the first pass's claim that landed work replaces the task whole, rechecked by the second pass.
  let firstClaim = null
  if (plan.blocked || !plan.ready) {
    // A first-pass planner failure is the plan stage's first evidence of hardness: it climbs (a no-op on
    // the top rung) and the planner gets one retry, on the rung it is now on, before plan-blocked.
    firstClaim = replacedClaim(plan)
    escalate(st, task.slug, 'plan')
    plan = await runAgent(plannerPrompt(task, a, st, plan.blockerCause || 'first-pass planner produced no plan', firstClaim), {
      label: `plan:${task.slug}@${cur(st).name}`, phase: 'Plan-gate', schema: PLAN_VERDICT, ...runOn(st, 'planner'),
    }, st)
    if (plan.__dead) return transientPlanBlock(task, 0, plan)
  }
  if (plan.blocked || !plan.ready) {
    // Only here, both passes blocked: `replaced` rides the row when the two named the same work (agreedClaim), and the
    // diagnosis ends with its canonical line. No other plan-blocked return carries it.
    const agreed = agreedClaim(firstClaim, replacedClaim(plan))
    const diag = plan.blockerCause || 'planner returned no plan'
    return {
      task, blocked: true, status: 'plan-blocked', planRoundsUsed: 0,
      blockerDiagnosis: agreed ? diag + '\n' + replacedLine(agreed) : diag,
      ...(agreed ? { replaced: agreed } : {}),
    }
  }
  // Accumulate every round's rejection rationale (item 1): thread the FULL judge feedback into each
  // revise round and into the plan-blocked diagnosis, mirroring what a manual re-dispatch achieves by
  // letting a fresh planner read the rationale appended to the task note.
  const priorFeedback = []
  let round = 1
  // A gates-only bounce (ADR 0038) has been sent back once in this call: the next one takes the approve path.
  let gateBounced = false
  // The approve path, on the current plan: the judge's approve, or a gates-only bounce it overrides (ADR 0038, with
  // `note` added to the gate-pending diagnosis). Each call passes settlePlan the plan current at that call.
  const settle = (at, note, verdict) => settlePlan(task, st, plan, at, note, verdict)
  while (round <= task.maxPlanRounds) {
    const verdict = await runAgent(planJudgePrompt(task, plan.plan, a), {
      label: `plan-judge:${task.slug} r${round}`, phase: 'Plan-gate', schema: pricerOf(a) ? PLAN_JUDGE_PRICED : PLAN_JUDGE, ...runOn(st, 'plan-judge'),
    }, st)
    if (verdict.__dead) return transientPlanBlock(task, round, verdict)
    if (verdict.verdict === 'approve' && askOf(verdict)) log(`plan-judge:${task.slug} r${round}: needsHuman on an approve verdict ignored`)
    if (verdict.verdict === 'approve') {
      if (Array.isArray(verdict.gateBounce) && verdict.gateBounce.some((g) => typeof g === 'string' && g.trim())) {
        log(`plan-judge:${task.slug} r${round}: gateBounce on an approve verdict ignored (ADR 0038)`)
      }
      return settle(round, '', verdict)
    }
    // Record this round's rejection BEFORE the max-rounds return and the reviser dispatch, so both the
    // plan-blocked diagnosis and the next reviser see the complete accumulated rationale (push with the
    // judge round `round`, not `round + 1` — that off-by-one would mislabel the "Round N" headings).
    priorFeedback.push({ round, feedback: verdict.feedback })
    const roundLines = () => priorFeedback.map((r) => 'Round ' + r.round + ': ' + r.feedback.join('; ')).join('\n')
    // A question only a person can answer (p16-3) is never evidence of hardness: no climb, no plan revise,
    // no further round. The plan gate stops here, plan-blocked, with the question on the row.
    const q = askOf(verdict)
    if (q) {
      return {
        task, blocked: true, status: 'plan-blocked', planRoundsUsed: round, needsHuman: q,
        blockerDiagnosis: 'needs a human decision: ' + q + '\nAccumulated reviewer feedback:\n' + roundLines(),
      }
    }
    // A gates-only `changes` (ADR 0038): the judge named only spend gates the pricer could not price (`"usd": null`),
    // validated against this plan's parse, whatever their cap count (p56-7: no cap backstop since ADR 0034's
    // 2026-11-29 amendment, so a gate naming no amount is bounced once too, a deliberate resume-cache break for calls
    // that pass a gatePricer, a resume re-passing its run's own scriptPath, ADR 0043); a priced gate whose sub-bullets
    // break its Cap is an ordinary `changes` below. The engine cannot tell a gate the pricer can never price from one
    // the planner could fix, so it sends the plan back once; a second bounce, or one on the last round, takes the
    // approve path, and the gates reach Lachy as gate-pending with bounceNote, which reconcile persists under
    // `## Gate bounce (awaiting sign-off)`: while it stands, `approve-gates --standing` signs nothing on the note and
    // asks, so a gate the judge flagged never reaches the standing approval's signature, even one the judge wrongly
    // called unpriceable.
    const bounce = gateBounceOf(a, verdict, kindedGates(plan.plan))
    if (bounce && (gateBounced || round === task.maxPlanRounds)) {
      log(`plan-judge:${task.slug} r${round}: gate format only (${gateBounced ? 'bounced once already' : 'the last plan round'}) — the gates go to sign-off (ADR 0038)`)
      return settle(round, bounceNote(round, verdict, gateBounced, bounce), verdict)
    }
    if (round === task.maxPlanRounds) {
      return {
        task, blocked: true, status: 'plan-blocked', planRoundsUsed: round,
        blockerDiagnosis: 'plan not approved after ' + round + ' rounds. Accumulated reviewer feedback:\n' + roundLines(),
      }
    }
    // A judged `changes` is the plan stage's evidence of hardness: revision is iteration, and iteration
    // runs one rung up (once per stage — a later `changes` never climbs again; a no-op on the top rung).
    // A gates-only bounce is not (ADR 0038): it is the planner's wording of a Cap, so it never climbs.
    if (bounce) {
      gateBounced = true
      log(`plan-judge:${task.slug} r${round}: gate format only — sent back once, no climb (ADR 0038)`)
    } else {
      escalate(st, task.slug, 'plan')
    }
    plan = await runAgent(planReviserPrompt(task, plan.plan, priorFeedback, round + 1, a), {
      label: `plan-revise:${task.slug} r${round + 1}`, phase: 'Plan-gate', schema: PLAN_VERDICT, ...runOn(st, 'planner'),
    }, st)
    if (plan.__dead) return transientPlanBlock(task, round + 1, plan)
    if (plan.blocked || !plan.ready) {
      return { task, blocked: true, status: 'plan-blocked', blockerDiagnosis: plan.blockerCause || 'plan-reviser returned no plan', planRoundsUsed: round + 1 }
    }
    round += 1
  }
  // Unreachable once the entry guard holds; kept so the function can never end in undefined (fail-closed).
  return {
    task, blocked: true, status: 'plan-blocked', planRoundsUsed: round - 1,
    blockerDiagnosis: `plan round budget exhausted without a verdict (max_plan_rounds = ${String(task.maxPlanRounds)}) — fail-closed, ADR 0008`,
  }
}

// The plan seed (p65-2, the dispatch-resilience section above): a resume of a plan-gated task call whose plan had
// passed before a dispatch died carries that plan as task.planSeed (plan-seed.py's `seed`, validated before any
// dispatch by taskPlanSeedError), and no planner or plan judge runs again. planLoop's entry guard first; then the plan
// stage's climb, replayed: `climbed` (a first-pass retry or a `changes` naming no gate), or a bounce this call's own
// gateBounceOf would not take (no usable gatePricer, or a gate the plan it judged lacks), each climbs exactly as planLoop
// did (escalate, once per stage). Then the approval itself, settled on the seeded plan as the judge's approve settled
// it: its gates against task.approvedGates, its marks of an Unreachable surface.
function seededPlan(task, st, a, seed) {
  const badBudget = roundBudgetDiagnosis(task, ['maxPlanRounds'])
  if (badBudget) return { task, blocked: true, status: 'plan-blocked', blockerDiagnosis: badBudget, planRoundsUsed: 0 }
  log(`plan seed: ${task.slug} — the plan approved at round ${seed.planRoundsUsed} in run ${seed.from}, read from its journal; no planner or plan judge runs again (p65-2)`)
  if (seed.climbed || seed.bounces.some((b) => !gateBounceOf(a, { verdict: 'changes', gateBounce: b.gateBounce }, kindedGates(b.judged)))) {
    escalate(st, task.slug, 'plan')
  }
  return settlePlan(task, st, { plan: seed.plan, unreachable: seed.unreachable.plan }, seed.planRoundsUsed, '', { unreachable: seed.unreachable.judge })
}

async function implement(task, st, prev, a) {
  if (prev && prev.blocked) return prev // plan-blocked passthrough
  // Plan-stage metadata to thread forward (or carry onto a transient block) when a plan was approved.
  const planExtra = (task.planGate && prev && prev.plan) ? { planRoundsUsed: prev.planRoundsUsed || 0 } : undefined
  if (task.scope === 'read-only') {
    let r = await runAgent(readOnlyPrompt(task, a, st, ''), {
      label: `investigate:${task.slug}`, phase: 'Implement', schema: IMPL_RESULT, ...runOn(st, 'investigator'),
    }, st)
    if (r.__dead) return transientImplBlock(undefined, r)
    // A question only a person can answer (p16-3): a stop, never a climb or a retry.
    if (r.blocked && askOf(r)) return { ...r, blocked: true, needsHuman: askOf(r) }
    if (r.blocked) {
      // The implement stage's first evidence of hardness: climb (a no-op on the top rung), one retry.
      escalate(st, task.slug, 'implement', 'investigator')
      r = await runAgent(readOnlyPrompt(task, a, st, r.blockerDiagnosis || 'first-pass investigation did not complete'), {
        label: `investigate:${task.slug}@${cur(st).name}`, phase: 'Implement', schema: IMPL_RESULT, ...runOn(st, 'investigator'),
      }, st)
      if (r.__dead) return transientImplBlock(undefined, r)
    }
    return { ...r, needsHuman: r.blocked ? askOf(r) : '' }
  }
  // Same builder for both passes: st is read at build time, so a first pass below the top rung renders the
  // one-shot verification block and the pass after the stage's climb renders the full Ralph loop.
  const prompt = (prior, t) => ((t || task).planGate && prev && prev.plan)
    ? approvedPlanImplementerPrompt(t || task, prev.plan, a, st, prior)
    : implementerPrompt(t || task, a, st, prior)
  // A stop for gated inputs (ADR 0008) is a HUMAN decision, not evidence of hardness: convert it to a
  // clean gate-pending block and never climb on it. Checked before the climb branch on both
  // passes. Approved gates are filtered out defensively (the prompt already tells the agent to proceed
  // past them), so an already-signed gate can never be re-asked; a stop for ONLY approved gates has already
  // had its continuations (pastSignedGates) by the time this runs, so it repeats gates already passed.
  const gatePending = (r) => {
    const gates = unapprovedGates(r.gatedInputs, task.approvedGates)
    if (!gates.length) return null
    // p16-3: the question rides on the gate stop only when the agent itself blocked on it; a verified result that
    // lists unapproved gates is still gate-pending, but its stray needsHuman is ignored (the header's rule).
    return { ...r, blocked: true, status: 'gate-pending', gatedInputs: gates, blockerDiagnosis: gateDiagnosis(gates), needsHuman: r.blocked ? askOf(r) : '', ...(planExtra || {}) }
  }
  // A question only a person can answer (p16-3): like a gate stop, a human decision and never evidence of
  // hardness, so checked after gatePending (gates win, ADR 0008) and before the climb branch. Only the first
  // pass needs the check: it is what skips the climb and the retry. The climbed retry's question needs none,
  // as the fall-through below already keeps a blocked result's question (and its plan metadata) on the row.
  const asks = (r) => (r.blocked && askOf(r) ? { ...r, blocked: true, needsHuman: askOf(r), ...(planExtra || {}) } : null)
  // The opts are held, and the builder call re-rendered (a pure function of unchanged inputs), so a signed
  // stop's continuation (pastSignedGates) carries the same bytes on the same rung; the cached call itself
  // is unchanged. Each runAgent() keeps a builder call as its first argument (git-env-scrub's e2 guard).
  const firstOpts = { label: `implement:${task.slug}`, phase: 'Implement', schema: implSchema(a), ...runOn(st, 'builder') }
  let r = await runAgent(prompt(''), firstOpts, st)
  r = await pastSignedGates(task, r, prompt(''), firstOpts, st)
  // A dead agent is transient infra, NOT evidence of hardness — do NOT climb; report a clean block.
  if (r.__dead) return transientImplBlock(planExtra, r)
  const gatedFirst = gatePending(r)
  if (gatedFirst) return gatedFirst
  const askedFirst = asks(r)
  if (askedFirst) return askedFirst
  if (r.escalate || r.blocked) {
    // One-shot red or a first-pass block: the task has proven non-mechanical. The implement stage climbs
    // and the next rung takes over in the same worktree (the committed attempt + note diagnosis carry
    // over; an approved plan is NOT re-planned) with the full Ralph budget. On the top rung, or for a builder on
    // its own model (fixedPass, whose first pass also ran the full loop), the climb is a recorded no-op and the same
    // rung retries once.
    const moved = escalate(st, task.slug, 'implement', 'builder')
    const prior = [r.blockerDiagnosis, r.summary].filter((s) => s && s.trim()).join('\n')
      || 'first-pass attempt did not verify green'
    // On the top rung the first pass ran the full loop, so it ALREADY spent a FULL Ralph budget; a second
    // full one would double the verifier spend at the ceiling. The retry budget is NOT a function of
    // max_iterations — two rounds of arithmetic (floor(n/2), then a floor of 2 around it) each broke at an
    // edge: floor(n/2) gave 1 at the template default, and a 1-iteration ralphLoop fires step (d) at i == 1
    // and blocks WITHOUT re-running the verifier, so the agent commits an unverified fix; the floor then
    // handed n=2 a full second budget, the exact doubling being guarded against. What the retry actually
    // needs is one fix-and-re-verify cycle, which is a CONSTANT. A top-rung task's implement cost is
    // therefore exactly `max_iterations + CAPPED_RETRY_ITERATIONS`, against a climbing one's
    // `1 + max_iterations` — one extra iteration at every n, no edge cases. A climb that really moved keeps
    // its full budget: that is what the hand-over buys.
    const retryTask = moved ? task : { ...task, maxIterations: CAPPED_RETRY_ITERATIONS }
    const retryOpts = { label: `implement:${task.slug}@${cur(st).name}`, phase: 'Implement', schema: implSchema(a), ...runOn(st, 'builder') }
    r = await runAgent(prompt(prior, retryTask), retryOpts, st)
    r = await pastSignedGates(task, r, prompt(prior, retryTask), retryOpts, st)
    if (r.__dead) return transientImplBlock(planExtra, r)
    const gatedRetry = gatePending(r)
    if (gatedRetry) return gatedRetry
  }
  // Every other exit carries a question only on the agent's own block: a verified or one-shot-red result's
  // stray value never reaches a later row. This is also how a climbed retry that blocks on a question ends:
  // blocked, with that question.
  r = { ...r, needsHuman: r.blocked ? askOf(r) : '' }
  // Defensive: a result that neither verified nor blocked and has no PR cannot go to review.
  if (!r.verified && !r.blocked && !r.prUrl) {
    r = { ...r, blocked: true, blockerDiagnosis: r.blockerDiagnosis || 'agent returned neither verified nor blocked' }
  }
  // thread the plan-stage metadata forward so the final report shows plan_rounds_used
  return planExtra ? { ...r, ...planExtra } : r
}

// One reviser dispatch (the review loop's revise step, moved here verbatim by p12-6 so the seeded
// entry reuses it). Returns { stop } — the row to return — or { current } to judge next. `round` is the
// round being revised for; `seeded` is the task.resume seed (the reviser's COLD ENTRY) or null.
async function reviseRound(task, st, current, priorFeedback, round, a, planText, seeded) {
  // A review-judge `changes` is the review stage's evidence of hardness: revision is iteration, and
  // iteration runs one rung up (once per stage per call; a no-op on the top rung, and when the reviser, the
  // builder, runs on its own model). A seeded revise is its own call, so it climbs from the rung its note was
  // stamped with.
  escalate(st, task.slug, 'review', 'builder')
  const reviseOpts = { label: `revise:${task.slug} r${round}`, phase: 'Review', schema: implSchema(a), ...runOn(st, 'builder') }
  let revised = await runAgent(reviserPrompt(task, current, priorFeedback, round, a, planText, seeded), reviseOpts, st)
  // A replayed (or fresh) stop for gates the note has since approved: continuations (pastSignedGates), on the
  // same reviser prompt re-rendered from the same inputs. A dead result passes through (signedStop is false).
  revised = await pastSignedGates(task, revised, reviserPrompt(task, current, priorFeedback, round, a, planText, seeded), reviseOpts, st)
  if (revised.__dead) return { stop: { ...current, status: 'blocked', blockerDiagnosis: deadDiagnosis(revised) } }
  if (revised.blocked) {
    // A reviser can DISCOVER a gated input the earlier passes never hit (ADR 0008) — same human
    // stop, never a plain block.
    const gates = unapprovedGates(revised.gatedInputs, task.approvedGates)
    if (gates.length) {
      return { stop: { ...current, ...revised, blocked: true, status: 'gate-pending', gatedInputs: gates, blockerDiagnosis: gateDiagnosis(gates), needsHuman: askOf(revised) } }
    }
    return { stop: { ...current, status: 'blocked', blockerDiagnosis: revised.blockerDiagnosis, needsHuman: askOf(revised) } }
  }
  // p31-2: the judge reads only this reviser's test delta (or none), never an earlier push's.
  return { current: { ...current, ...revised, testDelta: revised.testDelta, needsHuman: '' } }
}

// seed (p12-6, the `task.resume` revise after an Integration rejection): { history, roundsUsed }. The
// loop starts at round roundsUsed + 1 with the seeded history, runs ONE seeded revise, then the unchanged
// judge loop (its revises get the same COLD ENTRY). Unseeded, every label, prompt and row is unchanged.
async function reviewLoop(task, st, prev, a, planText, seed) {
  // plan-blocked / gate-pending passthrough (already carry their own status — never remap to 'blocked')
  if (prev && prev.blocked && (prev.status === 'plan-blocked' || prev.status === 'gate-pending')) return prev
  // Ralph-blocked OR transient-dead implement result (both carry blocked=true)
  if (prev && prev.blocked) return { ...prev, status: 'blocked' }
  if (task.scope === 'read-only') return { ...prev, status: 'review', reviewRoundsUsed: 0 }
  // Entry guard (converge's pre-flight normally catches this first): an unusable review budget blocks
  // with the diagnosis where reconcile looks for it — reviewFeedback, since the history is empty.
  const badBudget = roundBudgetDiagnosis(task, ['maxReviewRounds'])
  if (badBudget) return reviewBudgetBlock(prev, badBudget)

  let current = prev
  // Accumulate every round's rejection rationale (review-loop-memory), mirroring planLoop: the judge
  // sees the full history (anti-goalpost discipline), each reviser gets the latest round as its work
  // order plus earlier rounds as anti-regression constraints, and the history is RETURNED on both
  // ceiling outcomes so reconcile can persist it (a ceiling approval previously left no record at all).
  const priorFeedback = seed ? seed.history.map((r) => ({ ...r, feedback: [...r.feedback] })) : []
  let round = seed ? seed.roundsUsed + 1 : 1
  // A seeded call that stops blocked carries its history, so taskResult can write the revise marker
  // (ADR 0030 decision 4: it resumes at revise, never at a fresh plan). Unseeded rows are untouched.
  // Its rounds used never drop below the seed's: the seed's last round may have had no feedback (liveHistory).
  const stopped = (x) => (seed && x.status === 'blocked'
    ? { ...x, reviewHistory: priorFeedback, reviewRoundsUsed: Math.max(seed.roundsUsed, priorFeedback[priorFeedback.length - 1].round) }
    : x)
  if (seed) {
    if (round > task.maxReviewRounds) {
      // No round left for the revise: the Integration rejection was the last one. No dispatch.
      const last = priorFeedback[priorFeedback.length - 1]
      return { ...current, status: 'review-blocked', reviewRoundsUsed: seed.roundsUsed, reviewFeedback: last.feedback, reviewHistory: priorFeedback }
    }
    const step = await reviseRound(task, st, current, priorFeedback, round, a, planText, seed)
    if (step.stop) return stopped(step.stop)
    current = step.current
  }
  while (round <= task.maxReviewRounds) {
    // p52-2 (ADR 0081 d2): a round is doubled once this call's own mark holds or the note's stamp came in as
    // task.unreachable; sticky for the call, so a round already judged single stays single and every later one is doubled.
    st.doubled = st.doubled || unreachableRow(st).marked || task.unreachable === true
    const verdict = st.doubled
      ? await doubledVerdict(task, st, current, a, priorFeedback, round)
      : await runAgent(reviewJudgePrompt(task, current, a, priorFeedback), {
        label: `review:${task.slug} r${round}`, phase: 'Review', schema: REVIEW_VERDICT, ...runOn(st, 'master-review'),
      }, st)
    // Dead review-judge: the PR is real and stands — block on transient infra so the lead re-judges it.
    if (verdict.__dead) return stopped({ ...current, status: 'blocked', blockerDiagnosis: deadDiagnosis(verdict) })
    // p21-3: the round's record, with its own bullets, BEFORE every exit below (approve, a question, the ceiling, a
    // reviser that stops), so a call that stops after a `changes` round still carries its findings. The one push site.
    if (!st.verdicts) st.verdicts = []
    st.verdicts.push(reviewVerdictOf(round, verdict))
    if (verdict.verdict === 'approve' && askOf(verdict)) log(`review:${task.slug} r${round}: needsHuman on an approve verdict ignored`)
    if (verdict.verdict === 'approve') {
      // approvedAtCeiling: an approval on the LAST possible round with real rejection history — the
      // unauditable case the audit flagged (giflab p6-2). A clean first-round approve at a 1-round
      // ceiling has no history: not a ceiling event, nothing to record.
      return {
        ...current, status: 'review', reviewRoundsUsed: round, reviewHistory: priorFeedback,
        approvedAtCeiling: round === task.maxReviewRounds && priorFeedback.length > 0,
      }
    }
    // Record this round's rejection BEFORE the ceiling return and the reviser dispatch, so the
    // review-blocked record and the next reviser/judge all see the complete accumulated rationale
    // (push with the judge round `round`, not `round + 1` — same off-by-one guard as planLoop).
    priorFeedback.push({ round, feedback: verdict.feedback })
    // A question only a person can answer (p16-3): no reviser, no climb, no further round. It ends
    // review-blocked, as at the ceiling, so the round history is written to the authoritative section.
    const q = askOf(verdict)
    if (q) {
      return { ...current, status: 'review-blocked', reviewRoundsUsed: round, reviewFeedback: verdict.feedback, reviewHistory: priorFeedback, needsHuman: q }
    }
    if (round === task.maxReviewRounds) {
      return { ...current, status: 'review-blocked', reviewRoundsUsed: round, reviewFeedback: verdict.feedback, reviewHistory: priorFeedback }
    }
    const step = await reviseRound(task, st, current, priorFeedback, round + 1, a, planText, seed || null)
    if (step.stop) return stopped(step.stop)
    current = step.current
    round += 1
  }
  // Unreachable once the entry guard holds; kept so the function can never end in undefined (fail-closed).
  const diag = `review round budget exhausted without a verdict (max_review_rounds = ${String(task.maxReviewRounds)}) — fail-closed, ADR 0008`
  return { ...current, status: 'review-blocked', reviewRoundsUsed: round - 1, blockerDiagnosis: diag, reviewFeedback: [diag], reviewHistory: priorFeedback }
}

// One doubled master-review round (p52-2, ADR 0081 d2): two independent reviewers, one after the other (both may run
// tests in the task tree), each pushed on st.ran before it runs (runAgent). The first runs on firstReviewerOn (Fable
// when the file names it), the second on the task's rung (runOn, its arm excluded: armOf); neither sees the other's
// verdict, and both read the same prompt with the accumulated history. A reviewer on Fable still dead after runAgent's
// retry is an allowance refusal (p46-3, runAgent, the engine-wide fallback): it runs once more on Opus at its review
// effort (`first-review:<slug> r<N> on-rung`, a fell-back call), and every later Fable dispatch of the call, a `[role]`
// second reviewer's included, runs on Opus at once, so both reviewers run on Opus for the rest of the call. A dead second
// reviewer is the transient block, as a dead single judge is, and a dead rerun the allowance block (deadDiagnosis); the
// summary log names the model each reviewer ran on (its last st.ran entry). The combined verdict: approve only when both approve; else changes,
// with the first's changes bullets then the second's (identical strings once); head the first valid one; needsHuman the
// first ask of a reviewer that said changes (an ask on an approve is logged and ignored, as the single judge's).
async function doubledVerdict(task, st, current, a, priorFeedback, round) {
  const prompt = reviewJudgePrompt(task, current, a, priorFeedback, unreachableReviewBlock(st))
  const tag = `${task.slug} r${round}`
  const first = await runAgent(prompt, { label: `first-review:${tag}`, phase: 'Review', schema: REVIEW_VERDICT, ...firstReviewerOn(st) }, st)
  if (first.__dead) return first
  const firstModel = st.ran[st.ran.length - 1].model
  const second = await runAgent(prompt, { label: `review:${tag}`, phase: 'Review', schema: REVIEW_VERDICT, ...runOn(st, 'master-review') }, st)
  if (second.__dead) return second
  const secondModel = st.ran[st.ran.length - 1].model
  const both = [first, second]
  const approve = both.every((v) => v.verdict === 'approve')
  const feedback = []
  for (const v of both) {
    if (v.verdict !== 'changes' || !Array.isArray(v.feedback)) continue
    for (const f of v.feedback) if (typeof f === 'string' && !feedback.includes(f)) feedback.push(f)
  }
  const head = both.map((v) => v.head).find((h) => typeof h === 'string' && /^[0-9a-f]{7,40}$/i.test(h)) || ''
  let needsHuman = ''
  for (const v of both) {
    const q = askOf(v)
    if (!q) continue
    if (v.verdict === 'changes') needsHuman = needsHuman || q
    else log(`review:${tag}: needsHuman on an approve verdict ignored`)
  }
  log(`review: ${tag}: first ${first.verdict} on ${firstModel}, second ${second.verdict} on ${secondModel}`)
  return { verdict: approve ? 'approve' : 'changes', feedback: approve ? [] : feedback, head, needsHuman }
}

// One task, end to end: plan-gate → implement → review, sharing a single mutable rung state so a climb
// in any layer carries into every later agent AND judge. The orchestration below builds `st` first and runs
// converge() once, for the one task this call carries, so a stage that throws still has its record (st);
// tasks converge independently across calls.
async function converge(task, a, st = rungState(task, a)) {
  const wrap = (r) => (r ? { ...r, ...rowRecord(st) } : r)
  // Pre-flight: a code-writing task whose review layer cannot run must not spend a planner, an
  // implementer and a PR first. The diagnosis lists every invalid budget the task would use, so one
  // frontmatter fix covers both. (Read-only tasks never run the review layer, so their budget is moot.)
  if (task.scope !== 'read-only' && roundBudgetDiagnosis(task, ['maxReviewRounds'])) {
    const keys = task.planGate ? ['maxPlanRounds', 'maxReviewRounds'] : ['maxReviewRounds']
    return wrap({ task, ...reviewBudgetBlock(null, roundBudgetDiagnosis(task, keys)), plan: null })
  }
  // A seeded revise (task.resume, validated before dispatch): the approved PR stands, so plan and
  // implement are skipped and the review loop starts from the seeded history (p12-6).
  if (task.resume) {
    const R = task.resume
    const pr = { prUrl: R.prUrl, branch: R.branch, worktreePath: R.worktreePath, verified: true, blocked: false, blockerDiagnosis: '', summary: '' }
    // A seeded revise never settles the plan (p14-2): its row carries plan null, so the note keeps it.
    // Nor does it take one (p47-17): its reviser reads the note's "## Approved plan" itself, so a stray
    // R.plan is never read.
    return wrap({ ...(await reviewLoop(task, st, pr, a, '', { history: R.reviewHistory, roundsUsed: R.reviewRoundsUsed })), plan: null })
  }
  const planned = task.planGate ? await (task.planSeed ? seededPlan(task, st, a, task.planSeed) : planLoop(task, st, a)) : { task, plan: null, blocked: false }
  const impl = await implement(task, st, planned, a)
  // The approved plan rides into the review loop for the step-back round's reference ('' when the
  // task was not plan-gated — the step-back licence then runs against the brief alone).
  const reviewed = await reviewLoop(task, st, impl, a, (task.planGate && planned && planned.plan) || '')
  // The row's plan (p14-2), set here over any inner `plan`: the approved plan when the plan-gate approved
  // one, '' when the task is not plan-gated, null when the plan-gate reached no approved plan (plan-blocked,
  // gate-pending at the plan) — reconcile then leaves the note's "## Approved plan" as it was.
  const approved = (planned && !planned.blocked && typeof planned.plan === 'string' && planned.plan.trim()) ? planned.plan : null
  return wrap({ ...reviewed, plan: !task.planGate ? '' : approved })
}

// One result row per task, the shape reconcile-rollout.py reads. A converge() that threw (r === null)
// becomes a blocked row with the same diagnosis the engine has always given a dropped item, and the rung
// record st held when it threw: the climbs so far and every dispatch that ran.
// The diagnosis passes through stageDiagnosis (p12-6): a seeded revise that stopped blocked gets the
// revise marker, and an own-run diagnosis that would read as a stage marker gets `own run: `.
function taskResult(t, r, st) {
  const norm = r || { blocked: true, status: 'blocked', blockerDiagnosis: 'workflow stage threw — see /workflows', ...rowRecord(st) }
  const status = norm.status || (norm.blocked ? 'blocked' : 'review')
  return {
    slug: t.slug,
    scope: t.scope,
    status,
    prUrl: norm.prUrl || (t.resume && t.resume.prUrl) || '',
    branch: norm.branch || (t.resume && t.resume.branch) || '',
    worktreePath: norm.worktreePath || (t.resume && t.resume.worktreePath) || '',
    reviewRoundsUsed: norm.reviewRoundsUsed || (t.resume && t.resume.reviewRoundsUsed) || 0,
    planRoundsUsed: norm.planRoundsUsed || 0,
    blockerDiagnosis: stageDiagnosis(t, norm, status),
    reviewFeedback: norm.reviewFeedback || [],
    reviewHistory: norm.reviewHistory || (t.resume && t.resume.reviewHistory) || [],
    approvedAtCeiling: !!norm.approvedAtCeiling,
    // p16-3: the question a person must answer, '' when none (always '' on an approval).
    needsHuman: status === 'review' ? '' : askOf(norm),
    gatedInputs: norm.gatedInputs || [],
    summary: norm.summary || '',
    startRung: norm.startRung,
    rung: norm.rung,
    climbs: norm.climbs,
    rungDrift: norm.rungDrift,
    ran: norm.ran,
    plan: (r && typeof r.plan === 'string') ? r.plan : null,
    // p21-3: every master-review round this call judged (rowRecord), in order, each with its own bullets.
    reviewVerdicts: norm.reviewVerdicts || [],
    // p29-9: every Flake the call's code-writing agents returned (rowRecord), sanitised and deduped.
    flakes: norm.flakes || [],
    // p52-1: the task's Unreachable-surface mark (rowRecord, unreachableRow).
    unreachable: norm.unreachable || { marked: false, by: [], paths: [] },
    // p46-3: the call's allowance refusal (rowRecord), only when it read one.
    ...(norm.allowance ? { allowance: norm.allowance } : {}),
    // p60-1 (ADR 0086): two planner passes' agreed claim that landed work replaces the task whole, only when they made one.
    ...(norm.replaced ? { replaced: norm.replaced } : {}),
  }
}

// ---- Integration (ADR 0030 decision 3, p12-6) --------------------------------
// The trouble path of Integration as its own small Workflow call (args.mode: 'integrate'). The lead runs
// the clean path itself (p12-9); this call runs only for a conflict, a red verifier, a shared file or a
// re-entry. It never merges the PR and never returns `integrated` without an agent that read git.

// The stage markers (ADR 0030 decision 4). The FIRST line of a task note's latest `## Blocker diagnosis`
// run decides where a set-aside task resumes:
// - INTEGRATION_PREFIX: set aside AT Integration — it re-enters at Integration on the same anchor. p12-8's
//   reconcile reads any latest run starting `integration:` (any case) as `setAsideAt: integration`, so
//   INTEGRATION_PREFIX is the engine's ONLY producer of that prefix.
// - REVISE_MARKER: an Integration re-review rejected the branch — the task revises in its own lane as a
//   seeded `task.resume` call, never a fresh plan. It deliberately does NOT start `integration:`, so p12-8
//   reports it `setAsideAt: run` (the task's own lane).
// - anything else is the task's own run. A task-mode diagnosis that would parse as either marker is
//   written as OWN_RUN_PREFIX + itself (stageDiagnosis).
// Two named set-asides at Integration (p27-4) open INTEGRATION_PREFIX too, so they re-enter exactly like any other:
// - INTEGRATION_CONFLICT_MARK: an Integration conflict — Integration's merge of the latest main conflicted and the
//   integrator could not keep both intents (conflictMarker: the first line names the paths, a resolution brief follows).
// - INTEGRATION_RED_MARK: the integrate call's verifier was still red when its loop ended.
// The engine writes one only when the integrator's blockKind agrees with the merge step's own log
// (integrationBlockEvidence); a generic reason that would read as either is written INTEGRATION_PREFIX +
// INTEGRATION_SET_ASIDE_ESCAPE + itself (integrationMarker). integrationBlockOf reads the first line back, and
// reconcile-rollout.py's integration_block is its port (status's integrationBlock, the Run record's reasonClass).
// Both marks are built from INTEGRATION_PREFIX, never written as literals: the prefix keeps its one producer.
const INTEGRATION_PREFIX = 'integration: '
const INTEGRATION_CONFLICT_MARK = INTEGRATION_PREFIX + 'conflict unresolved in '
const INTEGRATION_RED_MARK = INTEGRATION_PREFIX + 'verifier red: '
const INTEGRATION_SET_ASIDE_ESCAPE = 'set aside: '
const CONFLICT_PATHS_SHOWN = 3 // an Integration conflict's first line, row reason and summary name this many paths
const REVISE_MARKER = 'revise: rejected at Integration re-review — revise on the branch, then re-integrate'
const OWN_RUN_PREFIX = 'own run: '
const INTEGRATION_TROUBLE = ['conflict', 'red', 'shared-file']
const INTEGRATION_THREW = 'workflow stage threw — see /workflows'
const SHA40 = /^[0-9a-f]{40}$/
const PR_URL = /^https:\/\/\S+\/pull\/\d+$/

// The task's anchor (ADR 0030 decision 3): the ONE commit every Integration of the task pins. It prints
// exactly one line:
//   anchor <X>     refs/integration-anchor/<branch> exists and X is an ancestor of the PR head;
//   stale-ref <X>  the ref exists but is NOT on the branch (recut or rewritten): delete it with
//                  `git update-ref -d <ref> <X>` and run the recipe again;
//   anchor <sha>   no ref: the first parent of the OLDEST first-parent merge in origin/<default>..<head>
//                  (the commit before the task's own run, or an earlier Integration, merged main in), or
//                  the PR head itself when the branch carries no such merge.
// Inputs, as shell variables: WT (any checkout of the repo, freshly fetched), BR (audit-fix/<alias>),
// D (origin/<default>), H (the PR head). The lead renders this constant verbatim (p12-9 pins its copy);
// the merge step and the judge check embed it, and tests/integration-tree.test.sh runs it.
const ANCHOR_RECIPE = 'X=$(git -C "$WT" rev-parse -q --verify "refs/integration-anchor/$BR" 2>/dev/null); ' +
  'if [ -n "$X" ]; then if git -C "$WT" merge-base --is-ancestor "$X" "$H"; then echo "anchor $X"; else echo "stale-ref $X"; fi; ' +
  'else M=$(git -C "$WT" rev-list --first-parent --merges "$D..$H" | tail -n 1); ' +
  'if [ -n "$M" ]; then echo "anchor $(git -C "$WT" rev-parse "$M^1")"; else echo "anchor $(git -C "$WT" rev-parse "$H")"; fi; fi'

const INTEGRATE_RESULT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    blocked: { type: 'boolean', description: 'true on a merge-step STOP, an unresolvable conflict, a red verifier at the ceiling, a rejected push or an unsafe tree' },
    blockerDiagnosis: { type: 'string', description: 'one paragraph when blocked (a merge-step STOP line verbatim), else empty string' },
    blockKind: { type: 'string', enum: ['conflict', 'red', 'stop'], description: 'when blocked: conflict (an unresolvable merge: conflict, aborted), red (the verifier still red when the loop ends), stop (any other stop); omit when not blocked' },
    verified: { type: 'boolean', description: 'true ONLY if the full verifier reached the accepted green state in THIS call' },
    mergeLog: { type: 'string', description: 'the merge step stdout, verbatim' },
    mergeState: { type: 'string', enum: ['up-to-date', 'already-merged', 'merged', 'none'], description: 'the merge line: up-to-date, already-merged, merged (also after a resolved conflict), or none when blocked before a merge line' },
    mergeCommit: { type: 'string', description: 'the 40-hex merge commit when mergeState is merged or already-merged (after a conflict: your resolution commit), else empty string' },
    taskHead: { type: 'string', description: 'the sha on the merge step task head: line' },
    baseSha: { type: 'string', description: 'the sha on the merge step integration base: line' },
    headSha: { type: 'string', description: 'the branch head after your last commit (rev-parse HEAD)' },
    pushedSha: { type: 'string', description: 'the sha ls-remote reports for the branch on origin after your push' },
    conflictFiles: { type: 'array', items: { type: 'string' }, description: 'the conflict: paths, recorded before resolving; [] when none' },
    fixCommits: { type: 'array', items: { type: 'string' }, description: 'shas of the non-merge commits you made after the merge; [] when none' },
    summary: { type: 'string', description: 'one paragraph: what the merge brought in, how you resolved it, what the verifier said' },
    gatedInputs: { type: 'array', items: { type: 'string' }, description: 'ONLY when you stopped before a gated action (ADR 0008): one line per human authorisation the note\'s "## Approved gates" does not cover. Omit or empty otherwise.' },
    finishedAt: { type: 'string', description: 'the output of date -u +%Y-%m-%dT%H:%M:%SZ, run as your last action' },
    flakes: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { test: { type: 'string' }, sha: { type: 'string' } }, required: ['test', 'sha'] }, description: 'ONLY when your Flake check cleared a verifier red (ADR 0050): one entry per test that failed the first run, { test: its name exactly as the verifier printed it, sha: the tree HEAD it failed on }. Omit or empty otherwise.' },
  },
  required: ['blocked', 'blockerDiagnosis', 'verified', 'mergeLog', 'mergeState', 'mergeCommit', 'taskHead', 'baseSha', 'headSha', 'pushedSha', 'conflictFiles', 'fixCommits', 'summary', 'finishedAt'],
}

const INTEGRATION_REVIEW = {
  type: 'object',
  additionalProperties: false,
  properties: {
    verdict: { type: 'string', enum: ['approve', 'changes'] },
    feedback: { type: 'array', items: { type: 'string' }, description: '1–8 specific bullets when verdict is changes (or unreadable); empty when approve' },
    unreadable: { type: 'boolean', description: 'true ONLY when the judge check printed FAIL — you could not read the integration' },
    finishedAt: { type: 'string', description: 'the output of date -u +%Y-%m-%dT%H:%M:%SZ, run as your last action' },
  },
  required: ['verdict', 'feedback', 'unreadable', 'finishedAt'],
}

// Integration's schemas while args.securityCheck is set (p39-8; integrateSchema, integrationReviewSchema): the
// integrator's result gains the scan's question (needsHuman, only its `why`) and a required securityClean, which
// integrationCheck reads; the judge's gains needsHuman, and its unreadable names the scan that could not run.
// Off, both keep their own schema, so every Integration call's opts are byte-identical.
const SECURITY_WHY_DESCRIPTION = "ONLY the security scan's `why`, verbatim, when it exited 1 with `action` human; empty otherwise"
const INTEGRATE_RESULT_SECURED = {
  ...INTEGRATE_RESULT,
  properties: {
    ...INTEGRATE_RESULT.properties,
    blocked: { type: 'boolean', description: 'true on a merge-step STOP, an unresolvable conflict, a red verifier at the ceiling, a rejected push or an unsafe tree, or the security scan stopped you' },
    needsHuman: { type: 'string', description: SECURITY_WHY_DESCRIPTION },
    securityClean: { type: 'boolean', description: 'true only when the security scan exited 0 on headSha, its last run before the push; false otherwise, a block before it ran included' },
  },
  required: [...INTEGRATE_RESULT.required, 'securityClean'],
}
const INTEGRATION_REVIEW_SECURED = {
  ...INTEGRATION_REVIEW,
  properties: {
    ...INTEGRATION_REVIEW.properties,
    unreadable: { type: 'boolean', description: 'true ONLY when the judge check printed FAIL — you could not read the integration — or the security scan could not run (exit 2, or the tree\'s HEAD is not the integrated head)' },
    needsHuman: { type: 'string', description: SECURITY_WHY_DESCRIPTION },
  },
}
function integrateSchema(a) {
  return securityOf(a) ? INTEGRATE_RESULT_SECURED : INTEGRATE_RESULT
}
function integrationReviewSchema(a) {
  return securityOf(a) ? INTEGRATION_REVIEW_SECURED : INTEGRATION_REVIEW
}

// ---- Integration: markers and history ----

function flattenLine(s) {
  return String(s == null ? '' : s).replace(/\s*\n\s*/g, ' ').trim()
}

// A history with every bullet on one line (the form markers carry, so a parsed marker round-trips).
function normHistory(history) {
  return (history || []).map((r) => ({ ...r, feedback: (r.feedback || []).map(flattenLine) }))
}

// The history as a marker carries it: `Round N rejection:` / `Round N (Integration) rejection:`, then
// one-line bullets. Reconcile writes it verbatim, so a cold lead rebuilds the history from the note. A round
// with no feedback (a later in-call judge's `changes` with []) is left out, as parseIntegrationMarker and
// reconcile's history_block leave it out, rather than written as a header with no bullets.
function markerHistory(history) {
  return (history || [])
    .map((r) => ({ ...r, feedback: (r.feedback || []).map(flattenLine).filter((f) => f) }))
    .filter((r) => r.feedback.length)
    .map((r) => `Round ${r.round}${r.stage === 'integration' ? ' (Integration)' : ''} rejection:\n` +
      r.feedback.map((f) => '- ' + f).join('\n'))
    .join('\n\n')
}

// kind: 'rejected' → REVISE_MARKER + history; 'revise-stopped' → REVISE_MARKER, a `revise stopped:` line,
// history; 'red' → INTEGRATION_RED_MARK + the reason on one line (+ history); 'set-aside' → INTEGRATION_PREFIX +
// the reason on one line (+ history when non-empty), escaped with INTEGRATION_SET_ASIDE_ESCAPE when it would
// otherwise read as a named marker (integrationBlockOf), as stageDiagnosis escapes an own run with `own run: `.
// lead-integrate.py's integration_marker is the byte-equal port of 'set-aside' (tests/lead-integrate.test.sh C11).
function integrationMarker(kind, reason, history) {
  const h = markerHistory(history)
  const tail = h ? '\n\n' + h : ''
  if (kind === 'rejected') return REVISE_MARKER + tail
  if (kind === 'revise-stopped') return REVISE_MARKER + '\nrevise stopped: ' + flattenLine(reason) + tail
  const body = flattenLine(String(reason || '').replace(/^\s*integration:\s*/i, ''))
  if (kind === 'red') return INTEGRATION_RED_MARK + body + tail
  return INTEGRATION_PREFIX + (integrationBlockOf(INTEGRATION_PREFIX + body) ? INTEGRATION_SET_ASIDE_ESCAPE : '') + body + tail
}

// Which named set-aside at Integration a run's text opens (pure): 'conflict' (INTEGRATION_CONFLICT_MARK), 'red'
// (INTEGRATION_RED_MARK) or ''. The first non-blank line decides, trimmed and lowercased, as parseIntegrationMarker
// decides the stage. reconcile-rollout.py's integration_block is the port (C11 pins the two byte-equal).
function integrationBlockOf(text) {
  const line = String(text == null ? '' : text).split('\n').find((l) => l.trim())
  const low = line === undefined ? '' : line.trim().toLowerCase()
  if (low.startsWith(INTEGRATION_CONFLICT_MARK)) return 'conflict'
  if (low.startsWith(INTEGRATION_RED_MARK)) return 'red'
  return ''
}

// An Integration conflict's paths for one line: flattened, blanks dropped, the first CONFLICT_PATHS_SHOWN joined
// with ', ', then ` and N more` past them. The brief's `- Conflicting paths:` bullet keeps every path.
function pathList(files) {
  const ps = (files || []).map(flattenLine).filter((f) => f)
  const shown = ps.slice(0, CONFLICT_PATHS_SHOWN).join(', ')
  return ps.length > CONFLICT_PATHS_SHOWN ? `${shown} and ${ps.length - CONFLICT_PATHS_SHOWN} more` : shown
}

// An Integration conflict's diagnosis: INTEGRATION_CONFLICT_MARK + the paths, a blank line, then the resolution brief
// the next integrator starts from (the paths, theirs, ours, this integrator's account, what comes next), then the
// review history. The account keeps the integrator's lines (the prompt asks for one per path): each non-blank line,
// a leading list marker dropped, is its own indented sub-bullet under `- The integrator:`. No `Round N` line precedes
// the brief's bullets, and a sub-bullet trims to `- …`, never a `Round N:` header, so parseIntegrationMarker and
// lead-integrate.py's port drop them (their `cur` is null): the history parses back unchanged. `base` is the merge
// step's `integration base:` sha (integrationBlockEvidence names a conflict only when the log has that line).
function conflictMarker(files, diagnosis, I, base) {
  const ps = (files || []).map(flattenLine).filter((f) => f)
  const hit = new Set(ps)
  const theirs = I.landed
    .map((p) => [p, p.files.filter((f) => hit.has(f))])
    .filter(([, touched]) => touched.length)
    .map(([p, touched]) => `- Theirs: ${p.prUrl} (${flattenLine(p.title)}) touched ${touched.join(', ')}; brief ${p.taskPath || '(none)'}`)
  const account = String(diagnosis == null ? '' : diagnosis).split('\n')
    .map((l) => l.trim().replace(/^[-*+]\s+/, '').trim()).filter((l) => l)
  const h = markerHistory(I.reviewHistory)
  return [
    INTEGRATION_CONFLICT_MARK + pathList(ps),
    '',
    'Resolution brief (Integration conflict): merging the latest main conflicted and the integrator could not keep both intents, so it aborted the merge and pushed nothing.',
    `- Conflicting paths: ${ps.join(', ')}`,
    ...theirs,
    `- Theirs, in full: git log --first-parent ${I.taskBase}..${base} (PRs that landed after the lead's read and commits pushed without a PR are only here)`,
    `- Ours: this task's approved change (PR ${I.prUrl})`,
    ...(account.length ? ['- The integrator:', ...account.map((l) => '  - ' + l)] : ['- The integrator: no account given']),
    "- Next: the next Integration merges the latest main again and resolves these paths keeping both intents; intents that truly exclude each other are Lachy's call (/thread:repair)",
  ].join('\n') + (h ? '\n\n' + h : '')
}

// The reference parser for one run's text (p12-8's latest_run_text / status's blockerSummary). The first
// non-blank line decides the stage; the history accepts both the marker form and reconcile's `Round N:`,
// from the first line on, so a `## Review-blocked feedback` run (which opens with `Round 1:`) parses whole.
function parseIntegrationMarker(text) {
  const lines = String(text == null ? '' : text).split('\n')
  const at = lines.findIndex((l) => l.trim())
  const first = at === -1 ? '' : lines[at].trim()
  const low = first.toLowerCase()
  const stage = low.startsWith(REVISE_MARKER.split(' — ')[0].toLowerCase()) ? 'revise'
    : low.startsWith('integration:') ? 'integrate' : 'own'
  let reason = String(text == null ? '' : text).trim()
  if (stage === 'integrate') reason = first.replace(/^integration:\s*/i, '')
  if (stage === 'revise') {
    const s = lines.find((l) => /^revise stopped:/i.test(l.trim()))
    reason = s ? s.trim().replace(/^revise stopped:\s*/i, '') : ''
  }
  const history = []
  let cur = null
  for (const raw of lines.slice(Math.max(at, 0))) {
    const l = raw.trim()
    const m = l.match(/^Round (\d+)( \(Integration\))?(?: rejection)?:$/i)
    if (m) {
      cur = { round: Number(m[1]), feedback: [] }
      if (m[2]) cur.stage = 'integration'
      history.push(cur)
      continue
    }
    const b = l.match(/^- (.+)$/)
    if (b && cur) { cur.feedback.push(b[1].trim()); continue }
    cur = null
  }
  return { stage, reason, history: history.filter((r) => r.feedback.length) }
}

// The row's blockerDiagnosis (taskResult). A seeded revise that stopped blocked (a dead or blocked
// reviser, a dead judge, a throw) resumes at revise, so it gets the revise-stopped marker with its
// history. Any other diagnosis that would parse as a stage marker is escaped as the task's own run.
function stageDiagnosis(t, norm, status) {
  const d = norm.blockerDiagnosis || ''
  if (t.resume && status === 'blocked') {
    if (parseIntegrationMarker(d).stage === 'revise') return d
    const h = norm.reviewHistory && norm.reviewHistory.length ? norm.reviewHistory : t.resume.reviewHistory
    return integrationMarker('revise-stopped', d || 'the revise call stopped with no diagnosis', h)
  }
  return d && parseIntegrationMarker(d).stage !== 'own' ? OWN_RUN_PREFIX + d : d
}

// ---- Integration: args ----

// A review history as the engine itself records it. reviewLoop pushes `{ round, feedback: verdict.feedback }`
// for every `changes` verdict, and REVIEW_VERDICT lets that feedback be [] — so a round with empty (or
// blank) feedback is valid input here, and the live row's history passes verbatim. liveHistory drops such
// rounds before use, as reconcile's history_block and parseIntegrationMarker already do, so the live and
// the cold (note-rebuilt) histories agree.
function historyError(h, allowEmpty) {
  if (!Array.isArray(h)) return 'must be an array'
  if (!allowEmpty && !h.length) return 'must be non-empty'
  let prev = 0
  for (const r of h) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return 'entries must be { round, feedback, stage? } objects'
    if (!(Number.isInteger(r.round) && r.round >= 1)) return 'round must be an integer >= 1'
    if (r.round <= prev) return 'rounds must be strictly ascending'
    if (!Array.isArray(r.feedback) || r.feedback.some((f) => typeof f !== 'string')) {
      return `round ${r.round}: feedback must be an array of strings`
    }
    if (r.stage !== undefined && r.stage !== 'integration') return `round ${r.round}: stage must be 'integration' when present`
    prev = r.round
  }
  if (!allowEmpty && !liveHistory(h).length) return 'must carry at least one round with feedback'
  return ''
}

// A validated history with blank bullets and empty rounds dropped (see historyError).
function liveHistory(h) {
  return h.map((r) => ({ ...r, feedback: r.feedback.filter((f) => f.trim()) })).filter((r) => r.feedback.length)
}

const isSha = (s) => typeof s === 'string' && SHA40.test(s)
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o)

// The PR identity both entries check: the branch and tree are the deterministic task ones, never any
// valid name (the integrator pushes to it).
function prIdentityError(a, o) {
  const t = a.task
  if (typeof t.slug !== 'string' || !t.slug) return 'task.slug must be a non-empty string'
  if (typeof a.repoPath !== 'string' || !a.repoPath) return 'repoPath must be a non-empty string'
  if (t.scope === 'read-only') return 'a read-only task has no PR to integrate or revise'
  if (typeof o.prUrl !== 'string' || !PR_URL.test(o.prUrl)) return `prUrl must be a PR URL (…/pull/<n>), got ${refusedEcho(o.prUrl)}`
  const br = `audit-fix/${shortAlias(t.slug)}`
  if (o.branch !== br) return `branch must be ${br}, got ${refusedEcho(o.branch)}`
  const wt = worktreeDir(a.repoPath, t.slug)
  if (o.worktreePath !== wt) return `worktreePath must be ${wt}, got ${refusedEcho(o.worktreePath)}`
  return ''
}

// integration.rung: the task's own rung record (ADR 0029 decision 7), which Integration passes through to
// its row. Three shapes pass; anything else is a lead bug, refused before dispatch:
// - the record a task-mode row carries: { startRung, rung, climbs }, each name a rung name or '', each climb
//   { stage: plan | implement | review, from, to } with rung names (from === to is a recorded no-op);
// - the neutral record { startRung: '', rung: '', climbs: [] }, for a task whose note has no `rung:`
//   (lead-integrate.py inputs gives it, and a note stamped `rung:` gives only that name);
// - a pre-3.0.0 tier record { model: opus | fable, escalated, escalatedAt, tierCapped, tierCappedAt } (a
//   Lost-call resume of an old integrate call), which reads as neutral: Integration runs on the Integration
//   rung anyway (integrationRungOf), so the old record decides nothing.
function rungRecordError(g) {
  if (!isObj(g)) return `must be one object { startRung, rung, climbs }, got ${refusedEcho(g)}`
  if ('model' in g) {
    if (!['opus', 'fable'].includes(g.model) || typeof g.escalated !== 'boolean' || typeof g.escalatedAt !== 'string' ||
      typeof g.tierCapped !== 'boolean' || typeof g.tierCappedAt !== 'string') {
      return `a pre-3.0.0 tier record must be { model: opus|fable, escalated: boolean, escalatedAt: string, tierCapped: boolean, tierCappedAt: string }, got ${refusedEcho(g)}`
    }
    return ''
  }
  const keys = Object.keys(g).sort().join(',')
  const name = (v) => v === '' || rungName(v)
  if (keys !== 'climbs,rung,startRung' || !name(g.startRung) || !name(g.rung) || !Array.isArray(g.climbs) ||
    g.climbs.some((c) => !isObj(c) || Object.keys(c).sort().join(',') !== 'from,stage,to' || !STAGES.includes(c.stage) || !rungName(c.from) || !rungName(c.to))) {
    return `must be { startRung, rung, climbs } (rung names or '', climbs [{ stage: ${STAGES.join('|')}, from, to }]), got ${refusedEcho(g)}`
  }
  return ''
}

// The record a validated integration.rung passes through to the row: a pre-3.0.0 tier record reads as
// the neutral one.
function integrationRung(g) {
  if ('model' in g) return { startRung: '', rung: '', climbs: [] }
  return { startRung: g.startRung, rung: g.rung, climbs: g.climbs.map((c) => ({ stage: c.stage, from: c.from, to: c.to })) }
}

// args.integration (mode 'integrate'). A bad value is a lead bug, not a task block: the caller throws
// before any agent() call. The SHAs are interpolated into bash, so they are validated, never quoted.
function integrationArgsError(a) {
  const I = a.integration
  const t = a.task
  if (!isObj(I)) return 'must be one object'
  const id = prIdentityError(a, I)
  if (id) return id
  if (!(Number.isInteger(t.maxIterations) && t.maxIterations >= 1)) return `task.maxIterations must be an integer >= 1, got ${refusedEcho(t.maxIterations)}`
  const budget = roundBudgetDiagnosis(t, ['maxReviewRounds'])
  if (budget) return budget
  for (const k of ['headSha', 'taskBase', 'mainSha']) if (!isSha(I[k])) return `${k} must be a 40-hex commit sha, got ${refusedEcho(I[k])}`
  // The anchor is passed by the script, never by the lead (p47-11): `lead-integrate.py call` prints this whole
  // object from prepare's record, `prepared` among it, so a headSha or taskBase retyped by hand differs from the
  // prepared pair and is refused here, before the integrator's merge step could STOP on it.
  const P = I.prepared
  if (!isObj(P) || !isSha(P.anchor) || !isSha(P.taskBase)) {
    return `prepared must be { anchor, taskBase } (40-hex), as lead-integrate.py call prints it, got ${refusedEcho(P)} — pass its integration whole`
  }
  if (I.headSha !== P.anchor) return `headSha ${I.headSha} is not prepare's anchor ${P.anchor} — pass lead-integrate.py call's integration whole, never a retyped sha`
  if (I.taskBase !== P.taskBase) return `taskBase ${I.taskBase} is not prepare's taskBase ${P.taskBase} — pass lead-integrate.py call's integration whole, never a retyped sha`
  if (!Array.isArray(I.trouble) || I.trouble.some((x) => !INTEGRATION_TROUBLE.includes(x)) || new Set(I.trouble).size !== I.trouble.length) {
    return `trouble must be a deduplicated subset of ${INTEGRATION_TROUBLE.join('|')}, got ${refusedEcho(I.trouble)}`
  }
  if (!Array.isArray(I.landed)) return 'landed must be an array'
  for (const p of I.landed) {
    if (!isObj(p) || typeof p.prUrl !== 'string' || !PR_URL.test(p.prUrl) || typeof p.title !== 'string' ||
      typeof p.taskPath !== 'string' || !Array.isArray(p.files) || p.files.some((f) => typeof f !== 'string')) {
      return `landed entries must be { prUrl, title, files: string[], taskPath }, got ${refusedEcho(p)}`
    }
  }
  const he = historyError(I.reviewHistory, true)
  if (he) return 'reviewHistory ' + he
  const last = I.reviewHistory.length ? I.reviewHistory[I.reviewHistory.length - 1].round : 0
  if (!(Number.isInteger(I.reviewRoundsUsed) && I.reviewRoundsUsed >= 1 && I.reviewRoundsUsed >= last)) {
    return `reviewRoundsUsed must be an integer >= 1 and >= the history's last round (${last}), got ${refusedEcho(I.reviewRoundsUsed)}`
  }
  const rungBad = rungRecordError(I.rung)
  if (rungBad) return 'rung ' + rungBad
  if (I.leadMerge !== undefined) {
    const m = I.leadMerge
    if (!isObj(m) || !isSha(m.mergeCommit) || !isSha(m.headSha) || !isSha(m.baseSha) || typeof m.verified !== 'boolean') {
      return 'leadMerge must be { mergeCommit, headSha, baseSha (40-hex), verified: boolean }'
    }
    // The lead's merge commit is never the anchor: an anchor refreshed to the post-merge head would let
    // the merge it holds skip the judge. The recipe gives the commit before that merge.
    if (m.mergeCommit === I.headSha) return 'leadMerge.mergeCommit is the passed anchor headSha — pass ANCHOR_RECIPE\'s anchor, never the merged head'
  }
  for (const k of ['readyAt', 'startedAt']) if (I[k] !== undefined && typeof I[k] !== 'string') return `${k} must be a string when present`
  return ''
}

// args.task.resume: the seeded revise after an Integration rejection (stage 'revise').
function resumeArgsError(a) {
  const R = a.task.resume
  if (!isObj(R)) return 'must be one object'
  if (R.stage !== 'revise') return `stage must be 'revise', got ${refusedEcho(R.stage)}`
  const id = prIdentityError(a, R)
  if (id) return id
  const he = historyError(R.reviewHistory, false)
  if (he) return 'reviewHistory ' + he
  const last = R.reviewHistory[R.reviewHistory.length - 1].round
  if (R.reviewRoundsUsed !== last) return `reviewRoundsUsed must equal the history's last round (${last}), got ${refusedEcho(R.reviewRoundsUsed)}`
  // No plan check (p47-17): the args carry none, and a stray `plan` of any type is tolerated and never
  // read, so a hand-built relaunch or an older lead's args never meet an Args refusal over it.
  return ''
}

// ---- Integration: metrics (no clock: the stamps come in, and agents stamp their own finish) ----

const ISO_STAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/
function daysFromCivil(y, m, d) {
  const yy = m <= 2 ? y - 1 : y
  const era = Math.floor(yy / 400)
  const yoe = yy - era * 400
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468
}
// An ISO stamp (`YYYY-MM-DDTHH:MM[:SS[.f]]` with `Z` or a `±HH[:]MM` offset, p12-8's offset-minute form
// included) as minutes since the epoch, or null. Zoneless or malformed stamps are null, never a guess.
function isoMinutes(s) {
  if (typeof s !== 'string') return null
  const m = s.trim().match(ISO_STAMP)
  if (!m) return null
  const [y, mo, d, h, mi] = [1, 2, 3, 4, 5].map((i) => Number(m[i]))
  const se = m[6] === undefined ? 0 : Number(m[6])
  const mdays = [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (mo < 1 || mo > 12 || d < 1 || d > mdays[mo - 1] || h > 23 || mi > 59 || se > 59) return null
  let off = 0
  if (m[7] !== 'Z') {
    const digits = m[7].slice(1).replace(':', '')
    const oh = Number(digits.slice(0, 2))
    const om = Number(digits.slice(2))
    if (oh > 23 || om > 59) return null
    off = (m[7][0] === '-' ? -1 : 1) * (oh * 60 + om)
  }
  return daysFromCivil(y, mo, d) * 1440 + h * 60 + mi + se / 60 - off
}
// Whole minutes from one stamp to another; null when either is missing/unparseable or the span is negative.
function wholeMinutes(from, to) {
  const f = isoMinutes(from)
  const t = isoMinutes(to)
  if (f === null || t === null) return null
  const secs = Math.round((t - f) * 60)
  return secs < 0 ? null : Math.floor(secs / 60)
}
// waitMinutes = startedAt − readyAt; durationMinutes = the latest agent finishedAt − startedAt (null when
// no agent stamped a parseable finish).
function integrationMetrics(I, agents) {
  const readyAt = typeof I.readyAt === 'string' ? I.readyAt : null
  const startedAt = typeof I.startedAt === 'string' ? I.startedAt : null
  let finishedAt = null
  let fin = null
  for (const ag of agents || []) {
    const v = isoMinutes(ag.finishedAt)
    if (v !== null && (fin === null || v > fin)) { fin = v; finishedAt = ag.finishedAt }
  }
  return {
    readyAt, startedAt, finishedAt,
    waitMinutes: wholeMinutes(readyAt, startedAt),
    durationMinutes: finishedAt === null ? null : wholeMinutes(startedAt, finishedAt),
  }
}

// ---- Integration: rendered steps ----

// The integrator's merge step: ONE Bash command that runs under bash and `zsh -f` (the Bash tool's
// shell). A STOP prints `merge step STOP: <why>` and exits 3; the engine records it as
// `integration: merge step STOP: <why>`. In order: abort a merge left in progress; stash the tracked
// changes left behind (a dead integrator mid-fix, a verifier or env bootstrap that rewrites tracked files),
// never discarding them, printing `stashed: integration leftovers <head>`, so neither the in-run retry nor
// a re-entry wedges on them; fetch (retried once); fast-forward ONLY to origin/$BR (a divergence is a
// STOP, never a force); the anchor checks (the pinned anchor and its ref's lifecycle, see the lead
// contract) — a stale ref, a mismatched ref, an anchor that carries a merge, a base that is not
// merge-base(anchor, main), an anchor not on the branch — then the create-only anchor ref;
// the `task head:`, `integration base:`, `task file:` (B...H) and `main file:` (TB..B) lines; and exactly
// one `merge:` line. `already-merged <M>` is the newest first-parent merge in TB..H whose second parent
// is an ancestor of (or is) B; a conflict lists its `conflict:` paths before anything is resolved and
// keeps MERGE_HEAD.
function integrationMergeStep(a, task, I) {
  const wt = worktreeDir(a.repoPath, task.slug)
  const br = `audit-fix/${shortAlias(task.slug)}`
  const def = defaultBranch(a)
  const g = 'git -C "$WT"'
  return [
    `${GIT_ENV_SCRUB} WT="${wt}"; BR="${br}"; D="origin/${def}"; A="${I.headSha}"; TB="${I.taskBase}"; REF="refs/integration-anchor/$BR"`,
    '(',
    'merge_stop() { echo "merge step STOP: $1"; exit 3; }',
    `[ "$(${g} symbolic-ref -q --short HEAD)" = "$BR" ] || merge_stop "the task tree $WT is not on $BR — re-run the setup"`,
    `if ${g} rev-parse -q --verify MERGE_HEAD >/dev/null 2>&1; then ${g} merge --abort || merge_stop "could not abort the merge left in progress"; echo "aborted: a merge left in progress"; fi`,
    `if [ -n "$(${g} status --porcelain --untracked-files=no)" ]; then L="integration leftovers $(${g} rev-parse HEAD)"; ${g} stash push --quiet -m "$L" || merge_stop "tracked changes in $WT could not be stashed — commit or discard them, then re-run"; echo "stashed: $L"; fi`,
    `[ -z "$(${g} status --porcelain --untracked-files=no)" ] || merge_stop "tracked changes in $WT survived the stash — commit or discard them, then re-run"`,
    `${g} fetch origin --quiet || ${g} fetch origin --quiet || merge_stop "fetch origin failed twice"`,
    `${g} show-ref --verify --quiet "refs/remotes/origin/$BR" || merge_stop "origin/$BR does not exist — the PR branch is gone"`,
    `${g} merge --ff-only --quiet "origin/$BR" >/dev/null 2>&1 || merge_stop "$BR has diverged from origin/$BR — never force; reconcile it by hand"`,
    `for s in "$A" "$TB"; do ${g} cat-file -e "$s^{commit}" 2>/dev/null || merge_stop "unknown commit $s"; done`,
    `H=$(${g} rev-parse HEAD); B=$(${g} rev-parse "$D"); X=$(${g} rev-parse -q --verify "$REF" 2>/dev/null)`,
    'if [ -n "$X" ]; then',
    `  ${g} merge-base --is-ancestor "$X" "$H" || merge_stop "stale anchor ref $X is not on $BR (branch recut or rewritten) — delete it: git update-ref -d $REF $X"`,
    '  [ "$X" = "$A" ] || merge_stop "anchor mismatch: recorded $X, passed $A — pass the recorded anchor"',
    'fi',
    `if [ -n "$(${g} rev-list --first-parent --merges "$TB..$A")" ]; then R=$(${ANCHOR_RECIPE}); R=$(echo "$R" | cut -d' ' -f2); merge_stop "anchor $A carries a merge — ANCHOR_RECIPE gives $R"; fi`,
    `MB=$(${g} merge-base "$A" "$B"); [ "$MB" = "$TB" ] || merge_stop "taskBase $TB is not merge-base($A, $D) = $MB — pass the task's own base"`,
    `${g} merge-base --is-ancestor "$A" "$H" || merge_stop "anchor $A is not an ancestor of $BR's head $H (rewritten?)"`,
    `[ -n "$X" ] || ${g} update-ref "$REF" "$A" "" || merge_stop "could not record the anchor ref $REF"`,
    'echo "anchor: $A base $TB"; echo "task head: $H"; echo "integration base: $B"',
    `${g} diff --name-only "$B...$H" | sed 's/^/task file: /'`,
    `${g} diff --name-only "$TB" "$B" | sed 's/^/main file: /'`,
    'if [ "$B" = "$TB" ]; then echo "merge: up-to-date"',
    `elif ${g} merge-base --is-ancestor "$B" "$H"; then`,
    `  M=""; for c in $(${g} rev-list --first-parent --merges "$TB..$H"); do if ${g} merge-base --is-ancestor "$c^2" "$B"; then M=$c; break; fi; done`,
    `  [ -n "$M" ] || merge_stop "$D is already in $BR but no first-parent merge brought it in"`,
    '  echo "merge: already-merged $M"',
    `elif ${g} merge --no-ff --no-edit -m "Merge origin/${def} into $BR (Integration)" "$B" >/dev/null 2>&1; then echo "merge: merged $(${g} rev-parse HEAD)"`,
    `elif ${g} rev-parse -q --verify MERGE_HEAD >/dev/null 2>&1; then echo "merge: conflict"; ${g} diff --name-only --diff-filter=U | sed 's/^/conflict: /'`,
    'else merge_stop "git merge failed with no conflict (an untracked file in the way?)"; fi',
    ')',
  ].join('\n')
}

// The Integration judge's merge reads: EVERY first-parent merge in anchor..head, newest first, not only the
// merge this call made. An earlier Integration can push its merge and then lose its judge (a death, an
// unreadable check), and a lead merge (P1) can sit on top of such a merge; the next judge is the only one
// left to read it. For each merge it prints `show --cc` (the merge's own resolution) and the remerge diff
// (the committed merge against git's automatic merge of the same parents; skipped on git < 2.38, which has
// no `merge-tree --write-tree`), then a count line. Read-only; runs under bash and `zsh -f`.
function integrationMergeReads(a, task, I, j) {
  const wt = worktreeDir(a.repoPath, task.slug)
  const g = 'git -C "$WT"'
  return [
    `${GIT_ENV_SCRUB} WT="${wt}"; A="${I.headSha}"; HD="${j.headSha}"; n=0`,
    `for C in $(${g} log --first-parent --merges --format=%H "$A..$HD"); do`,
    '  n=$((n+1)); echo "=== merge $C"',
    `  ${g} show --cc "$C"`,
    `  T=$(${g} merge-tree --write-tree "$C^1" "$C^2" 2>/dev/null | head -n 1)`,
    `  if [ -n "$T" ]; then echo "=== remerge diff $C"; ${g} diff "$T" "$C"; else echo "=== no remerge diff for $C (git < 2.38)"; fi`,
    'done',
    'echo "=== $n first-parent merge(s) in $A..$HD"',
  ].join('\n')
}

// The Integration judge's first step: can it read what it judges? Every SHA it reads is checked with
// `cat-file -e`, fetched on a miss and re-checked; then the anchor checks, read-only (it never writes the
// ref). Prints `judge check: ok` or `judge check: FAIL <why>` (exit 3).
function integrationJudgeCheck(a, task, I, j) {
  const wt = worktreeDir(a.repoPath, task.slug)
  const br = `audit-fix/${shortAlias(task.slug)}`
  const g = 'git -C "$WT"'
  const shas = [j.mergeCommit, j.headSha, I.headSha, j.baseSha].filter((s) => s).join(' ')
  const probe = `miss=""; for s in ${shas}; do ${g} cat-file -e "$s^{commit}" 2>/dev/null || miss="$miss $s"; done`
  return [
    `${GIT_ENV_SCRUB} WT="${wt}"; BR="${br}"; A="${I.headSha}"; TB="${I.taskBase}"; HD="${j.headSha}"; REF="refs/integration-anchor/$BR"`,
    '(',
    'check_fail() { echo "judge check: FAIL $1"; exit 3; }',
    probe,
    `if [ -n "$miss" ]; then ${g} fetch origin --quiet; ${g} fetch origin "$BR" --quiet; ${probe}; fi`,
    '[ -z "$miss" ] || check_fail "cannot read the integration commits:$miss"',
    `X=$(${g} rev-parse -q --verify "$REF" 2>/dev/null)`,
    'if [ -n "$X" ]; then',
    `  ${g} merge-base --is-ancestor "$X" "$HD" || check_fail "stale anchor ref $X is not on $BR (branch recut or rewritten)"`,
    '  [ "$X" = "$A" ] || check_fail "anchor mismatch: recorded $X, passed $A"',
    `elif [ -n "$(${g} rev-list --first-parent --merges "$TB..$A")" ]; then check_fail "anchor $A carries a merge"`,
    'fi',
    `${g} merge-base --is-ancestor "$A" "$HD" || check_fail "anchor $A is not an ancestor of head $HD"`,
    'echo "judge check: ok"',
    ')',
  ].join('\n')
}

// The integrator's verification: the full-suite loop (Integration runs on its Integration rung and never climbs, so
// there is no one-shot hand-over, and it is a Checkpoint, so every try runs the verifier: fullSuiteLoop, p31-1) with the note
// write replaced — the engine records the diagnosis with its marker.
function integrationVerify(task, a) {
  const noteWrite = 'Also append that diagnosis to the task note under a "## Blocker diagnosis" heading.'
  // The serial lane's own agent verifier: the only render with the Integration priority (p23-4).
  return fullSuiteLoop(task.verifier || a.verifier, task.maxIterations, a.knownBaselineFailures, a.verifySlot && { ...a.verifySlot, priority: true })
    .replace(noteWrite, 'Write nothing to the task note (the engine records the diagnosis), and push nothing.')
}

const INTEGRATION_PRIOR_NOTE = `The task note may carry "## Blocker diagnosis" runs from an earlier Integration or revise (a latest run
starting \`integration:\` or \`revise:\`): read them as context. The task brief and the review history below are
the contract. Write NOTHING to the task note in this call — the engine records your result.
A latest run opening \`${INTEGRATION_CONFLICT_MARK}…\` is an Integration conflict: its resolution brief (the paths, theirs, ours, the earlier integrator's account) is where you start.`

// The integrator's preflights. The scope check diffs against the INTEGRATION base, never the task's base:
// once origin/<default> is merged in, everything it brought sits in the task-base range.
const INTEGRATION_PREFLIGHTS = `
Before you push, run these preflight checks:
- Worktree safety: \`${GIT_ENV_SCRUB} git rev-parse --show-toplevel\` prints the task tree, NOT the project's main checkout. Any other tree: STOP and return blocked with blockKind "stop".
- Scope: \`${GIT_ENV_SCRUB} git diff --stat <integration base>...HEAD\` (the sha on the merge step's \`integration base:\` line) lists only the task's own files plus your resolution and fixes. A file outside that set: STOP and return blocked with blockKind "stop".
- Sibling-site blindness: when a resolution or fix changes a code shape, grep the file AND the codebase for the same shape and fix every sibling the landed PRs or this task touched.
- Dead code: a helper you add has a PRODUCTION caller, not just tests.
- No force: push plainly. A rejected push is a STOP (return blocked with blockKind "stop") — never force-push, never rewrite the branch.`.trim()

function landedBlock(a, task, I) {
  const wt = worktreeDir(a.repoPath, task.slug)
  if (!I.landed.length) {
    return `No landed PRs were passed (origin/${defaultBranch(a)} may have moved by direct push): read
\`${GIT_ENV_SCRUB} git -C "${wt}" log --first-parent ${I.taskBase}..origin/${defaultBranch(a)}\` instead, after the merge step's fetch.`
  }
  return I.landed.map((p) => `- ${p.prUrl} — ${p.title}
  files: ${p.files.length ? p.files.join(', ') : '(none listed)'}
  task brief: ${p.taskPath || '(none)'}`).join('\n') +
    '\nRead EVERY brief above and each PR\'s `gh pr diff <url>` before you resolve anything: their intent is half the contract.' +
    `\nThis list ends at ${I.mainSha}, origin/${defaultBranch(a)} as the lead read it. When the merge step's \`integration base:\` sha
is not ${I.mainSha}, more PRs landed after that read: run
\`${GIT_ENV_SCRUB} git -C "${wt}" log --first-parent ${I.mainSha}..<integration base>\` after the merge step and read
each PR there (its brief and \`gh pr diff\`) the same way, before you resolve anything.` +
    `\nCommits pushed to origin/${defaultBranch(a)} without a PR (no \` (#N)\` suffix, no \`Merge pull request #N\` prefix) are in no list here: after the merge step, find them with
\`${GIT_ENV_SCRUB} git -C "${wt}" log --first-parent --oneline ${I.taskBase}..${I.mainSha}\` (and in the later range above, when there is one), and read
each one's \`${GIT_ENV_SCRUB} git -C "${wt}" show <sha>\` before you resolve anything: its diff is its only brief, and it is theirs as much as the landed PRs.`
}

function integratorPrompt(task, a, I) {
  const wt = worktreeDir(a.repoPath, task.slug)
  const def = defaultBranch(a)
  const trouble = I.trouble.length ? I.trouble.join(', ') : 'none reported (a re-entry: find it from the merge step and the verifier)'
  const history = I.reviewHistory.length ? `

The review history — ANTI-REGRESSION constraints: every point stays resolved through your resolution:
${markerHistory(I.reviewHistory)}` : ''
  return `INTEGRATION (trouble path, ADR 0030 decision 3) for [[${task.slug}]] (rollout [[${a.rolloutSlug}]]). The task's PR
is approved: bring the latest origin/${def} into its branch, resolve, re-verify and push. You never merge the PR.

Task note (the brief): ${task.taskPath}
PR: ${I.prUrl}
Branch: ${I.branch}
Task tree: ${wt}

${branchTreeSetup(a, task, true)}

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}

Why you are here — the lead's trouble: ${trouble}.
${INTEGRATION_PRIOR_NOTE}

The approved plan, for reference only: read the \`## Approved plan\` section of the task note above (${task.taskPath}),
the \`> \` quote under its lead-in, even though your prompt carries no plan. No such section: the task's last own call
was not plan-gated. The brief is the contract: a deviation from this plan that the PR body declares
(a step-back revise may make one) stands, and your resolution never undoes it.${history}

PRs that landed on origin/${def} since the task's base ${I.taskBase}:
${landedBlock(a, task, I)}

Step 1 — the merge step. Run exactly, as ONE Bash command (exit 3 is a STOP):
${integrationMergeStep(a, task, I).split('\n').map((l) => '  ' + l).join('\n')}
It aborts a merge left in progress, stashes any tracked changes an earlier attempt left behind (a
\`stashed: integration leftovers <head>\` line: leave that stash alone, never pop or apply it, and name it in your
summary), fetches, fast-forwards ${I.branch} to its origin copy (never past a divergence), checks the task's
anchor ${I.headSha} (recorded once as refs/integration-anchor/${I.branch}) and prints \`anchor:\`, \`task head:\`,
\`integration base:\`, \`task file:\` and \`main file:\` lines and exactly one \`merge:\` line. Copy its stdout
VERBATIM into mergeLog. On a \`merge step STOP: <why>\` line: change nothing, and return blocked=true with that
line verbatim as blockerDiagnosis, mergeState "none" and blockKind "stop".

Step 2 — resolve. On \`merge: conflict\`: resolve every \`conflict:\` path keeping BOTH intents — what the
landed PRs did (theirs) and what this task did (ours); never drop a side to make the merge go through. Then
stage the paths and complete the merge with \`${GIT_ENV_SCRUB} git -C "${wt}" commit --no-edit\`. A conflict you
cannot resolve without dropping an intent: \`${GIT_ENV_SCRUB} git -C "${wt}" merge --abort\`, push nothing, and
return blocked=true with blockKind "conflict", mergeState "none", mergeCommit "", conflictFiles the \`conflict:\` paths, and as
blockerDiagnosis one line per path: what theirs did there, what ours did, why both cannot be kept, and what would
resolve it. The engine records it as an Integration conflict (\`${INTEGRATION_CONFLICT_MARK}<paths>\` and a
resolution brief), so the next Integration starts from your account.

Step 3 — verify. Required unless ALL of these hold: the merge step printed \`merge: up-to-date\`, the lead's
trouble has no \`red\`, \`task head:\` equals the anchor ${I.headSha}, and you committed nothing. When required:
${integrationVerify(task, a)}
${FLAKE_CHECK_INTEGRATION}
A verifier still red when the loop ends: return blocked=true with blockKind "red" (the engine records
\`${INTEGRATION_RED_MARK}<why>\`).

${INTEGRATION_PREFLIGHTS}${integrationSecurityBlock(a, task, I)}

Step 4 — push and read back. Push plainly with \`${GIT_ENV_SCRUB} git -C "${wt}" push origin "${I.branch}"\`, then
read \`${GIT_ENV_SCRUB} git -C "${wt}" ls-remote origin "refs/heads/${I.branch}"\`: its sha is pushedSha, and
\`${GIT_ENV_SCRUB} git -C "${wt}" rev-parse HEAD\` is headSha. A rejected push is a STOP: return blocked with blockKind "stop".

${GATED_INPUTS_CHECK}${baselineManifest(a, true)}${gateOverride(task)}

Rules: never edit the PR (title, body, labels, comments), never merge it, never write the task note. Return
blocked, blockKind (only when blocked: "conflict", "red" or "stop"), blockerDiagnosis, verified (true only if the verifier went green in THIS call), mergeLog, mergeState,
mergeCommit (after a conflict: your resolution commit), taskHead, baseSha, headSha, pushedSha, conflictFiles
(the \`conflict:\` paths), fixCommits (your non-merge commits after the merge), summary, and as your LAST action
run \`date -u +%Y-%m-%dT%H:%M:%SZ\` and return its output as finishedAt.`
}

// j: { mergeCommit ('' when nothing was merged), headSha, baseSha, triggers, path }.
function integrationReviewPrompt(task, a, I, j) {
  const wt = worktreeDir(a.repoPath, task.slug)
  const def = defaultBranch(a)
  const S = `${GIT_ENV_SCRUB} git -C "${wt}"`
  const M = j.mergeCommit
  // `landed` covers taskBase..mainSha (the lead's read). A base past mainSha means PRs landed after that
  // read, invisible to the list; with no list the taskBase..base read already covers them.
  // Commits pushed without a PR are in no list: a non-empty list adds the taskBase..mainSha log for them.
  const late = I.landed.length && j.baseSha !== I.mainSha
  const reads = [
    `- EVERY first-parent merge on the branch since the anchor, not only the newest: a merge an earlier
  Integration pushed but never had judged is part of what you judge now. Run exactly, as ONE Bash command
  (per merge: its own resolution, \`show --cc\`, then its remerge diff, how the committed merge differs from
  git's automatic one):
${integrationMergeReads(a, task, I, j).split('\n').map((l) => '    ' + l).join('\n')}`,
    ...(M ? [
      `- \`${S} diff "${M}^1" ${M}\` and \`${S} diff "${M}^2" ${M}\` — the newest merge as each side sees it.`,
    ] : [`- No new merge commit: origin/${def} was not merged in this integration (the merges above, if any, are earlier ones).`]),
    `- \`${S} log -p --first-parent --no-merges ${I.headSha}..${j.headSha}\` — every commit on the branch since the anchor (repair, revise and fix commits).`,
    ...(I.landed.length
      ? [...I.landed.map((p) => `- ${p.prUrl} (${p.title}): \`gh pr diff ${p.prUrl}\` and its brief ${p.taskPath || '(none)'}.`),
        `- \`${S} log --first-parent --oneline ${I.taskBase}..${I.mainSha}\` — the commits pushed to origin/${def} without a PR (no \` (#N)\` suffix, no \`Merge pull request #N\` prefix) are in no list above: read each one's \`${S} show <sha>\` too (and any in the later range below, when it is listed). In Step 3 they count as theirs, the same as the landed PRs.`]
      : [`- No landed PRs were passed: read \`${S} log --first-parent ${I.taskBase}..${j.baseSha}\` for what landed.`]),
    ...(late ? [
      `- \`${S} log --first-parent ${I.mainSha}..${j.baseSha}\` — PRs that landed after the lead read origin/${def} at ${I.mainSha}, so not listed above: read each one's \`gh pr diff\` and brief too.`,
    ] : []),
  ]
  const last = I.reviewHistory[I.reviewHistory.length - 1]
  const history = I.reviewHistory.length ? `

The PR's review history (context):
${markerHistory(I.reviewHistory)}${last.stage === 'integration' ? `

The latest round is an earlier Integration re-review's rejection, since revised: confirm each point is
resolved; an open point is grounds for \`changes\`.` : ''}` : ''
  return `You are the Integration RE-REVIEW judge for [[${task.slug}]] (rollout [[${a.rolloutSlug}]]), ADR 0030 decision 3.
The task's PR was approved; origin/${def} has since been brought into its branch. You judge ONLY that
integration, read-only: no edit, commit or push, in the tree or anywhere else.

PR: ${I.prUrl}
Task note (the brief): ${task.taskPath}
Task tree: ${wt}
Path: ${j.path === 'judge-only' ? 'the lead merged and verified; no integrator ran' : 'an integrator merged, resolved and verified'}.
Why you are here: ${j.triggers.join(', ')}.

${branchTreeSetup(a, task, false)}

${GIT_ENV_RULE}

${RM_RULE}

${KILL_RULE}

Step 1 — the judge check. Run exactly, as ONE Bash command:
${integrationJudgeCheck(a, task, I, j).split('\n').map((l) => '  ' + l).join('\n')}
On \`judge check: FAIL <why>\`: read nothing else, and return verdict "changes", unreadable=true and one
bullet "cannot read the integration: <why>". Never approve what you could not read.

Step 2 — read the integration (merge ${M || '(none)'}, head ${j.headSha}, base ${j.baseSha}, anchor ${I.headSha}):
${reads.join('\n')}${history}${integrationSecurityReviewBlock(a, task, I, j)}

Step 3 — decide ONE question, not a fresh review of the task: was anything of theirs (the landed PRs)
dropped or contradicted, or anything of ours (this task's approved change) lost? Verdict "approve" if
nothing was, else "changes" with 1–8 specific bullets (they become the revise call's work order);
unreadable=false. As your LAST action run \`date -u +%Y-%m-%dT%H:%M:%SZ\` and return its output as finishedAt.`
}

// ---- Integration: the call ----

// The integrator's merge-step log, line by line (only the step's own prefixes are read).
function parseMergeLog(text) {
  const lines = String(text == null ? '' : text).split('\n').map((l) => l.replace(/\s+$/, ''))
  const one = (p) => {
    const l = lines.find((x) => x.startsWith(p))
    return l === undefined ? null : l.slice(p.length).trim()
  }
  const all = (p) => lines.filter((x) => x.startsWith(p)).map((x) => x.slice(p.length).trim()).filter((x) => x)
  return {
    anchor: one('anchor: '),
    taskHead: one('task head: '),
    base: one('integration base: '),
    merge: lines.filter((x) => x.startsWith('merge: ')),
    taskFiles: all('task file: '),
    mainFiles: all('main file: '),
    conflicts: all('conflict: '),
  }
}

// Which named set-aside a BLOCKED integrator result is (pure, p27-4), failing closed: the agent's blockKind names it
// only when the verbatim merge log shows the merge step ran to its merge line — the passed anchor, the `task head:`
// and `integration base:` lines the step always prints right after it (each non-empty), exactly one `merge:` line
// and no `merge step STOP:` line — and agrees:
// - conflict: blockKind 'conflict', that line is `merge: conflict` and it lists `conflict:` paths, and the agent
//   aborted: mergeState 'none' and no mergeCommit (a conflict resolved and committed, then a rejected push, is never
//   an Integration conflict). The paths (and the brief's base) come from the log only, never from r.conflictFiles.
// - red: blockKind 'red', verified not true, and the log shows a verify was required (Step 3's rule: the merge line
//   is not `merge: up-to-date`, the lead's trouble has red, or the log's task head is not the anchor).
// Anything else is { block: '' }: today's generic set-aside.
function integrationBlockEvidence(I, r) {
  const text = String(r.mergeLog == null ? '' : r.mergeLog)
  const lines = text.split('\n').map((l) => l.replace(/\s+$/, ''))
  const log = parseMergeLog(text)
  const stopped = lines.some((l) => l.startsWith('merge step STOP:'))
  const ran = !stopped && log.anchor === `${I.headSha} base ${I.taskBase}` && !!log.taskHead && !!log.base &&
    log.merge.length === 1
  if (!ran) return { block: '' }
  if (r.blockKind === 'conflict' && log.merge[0] === 'merge: conflict' && log.conflicts.length &&
    r.mergeState === 'none' && !r.mergeCommit) {
    return { block: 'conflict', files: log.conflicts, base: log.base }
  }
  if (r.blockKind === 'red' && r.verified !== true &&
    (log.merge[0] !== 'merge: up-to-date' || I.trouble.includes('red') || log.taskHead !== I.headSha)) return { block: 'red' }
  return { block: '' }
}

// Checks the integrator's result (pure). null when it is usable, else { reason, gates?, block?, files?, base?, ask? } —
// a set-aside; block (integrationBlockEvidence) names an Integration conflict or a verifier red, and a gate wins.
// With the Security check on (a's securityCheck, p39-8), a blocked result's question rides along as ask only when it is
// the security scan's (securityAskOf), and an unblocked one also needs securityClean: the scan exited 0 on the head.
// A verify is required unless the base is unmoved, nothing is red, the branch has not moved and nothing
// was committed: then (the race case) the result integrates with no verifier run.
function integrationCheck(I, r, approved, a) {
  if (!r || r.__dead) return { reason: TRANSIENT_DIAGNOSIS }
  const gates = unapprovedGates(r.gatedInputs, approved)
  if (gates.length) return { reason: gateDiagnosis(gates), gates }
  if (r.blocked) {
    const reason = r.blockerDiagnosis || 'the integrator returned blocked with no diagnosis'
    const ev = integrationBlockEvidence(I, r)
    const ask = securityOf(a) ? securityAskOf(r) : ''
    return { reason, ...(ev.block ? ev : {}), ...(ask ? { ask } : {}) }
  }
  const log = parseMergeLog(r.mergeLog)
  if (log.anchor === null) return { reason: 'the merge log has no `anchor:` line — the merge step did not run as rendered' }
  if (log.anchor !== `${I.headSha} base ${I.taskBase}`) return { reason: `the merge log's anchor line (${log.anchor}) is not the passed anchor ${I.headSha} base ${I.taskBase}` }
  if (log.merge.length !== 1) return { reason: `the merge log has ${log.merge.length} \`merge:\` lines, not one` }
  if (!log.taskFiles.length) return { reason: 'the merge log has no `task file:` line' }
  if (r.mergeState === 'none') return { reason: 'mergeState is none but the integrator did not report blocked' }
  if (!['up-to-date', 'already-merged', 'merged'].includes(r.mergeState)) return { reason: `unknown mergeState ${JSON.stringify(r.mergeState)}` }
  const merged = r.mergeState !== 'up-to-date'
  for (const k of ['taskHead', 'baseSha', 'headSha', 'pushedSha', ...(merged ? ['mergeCommit'] : [])]) {
    if (!isSha(r[k])) return { reason: `${k} is not a 40-hex sha: ${JSON.stringify(r[k])}` }
  }
  const line = log.merge[0]
  const lm = line.match(/^merge: (up-to-date|already-merged|merged|conflict)(?: ([0-9a-f]{40}))?$/)
  const agrees = lm && (
    (lm[1] === 'up-to-date' && !lm[2] && r.mergeState === 'up-to-date') ||
    (lm[1] === 'conflict' && !lm[2] && r.mergeState === 'merged') ||
    ((lm[1] === 'merged' || lm[1] === 'already-merged') && lm[1] === r.mergeState && lm[2] === r.mergeCommit))
  if (!agrees) return { reason: `the merge log's \`${line}\` disagrees with mergeState ${r.mergeState} / mergeCommit ${r.mergeCommit || '(none)'}` }
  if (log.taskHead !== r.taskHead) return { reason: `taskHead ${r.taskHead} is not the merge log's task head ${log.taskHead}` }
  if (log.base !== r.baseSha) return { reason: `baseSha ${r.baseSha} is not the merge log's integration base ${log.base}` }
  if (r.mergeState === 'up-to-date' && r.baseSha !== I.taskBase) return { reason: `merge: up-to-date onto ${r.baseSha}, which is not the task's base ${I.taskBase}` }
  if (r.pushedSha !== r.headSha) return { reason: `origin has ${r.pushedSha}, not the integrated head ${r.headSha} — the push did not land` }
  const verifyRequired = merged || I.trouble.includes('red') || r.taskHead !== I.headSha || r.headSha !== r.taskHead
  if (verifyRequired && !r.verified) return { reason: 'the full verifier was required but did not go green in this call' }
  if (securityOf(a) && r.securityClean !== true) return { reason: 'the security scan did not exit 0 on the integrated head' }
  return null
}

// The re-review triggers, computed here and failing closed — the agent reports no trigger flag.
function integrationTriggers(I, r) {
  const log = parseMergeLog(r.mergeLog)
  const text = String(r.mergeLog || '')
  const out = []
  if (I.trouble.includes('conflict') || (r.conflictFiles || []).length || /^merge: conflict$/m.test(text) || /^conflict: /m.test(text)) out.push('conflict')
  const merged = r.mergeState === 'merged' || r.mergeState === 'already-merged'
  if ((r.fixCommits || []).length || (merged && r.headSha !== r.mergeCommit) || (r.mergeState === 'up-to-date' && r.headSha !== r.taskHead)) out.push('committed')
  if (r.taskHead !== I.headSha) out.push('branch-moved')
  const theirs = new Set(log.mainFiles)
  for (const p of I.landed) for (const f of p.files) theirs.add(f)
  if (I.trouble.includes('shared-file') || log.taskFiles.some((f) => theirs.has(f))) out.push('shared-file')
  return out
}

// One Integration: P1 (judge only) or P2 (integrator, then the judge when any trigger is set). trace
// collects the path and every agent dispatched, so a throw still reports what ran.
// No signed-gate continuation here, by design (p12-14): an Integration gate stop sets the task aside at
// Integration, and once signed it re-enters through the Integration queue (approve-gates writes `review`),
// so a fresh integrate call re-reads the latest main (ADR 0030 decision 3) and is never a resume.
async function integrate(task, a, trace) {
  const I = a.integration
  // Integration runs on the ladder's Integration rung whatever rung the task reached (ADR 0029 decision 5, as
  // ADR 0079 decision 2 amends it): the highest rung that is not all-Fable (integrationRungOf), the integrator at
  // its effort, the judge at its review effort, on its own model: no plan or role model applies. Integration is
  // not the task's own run, so the task's record (integration.rung) decides nothing here; it only passes through.
  const L = ladderOf(a)
  const ir = integrationRungOf(L)
  const effortOf = { integrator: ir.effort, judge: ir.review }
  const R = I.reviewRoundsUsed
  const lm = I.leadMerge
  const opts = (label, schema, role) => ({ label, phase: 'Integration', schema, model: ir.model, effort: effortOf[role] })
  // Each dispatch is recorded on the trace BEFORE it runs, as task mode records on st.ran (ADR 0029 decision
  // 7): an integrator or judge that throws is still in the row's `ran` and `integration.agents`. `finished`
  // fills its finishedAt in once it returns ('' for a dead or thrown one).
  const record = (role, label) => {
    const rec = { role, label, rung: ir.name, model: ir.model, effort: effortOf[role], finishedAt: '' }
    trace.agents.push(rec)
    return rec
  }
  const finished = (rec, r) => {
    if (!r.__dead && typeof r.finishedAt === 'string') rec.finishedAt = r.finishedAt
  }
  const ilabel = `integrate:${task.slug}`
  const jlabel = `integration-review:${task.slug} r${R + 1}`
  let j
  if (lm && lm.verified && I.trouble.length === 1 && I.trouble[0] === 'shared-file' && lm.headSha === lm.mergeCommit && lm.baseSha !== I.taskBase) {
    // P1: the lead merged cleanly and its verifier went green — no Integration-rung agent only to re-run it.
    trace.path = 'judge-only'
    j = { mergeCommit: lm.mergeCommit, headSha: lm.headSha, baseSha: lm.baseSha, triggers: ['shared-file'], path: trace.path }
  } else {
    trace.path = 'integrator'
    const ri = record('integrator', ilabel)
    const r = await runAgent(integratorPrompt(task, a, I), opts(ilabel, integrateSchema(a), 'integrator'))
    finished(ri, r)
    // p29-9: the integrator's Flakes (its own verifier runs' Flake check), kept whatever the outcome, a set-aside too.
    if (!r.__dead) trace.flakes = flakesOf(r, trace.flakes || [], ilabel)
    const bad = integrationCheck(I, r, task.approvedGates, a)
    // A named Integration conflict carries triggers ['conflict'] (the Run record's lane-freed reads conflict: true);
    // integration.baseSha stays '' for every integrator set-aside (the only kind this branch returns), so their
    // Integration log's base=- is unchanged. A security stop's question (bad.ask, p39-8) rides to the row's needsHuman.
    if (bad) {
      return {
        outcome: 'set-aside', reason: bad.reason, gates: bad.gates || [], block: bad.block || '', files: bad.files || [],
        briefBase: bad.base || '', ...(bad.block === 'conflict' ? { triggers: ['conflict'] } : {}),
        ...(bad.ask ? { ask: bad.ask } : {}),
      }
    }
    j = { mergeCommit: r.mergeState === 'up-to-date' ? '' : r.mergeCommit, headSha: r.headSha, baseSha: r.baseSha, triggers: integrationTriggers(I, r), path: trace.path }
    if (!j.triggers.length) return { outcome: 'integrated', ...j, reReviewed: false }
  }
  const rj = record('judge', jlabel)
  const v = await runAgent(integrationReviewPrompt(task, a, I, j), opts(jlabel, integrationReviewSchema(a), 'judge'))
  finished(rj, v)
  if (v.__dead) return { outcome: 'set-aside', reason: TRANSIENT_DIAGNOSIS, ...j, reReviewed: false }
  const feedback = (v.feedback || []).map(flattenLine).filter((f) => f)
  if (v.unreadable) return { outcome: 'set-aside', reason: `judge could not read the integration — ${feedback[0] || 'no reason given'}`, ...j, reReviewed: true, feedback }
  // The judge's security scan found what only Lachy can settle (p39-8): set aside with its question, never rejected —
  // a revise cannot rewrite pushed history, so no review round is used.
  const ask = securityOf(a) ? securityAskOf(v) : ''
  if (ask) return { outcome: 'set-aside', reason: 'security scan: ' + flattenLine(ask), ask, ...j, reReviewed: true, feedback }
  if (v.verdict === 'approve') return { outcome: 'integrated', ...j, reReviewed: true }
  return { outcome: 'rejected', ...j, reReviewed: true, feedback: feedback.length ? feedback : ['the Integration re-review returned changes with no feedback'] }
}

// The integrate call's ONE row: the task row's 23 keys plus `integration` (the payload the Integration log line
// records). Its rung record is the task's own, passed through; its `ran` is Integration's agents.
// Every status is one of reconcile's five: integrated → review; rejected → blocked with the revise
// marker (review-blocked when no review round is left); set-aside → blocked with `integration: <reason>`
// (gate-pending for a gate). A rejected task's note therefore never reads as approved.
// Two set-asides are named (p27-4; o.block, from integrationBlockEvidence): an Integration conflict gets
// conflictMarker (`integration: conflict unresolved in <paths>` and its resolution brief) and triggers
// ['conflict'], a verifier red gets `integration: verifier red: <why>`; their row reason and summary say so, and
// any other set-aside keeps the generic marker (escaped `integration: set aside: ` when it would read as either).
// p29-9 added one row key, `flakes`: the integrator's Flakes (trace.flakes), on every outcome; no new payload key.
function integrationResult(task, out, a, trace) {
  const I = a.integration
  const o = out || { outcome: 'set-aside', reason: INTEGRATION_THREW }
  let status = 'review'
  let blockerDiagnosis = ''
  let reviewFeedback = []
  let reviewHistory = I.reviewHistory
  let reviewRoundsUsed = I.reviewRoundsUsed
  let gatedInputs = []
  if (o.outcome === 'rejected') {
    reviewFeedback = o.feedback
    reviewRoundsUsed = I.reviewRoundsUsed + 1
    // one-line bullets throughout, so the history parsed back from the marker equals this one
    reviewHistory = [...normHistory(I.reviewHistory), { round: reviewRoundsUsed, feedback: o.feedback, stage: 'integration' }]
    if (reviewRoundsUsed >= task.maxReviewRounds) status = 'review-blocked'
    else { status = 'blocked'; blockerDiagnosis = integrationMarker('rejected', '', reviewHistory) }
  } else if (o.outcome === 'set-aside') {
    gatedInputs = o.gates || []
    status = gatedInputs.length ? 'gate-pending' : 'blocked'
    blockerDiagnosis = o.block === 'conflict' ? conflictMarker(o.files, o.reason, I, o.briefBase)
      : o.block === 'red' ? integrationMarker('red', o.reason, I.reviewHistory)
        : integrationMarker('set-aside', o.reason, I.reviewHistory)
  }
  const head = o.headSha || ''
  const g = integrationRung(I.rung)
  const why = flattenLine(o.reason)
  const asideReason = o.block === 'conflict' ? `conflict unresolved in ${pathList(o.files)} — ${why}`
    : o.block === 'red' ? `verifier red: ${why}` : why
  const asideSummary = o.block === 'conflict' ? `Integration conflict in ${pathList(o.files)}: ${why}`
    : o.block === 'red' ? `set aside at Integration (verifier red): ${why}` : `set aside at Integration: ${why}`
  return {
    slug: task.slug,
    scope: task.scope,
    status,
    prUrl: I.prUrl,
    branch: I.branch,
    worktreePath: I.worktreePath,
    reviewRoundsUsed,
    planRoundsUsed: 0,
    blockerDiagnosis,
    reviewFeedback,
    reviewHistory,
    approvedAtCeiling: false,
    // p16-3: null, like `plan`, so an integrate row leaves the note's `## Needs you`, except on a security set-aside
    // (p39-8): then the security scan's question (o.ask, securityAskOf), which reconcile upserts there.
    needsHuman: o.ask || null,
    gatedInputs,
    summary: o.outcome === 'integrated'
      ? `integrated ${head} onto ${o.baseSha} (${trace.path}${o.reReviewed ? ', re-reviewed' : ', no re-review'})`
      : o.outcome === 'rejected' ? `Integration re-review rejected ${head}` : asideSummary,
    startRung: g.startRung,
    rung: g.rung,
    climbs: g.climbs,
    rungDrift: '',
    ran: trace.agents.map((x) => ({ label: x.label, rung: x.rung, model: x.model, effort: x.effort })),
    plan: null,
    // p21-3: always []. INTEGRATION_REVIEW is not a master-review round: a rejection here uses a review round
    // (reviewRoundsUsed + 1) but writes no review-verdict line, so the record's `round` skips it (r1, r2, r4).
    reviewVerdicts: [],
    // p29-9: the integrator's Flakes (flakesOf), [] for a P1 call, a dead or thrown integrator.
    flakes: (trace.flakes || []).map((f) => ({ ...f })),
    // p52-1: null, like `plan`: Integration writes no code of the task's own, so it takes no reading of its surface.
    unreachable: null,
    integration: {
      outcome: o.outcome,
      path: trace.path,
      anchor: { headSha: I.headSha, taskBase: I.taskBase },
      headSha: head,
      baseSha: o.baseSha || '',
      mergeCommit: o.mergeCommit || '',
      triggers: o.triggers || [],
      reReviewed: !!o.reReviewed,
      feedback: o.feedback || [],
      reason: o.outcome === 'set-aside' ? asideReason : '',
      agents: trace.agents,
      metrics: integrationMetrics(I, trace.agents),
    },
  }
}

// ---- Orchestration: one task per call; the lead holds the calls (ADR 0030) ---

// Every refusal below is thrown before any dispatch through argsRefused (p32-1): its message starts with the sentinel
// `thread:args-refused`, which execute § 4.5 *Args refusal* matches by contains, so the lead redoes the launch as a
// Lead error (a halt only at its bound; the runId dropped, an integrate call's lane freed) instead of resuming,
// setting aside or retrying a call that dispatched nothing and would be refused again. Each message keeps its own
// text after the sentinel.
// The Workflow tool passes `args` to a scriptPath workflow JSON-stringified, not as a live
// object (confirmed empirically: the script sees `typeof args === 'string'`). Parse defensively
// so the engine works whether args arrives as a string or an object; args that are not JSON, or not one
// object (undefined, null, a number, an array), are refused here rather than dying in a TypeError below.
// The refusal names the value's kind, then its bounded echo (refusedEcho): args the lead stringified before the
// tool stringified them again parse to one string, the whole args JSON, which echoed in full ran to 50,658 characters.
let a
try {
  a = typeof args === 'string' ? JSON.parse(args) : args
} catch (e) {
  throw argsRefused('args: not JSON: ' + e.message)
}
if (!a || typeof a !== 'object' || Array.isArray(a)) {
  const kind = a === null ? 'null' : Array.isArray(a) ? 'array' : typeof a
  const shown = a === null || a === undefined ? '' : ' ' + refusedEcho(a)
  throw argsRefused('args must be one object, got ' + kind + shown + (kind === 'string' ? ' — args JSON-stringified twice: pass one object' : ''))
}
// Fail the run before any dispatch on an unusable args.defaultBranch (its own message after the sentinel).
try { defaultBranch(a) } catch (e) { throw argsRefused(e.message) }
// Refuse the pre-p12-5 `waves` args shape before any dispatch: a lead on a stale SKILL.md, or a resume of a
// pre-rename run, must fail loudly here rather than converge nothing. Recovery is a re-dispatch.
if (a.waves !== undefined) throw argsRefused('task.workflow.js takes one args.task, not args.waves (ADR 0030, p12-5)')
if (!a.task || typeof a.task !== 'object' || Array.isArray(a.task)) throw argsRefused('args.task must be one task object')
// args.task.arms (p46-2): the task's stamped arms. A malformed one is a lead bug, refused before any dispatch in both
// modes; mode 'integrate' takes no arms and ignores a usable one.
const badArms = taskArmsError(a.task.arms)
if (badArms) throw argsRefused('args.task.arms: ' + badArms)
// args.task.unreachable (p52-2, ADR 0081 d2): the note's sticky stamp. A malformed one is a lead bug, refused before any
// dispatch in both modes; mode 'integrate' ignores a usable one.
const badUnr = taskUnreachableError(a.task.unreachable)
if (badUnr) throw argsRefused('args.task.unreachable: ' + badUnr)
// args.unreachablePaths (p52-1, ADR 0081 d1): the repo's Unreachable surface. A malformed one is a lead bug, refused
// before any dispatch in both modes (a backstop is never read as absent); mode 'integrate' ignores a usable one.
const badUnreachable = unreachablePathsError(a.unreachablePaths)
if (badUnreachable) throw argsRefused('args.unreachablePaths: ' + badUnreachable)
// args.mode (p12-6): absent or 'task' runs the task's own call; 'integrate' runs Integration's trouble
// path. Bad Integration or seeded-revise args are lead bugs, refused before any dispatch.
const mode = a.mode === undefined ? 'task' : a.mode
if (mode !== 'task' && mode !== 'integrate') throw argsRefused(`args.mode: refusing ${refusedEcho(a.mode)} — 'task' (the default) or 'integrate'`)
// args.ladder (ADR 0029 decision 6): the ladder.py JSON the lead resolved at this call's start. A malformed
// one is a lead bug, refused before any dispatch in both modes; an absent one is the built-in ladder.
const badLadder = ladderArgsError(a.ladder)
if (badLadder) throw argsRefused('args.ladder: ' + badLadder)
// args.verifySlot (p23-4): the machine's verify slots. A malformed or absent one is a lead bug, refused here
// (estate ADR 0009 d4): from 14 to 21 Oct 2026 no lead passed it, so 917 full Chorus suites ran
// unslotted, up to 7 at once, and the Mac froze from heat. A resume replays its run's own version-keyed engine, so a
// call launched on an engine that took it as optional (before 5.0.0) resumes there unchanged; one resumed on a
// refusing engine is an *Args refusal*, and its next call is a fresh one (execute § 3.7 *Can no longer resume*).
const badSlot = verifySlotArgsError(a.verifySlot)
if (badSlot) throw argsRefused('args.verifySlot: ' + badSlot)
// args.securityCheck (execute § 3 `security_checks`): optional; a malformed one is a lead bug, refused here in both modes.
// A usable one is taken in both modes too: Integration scans its own commits and merge resolutions (p39-8).
const badSecurity = securityCheckArgsError(a.securityCheck)
if (badSecurity) throw argsRefused('args.securityCheck: ' + badSecurity)
// Printed at every call, so a run's log names the ladder it ran on (a path, or built-in).
function logLadder() {
  const L = ladderOf(a)
  const none = a.ladder === undefined || a.ladder === null
  const roles = Object.keys(L.roles || {})
  log(`ladder: ${L.source} — ${L.rungs.map((g) => g.name + (g.plan !== undefined ? ` (plan ${g.plan})` : '')).join(', ')}` +
    (roles.length ? `; roles: ${roles.map((k) => `${k} ${L.roles[k]}`).join(', ')}` : '') +
    (none ? ' (no args.ladder: a call from before 3.0.0 runs on the built-in ladder)' : ''))
}
if (mode === 'integrate') {
  const bad = integrationArgsError(a)
  if (bad) throw argsRefused('args.integration: ' + bad)
  if (a.task.resume !== undefined) throw argsRefused("args.task.resume: a seeded revise is its own call, never mode 'integrate'")
} else if (a.integration !== undefined) {
  throw argsRefused("args.integration: only with args.mode 'integrate'")
}
if (mode === 'task' && a.task.resume !== undefined) {
  const bad = resumeArgsError(a)
  if (bad) throw argsRefused('args.task.resume: ' + bad)
}
// args.task.planSeed (p65-2): the plan a resumed plan-gated task call had passed, read from its run's journal. A malformed
// one, one on a call that is not plan-gated, on a seeded revise or in mode 'integrate' is a lead bug, refused before any
// dispatch.
const badSeed = taskPlanSeedError(a.task, mode)
if (badSeed) throw argsRefused('args.task.planSeed: ' + badSeed)

if (mode === 'integrate') {
  log(`integrate: ${a.rolloutSlug} — ${a.task.slug} (${a.task.scope})`)
  logLadder()
  if (a.progress) log(a.progress)
  // The validated history with its empty rounds dropped (liveHistory) is the one every prompt and the row use.
  const ia = { ...a, integration: { ...a.integration, reviewHistory: liveHistory(a.integration.reviewHistory) } }
  // A stage that throws becomes a set-aside at Integration, never a lost result.
  const trace = { agents: [], path: '', flakes: [] }
  let out
  try {
    out = await integrate(ia.task, ia, trace)
  } catch (e) {
    log(`integrate threw on ${a.task.slug}: ${(e && e.message) || e}`)
    out = null
  }
  const irow = integrationResult(ia.task, out, ia, trace)
  log(`${irow.slug} → ${irow.status} (integration: ${irow.integration.outcome})`)
  return { rolloutSlug: a.rolloutSlug, tasks: [irow] }
}

log(`task: ${a.rolloutSlug} — ${a.task.slug} (${a.task.scope})`)
logLadder()
// Progress/ETA relay: the sandbox has no clock, so the skill precomputes this line (reconcile-rollout.py
// next / mark-started) from the task notes' started:/merged: stamps and the engine just surfaces it.
if (a.progress) log(a.progress)
// The task's arms (p46-2), once, only when one names a model: a call with no arms, or only `none`, logs nothing new.
if (a.task.arms && ARM_ROLES.some((k) => a.task.arms[k] === 'opus' || a.task.arms[k] === 'fable')) {
  log(`arms: ${ARM_ROLES.filter((k) => a.task.arms[k] !== undefined).map((k) => `${k} ${a.task.arms[k]}`).join(', ')}`)
}
// args.gatePricer (ADR 0038): a value pricerOf refuses reads as absent. The plan judge's pricing check is advisory
// (approve-gates --standing still prices fail-closed), so a bad value is logged once and never throws.
if (a.gatePricer !== undefined && a.gatePricer !== null && a.gatePricer !== '' && !pricerOf(a)) {
  log(`gatePricer: refusing ${refusedEcho(a.gatePricer)} — the plan judge's pricing check is off for this call (ADR 0038)`)
}
// args.touched (p31-1, estate ADR 0009 d1): a value touchedOf refuses reads as absent, so the prompts fall back to
// the repo's own Tests line, then its imports. Logged once and never thrown, like gatePricer: the pattern only
// steers how an agent finds the touched tests, and the Checkpoints still run the full suite. Integrate mode never
// reads it (its prompts are unchanged), so it is checked here, in task mode only.
if (a.touched !== undefined && a.touched !== null && a.touched !== '' && !touchedOf(a)) {
  log(`touched: refusing ${refusedEcho(a.touched)} — the rollout's touched-tests pattern is off for this call (estate ADR 0009 d1)`)
}

// A seeded revise uses its validated history with the empty rounds dropped (liveHistory); any other task
// object passes through untouched.
const callTask = a.task.resume
  ? { ...a.task, resume: { ...a.task.resume, reviewHistory: liveHistory(a.task.resume.reviewHistory) } }
  : a.task
// The task's rung state, built before converge so a stage that throws still reports its record.
const st = rungState(callTask, a)
// A stage that throws drops the task to null, which taskResult() turns into a blocked row — the same
// mapping the engine has always had, so one bad stage never loses the call's result.
let r
try {
  r = await converge(callTask, a, st)
} catch (e) {
  log(`converge threw on ${a.task.slug}: ${(e && e.message) || e}`)
  r = null
}
const row = taskResult(callTask, r, st)
log(`${row.slug} → ${row.status}`)
if (row.unreachable.marked) log(`unreachable surface: ${row.slug} (${row.unreachable.by.join(', ')}${row.unreachable.paths.length ? ': ' + row.unreachable.paths.join(', ') : ''})`)

return { rolloutSlug: a.rolloutSlug, tasks: [row] }
