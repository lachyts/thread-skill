# 0060 — A stuck rollout holds only what it waits on

Date: 2026-10-31
Status: accepted. Ruled with Lachy on 2026-10-30 (the grill behind `thread-skill-p33-2-a-stuck-rollout-releases-all-but-its-stuck-task`, Phase 33 · Task 2): when a rollout stops to wait on him, it keeps only the surfaces its waiting task touches and releases the rest, so other projects carry on; when he resolves it, it reclaims what it needs, or waits its turn if another rollout holds it. The technical calls below were decided for him in that task's plan. Amends ADR 0040 (*a live chain owns the places it writes*), ADR 0048 (the kept whole-rollout halts) and ADR 0059 (its Limits).
*(Amended by ADR 0064, 2026-11-02: decision 5's released parallel rollout counts only against its own project's second
run on the repo, and `--resume` also meets another project's rollout in its own clone.)*
*(Amended by ADR 0066's 2026-11-05 amendment, p37-7: decision 1's stuck chain also stops counting as running for ADR
0031's primary hold, so it holds nothing on the Primary checkout.)*
*(Amended by ADR 0067, 2026-11-02, d9 and its Decided for Lachy 13: decision 3's yield rule now sits beside rank, and
comes first. Whoever released a place still yields it, decided at `begin`; rank orders only fresh contention, such as
two chains in Chain copies that meet on a code file at claim.)*
*(Amended by P41-3, 2026-11-09: decision 5's exit 3 is now a **Surface wait**, never a halt: the parallel lead's
Surface re-check that refuses (exit 3) or goes unanswered (exit 4) writes a surface-wait marker
(`~/.config/thread/leases/<rollout>.surface-wait.json`), and `next` launches nothing while it stands; only the calls
in flight and an Integration already begun go on. A parallel rollout idle in a surface wait (no call in flight that
its marker lists, no task integrating) holds no Project root against serial chains that read the marker: it launches
nothing until its own Surface re-check passes, so no cycle forms. The marker is not the rejected *recorded release
stamp*: that stamp was a release written for others to trust; the marker is the parallel lead's own promise to launch
nothing until a check passes, written and deleted by that check alone, so it never outlives the wait it records. A
serial chain stamped with an engine snapshot from before P41-3 keeps it until one of its Legs closes `stopped:` (ADR
0043's move rule) or a held move takes it (ADR 0090 § p72-13), and reads no surface-wait marker meanwhile: every serial resume read of such a chain (begin's
re-check, `check --resume`, the Waiting list) reads each parallel rollout by the old rule, never the marker's release.
So while such a chain reaches a parallel rollout's Project root, that rollout's Surface re-check halts on a refusal as
it did before (exit 5, `surface held: …`, § 7) instead of waiting, and the old rule skips a halted, idle rollout: no
cycle forms. A check cut by its deadline (exit 4) reads no chain, so it writes the marker whatever chain reaches the
root: the Waiting list then holds a chain on an engine snapshot from before P41-3 that reaches it, so the Stage never
starts one, and one begun by hand halts at begin (`surface held: [[<rollout>]] holds <token>`), as it would have while
the rollout ran, until Lachy begins it again. Before P41-3 an unanswered check halted the rollout (exit 2), so such a
chain skipped it and began; now it waits for the rollout's next answered check, which passes, or refuses and, while
that chain still reaches the root, halts (exit 5).)*
*(Amended by ADR 0090, 2026-12-15, p71-1: decision 3's yield lands only on a chain free to run, one that waits on no
chain and holds no dependency that leads back to the yielder, since surfaces alone close no cycle but a dependency can
(the 15 Dec pair). A cycle rule (O) still closes is named as a **Hold cycle**, never broken here. Decision 1's stuck
chain may only wait on work (a **Named wait**, `leg.py set-aside --waits-on`): it is listed again by itself once that
work lands. A chain whose every row has left it reads `empty` and holds nothing.)*
*(Amended by ADR 0090, 2026-12-15, p71-2: decision 2 is narrowed per row: a set-aside row holds only what of its work
still stands (`leg_standing:`, ADR 0090 § p71-2), nothing when it was never begun; and decision 1's "no Queue row is
`running`" becomes "no row is claimed by an owner": a row handed back or signed, not yet claimed, holds its cell.)*

## Context

`contacts-admin-rollout-2026-10-29` finished four of its five rows, set the fifth aside at 12:10 (`chain stuck: 1 set aside`) and kept its whole claim. Nothing else could use the vault or `~/repos/workspaces` until a `/thread:repair` decision. A stuck chain is unfinished, and until now an unfinished chain owned every surface it ever claimed (ADR 0040). A parallel rollout waiting on a sign-off (ADR 0034), or halted with nothing able to start, held its whole Project root the same way. Lachy:

> I want to be working with Rollouts more and more. Is there a way that we can be designing this so that we can have the different projects running side by side? Is there a switch in the system to be able to fix this in a more solid way.

## Decision

1. **What a stuck chain is.** A serial chain releases surfaces only when `leg.py status` reads its chain state as `stuck` and no Queue row is `running`. `stuck` means no Leg is open; no stall, hand-over, restart or halt stands; the chain is not completable; and nothing is claimable, so every unlanded row is set aside (blocked, review-blocked, plan-blocked or gate-pending) or held behind one. leg.py stays the single source of chain state: its `hold_of` is the one copy, and `unfinished-rollout.py` loads it in-process rather than re-deriving it. Every other state holds the note's whole `surfaces:`, as before.

2. **What a stuck chain still holds.** It keeps the tokens in the Queue `Surfaces` cell of every counted row that is not done: set-aside rows, rows held behind them, and rows whose note is missing. It also keeps any `surfaces:` token that appears in no row's cell (a hand edit, kept to be conservative). Everything else is released, including done rows still on the next Leg's smoke list. Without that, the motivating case would release nothing, because Leg 1 finished rows 1 to 4 and all of them still wait on Leg 2's smoke test. Deferred and folded rows are outside the count, so they are released. The hold fails closed to the whole claim, with a WARN, when the Queue has no rows or an unlanded row's cell is empty or holds a token `parse_token` refuses. A note with no Queue table reads whole.

3. **Reclaim on resume, and why there is no deadlock.** Once Lachy resolves the chain (a hand-back or a sign-off), it reads `ready` again, so new schedules see its whole claim: it reclaims. Before the next Leg writes anything, `leg.py begin` re-checks the Leg's write set. This runs on a fresh Leg or a take-over, never on a silent resume or `--resume`. The write set is its unlanded rows' surfaces plus the surfaces of the rows on its smoke list, since a failed smoke files a fix row on its target's surfaces, which may now be someone else's. The re-check compares that write set against two things:
   - other unfinished serial notes' unlanded-row tokens, in any state: never their whole claim, and never their smoke rows;
   - unfinished parallel rollouts' Project roots, counted unless the rollout is released (rule 4), or has nothing running, integrating or awaiting Integration and is paused (a `paused:` stamp or `pause_requested`) or has an open halt in its Run record. A call still in flight keeps writing the root after a halt (execute § 7) and through a pause's drain, so a paused or halted rollout with a task running or in Integration still counts.

   On any hit `begin` exits 3 (a stand, nothing written), and the chain waits its turn. `leg.py status` names the same hit as the restart's blocker (`surface held by [[B]] (<token>)`), and `/thread:repair` never restarts over it. Comparing against whole claims would deadlock. A, once resolved, holds its whole claim, so B, which was scheduled on A's released place, would wait on A, while A waits on B for the smoke row B now holds. The asymmetric rule makes whoever released a place yield it. B was scheduled against A's held set, which contains A's unlanded rows, so B never waits on A.

   A note whose own `surfaces:` is missing or holds a token `parse_token` refuses reads as `any` against new schedules, but the re-check still compares against its unlanded rows' own cells, and against `any` only when one of those cells is empty or malformed too, so one hand-edited note never makes every other rollout wait.

4. **Parallel release.** An unfinished parallel rollout is released when nothing is running, integrating or awaiting Integration, at least one task is set aside, and either (a) it is awaiting sign-off (`paused_for: sign-off`, ADR 0034), or (b) it is not paused and its Run record's last open stop is a `halt` whose reason starts `nothing can start` (execute § 7's stuck halt, recorded by the Stop hook). An unreadable Run record counts as not released (fail closed). A hand pause, a pending pause, an UNVERIFIED or any other halt, and a task running or in Integration all hold the root.

5. **What a released parallel rollout gives up.** It stops holding its Project root against serial chains: the serial check's parallel hits. It still counts as the repo's one unfinished parallel rollout against a second parallel run, for two reasons. A second parallel rollout on that repo would run from the same rollout clone (ADR 0042), beside the stuck one's worktrees and canary. And p33-4 is the planned change that lets two projects' parallel rollouts share a repo, each in its own clone. So § 0's outcomes 3, 4 and 5 and the supersede are unchanged. When a released parallel rollout resumes, execute re-checks at every entry into its § 4.5 loop: `unfinished-rollout.py check --shape parallel --repo <repoPath> --resume <slug>`, against the other serial notes' unlanded tokens only. Its exit 3 is a designed whole-rollout halt, `reason="surface held: [[<chain>]] writes <token>"`, with nothing stamped. Lachy re-invokes once that chain finishes. Every task writes the root, so the halt is kept whole (ADR 0048). Under rule 3's holder rule a halted parallel rollout with nothing in flight is never a holder, and one halted by this re-check has launched nothing on that entry, so the chain it waits on never waits on it.

`unfinished-rollout.py hold --rollout <slug>` prints what one rollout holds, for either shape, and `/thread:status` shows it: a serial chain's Hold block (§ 5) and a waiting parallel rollout's Hold line (§ 4).

## Considered options

- **Release only the set-aside rows' surfaces, keeping done rows held until smoke-tested:** rejected. Leg 1 finished every row but the stuck one, and all of them wait on Leg 2's smoke test, so the motivating case would release nothing.
- **Reclaim the whole claim on resume and compare whole claims:** rejected for the deadlock in rule 3.
- **A recorded release stamp on the note** (`released: <tokens>`): rejected. It is a second copy of the chain state, written by whom and cleared when? The hold is read from the chain state every time, so it can never go stale.
- **Release a parallel rollout's repo to a second parallel run too:** left to p33-4. Two parallel rollouts on one repo would share one rollout clone today.

## Consequences

- `leg.py status` prints `hold`, and its restart may be blocked by `surface held by [[B]] (<token>)`. `leg.py begin` re-checks before it writes. `unfinished-rollout.py check` reads a stuck chain's hold (the serial check and the parallel check's 2b), WARNs naming what a stuck chain released, gains `--resume <slug>`, and adds the `hold` verb. Every one of those comparisons uses serial-chains.py's `overlaps` with its nested-checkout rule (p33-3), so a checkout nested inside another by path never meets a hold, a release or a re-check on the outer one. `unfinished-rollout.py` now loads `leg.py`, so a broken `leg.py` makes `check` exit 2 whenever an unfinished serial note exists (fail closed). There is no recursion: `hold_of` never spawns.
- Execute § 4.5's *Surface re-check* and § 7's kept halt, legs.md § Begin's surface stand, status § 4 and § 5, repair § 7, schedule § 0, S3 and S7, the serial template's legend and CONTEXT.md **Unfinished rollout** carry the rule. `tests/unfinished-rollout.test.sh` X1–X14, `tests/leg.test.sh` L14 and `tests/contracts/stuck-release.test.mjs` pin it.
- **Limits.**
  - A legacy all-`vault` note such as `contacts-admin-rollout-2026-10-29` still holds `vault` through its stuck row, because that row's own cell is `vault`. Narrow it by hand, drop it, or resolve the row.
  - A rare race (R3). A has released a place, B has claimed it, and both chains' smoke tests on that place fail at the same time: both file fix rows there, and their next begins wait on each other. It needs two near-simultaneous smoke failures on a place A had already given up. `/thread:repair` resolves it, and it is accepted, as ADR 0059 accepts the same-note collision.
  - A halt from the parallel re-check is a designed stop that nobody resumes automatically when the chain finishes: Lachy re-invokes.
