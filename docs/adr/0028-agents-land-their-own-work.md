# 0028 — agents land their own work

Date: 2026-09-29
Status: accepted, shipped in 2.11.0 (amends ADR 0011's close guardrail "never touch a branch"; absorbs task p5-4)
*(Amended 2026-09-29, after p11-3's plan failed review twice: landing queues the merge and finishes; nothing waits for it. §§ 5–7 below are the amended text.)*
*(Amended 2026-10-27 by ADR 0058: § 2's clean review means no **blocking** finding, and the rest are filed in a follow-up task; § 3's "no round cap" is replaced by a budget of four code rounds, and the ledger's regression stop no longer ends a landing. §§ 2–3 below keep their original text.)*
*(Amended 2026-11-02 by ADR 0065: the budget is three code rounds, each finding's verdict is fresh-review's checker's, and a confirmed finding still open at the budget is fixed until its reproduction passes, with no further review.)*
*(Amended by ADR 0078 d2, 2026-11-11, p45-4: the "daily lander" below (§ 7's retry; § 8's "nightly lander") is the landing carrier, `skills/_shared/scripts/land-carrier.py`, run by the Primary refresh's job every 15 minutes. It keeps every open `landing` PR, and every land.sh-named `close/` PR, moving until it merges, and lists one unmoved for a day as stuck. An own branch's `queued: needs merge` now leaves a `Landing queued` marker bound to the queued head, which the carrier merges once green and clean and any later plain or `--hold` call withdraws. The text below keeps its original wording.)*
*(Amended 2026-11-20 by p11-7: (a) there is no separate daily lander; the carrier is it. Its trigger is the Primary refresh job's `RunAtLoad` and its 300 s `StartInterval`: launchd skips an interval that falls while the Mac sleeps, so the first pass after a shut night runs within about 5 minutes of waking, and the carrier's 15-minute `lastPass` stamp keeps a second wake soon after from running another; a ~20 h stamp would leave a landing behind a busy master for most of a day. (b) Its stuck list is read at the next open in that repo (open's § The landings line, `land-carrier.py stuck --slug`) and on /thread:status's Landings line, beside the Stage's quiet line. (c) Left out: an unattended fix for a real CI failure or an own branch's unclean or unfinished review, which ADR 0078 d2 makes a stop for Lachy, filed as [[thread-skill-a-landing-stuck-on-a-real-failure-gets-a-fixer]] (built 2026-11-29 by p47-20, ADR 0078 d2's amendment: a real red, or an own branch unqueued and not held for a day, files a fix task, and the stuck list leaves it out while that task is open and still covers it); and a mover for other repos' checkouts, which ADR 0078 d3's scratch-worktree close-outs, land.sh S4's fast-forward and the Primary refresh's `--also` already cover. The text below keeps its original wording.)*
*(Amended 2026-12-10 by p39-13, under ADR 0070: the own-branch landing waits on CI only in bounded steps, each at most 560 s and one tool call (close's `landing-loop.py wait`): the H wait before a queue after fixes past the reviewed commit, and an Overtime re-run's wait. The close-out lane never waits, and nothing waits for the merge. The text below keeps its original wording.)*
*(Amended 2026-12-21 by p74-3, Lachy's pick of 2026-12-19, "Mine and Animately": the register's front matter `owners:` line names the GitHub owners agents land for, lachyts and Animately; an origin whose owner it leaves out is listed (exit 3), so a borrowed clone whose origin is a stranger's repo is never pushed to or landed on; a third owner is added only on his word, quoted with its date. § 8 and the rejected "owner-based register" option keep their original wording.)*
*(Amended 2026-12-28 by p80-1: a finished serial chain's commits are landed by the next rollout they would stop. A Leg still never pushes them, so they sit on the primary's local default branch in the chain's land follow-on; a rollout on that repo then halted at its base check on work already done, reviewed and verified. Execute § 2.7 now lands them (`skills/execute/scripts/land-chain.py`) by one PR on a `land/<chain>` branch through land.sh's own-branch mode, merged only as a merge commit so each commit keeps the id its review and its chain record name, and goes on once the check passes. Only commits a finished chain put there qualify; any other commit still halts and is named. The routes and the register above are unchanged, and a repo that takes no merge commits, or conflicts on a code path, is left to a person. The close that follows is ADR 0067's amendment of the same date.)*

## Context

Close commits but never pushes. ADR 0011 made commits autonomous and never considered pushing; the
guardrail "close never merges, pushes, rebases or deletes a branch" was written to keep close off
branches that belong to other sessions. ADR 0025 then protected `master`, so a close-out committed
there cannot be pushed at all (p5-4). On 2026-09-28 the rollout session ended with its close-out on
an unpushed branch, and Lachy had to ask for the push and the PR. He wants none of this admin: once
work is done, it should reach master without his attention, however long that takes.

## Decision

**Landing** (CONTEXT.md) is the agents' job, end to end: push, PR, review, fixes, CI retries, merge,
cleanup. Lachy is asked only for a decision no agent can make.

1. **Scope.** Close lands its own close-out commits and the session's **own branch** (the branch
   whose work this session did, by ADR 0026's test). Another session's branch is still only reported.
2. **Review before merge.** The own branch goes through `/fresh-review`; close fixes the findings and
   merges once the review is clean and CI is green. The **close-out PR** (THREAD.md, handoff docs)
   merges on green with no review.
3. **No round cap.** The review/fix and CI-retry loops run until clean and green. They stop only on
   real non-convergence: the review ledger's regression stop, the same check failing the same way
   twice after effort has risen to `max`, or a finding that needs Lachy's decision. Then the PR stays
   open with the diagnosis. (Model escalation is unavailable under the Opus lock; effort rises
   instead.)
4. **The repo's rules decide the route.** Protected default branch → a close-out branch, PR and
   GitHub auto-merge. Unprotected GitHub repo → push straight to the default branch. No GitHub
   origin → commit locally and report.
5. **Queue and finish; the checkout never goes back.** Close commits the close-out on the default
   branch as before, pushes that commit to a `close/<date>-<slug>` branch (protected repos), opens
   the PR, labels it `landing` and queues GitHub auto-merge with a **merge commit**. It does not
   wait. The local default keeps the commit, so the tree is current; once GitHub merges, the next
   pull or rollout fast-forwards over it. Waiting inside the session was dropped: CI plus a strict
   update-branch can outlast one tool call, and a detached waiter needed lock and recovery
   machinery that did not converge in review.
6. **Handoff lands the same way,** with no wait: the doc is on disk the moment it is committed.
   `/thread:open save` stays commit-only.
7. **Durability.** A queued merge that fails (red CI, a PR left behind master, auto-merge refused)
   is retried by the daily lander (p11-7, run once a day whenever the laptop is awake) and by the
   next close in that repo. The "safe to end" banner means pushed and queued, not merged. The own
   branch's review (§ 2) still runs inline; only the CI wait moved out of the session.
8. **The landing register** is one estate-wide deny-list of repos agents never push to on their own.
   Any repo Lachy can push to lands unless it is listed. It gates close, handoff, the nightly lander
   and rollouts alike (schedule's dispatch gate refuses a listed repo). Initial entries: every
   `Animately/*` repo except `giflab`, `gifsicle` and `optimizer`.

## Considered options

- **Report stranded commits** (p5-4's recommendation). Rejected: it leaves the admin with Lachy.
- **A fixed round cap** (one fix round, or five). Rejected: Lachy prefers more loops to a PR left for
  him; the ledger stop already catches a loop that is making things worse.
- **Allow-list or owner-based register.** Rejected for a deny-list: nearly every repo he can push to
  should land, and the exceptions are few and known. The cost, accepted: a new team repo lands until
  someone lists it.

## Consequences

- AGENTS.md § Reviewing code says reviews run in the background and never block; landing's review
  is the one inline review, because the merge waits on its result.
- GitHub auto-merge and delete-branch-on-merge are switched on for `lachyts/thread-skill`
  (2026-09-29); other repos need the same settings, or close waits on CI itself.
- Own-branch landing (p11-4) points `<B>`'s upstream at `origin/<default>` while close's review loop
  runs, so `/fresh-review`'s `@{upstream}...HEAD` leg covers the whole branch; land.sh restores
  `origin/<B>` when it queues or holds (and on every other result but a preflight stop). A session that
  ends mid-loop leaves that residue; `git branch --set-upstream-to origin/<B> <B>` restores it.
