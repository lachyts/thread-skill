# 0090 — A stuck chain starts again when what it waited on clears

Date: 2026-12-15
Status: accepted. Phase 71's ADR: Chorus ADR 0131 decision 3 (decided for Lachy on 2026-12-15, overturnable at a
Reflection), built by `thread-skill-p71-1-a-stuck-chain-is-listed-again-when-what-it-waited-on-clears` after two plan
rounds. Amends ADR 0060 (what a stuck rollout holds, and its "no cycle forms" argument), ADR 0075 (a rollout waits and
never notifies: a wait on work is no needs-you item) and ADR 0076 (the Waiting list: who comes back on it by itself).
p71-2 to p71-5 each add a section below.

## Context

Chorus ADR 0131 d3: a stuck chain is listed again by itself when what it waited on clears, with no `/thread:repair` by
hand. The task's evidence was two chains, `website-re-design-rollout-2026-11-16` and `-11-17`, that had not opened a
Leg in 13 days though every gate was signed and every dependency outside them done.

The reproduction (read on 15 Dec from each chain's own engine root) showed the premise half wrong: neither chain was
missing a re-listing rule. They waited on each other. 11-16 read `ready` and was listed, passed over as held by 11-17:
rule (Y), ADR 0060's yield, sends a resuming chain R to a later chain H that is "free", and H read free because a
cross-chain `depends-on` is none of the waits (M), (O), (Y) and an unreadable note count. 11-17's one row depended on a
row of 11-16. `serial_waits`' "no cycle forms" argument holds for surfaces alone; a dependency edge closes one. The
Waiting list showed both rows as `passed over · held by …`, which reads as a wait with an end, so nobody looked.

The same day showed a third case: a chain whose every row was deferred out of it read `stuck` for good
(`progress 0/0`), so nothing listed, completed or dropped it.

## Decision

**d1. A set-aside can say what it waits on, and a chain that only waits needs nothing of him.**
`leg.py set-aside --task <t> --reason <r> --waits-on <f> [--waits-on <f2>…] [--revert]` writes a **Named wait**: a
dependency, never a new set-aside state. The row's `owner:` is removed, its status goes back to `open`, each named task
is appended to its `blocked-by:` (block-list form, earlier entries kept, none doubled), its `## Blocker diagnosis` run
gains a `Waits on [[f]]` line, and the Leg log line reads `set aside [[t]] (open): <reason>; waits on [[f]]`. `next`
then holds the row as it holds any dependency, the chain reads `stuck` with nothing set aside, and once f lands it
reads `ready`, so `waiting` lists it again and the Stage opens its next Leg, which claims the row first. The flag
refuses (exit 1, nothing written, before `--revert` touches git) a note not in the tasks dir, the task itself, one
already landed (nothing to wait on), one that never lands (`dropped`, or a `merged` tombstone with no way on) and one
that depends on t; it takes neither `--kind gate`, `--scan-ask` nor `--status` (exit 2). A set-aside that names nothing
stays `blocked`, stuck and on needs-you.

Rejected: a `cleared` reading over a `status: blocked` row (the Do's letter). A stamped chain's Legs run their own engine
snapshot (ADR 0043), so the live `waiting` would list a chain its own snapshot's Leg still reads stuck, and the Stage
would open Legs that close at once, in a loop. `open` plus `blocked-by:` reads the same on every engine version.

The gate rule, a departure from the Do's letter: no second rule. `approve-gates` already leaves a signed row
`in_progress` with no owner, which is claimable, so the chain reads `ready` and is listed. `tests/leg.test.sh` L3 (Slow
tier) pins the writer half, the real `approve-gates` into the next Leg's claim; `tests/leg-cleared.test.sh` C2 pins the
reader half in the Fast tier.

The stuck close's words: when every row left **Only waits** (each counted row not done is held by at least one
dependency, every one `kind: task`, none set aside, `missing` or claimed by an owner), `close --outcome stuck` prints
`done reason="waiting on [[f]]"` (`and <n> more` for several) and nothing needs him. Any `broken` or `fix` hold, a
set-aside row, a missing note, an owned row or one left claimable keeps today's `halted reason="awaiting you: <k> set
aside"`. The Leg log line stays `closed: chain stuck: <k> set aside` either way, since `OUTCOME_WORDS` and Chorus's
`leg_reading` read that prefix.

`leg.py status` carries what each row waits on: `hold.waits`, one `{row, on, rollout, why, kind}` per dependency hold
(`task`, with the live rollout building `on` or null; `fix`, this chain's own fix, a self edge; `broken`, a note not
found, `dropped` or a dead tombstone, always null), `hold.onlyWaits` (only waits, and no Leg acts next), and
`legs[].setAside[].waitsOn` on a named wait's line. The weekly Reflection reads a named wait's set-aside as stage
`wait`, and its pick-up with no act before it as `wait-landed`, never `unrecorded`.

**What the later tasks read.**

- A named wait is an `open` row, never a set-aside row. Its marks are `blocked-by:`, the Leg log line `set aside [[t]]
  (open): …; waits on [[f]]` (`legs[].setAside[].waitsOn`) and `hold.waits`.
- p71-2's "a set-aside row holds nothing" must also cover such a row whose work was reverted.
- p71-3's `since` for a holder that only waits comes from that Leg log line, and its `held_on` is `system`; a
  `hold-cycle` item's `held_on` is `system` too.
- p71-3 and p71-4 must read `hold.waits` entries with `rollout: null` across the unfinished chains: that wait is on no
  needs-you list, and p71-4's rule 2 is what schedules it. A `kind: broken` entry is on no list either, and is theirs
  to place. *Amended 2026-12-16 (p71-4):* the Stops pass schedules nothing in v1; it lists such a wait in `stops`'
  `unbuilt[]`, read-only, until a schedule run builds it, and places a broken one itself (§ p71-4).
  *Amended 2026-12-20 (p72-4):* a wait the pass's rule 2 wrote, its task open and of a project, is handed to
  schedule's ask-nothing mode once, by that pass's S6; an older one stays listed for its project's next orient
  (§ p72-4).
- p71-4's door for a row already `blocked` is `write_wait`.

**d2. Rule (Y)'s free test counts dependencies.** A later chain H is free for R to yield to only when it waits on no
chain by (M), (O), an earlier-ward (Y) or an unreadable note, and no path from H back to R crosses a dependency
(`leads_back`: a seen-set walk over (chain, crossed a dependency), its edges from a chain c the chains c's `waits`
name, each chain c waits on, and each later readable chain c may yield to while c has no open Leg; true on reaching R
having crossed one). Otherwise R goes first, the docstring's own fallback, and H, once free, meets R's open Leg by (M).
The walk over-reads on purpose, only on a path that crosses a dependency, and is skipped when no chain's `waits` names
another chain. (M), (O) and the earlier-ward (Y) are unchanged. The legacy reader rule, as P41-3's: a chain stamped
with an engine snapshot from before this task (its copy lacks `HOLD_CYCLE_PROBE`) keeps the old free test, since its
own begin would still refuse it.

**d3. A hold cycle that still forms is named, and only a deadlock is one.** Rule (O) is not changed: an earlier chain
that only waits still holds its unlanded rows' files against a later chain, and that can close a cycle. A **Hold
cycle** is a simple cycle over two kinds of edge: a surface edge L → S (L is on the Waiting list, or the chain a
`check --resume` re-checks, passed over as held by the serial chain S) and a dependency edge S → T (S's hold reads
`onlyWaits`, and a `waits` entry of S names T, another unfinished serial chain). Three limits make it a deadlock by
construction, each for a false positive:

- at least one surface edge, so at least one listed member: two chains that each still have a row to run (the
  reviewer's case (i)) are no cycle, and a cycle with no listed member is not named, since every needs-you item and
  `restart.cycle` must name a chain whose status names the cycle;
- a dependency edge leaves only a chain that only waits: a chain with an open Leg (the reviewer's case (ii)), a row
  set aside (its stop is his and already on needs-you) or a row left to claim gives none;
- every dependency edge's source waits on nothing outside the cycle and its own rows: a chain that also waits on a
  loose task can still be moved by outside work.

A cycle also needs at least one dependency edge: surface edges alone close none (ADR 0060's argument), and one would
name no row to defer. The search is bounded (`CYCLE_STEPS` edges followed, since it walks every simple path and runs
inside `needs-you` and status's one `check --resume` read): past the budget it names no cycle, with one WARN, as when a
read fails.

`waiting`, `needs-you` and the serial `check --resume` read cycles through one helper (`cycle_read`), so all three
agree. It is named on its `waiting` rows (`cycle`), in `leg.py status` of a listed member (`restart.cycle`, from the
check's `WARN: hold cycle: …` line), and as one `hold-cycle` needs-you item on its first listed member, whose act is the
remedy: `/thread:repair [[<chain>]]` defers the dependent row and what it depends on, each from its own chain's root,
then schedules them as one chain, so the dependency is a row order (repair § 7's **A hold cycle**, the way the 15 Dec
pair was cleared by hand). Status § 5 and repair § 7 (b) say what the stuck member prints: its `hold.waits` line, and a
pointer to the chain it waits on, whose status names the cycle.

**The remedy on an older engine** (review round 1). A chain stamped before p71-1 keeps the old free test (d2's legacy
rule), so those chains are the ones that still form cycles. `/thread:repair` on one follows its snapshot's own prose
and leg.py (ADR 0043), which have no **A hold cycle** branch, no `restart.cycle` and no `hold.waits`, and its status
reads the chain as one that waits its turn. The needs-you item, which the live engine writes, is therefore the one
carrier that works on any engine. Its `detail` names each dependency edge's two defers in full
(`reconcile-rollout.py defer --tasks <task>,<its dependants> --rollout <its note>`, each from that chain's own engine
root: its `engine_snapshot:`, the live tree when unstamped), then the one `/thread:schedule --tasks <all of them>`. Its
act is `/thread:repair [[<chain>]]` only when every chain of the cycle runs an engine that has the branch; with one
stamped before p71-1 the act is the remedy by hand, pointing at that detail. Repair's branch, met from a chain on a
current engine, reads an older member's rows from its `next.held`, which every engine prints.

**d4. An emptied chain reads `empty`.** A chain whose Queue has rows and none counted (each deferred out of it, folded
or dropped) reads `empty`, never `stuck` for good. It holds nothing (its whole claim released), is off the Waiting list,
and joins neither `WAITING_STATES` nor the terminal states. The defer that empties it says so and names the drop
(`<rollout>: no task is left in its chain: it reads empty; drop it: /thread:repair [[<rollout>]]`), and repair § 1's
`empty` Stop stamps it `status: dropped` and runs **A chain repair drops**, decided, never asked.

## Considered options

- **A `cleared` reading over set-aside rows.** Rejected (d1): it reads differently on an old engine snapshot.
- **Break a hold cycle in the yield rule.** Rejected: rule (O) holds files for a reason (two Legs never write one place
  at once), and an automatic break would pick which chain's work moves without anyone deciding. Naming it, with its
  remedy, is enough while cycles are rare.
- **A needs-you item for every wait nothing is building.** Left to p71-3 and p71-4 (d1's list): a wait is not his, and
  p71-4's Stops pass is what schedules such a wait. *Amended 2026-12-16 (p71-4):* in v1 it lists it (`unbuilt[]`)
  and schedules nothing; the schedule run is a follow-up (§ p71-4, *What v1 does not do*).
  *Amended 2026-12-20 (p72-4):* that follow-up is § p72-4: the pass's S6 runs schedule's **Under the Stops pass.**
  once per item, in the pass that wrote it.

## Consequences

- A chain that waits only on work comes back by itself; nothing is asked of him for it.
- A wait that can never end (a broken dependency) stays visible: the halted close, status's Hold line, and repair's
  **A wait** branch, which never schedules it.
- A hold cycle is named in three places that agree. Repair breaks it on its own, reported, when every chain of the
  cycle runs an engine from p71-1 on. Through a chain on an older snapshot, which is every live chain on the day this
  lands, it is broken by hand from the needs-you item's detail, until those chains finish or take a newer snapshot.
- Chorus's needs-you board has no row for the `hold-cycle` source yet: a Chorus task, named in this task's PR.

## p71-2: a task set aside holds no work that does not depend on it

**Context.** On 15 Dec four chains waited on `website-re-design-rollout-2026-11-18`, whose one row a Leg set aside at a
preflight before anyone claimed it. That row held its whole cell, a code file and an `ext:` place, for no work. A row
set aside held its cell because nothing said what of its work still stood (ADR 0060 decision 2).

**d1. The reader.** A set-aside row (and a **Named wait**: queued, held by its dependency, stamped, with no claim since
its latest `set aside` line) holds what `leg.py`'s `_aside_rule` reads, pure, from its note and the Leg log; the first
that matches:
1. a `leg_standing:` key: its tokens; an item `parse_token` refuses, the `cell` sentinel included, reads as the cell;
2. no stamp and never claimed (no `leg_base:` key, no `claimed` or `took` line for it): nothing (`never begun`);
3. no stamp, its latest `set aside` line directly preceded in the same Leg by a `reverted` line (an older engine's
   `--revert`): the cell less its `repo:` tokens under a Chain copy's primary;
4. else the cell (an empty, damaged or unrecorded `leg_base:`, an older engine's gate set-aside).

`leg_kept: ["<top>@<sha>", …]` names the commits a set-aside could not revert. Uncertainty is written as
`leg_standing: ["cell"]`, never as a missing key. `hold_of`'s `rows[]` say what each row holds (`holds`, `holdsWhy`),
and a row that holds its cell by the ordinary rule reads `holdsWhy` null.

**d2. The writer.** `leg.py set-aside` stamps both keys. A *window* is work since the row was last set aside: a
`claimed` or `took` line since then, a person's own claim, or a `leg_base:` stamp on a row never set aside. In a window a
plain set-aside reverts what it can (best effort, never exit 3: `--revert` stays the strict, must-revert form). A
commit already on `<d>`, a dirty path, a revert that conflicts, a scratch worktree that cannot be added, a revert
commit that fails, a gate set-aside (it reverts nothing) or a `leg_base` top with no `chain_copies:` pair is kept, with a
`Leg <n> kept <sha> in <top>: <why>` line; a failed revert leaves the checkout as it was. Work no `Task:` trailer
names stands too, with or without `--revert`: a commit of the copy's own line with no `Task:` line (the ones `change`
WARNs about, not yet on `<d>`) is kept, `no Task: line`, never reverted, and uncommitted work is never discarded: each
`leg_base` top's dirty paths (`git status --porcelain`, tracked and untracked) are left as they are and stand. A Chain
copy holds only its chain's work, so every dirty path in it reads as the row's. `leg_standing` then names each
standing kept commit's files, those uncommitted paths, and the row's in-place places (vault, `ext:`, a `repo:` token
under no Chain copy's primary), or none of the in-place places when the Leg passes `--nothing-stands` (it made no
vault, `ext:` or in-place edit, or undid each one) or the set-aside is a gate at the row's first claim (gates come
before any write). *Amended 2026-12-19 (p72-2):* unless the Leg passes `--mid-work`: a gate met after a write (a staged
Webflow change) keeps the row's in-place places, its `ext:webflow` among them (§ p72-2 d6). A status git cannot read, or uncommitted paths in a top with no pair, is the `cell` sentinel. With no window the carry rule holds: nobody worked the row, so what it held, it holds (a row
never begun is stamped `[]`; an older engine's row is stamped with rule 2, 3 or 4's reading). A fresh claim removes
`leg_standing` and keeps `leg_kept`; a claim of a row set aside before prints `reentry` and `kept`, and the Leg re-reads
the files before any write (legs.md § The task loop). `land` drops a kept commit that reached `<d>` from both keys,
and keeps the paths still uncommitted in the row's copies.

**d3. Only an owned row is mid-task.** A stuck chain widens to its whole claim only for a row in progress under a
valued `owner:` (a Leg's, a person's). A row handed back or signed by `approve-gates`, not yet claimed, holds its cell as
any unlanded row does, and stands neither `land` nor begin's fast-forward, so a re-entry claims on today's files: begin
fast-forwards a clean copy, or sets `landFirst`, and that land merges `<d>` in before the first claim.

**d4. What it binds.** The narrowed hold binds what the hold already bound: rule (Y)'s smoke rows (now the done rows'
cells less what the chain holds), rule (O) off a `repo:` pair, the parallel checks and a new schedule. It never holds a
copied chain's writer off a kept commit's file (`holder_tokens` and the rank are unchanged): they meet at claim by rank,
and git's merge at land is the backstop.

**d5. The legacy reader.** A chain whose `engine_snapshot:` predates p71-2 (its `unfinished-rollout.py` lacks `byCell`,
`ASIDE_HOLD_PROBE`) reads every chain by the old rule, from `hold_of`'s `byCell` reading, as its own begin does, so
`waiting` never lists a chain its begin would refuse. So no live chain was freed the day this landed: the four held on
15 Dec are stamped from before it. The way out by hand is `/thread:repair [[website-re-design-rollout-2026-11-18]]`,
deferring its row: a deferred row is outside the count on every engine. *Amended 2026-12-24 (p72-13):* a chain no Leg
can begin by itself is moved to the current engine by the Stops pass, and is then read by this section's rule
(§ p72-13).

**Left on purpose.** X6 (a row held behind a set-aside row keeps its cell). `holder_tokens`: an unowned row in progress
still feeds `holding`, so rule (O)'s holder half and the rank still count its cell. `peer_stand` and
`unfinished-rollout.py`'s `_stuck_chain`: an in-place chain with any row in progress still stands a land and counts as
running (ADR 0067 d4). A gate-pending or named-wait row set aside by an older engine keeps its cell. (M) and the write set
are unchanged, and a released row's launch folder stays in U. A row handed back while its Leg is open is claimed as any
queued row is, on a copy as fresh as that Leg's last land. A commit and a hand-made revert of it in one window, both on
`<d>`, log two `kept … on <d>` lines, neither standing.

This section is Chorus ADR 0131 decision 4 (decided for Lachy on 2026-12-15, overturnable).

## p71-3: needs-you says whose each stop is, and since when

**Context.** On 15 Dec `needs-you` counted 52 stops and every item read `needs you · hands-on`. Read note by note, most
were no decision of his: three rows of `bake-off-model-rails-rollout-2026-12-04` were `work elsewhere`, one task waited
on a fix in another script, and two Website re-design tasks had been signed on 25 Nov. Chorus ADR 0131 d1 and d5: the
list tells a stop that is his from one the system should clear, and says how long each has stood and why, in plain
words, so the Stage's line can count his alone (chorus-p137-1).

**d1. The owner rule.** Each item gains `owner`, `his` or `system`, by the first rule that matches (`owner_of`, then
`apply_marks`):
1. source `felt-check` or `merge-setting`, kind `sign-in` or `credential`: `his`. Only his hands, his sign-in or his
   account move them (Chorus ADR 0131 d1). The merge setting is not on that decision's list; it is his because only his
   pick restores or dismisses it (ADR 0080 d5). p67-2's hands-on row joins this arm when it lands.
   *(Amended 2026-12-19 by p72-1, § p72-1 below.)*
2. kind `spend`, or a gate `gated_inputs.py`'s `cannot_undo` reads a class for (d2): `his`, by his ruling of 9 Dec
   2026 (a gate whose act a rollback cannot undo). The `irreversible` label decides nothing (the task's Decided for
   you). *Amended 2026-12-19 (p72-2):* also any gate the Stops pass's `sign-ruling` refuses, read by the one function
   both share (`_pass_refusal`): Upkeep's fence, a live publish but a settled Webflow one, a bounce or an open
   question; and every other gate item of that task with it, its `waits` `sibling` (§ p72-2 D3).
3. a standing `his` mark of a Stops pass (d5): `his`, with the mark's `proposal`.
4. anything else: `system`, a stop a pass may clear.

A left-out row's held gates read by rule 2 as a gate's do. The JSON gains `his` and `clearing` (`his + clearing ==
count`); `count` keeps its meaning, so an older Stage reads as today. Each item keeps its eight keys in order, then
`owner`, `since`, `why` and `proposal`; the item set and order do not change.

**d2. What a rollback cannot undo.** `cannot_undo(gate)` (`gated_inputs.py` part 10) reads the gate's text after its
first `:`, its list marker and any `(approved …)` suffix stripped, inline code read. Each entry matches case-insensitively
as a whole word or phrase (`WS`, its words joined by any run of whitespace, `WE_`); an entry ending `*` runs on in
letters. It returns the first class that hits, in this order, else none:
- payment: payment\*, billing, billed, invoice\*, refund\*, subscription\*, paywall, charge, charges, charged, charging,
  credit card\*, card details, checkout session\*, checkout page\*, checkout flow\*, Stripe, PayPal, Paddle, money
  path\*, money-ok;
- sign-in: sign-in\*, sign in, signin, sign-up\*, sign up, signup, auth, authentication, OAuth, SSO, password\*,
  passkey\*, 2FA, MFA, magic link\*;
- stored user data: user data, users' data, customer data, personal data, user record\*, user account\*, user table\*,
  users table\*, production data, database\*, data migration\*, schema migration\*, drop table\*, truncate\*,
  backfill\*, purge\*, Supabase, and the sweep's `delete the …` narrowed to a user, account, bucket or database;
- says it cannot be undone: cannot be undone, can't be undone, no rollback, delete production, wipe\*. A gate whose own
  text says so states the rule's head exactly, so it fails closed to his. No real line holds one today.

Narrowed for this estate, each with a control that reads none: bare `checkout` (a git checkout), bare `schema` (a
Webflow collection schema), `migrate*` (files and docs migrate), `login` and `log in` (a Claude Login), `price`,
`prices` and `pricing` (a pricing page's copy is a publish), and `delete the` a repo.

The replay (16 Dec 2026): every `irreversible:` line under `Work/Tasks`, its list marker and `(approved …)` suffix
stripped, `sort -u`: 29 lines, each in `tests/gated-inputs.test.mjs` with its reading.

| Lines | Reads | Hit |
|---|---|---|
| `a Money path change goes live unasked (ADR-0021) …` (the Stripe checkout leg) | `his`, payment | `Money path` |
| `Verify creates one throwaway staging Supabase user …` | `his`, sign-in | `signup` (also `Supabase`, `deletes the user`) |
| 16 Webflow and animately.co live publishes, the `collection-schema` test publish included | `system` | none |
| 2 optimizer releases to production | `system` | none |
| 2 branch deletes, 1 scratch GitHub repo, 1 audio-archive push | `system` | none |
| 1 Chorus live-state move (`_migrate()`), 2 Mac restart or `fseventsd` reset | `system` | none |
| 2 skill-description trim lines | `system` | none |

A miss reads `system`, so a pass may sign the gate; a false hit reads `his`. The replay shows neither.
*Amended 2026-12-19 (p72-2):* a miss of `cannot_undo` reads `system` only when the pass's own fence passes it too
(rule 2's amendment). Of the rows above, the 16 Webflow and animately.co publishes read `his` unless the gate has one
publish verb and every change it names is settled on his record (the 4 that name no system are `his` outright: a
live publish of no named system is never deferred), the 2 optimizer releases to production read `his`, and so does the scratch GitHub repo: 19 of the 29 lines,
the 19 p71-4's rule 5 took, are now `his` on the list before any pass.

**d3. Why, bounded.** `why` is one fixed sentence (`WHYS`) filled only from named fields, its first letter upper-cased:
a plain name (the note body's first `# ` heading outside fenced blocks, cut to 80 characters on a word, else the slug
with each `-` a space), a rollout name (`the <project> rollout of <date>`), a tool name (a preflight namespace
`[mcp__][claude_ai_]<name>[__]`, else `a tool it needs`), an integer, or a clause from a fixed table. No part of a gate
text, a reason, a left-out entry, an act or a detail is copied in: those stay in `text` and `detail`. A plain name is
the note's heading as written, so a heading that holds a path keeps it in the sentence (the vault held one on 16 Dec).
The price is a plainer sentence than the reason; p71-4's `proposal` carries the full framing for his stops.

| Key | Sentence |
|---|---|
| `gate` | `{task} waits for {waits}.` |
| `gate-none` | `{task} is held for a sign-off, but its note lists nothing to sign.` |
| `sign-in` | `{task} waits for you to sign in to {tool}.` |
| `aside` | `{task} stopped {where}{cause}.` |
| `hold-until` | `{name} is held until a pull request merges, and that hold cannot clear by itself.` |
| `hold-merge` | `{task} is built and waits for a go-ahead to merge.` |
| `hand-over` | `{rollout} has no lead: the last one handed over and no new one has started.` |
| `hold-cycle` | `{task} is in a ring of {n} chains that wait on each other, so none can start.` |
| `left-out-gate` | `{task} was left out of its chain and waits for {waits}.` |
| `left-out-row` | `{task} was left out of its chain: {row} comes first and waits for {waits}.` |
| `left-out-sign-in` | `{task} was left out of its chain and waits for you to sign in.` |
| `left-out-steer` | `{task} was left out of its chain and waits to be scheduled again.` |
| `left-out-split` | `{task} was left out of its chain: it names more than one checkout and waits to be cut into one task per checkout.` |
| `left-out-split-row` | `{task} was left out of its chain: {row} comes first and waits to be cut into one task per checkout.` |
| `take-out` | `{task} was taken out of its rollout {times} and waits for a ruling.` |
| `felt-open` | `{task} has landed and waits for you to try it by hand.` |
| `felt-again` | `{task} waits for you to try it by hand again.` |
| `merge-setting` | `A merge setting was changed for {task} and waits for you to restore or dismiss it.` |

Each `{waits}` clause says only what the rule that decided the owner knows: a spend `your yes to spend money past what is
already approved`, a credential `your yes to use an account or a key`, a class `your yes, since its gate names payments
(sign-in, stored user data), which a rollback cannot undo` or `your yes, since its gate says the act cannot be undone`,
and a gate with no class `a sign-off its gate does not name as a payment, a sign-in change or stored user data`: never
that its act can be undone, which nothing read says. `{where}`: `at its plan`, `at its review`, `while merging` (set
aside at Integration), else `while being built`. `{cause}`, the first that matches: a reason that opens (after leg.py's
`Set aside by Leg <n> of [[…]]: `) with `work elsewhere`, `wrong launch`, `wrong checkout`, `launch mismatch` or `work
lies outside` reads `: its work is in a place its chain cannot write to`; a `## Needs you` question reads `: it left a
question`; else nothing. Replayed over the vault's 40 distinct `Set aside by Leg …` first lines: 14 read the place
cause, 6 are preflight sign-ins, 20 read none. A miss loses only the clause, never the owner. `{times}`: `<n> times`,
else `more than once`.

*(Amended 2026-12-16 by p67-1: `left-out-split` and `left-out-split-row` read a row serial-chains.py left out for naming
two checkouts, and its dependant, whose `{row}` is the row to cut. Both are the system's: orient's next reshuffle cuts
the row, its act `cut it one task per checkout at the next reshuffle (/thread:orient), then /thread:orient --steer`.)*

**d4. Since, never a guess.** `since` is an instant as UTC `YYYY-MM-DDTHH:MM:SSZ`, or a bare `YYYY-MM-DD` for a left-out
row, or null when no stamp is readable.

| Stop | Since |
|---|---|
| gate, set-aside | its standing set-aside line, else its block's `### Run <n> (<stamp>)` stamp, else null |
| merge hold | its open `hold-started` (merge) line |
| hand-over | the note's `paused:` |
| take-out | the latest take-out's stamp |
| Felt check | an open one's line stamp; one to try again, null |
| merge setting | its row's stamp |
| left-out row | its earliest dated entry |
| `hold_until`, hold cycle | null |

A set-aside line is read only while it is that stop. Parallel: the task's latest Run record `set-aside` line by `ts`
(file order on a tie, names case-folded, a naive or missing `ts` not read), with no `handed-back`, `slot-taken` or
`lane-taken` line for the task after it, its stage `gate` for a gate and any other for a set-aside. Serial: the task's
latest Leg log `set aside` line in write order, with no later `claimed` or `took` line naming it, whose bracketed status
is the note's. A line spent or no longer matching is not that stop, so the read falls to the block stamp. `leg.py` is
loaded fail soft for this read: one WARN, tried once, then the block stamp.

**d5. The mark, for p71-4.** A Stops pass marks a stop on its home note (its task's note, else its rollout's, found
through the walk index, so an archived note's too), in a `## Stops pass` section: `- <stamp> <word> (<source> <key>)[:
<proposal>]`, `<key>` the sha12 of the item's source and text joined by a newline (`reconcile-rollout.py`'s
`_pass_mark_key`; `_pass_marks` is its one reader). The latest entry per (source, key) decides, and only `his` marks. A
stop whose text changes drops its mark by design (a set-aside by a later Leg number is one). A mark stands only for the
stop that stood when it was written: one whose stamp is earlier than the item's `since` (both parsed; a bare date is
that day's start, local) is not read, and the item reads by rules 1, 2 and 4, `proposal` null, so p71-4 meets it again
as a `system` stop. An equal stamp, an unparseable one, or a null `since` keeps the mark: a `hold_until`, a hold cycle or
a gate with no standing line that clears and comes back with the same text keeps an old mark, which p71-4 should know.
On this base no production writer makes a mark; p71-4 writes it and documents the section with its writer.

**d6. The Waiting list says whose stop holds a row.** A passed-over row (`held_by` set) gains `held_since` and
`held_on` (`him` | `system`), in that order, directly after `held_by`; a row with `held_by` null carries neither. Each
holder H gives stops to a pool by the first rule that fits:
1. H is working (a Leg session, or running Rollout tasks): none. That hold ends when the work lands, and a stop of H's
   that still stands is read then.
2. H is a serial chain whose hold reads: the place H's own line names (`holds `<token>``), the rows of H whose `holds`
   list it, and each row of H one of those waits on (`hold.waits`); their gates and set-asides, and the standing
   named-wait line of each such row `waits` still names (read as the system's). So, for a listed chain on an engine
   from p71-2 on, a his row that holds nothing (the 15 Dec preflight case: never begun, so it holds no work after
   p71-2) never reaches `held_on`. A listed chain on an engine snapshot from before p71-2 reads each row of H by its
   whole cell (the § p71-2 legacy reader), so for it a row holds the place when its `holds` or its whole cell lists
   it: the hold and its cause are read by one rule, and the 15 Dec case reads `him`, since its sign-in's line.
3. H is a parallel rollout: its merge holds and its hand-over item. Never its gates or set-asides: by `parallel_hold` a
   rollout whose remaining work is all set aside releases its Project root, so those stops never keep that hold, and
   the pass reads none of them (no standing read, no `lead-integrate.py`, no git for a bare-number `pr:`).
4. Anything else: none (an unreadable chain, a line that names no token, or a token no row holds: a checkout's turn, an
   open Leg's write set).

`held_on` is `him` when any pooled stop is his, else `system`; `held_since` is the earliest readable `since` of the
stops that decide it (the his ones when `him`, else all). The stops are `needs-you`'s own pass, run once and only when
some holder is not working, with no gh: `waiting` reads no `hold_until` stop, so a mark on one never reaches it. It errs
toward `system`, never toward `him`: a his stop left out here is still an item on `needs-you`, counted under `his`. A
holder line names only the first place that meets, so a second place held by another row of the same holder is not
read. A read that raises leaves both keys off every row with one WARN, and the list still prints.

**d7. Where a wait nothing builds lands.** p71-3 adds no item for a task wait nothing is building (`hold.waits`,
`rollout: null`, `kind: task`) or a `kind: broken` wait. p71-4 reads `hold.waits` itself, from `leg.py status` across the
unfinished chains, since no needs-you item carries them; a `rollout: null` task wait is what its rule 2 schedules, and a
broken wait is its to place: it clears it, or sets the row aside with the reason, which makes it a `set-aside` item
here. On the Waiting list a row held by such a chain reads `held_on: system`. *Amended 2026-12-16 (p71-4):* the pass
reads them through `serial_notes()` and `hold_of` (`stops`' `unbuilt[]` and `broken[]`); a `rollout: null` task wait
stays listed, never scheduled, in v1, and a broken wait is set aside by `leg.py wait-on --broken` (§ p71-4).
*Amended 2026-12-20 (p72-4):* a `rollout: null` task wait the pass's rule 2 wrote is scheduled once, by that pass's
S6, when its `why` reads `open` and its task names a project; any other stays listed, never scheduled (§ p72-4).

**Readers.** chorus-p137-1 is the first reader of `owner`, `his`, `clearing`, `since`, `why` and `proposal`; Chorus's
`machinery.parse_needs` and the needs-you board keep reading the first eight keys, `count` and `warns`, and
`unattended.parse_waiting` passes the two new keys. p67-2 wires its hands-on row into rule 1. `leg.py`'s own `needsYou`
strings (its status and close) are plain strings Chorus never parses, and stay out of scope.

p71-2 to p71-5 add their sections here.

## p71-4: the Stops pass clears what is not his

Date: 2026-12-16. Built by `thread-skill-p71-4-the-stops-pass-clears-what-is-not-his`, on his pick of 15 Dec 2026
(Chorus ADR 0131 d1): agents clear every stop they can, shown to him afterwards in one list; only acts that cannot be
undone and questions of concept reach him.

**The entry point.** `/thread:repair --stops`, a mode of repair, its rules in one file, `skills/repair/stops.md`, read
as a file (the Backlog orient's pattern, ADR 0071). Not a skill of its own: every act is a repair verb, his overturn
already goes to `/thread:repair`, and a skill would cost a listing, a router entry and routing evals for a command
only the Stage sends verbatim. It runs with nobody watching and asks nothing. The Stage starts it once a day while
`unfinished-rollout.py stops` reads `due` above zero (chorus-p137-3). *(Amended 2026-12-19 by p72-1, § p72-1 below.)*

**One list.** `stops` reads needs-you's own items (`needs_reading`, the body `needs-you` prints) and, for each `system`
item, its `key` (`_pass_mark_key(source, text)`), its `home` (`home_of`: the first of task and rollout the walk index
finds, `apply_marks`' own rule; an item neither names is left out with one WARN), its `held` reading and its ledger
`last`. Beside them: `broken[]` (each queued chain row whose dependency never lands), `unbuilt[]` (each task wait in no
rollout, read-only), `owed[]` (rule 1's tasks not yet placed) and `unrecorded[]`. Every recording verb reads the same
list in-process, at the same `--now` and `--gh-bin`, so a `hold_until` stop has the key `stops` printed.

**The rules and their writers, by source.** The first that fits: (1) its work cannot run where it was put: a chain's
set-aside is deferred with its closure (`stops-record --begin --act rerouted`, `defer`, `--finish`), left `status:
open` in no rollout with the place it needs (`--place`, required: the closing line's `place` is its only carrier); (2) it waits on other work: `leg.py wait-on` names the task, filing it
when none is; (3) a ruling of his already answers it: `sign-ruling` for a gate, the answer path (`--begin --act
answered`, `record-answer`, `hand-back --answer`, `--finish`) for a `## Needs you` question; (4) it is obsolete: a row
with no dependant is deferred and parked (`parked-by: stops-pass`, a held park, ADR 0071 d2), and a left-out or
taken-out task is parked (*Amended 2026-12-29 (p83-1):* but never a task he filed himself, `filed_by: lachy`: the helper
refuses the park and rule 5 takes it, ADR 0071's amendment of the same day); (5) none of these: `stops-record --act
his`, with a proposal in how-lachy-decides § The Framing's parts. A parallel rollout's gate and set-aside take rule 3 only: a parallel defer is a retire block plus a
hand edit of `## Queue` and `## File-sets`, `dependants` reads a chain only, and `write_wait` is a chain's, so each
other act would be a hand edit or a write into a queue a lead can take up at any moment. *Amended 2026-12-20 (p72-5):*
rules 1, 2 and 4 now reach a parallel cell too, through `defer --closure` and `leg.py wait-on`'s parallel form
(§ p72-5). `hold`, `hand-over` and `hold-cycle` stops are rule 5. A `broken[]` row takes no `his` of its own: needs-you holds no broken-wait item, so a
mark on one would reach no list he reads, and the helper refuses it. `wait-on --broken` sets the row aside and rule 5
marks that set-aside; a row whose `--broken` is refused is `left` and stays due.

**Never, and the pause rule.** The pass never acts on a Felt check, a merge setting, a spend, a credential or a
sign-in (the owner rule's rules 1 and 2; the helper refuses them by name, in lockstep with `OWNER_SOURCES` and
`OWNER_KINDS`), a gate a rollback cannot undo (`cannot_undo`), or a gate Upkeep's fence (`_upkeep_refusal`, its second
caller) or `live_publish_systems` refuses. *Amended 2026-12-19 (p72-2):* unless every change a Webflow publish of one
publish verb names is settled on his record (§ p72-2). It never edits a note by hand, notifies, raises a Call (ADR
0075), starts a schedule run, asks a question or runs an undo. *Amended 2026-12-20 (p72-4):* but S6's, through
schedule's **Under the Stops pass.** (§ p72-4). A stop is held, and left with one `left` line per hold reading, when
its rollout is paused (`paused:`, a drain, a catch-up or a hand-over; a gate under a sign-off pause is not held, so the
pass may sign there), its chain has a Leg open, or its parallel rollout's lead is working (`_running_by_rollout` at
`--now`, else `moving_verdict` reads `moving`; `lead unread` on a `MovingError`). `held_of` is that one reading.
*(Amended 2026-12-19 by p72-1, § p72-1 below.)*

**The pass's own act holds the rest of a parallel rollout for that pass.** After `sign-ruling`, or the answer path's
`hand-back`, the task reads `in_progress` on the run route or `review` on the Integration route (`_sign_route` and
`_hand_back_note` both route by the stage it stopped at). `_running_by_rollout` counts only the `in_progress` one, and
`moving_verdict` reads the pass's own Run-record lines (`gate-signed`, `ready`, `answer-recorded`, `handed-back`) as
life signs for 45 minutes, with the task as work on either route. So the rollout's other stops read `held: lead
working` for the rest of that pass; a later pass reaches them. A serial chain is not affected; under a stamped pause
neither part reads.

**The pair, and idempotency on readings.** Cleared for you is a Run-record kind `cleared` in its own reserved file,
`cleared.jsonl` (no rollout, no task). Every act is a pair: a `began` line (its `of` the act, every field the closing
line will carry) before the first note write, then the closing line, with `did` and `undo`. `_stops_emit` is the
file's one writer (its callers the pass's `_stops_pair` and, since p72-3, `_approve_standing`'s read-key signing
through it); `_stops_finish` is the one closer of a `began` a cut left open. A repeat reads no typed word: the
same act on a stop no longer listed, the same held reading, or the same refusal whitespace-collapsed prints
`[no-change]`. `stands` has one rule: an `unrecorded[]` row reads `stands: false` exactly when `--finish`'s
post-condition for its act holds, and is counted in `due` until S2 closes it.

**The undo table.** One value per act, composed from fixed tables (`STOPS_UNDO`): `rerouted`, `/thread:schedule --tasks
<t>,…`; `waits`, `leg.py wait-on --withdraw`; `signed` on the run route, `sign-ruling --unsign`; `parked` and `his`,
`stops-record --overturn`; `set-aside`, `answered`, `signed` at Integration, `left` and `overturned`, a `none:`
sentence repair reads him and never runs. Each undo verb takes the repeat path first (a newest `overturned` of that act
prints `[no-change]`; an open `began` of one whose act is done is closed through `_stops_finish`), then its checks;
`checked` first reads which pass stands, so an older line never answers for a newer pass (p73-3, ADR 0081 d3).
`--unsign`'s are, in order: (1) a Stops-pass signature whose `signed` line is its key's newest; (2) not signed at
Integration; (3) `held_of`'s reading (a chain refuses `Leg open`; a parallel rollout refuses `lead working`, `lead
unread`, a drain, a catch-up, a hand-over and an unknown `paused_for`, and passes his own stamped `paused:` and a
sign-off pause, under which nothing is launched); (4) `status: in_progress` with `gates_signed:`, whose three removers
(`mark-started`, a Leg's claim, `defer`) spend the signature. Every undo writes an `overturned` pair and, in the same
save and stamp, a `his` entry for the stop it puts back, its key read by needs-you's own builders over the changed note
in memory, so the restored stop is his at once and no cut separates the two.

**The quote fence.** `_ruling_quoted`, shared by `sign-ruling` and the answer path: `--where` realpaths to
how-lachy-decides.md, an ADR under `docs/adr/`, or the stop's own task note; the ruling is at least 12 characters,
verbatim once whitespace is collapsed, never the stop's own gate, text or question, and counted only where the nearest
heading above it does not name `decided for you` (and, in the task note, under `## Decisions`). A Decided-for-you
paragraph is a call made for him, never his ruling.

**The gh rule and `home`.** Every verb that reads the list takes `--gh-bin`, so a `hold_until` stop reads the same in
`stops` and in the verb that records it; a merge hold whose task has no note has its rollout as its home.

**Guard exemptions.** `stops-record`, `sign-ruling` and `leg.py wait-on` run from the live root on every rollout (ADR
0043's guard exempts them), since each must read the one list in-process; they write only forms every live snapshot
reads or ignores (engine-snapshot.md § Cross-version state).

**What p71-5 and Chorus read.** `unfinished-rollout.py cleared --since <iso> [--until <iso>] [--project <name>]`
prints the closing lines in the window (never a `began`), for p71-5's orient and chorus-p137-4's Thursday sitting;
`stops`' `due` for the Stage's start (chorus-p137-3). score.py's `human_act` reads a `gate-signed` with `by:
stops-pass` and an `answer-recorded` line the ledger's `answered` lines name as no act of his (`notCounted.stopsPass`).

**What v1 does not do.** It never starts a schedule run: rule 1 leaves `status: open`, no `rollout:`, and the place in
the closing line's `place` (`owed[]` keeps it visible), and a task wait in no rollout stays in `unbuilt[]`. It clears
no parallel cell but rule 3's. Both cuts are [[thread-skill-followup-the-stops-pass-schedules-what-it-hands-back]]: an
ask-nothing schedule mode, and a parallel defer writer with its closure plus a parallel wait writer.
*Amended 2026-12-20 (p72-4):* the ask-nothing schedule mode is § p72-4, run once per item by the pass's S6; the
parallel writers are [[thread-skill-p72-5-the-stops-pass-defers-and-waits-in-a-parallel-rollout]]'s.
*Amended 2026-12-20 (p72-5):* they are § p72-5's: `defer --closure` for rules 1 and 4, and `leg.py wait-on` on a
parallel note for rule 2, refused when the wait would leave its rollout only waiting.

**The model.** Fable at `high`, or Opus when the allowance is spent, each ledger line naming what ran (`ran`). Not a
scheduled scan on Opus: each stop takes a judgement no script makes (which rule fits, whether a written ruling answers
this gate, how to frame a proposal), the pass works across every project's rollouts, and a wrong call signs or parks
in his name.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. The pass signs no gate that Upkeep's fence or `live_publish_systems` refuses, beside `cannot_undo`: of the replay's
   29 gate lines, 8 stay signable, 19 go to rule 5, and 2 are his by p71-3. His pick sends acts that cannot be undone
   to him, and those word lists are the existing reading of such an act. *Amended 2026-12-19 (p72-2):* a Webflow
   publish of one publish verb whose every change is settled on his record is signed; the 19 read `his` on the owner
   rule before any pass, since the owner and the writer share one reading (§ p72-2 D3).
2. In a parallel rollout `--unsign` waits until the lead is gone, or runs under his own stamped pause or a sign-off
   pause, over a second held reading: `mark-started` reads no gate status, so a live lead could start a task the undo
   had just put back.
3. A signature made at Integration has no undo verb: its `undo` names repair before the merge and a revert after.
   Restoring `integrating:` and the old `ready:` was rejected: it would leave a Run-record `ready` line, read by
   score.py's `readies` and the Time-lost ledger's ROW_LINES, with no lane after it. He can overturn this to have
   `--unsign` restore it.

## p71-5: an orient puts its project's stops to him

Date: 2026-12-16. Built by `thread-skill-p71-5-an-orient-puts-its-projects-stops-to-him`, the last of Chorus ADR
0131's needs-you work: p71-3 says whose each stop is, p71-4 clears the system's, and this puts his to him at the one
place he already sits for a project, its default orient, with what the pass cleared for him since he last looked.

**d1. One script builds the cards.** `unfinished-rollout.py stop-cards [--project <name>]… [--left-to-repair
<rollout>]… [--left-to-round <task>]…` reads the needs-you list (needs_reading, its one copy), keeps the items whose owner is `his`
on the named projects, and prints each as a card in Board form and in AskUserQuestion's form (`ask`), so orient § 3.7
passes them as printed and frames nothing by hand. A gate card covers a task and holds all its gate items, his and the
system's: one sign-off signs the whole `## Gated inputs (awaiting sign-off)` section, so the card shows it whole
(`gateText`). The options are STOP_CARDS', kind by kind: a gate's Sign off, Hold, Decline (defer it) and Needs a
change; a set-aside's Leave it set aside, Hand it back, Defer it and Needs a change; a hold's, hand-over's and hold
cycle's Leave it and Needs a change; a take-out's Run it again, Rewrite it, Park it, Drop it, Leave it for now and In my
words; a left-out row's Leave it (for after you sign in, on a sign-in row), Schedule it (Signed in) and In my words; a
Felt check's Leave it open, Passed, Failed and In my words; a merge setting's Leave it, Restore, Dismiss (keep the
change) and In my words. Each option names the writer that lands it (`land`). This is the stop cards' row of
`skills/_shared/asking.md` § 6, held here because that file is at its 90-line cap: plain words (the plain name and the
why p71-3 wrote), the goal and the gains and costs (the Stops pass's proposal, split into What, Goal and Options), a
pick only as below, and the Note last on every card and question.

**d2. The pick, and the skip.** A his mark's proposal opens with an option's label (stops.md rule 5, which lists each
source's labels): that option moves first and is recommended, its description ending ` Recommended: <why>`; a head that
opens one label reads as it (`Leave it` on a set-aside is `Leave it set aside`), and a pick no option opens is a first
`As proposed` option. A card with no proposal recommends nothing, nor does one whose mark an overturn wrote (`You
overturned the Stops pass's …`: his words, shown as its Proposal row, never a pick). Every card ends with the Note (NOTE_INVITE), and a card with no
Needs a change ends with In my words, which asks his words. A skipped card lands its `skip`: the recommended option when
its land can be undone or writes nothing (none, defer, hand-back, steer, reshuffle), else the card's do-nothing option,
and `action` reads it as the review Board's question. On the Stage the stop cards lead § 3.6's `choice` Board, `Your
stops and ideas`, or with no ideas form a `review` Board, `Your stops`; off it each `ask` goes to AskUserQuestion, four
a call.

**d3. The seen stamp, per Mac.** `stops-seen --project <name> --at <until>` stamps the project's last default orient in
`orient-seen.json` under the state dir, keeping the later stamp, on every default project run once § 3's report is
shown, with cards or without (with cards, after his answers land); only a stopped or unanswered ask withholds it. `stop-cards`' `cleared[]` reads Cleared for you from that stamp (else seven days) to now, the project's
closing lines by their own `ts`, less any line a later `overturned` undoes, so § 3's **Cleared for you** shows what the
pass did since he last looked, each with its undo, and `undo <n>` runs it by repair § 3.

**d4. Landing.** Each answer lands through the needs-you writers: `approve-gates`, `defer` and `hand-back` from the
rollout's engine root (`engine-snapshot.py resolve`, ADR 0043), `felt-check` and the merge-setting restore or dismiss as
their items name them, and a `repair` on his words through `/thread:repair`, only on a live rollout's gate, set-aside,
hold, hand-over or hold cycle, which repair § 3 can take. A take-out or left-out ruling goes to the reshuffle (§ 5,
reshuffle R1's **His stop rulings**) or the steer (§ 6), never to a repair; any other words are reported.
*(Amended 2026-12-20 by p72-7, § p72-7 below.)*

**d5. orient-all reads the same list.** § 2 runs `needs-you` once into the pass's directory, and `rounds` and `plan`
take it as `--needs-you`: a rollout's pending sign-offs are the list's gate items, his and the system's, in place of the
scan summary's. Both owners stay: orient § 3.7 puts only his, and orient-all's round asks every pending sign-off,
his and the system's, as before. A rollout the list could not read keeps the scan's, and a rollout the list read with no gate has none,
so its sign-off pause reinstates.

**d6. One owner per stop per pass.** A repair orient-all starts beside an orient owns that rollout's stops: its orient
line opens REPAIR_BESIDE (REPAIR_LINE, or the amended SIGN_OFF_LINE naming the gates), and the orient passes
`--left-to-repair <rollout>`. A small project's orient leaves to the pass's own round only the gates that round asks
(plan rollouts[]'s `roundAsks`, read by Rounds.sign_offs): ROUND_LINE names each, opening ROUND_CLAUSE, and the orient
passes `--left-to-round <task>` for it. A gate the round leaves unasked (a paused, draining, catching-up, handing-over
or unread rollout, a Needs-you question) stays the orient's. Each card left so is named in `leftOut[]`.

**d7. Only a default run.** § 3.7 runs on a default project orient, a child orient included; Look only, Steer only, a
dry run, an area or scoped target and `--backlog` put no card and write no stamp.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. A gate card has no pick and a skipped one holds, though the brief asked for the proposal first: a sign-off is his
   explicit act (ADR 0008), and asking.md § 6 gives a sign-off no pick.
2. A stop his by rule 1 or rule 2 carries no Stops pass proposal, so its card recommends nothing and its skip does
   nothing.
3. orient-all keeps the system's gates in its round: the Stops pass signs what it can, and what it leaves is still
   asked there.
4. A skip lands only none, defer, hand-back, steer or reshuffle. A repair has no undo, so a card whose pick goes to
   repair holds on a skip. *Amended 2026-12-24 (p72-12):* so does a parallel card whose pick is a defer that lands with
   its closure (§ p72-12 d3).
5. The seen stamp is per Mac, like Cleared for you: one Mac runs the orients.
6. `As proposed` goes through repair on a live rollout's stop, and through the reshuffle otherwise.
7. A take-out ruling lands at the reshuffle's gate, so it is shown in R4's table before any write.
8. `undo <n>` runs in the orient session that showed the line.
9. Steer only shows the stops and how many wait, and puts no card.

## p72-1: the Stops pass tries another route before a stop is his

Date: 2026-12-19. Task: [[thread-skill-p72-1-the-stops-pass-tries-another-route-before-a-stop-is-his]].

On the morning of 18 Dec the needs-you list read twelve stops his, and the owner rule (d1, rules 1 and 2) had sent
every one to him at once: two sign-in set-asides, three credential gates and Felt checks of several kinds. Some of
them an agent could have moved: a sign-in the Leg's own session lacked while a fresh session had it, a gate he had
already signed in the same words, a read-only key read, a Felt check a `gh` read settles. This section gives the pass
a route to try before such a stop is his.

**d1. Routes.** A stop the owner rule calls his at once (rule 1's Felt check and sign-in, rule 2's credential gate)
reads `owner: system` with a `route` on its `stops[]` entry while that route is untried; `his` counts what survives.
The stop's `why` is unchanged by its route (it says what the stop waits for if no route clears it), so a `his` mark
never leaves a stale sentence. `ROUTES = ("sign-in", "precedent", "read-only", "felt")` (`unfinished-rollout.py`) and
`STOPS_ROUTE_ACTS` (`reconcile-rollout.py`): `sign-in` takes `handed-back` and `taken-back`, `precedent` and `read-only`
take `signed`, `felt` takes `checked`. The eight sanctioned commands stay eight: `hand-back` is already one.
*Amended 2026-12-24 (p72-13):* they are nine, `engine-snapshot.py move-held` the ninth (§ p72-13 d4). A task
with gates of two routes, or one routed gate and one other, is not routed.

**d2. Route `sign-in`, state A.** A row is routed when all five hold: it is set aside on a serial chain; its chain is
`start: unattended`; its reason matches `PREFLIGHT_SIGN_IN_RE`; the reason's server is in its note's `## Launch` set;
and it is not spent. *Spent* is any `handed-back` entry of source `set-aside` in the task's `## Stops pass`, whatever
its key: one pass hand-back per task. The unrouted cases are his at once, the first that fits: spent (state C); a
parallel rollout's row or a hand-run chain (why `sign-in`); a reason whose server the Launch does not declare (why
`sign-in-undeclared`, its `detail` opening with the Launch line to add). The pass hands a state-A row back with
`stops-record --begin --act handed-back`, `engine-snapshot.py resolve`, `hand-back --tasks <t> --now <now>` from that
`root`, and `stops-record --finish`; `--begin` refuses a chain on which a manual hand-over stands, and the pass marks
that row his.

**d3. The server comparison** (`_sign_in_server`, `_launch_servers`, one copy, read by the route and by a card's
`probe`). The Launch side is `{mcp_server(t).casefold()}` over `required_mcp` of the note's `## Launch`, the call
`leg.py` begin makes. The reason side takes `PREFLIGHT_SIGN_IN_RE`'s token, strips backticks and a trailing `*`, `:`,
`,` or `.`, takes `mcp_server` of it when that differs, else strips a leading `mcp__` and trailing `_`, and
case-folds. So `webflow`, `mcp__webflow` and `mcp__webflow__*` all read `webflow`; a `claude_ai_` server matches only a
Launch that declares that same server.

**d4. State B, its readings and the bound.** A row the pass handed back and no Leg has claimed stays an item:
`system`, `route: sign-in`, in `clearing`, `act: wait for a Leg`, why `sign-in-handed`. Its reading, first match:
`held_of`'s own (`paused`, `Leg open`, `lead unread`); `its chain waits behind another` (`behind` names the chain
ahead); else `handed back: waits for a Leg` (`unlisted` names why the chain is off the Waiting list, else null). The
ledger's recording lines (the `handed-back` closing line's `reading`, a `left` line's `held`) give `seen`, the newest
recorded reading, and `waitingSince`, the start of the unbroken run of recording lines that read the waiting one.
`unseen` is true when the current reading differs from `seen`, and `due` counts every unseen entry, so every change of
reading brings a pass, which records it (S5's `left --held`). `held` is null, and the row due, once the waiting reading
has stood seen for `HAND_BACK_HOURS = 20` hours from the later of `waitingSince` and the chain's latest Leg stamp. A
Leg stamp is a Leg-log `began`, `resumed` or `closed` line, no other kind: a `set aside` line another row's wait
writes does not restart the clock. A due row is taken back by `leg.py wait-on --not-taken` and set aside again as it
was, holding what it held in state A. A take-back refused beside an open Leg is recorded `left --refused` (no reading,
so it stays due); refused again, S5's guard marks it his, its pick naming the open Leg's take-over. A ledger that
cannot be read leaves the entry held at its current reading, `unseen` false, with a WARN.

**d5. State C.** A row set aside again with a preflight reason after a spent hand-back is his at once, its why the
first that fits: `sign-in-overturned` (his own undo of the hand-back stands as a `his` mark), `sign-in-untaken` (the
pass took it back and no Leg ran since), else `sign-in-tried` (a Leg's preflight failed again).

**d6. Routes `precedent` and `read-only`.** `precedent`: every pending gate of the task is equal, under `_norm_gate`,
to an `## Approved gates` line of another task that carries his approval date and no machine mark (`_gate_precedent`,
an allowlist), none a spend, a `cannot_undo` class or a live publish (*Amended 2026-12-19 (p72-2):* his approval is one
of three suffix forms only, `_his_signature`, and the spend, class, live-publish and fence checks are `_pass_refusal`'s
one reading); `sign-ruling --precedent <that task>`, on the run
route only. `read-only`: every pending gate is a `credential:` gate the read-only fence passes. Both are read only for
a task stopped on the run route (`_gate_stage` reads `run`): `sign-ruling` refuses either signature at Integration, so
a gate stopped there carries no route and the owner rule reads it as before. The fence reads the text after the first
colon, case-insensitive: it opens with `read`; it holds `read-only` or `read only`; it holds `already on this Mac` or
`already on the Mac`; it names no second act; it holds no deny word; it hits no `gated_inputs.SPEND` or `MARKER`; and
it names at most one env token. It fails closed on a second act: `then` or `;` is one, and so is an `and`, `plus`,
`also` or `&` the next word of which is not a read verb (read, query, list, count, fetch), so an `and` it cannot tell
from a second act reads as one and the gate stays his. The deny words are whole words in their present-tense forms
(base, `-s`/`-es`, `-ing`, a doubled final consonant's `-ing`): write, create, delete, update, send, insert, upsert,
modify, publish, deploy, rotate, grant, post, remove, edit, change, reset, archive, add, set, upload, enable, disable,
drop, revoke, push, trigger, toggle, patch, save, store, invite, merge, import, migrate, purge, truncate, overwrite,
replace, rename, move, restore, submit, approve, commit, apply, assign; and the phrase `new key`. They catch a write
joined by a comma alone. A past participle (`created`, `sent`) describes the data read and is not denied. `sign-ruling --ruling` lifts its credential refusal only when `--where` realpaths to `how-lachy-decides.md` and
the stage is `run`; the quote fence, `cannot_undo`, live publish, Upkeep's fence, the status check and the pause check
all stay. *Amended 2026-12-20 (p72-3):* the fence is `gated_inputs.read_only_why`, its one copy, and a declared read
key signs at step 1.2's standing approval, so the read-only route sees only an undeclared one.

**d7. Route `felt`.** An `open` Felt check on a task that is not a carried fix is the pass's on its first pass and is
never held. The pass reads what it names with read-only `gh` and `git` reads; when the read settles it,
`stops-record --act checked --saw '<what it read>'` records it passed by the agent. Anything else is marked his on
that pass: a reading that fails it (no fix is filed by the pass), and a check that needs a browser session, a key, or
how something feels or looks, its pick naming the sitting or task that makes it. A carried fix's Felt check stays his
(ADR 0081 d3). *Amended 2026-12-24 (p72-9):* a check that needs a browser session, or a key already on this Mac, waits
on a task an agent makes it in, the route's second act, `tasked` (§ p72-9).

**d8. An unclosed chain.** A new needs-you source, `unclosed` (kind `hands-on`): a serial chain whose every row is done,
whose Complete never ran and which is off the Waiting list, its latest Leg stamp at least `UNCLOSED_QUIET_HOURS = 24`
old. It is his by rule 1 and never routed.

**d9. A pass hand-back is no act of his.** The Run record's `handed-back` line a pass writes names the Stops pass, and
score.py's `human_act` and reflect.py's `chain_moved_by` read it as the pass's (`handed-back (stops-pass)`), never his
retry.

**d10. A claimed act is checked** (orient § 3.7). A `Hand it back` on a sign-in set-aside's card carries
`claims: "sign-in"` and a `probe` of `[{server, namespace, alias, folder}]`. Before it lands, the orient runs schedule
S3.7's check for each entry, reading one account, the one a fresh shell opens, never the Stage's other Logins. A
signed-out entry stops the land and nothing is written; his words "hand it back anyway" land it, reported unseen. A
check that cannot run lands with the report naming why. Only a serial chain's row carries the claim; a `Signed in` on a
left-out row is checked by schedule's own S3.7 through the steer.

**The new whys** (`WHYS`, each a fixed sentence from `{task}`, `{tool}` or `{rollout}`):

| Key | Sentence |
|---|---|
| `sign-in-handed` | `{task} was handed back after a sign-in stop and waits for a session signed in to {tool} to take it.` |
| `sign-in-undeclared` | `{task} waits for you to sign in to {tool}: its Launch section does not name {tool}, so no session can be matched to it.` |
| `sign-in-untaken` | `{task} waits for you to sign in to {tool}: it was handed back and no session took it.` |
| `sign-in-tried` | `{task} waits for you to sign in to {tool}: it was handed back and stopped on a sign-in again.` |
| `sign-in-overturned` | `{task} waits for you to sign in to {tool}: you undid its hand-back.` |
| `unclosed-hand` | `{rollout} has every task done, but its Complete never ran: it is run by hand, so its closing Leg is yours to start.` |
| `unclosed-hand-over` | `{rollout} has every task done, but its Complete never ran: its last Leg handed over by hand and no Leg has begun since.` |
| `unclosed-silent` | `{rollout} has every task done, but its Complete never ran, and nothing will start the Leg that runs it.` |
| `unclosed-other` | `{rollout} has every task done, but its Complete never ran: it is off the Waiting list, so no Leg runs it.` |

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. Only a pass is recorded as `checked`: a Felt check the read fails is marked his, and the pass files no fix, since a
   failed reading by an agent is not his failure.
2. The pass makes no browser or keyed read. **The departure:** a Felt check an agent can make only in a browser session
   or with a key reads `his` after the pass, its pick naming the sitting or task that makes it. Of the recorded twelve
   of 18 Dec it is four (three browser walks of the live site and one PostHog read), so one pass takes `his` from 12 to
   8, not to 4. The follow-up "a Felt check an agent can make only in a browser or with a key waits on an agent task,
   never on him" removes it. *Amended 2026-12-24 (p72-9):* removed: the pass still makes no such read, but files or
   names the task that does, so the same twelve go from 12 to 4 (§ p72-9).
3. No engine move: a legacy-snapshot chain whose sign-in route fails stays held on him. The follow-up "a held chain
   moves to the current engine" builds the move. *Amended 2026-12-24 (p72-13):* built: the pass moves such a chain
   before it tries a route (§ p72-13).
4. The pass never writes a `## Launch`: a sign-in row whose Launch does not declare its server is his at once, its
   detail naming the line to add.
5. The claimed-act check reads one account and rides a serial chain's row only; the Stage's Logins are read only by
   Chorus (the follow-up for the needs-you board's probe against `logins.mcp_grants`). A hand-back nobody takes has
   two costs. His sign-in ask arrives about a day later than before (one hand-back and its 20 hours). And a never-begun
   row handed back holds its cell again until it is taken back, so every other chain on that cell waits those 20 hours
   too, a current-engine chain included (the rehearsal's `donecur`: free before the pass, held by the 18 Nov chain
   after it).
6. A hold that starts and ends between two passes is never seen, so it does not restart the 20 hours.

## p72-2: a publish of settled work is not fenced

Date: 2026-12-19. Task: [[thread-skill-p72-2-a-publish-of-settled-work-is-not-fenced]].

On the morning of 18 Dec a Website chain stopped at a live Webflow publish of two changes he had already settled: the
brighter-grey text change (his 2 Dec gate's first clause) and the corrected 256KB resize FAQ answer another chain had
staged (his `Now:` answer in that task's grill). A Webflow publish ships everything staged, so the gate had to name
both, and the gate he signed on 2 Dec named only the first. The Stops pass's writer refused the widened gate as "a
live publish" (§ p71-4 Decided for you 1). Put to him, he took "Publish, and stop asking for these"
(how-lachy-decides.md, 2026-12-18): a Webflow publish of work he has already settled goes live without a card and is
listed afterwards; a publish of something he has not settled, or one touching payments, sign-in or stored user data,
still stops.

**Decision.** The Stops pass, and a serial chain's Leg at its publish step, sign a Webflow `irreversible:` publish whose
gate names one publish verb and every change of which is settled on his record. Any other live publish stays his. The
needs-you owner and the writer read a gate through one function, so a gate the writer would refuse is never `system`.

**D1. The changes** (`gated_inputs.py` part 12, pure). `publish_changes(gate)` cuts the text after the first `:` into
pieces on `;`, `,`, a parenthesis, `&`, a sentence end, `: ` and the words and, plus, also and then. It lifts 24-hex
Webflow ids and `[[links]]` as references (a piece of only references and labels gives them to the change before it),
and reads each word, lower-cased, split on hyphen and slash, a plural `s` folded, as frame (articles, prepositions, the
forms of publish, ship, live and go, animately.co, webflow, site, dates), vague (change, staged, edit, update, …) or
content; a part with no letter or digit (an arrow, a dash) is no word. An all-frame piece is dropped, and so are two
facts, `no staging` and `any publish is live`. Each change keeps `open` (an open-ended rider: whatever, everything
else, the rest, any other, …) and `act` (a second act word: publish, deploy, push, release, promote, migrate, launch
or ship), read with only the gate's one publish verb blanked. `publish_hits` leaves out a hit inside `any|every publish
is|goes live`, and `publish_verb` is the one act word inside the gate's only hit, else None.

**D2. Settled** (`_settled_publish`, reconcile-rollout.py). Only a Webflow gate with a publish verb is read. A gate of
more than 8 changes is unsettled, and so is a change that the live act names with no Webflow site (its piece overlaps
the `live publish` hit, and neither it nor the act's destination after `live` names animately.co or Webflow: `the iOS
app live` in `publish animately.co and the iOS app live`), is open, names a second act, holds fewer than 3 content words
and no reference, says "another …" with no reference, or has a link and no Webflow id. His record is an allowlist: an
`## Approved gates` line in one of his three signature forms (`_his_signature`: `(approved <date>)`, `(approved <date>,
asked ahead at orient|schedule)`, `(approved <date>, Lachy's "<words>"…)`), never one an agent signed, and a bullet
under a `## Decisions` heading that is asked ahead, signed or a grill, never a Decided-for-you one. A settling unit is a
clause of a signed live-publish line for the same system (never a clause its live act names with no Webflow site), a
sentence of an approving answer (`→ Yes`, `→ Go ahead`, `→ Ship it`, `→ Now: …`), or a bare yes to a one-question
`Publish …?` or `Ship …?`. A held sentence (a hold word such as only, once, not, until or later, or a hold verb such as
wait, keep, drop or revert, in parentheses too, or a next sentence that opens with one) never settles, and a record one
of whose sentences that share the change is held settles nothing.
- **Rule A**, a change with no reference: at least 3 content words, every one of them in one unit of his on the own
  note.
- **Rule B**, a change with a Webflow id, its task link beside it or not (a link alone is unsettled: only an id ties the
  staged item to his record): the touching notes hold one of its ids or are its linked note; candidates hold every id
  (or are the link beside them) and carry a staging line (a `**…**`-labelled line under `## Result…` naming `<label>
  item <id>`) or a record of his that shares it. No candidate is unsettled; a candidate not done makes it his; at least
  one done candidate must settle it, its unit holding at least 2 and at least half of the change's content words, the
  rest covered by the id label or the slug's digit words. A record of his on the own note that shares a referenced
  change makes it his.
- **The newest rule.** Every record of his at the newest date that shares the change, on the own note, a candidate or a
  touching note, must settle it; a same-date disagreement is his.
- **Waiting states.** A candidate's non-empty `## Needs you` or pending gate, and a touching note's question or pending
  gate that names the change, make it his; so does a newest `his` Stops-pass mark on the own note no later signature of
  his follows.
- `old` is the settling note's first `**Old …**` line.

**D3. One reading.** `_gate_refusal` checks, in order: kind-less, spend, a fence word (`_fence_hit`, Upkeep's checks,
the live publish deferred only for a Webflow gate of one publish verb, so a second hit or a second verb inside the one
hit keeps it), a `cannot_undo` class, a live publish of another system, and an unsettled Webflow change.
`_pass_refusal` adds a bounce, a `## Needs you` question and the credential rule, and is read by `sign-ruling`, by
`gate_route` and by needs-you's owner (`owner_of`'s refusal arm). The refused gate's item waits on `unsettled`,
`fenced`, `kindless`, `bounce` or `question` (`GATE_WAITS`), and every other gate item of that task is his too,
waiting on `sibling`. A settled publish's item stays `system`, its `detail` `settled: <change> ([[task]] <section>
<date>); …`.

**D4. The signature.** `sign-ruling` quotes "Publish, and stop asking for these" from how-lachy-decides.md. Its Cleared
for you `signed` line names `settled` (1 to 8 objects of change, cut to 80, task, section and date) and `oldValue`
(one clause per change, at most 1000 characters), and its `did` names each change's record and the old value as the
way back. A line over the record's cap takes the compact form, each change cut to 24 and `oldValue` to 300, marked
`compact: true` on both of its lines, so `stops-record --finish` recomposes the same line.

**D5. The Leg widens its gate.** `sign-ruling --task <t> --publish '<widened gate>' --ruling … --where … --why …`, run
at the claim or mid-work at the publish step, with no re-claim. Before any write it checks the row is `in_progress`,
owned by a `leg-<n>` and has no pending gate; the rollout is serial and not paused; the gate is one Webflow
`irreversible:` publish; `_pass_refusal` passes; the newest Stops-pass word on its key is neither `his` nor
`overturned`; and the ruling is quoted. In one Cleared for you pair (stage `leg`) it writes the `## Approved gates`
line `(approved <date>, settled publish, signed by its Leg on his ruling)`, a `## Notes` line and a `## Stops pass`
entry, and no `gate-signed` line. Its undo is `none: put back the old value (…) and publish again`, and `--unsign`
leaves it alone. legs.md's **A Webflow publish (p72-2).** has the Leg list what Webflow has staged just before the
publish step and name each change, another chain's with its task and item id, never an open-ended rider, and has a
task record its `**Old value**` line before it stages.

**D6. A gate met mid-work keeps its places.** `leg.py set-aside --kind gate --mid-work` (usage, exit 2, with any other
kind or with `--nothing-stands`) keeps the row's in-place places, its `ext:webflow` among them, at its first claim
too, so no other chain's Leg claims a Webflow row and publishes the staged change while he is asked. `--revert` is
never used: it reverts only trailered git commits, and a staged Webflow change is none.

**The replay.** Of § p71-3 d2's 29 gate lines, 8 read `system` and stay signable, 2 are his by class (p71-3), and 19 are
his by the pass's fence, now on the owner rule before any pass (§ p71-3 d2's amendment). The 15 Webflow `irreversible:`
gate lines in Work/Tasks, root and Archive: none holds a second act inside one hit; 3 hold two hits, 2 of which count 1
once the `any publish is live` fact is left out and still read his through `to ship`, and the third (`any publish on
this site is live`) stays fenced.

**The real-vault check** (19 Dec, read on a copy with his 18 Dec signature of the gate taken out, as it stood at the
stop): the 18 Dec gate settles. The brighter-grey text change settles by Rule A through the 2 Dec line's first clause.
The corrected 256KB resize FAQ answer settles by Rule B: its staging note,
[[site-pass-compress-256kb-most-gifs-fit-claim-unverified]], is a done candidate, its unit the grill bullet's `Now:`
sentence (its `once … is live` clause exempt, since smart-slider p11-1 is done), `answer` from the id label and `256kb`
from the slug, its old value that note's `**Old answer**` line. The four other id holders only touch it, and none has
a waiting state: [[seo-256kb-inbound-links-crawl-fix]] (done, the Tools id), [[smart-slider-p4-2-developer-seo-content]]
(parked, the Tools id), [[website-re-design-followup-publish-the-corrected-256kb-resize-faq]] (open, both ids, no
staging line and no record of his) and this task's own note, which quotes the gate.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. Word matching is the fence; `--why` carries the judgement.
2. A rider is unsettled. Only `no staging` and an `any publish is live` fact are dropped.
3. A missing old value never blocks: it reads "none recorded".
4. Only Webflow is lifted, and only for a gate of one publish verb: exactly one `live publish` hit (a hit inside `any
   publish is live` not counted) whose span holds one act word, its own verb. A second hit, or a second act word in the
   one hit (`publish animately.co copy and push the iOS app live`), keeps the fence word; a change naming a second act
   outside the hit is unsettled. A change the live act names (its piece overlaps the hit) names animately.co or Webflow,
   itself or in the act's destination after `live` (`publish the rewrite (/app/speed) live to animately.co via
   Webflow`), or it is unsettled: `publish animately.co and the new iOS onboarding app live` and `publish the new iOS
   onboarding app live, with the cobalt footer gradient on animately.co` publish another product live. Such a clause of
   a signed line settles nothing. Each of the vault's 10 Webflow gate lines of one publish verb on 19 Dec names the site
   for its act.
5. Another chain's change needs a reference, and a link needs a Webflow id beside it. An id-less quote, or a link with
   no ids, reads his.
6. Signatures, headings and answer forms are allowlists.
7. A held sentence beats a settling one. The newest record decides, and a same-date disagreement is his.
8. A not-done note that stages the change or holds his record of it makes the change his. A note that only quotes the
   ids counts only through an open question or a pending gate that names them.
9. Left-out rows keep today's rule.
10. A gate that becomes his at once loses the pass's proposal and rule 4's park.
11. At least one done candidate must settle the change.
12. An own-note record of a referenced change makes it his.
13. Spend and credential lines that share the change count in the newest rule.
14. When one gate is refused, every gate item of its task is his, and the others say `sibling`.
15. A change with no reference needs at least 3 content words, all in one clause or sentence of his.
16. Cleared for you names a change by its first 80 characters. A publish too long for one line takes the compact form,
    marked `compact: true` on both of its lines.
17. A Webflow publish found mid-work is checked at the publish step, with no re-claim. On exit 1 it is set aside
    `--kind gate --mid-work`, never `--revert`: the staged change stays staged, its old value the way back, and the
    row's in-place places stay held (`ext:webflow` among them), so no other chain's Leg claims a Webflow row and
    publishes it while he is asked; § p71-2 d2's first-claim release does not apply, since the gate comes after a write.
    Second line: D2 reads the set-aside row as a not-done candidate, so a new-engine gate naming that change is his. An
    older engine's Leg never takes this path and does not stage before its gate; a hand session's publish is held by
    no place, as today.
18. A change's `text` drops its leading frame words; its words are untouched.

## p72-4: schedule runs under the Stops pass

Date: 2026-12-20. Task: [[thread-skill-p72-4-schedule-runs-under-the-stops-pass]].

In v1 the Stops pass (§ p71-4) started no schedule run: rule 1 left a rerouted task `status: open` in no rollout, its
place only in the closing line's `place` (`owed[]`), and rule 2 could name a wait whose task nobody builds
(`unbuilt[]`). Both waited for an orient. His 15 Dec pick (Chorus ADR 0131 d1) lets agents re-plan and reschedule and
show him afterwards, and schedule's two unattended modes (the chain's answer 9, the Backlog orient's B8) already start
what they write, each with an undo line.

**Decision.** Schedule gains an ask-nothing mode, **Under the Stops pass.** (skills/schedule/SKILL.md § 0, answers 1 to
22), and the pass a step, S6 (skills/repair/stops.md), that runs it once for what that pass wrote. The parallel defer
and wait writers stay [[thread-skill-p72-5-the-stops-pass-defers-and-waits-in-a-parallel-rollout]]'s.

**d1. How the pass runs schedule.** S6 runs after S5, reading `stops` again when S2 to S5 wrote. It takes d6's items,
less a wait whose `why` is not `open` and an item whose `project` reads `no project`, and groups the rest by the first
name of the new `project` field and the checkout their place names: an owed row whose place names a checkout other
than its project's `Local:` gets its own run, that checkout its target; every other owed row, and every wait, joins the
project's plain run, since a second run of one project would meet the first's unstarted note at § 0 and be refused.
Each group is one forked `/thread:schedule --tasks <slugs>` (each owed row's `tasks`, each wait's `on`) whose prompt
carries `Under the Stops pass: owed [[<home>]] <key> place '<place>'; wait [[<on>]] for [[<row>]] of [[<rollout>]];
…; Stage: on`, ending in exactly one `Stage: on` or `Stage: off` (the pass's own reading, made once, of whether
Chorus's `list_sessions` answers). Its values are copied verbatim from `stops`' JSON, the place in single quotes, each
`'` written `'\''`, a `;` inside them the place's. The forks run one at a time, since step 2.6's baseline runs the
verifier, and inline in the same order when no fork tool is there. S6 prints one line per run and one `not
scheduled: …` line per item a run left out or it skipped; S7's last line counts the runs.

**d2. How the place is passed.** A parallel run takes the checkout an owed row's place names as § 0's target repo, as
the Backlog orient takes its `root`, reading `Local:` only when it names that repo. A serial run plans from each
member's own `## Launch` (S2), which the pass never writes and which usually set the member aside: it keeps an owed
member only where S2's `works` is the checkout its place names, and any other leaves `--tasks` with its dependants
before S5, named `not scheduled: [[<task>]]: S2 puts it in <works>, not its place '<place>'`, and stays owed for its
project's next orient. So most rerouted chain members are not placed by S6: the parallel path and the waits are where
it places work.

**d3. How the wait is passed.** A `wait` item is only reported (step 8 names `[[<on>]]` as what `[[<row>]]` of
`[[<rollout>]]` waits on): placing `<on>` in any live rollout empties `unbuilt[]`, since the wait reads the `on` note's
`rollout:`. S6 takes only a wait whose `why` reads `open`, repair § 7's own rule for this wait; any other is printed
and stays listed.

**d4. The start stamp.** A parallel note the run writes is stamped by `reconcile-rollout.py stamp-start --stops`
after step 7: it need supersede nothing, a rollout-scope `hold_until` refuses it as under `--backlog`, and its undo
line ends `the Stops pass stamped it`. A serial note is stamped by S7 with `stamp-start --stops` only when the prompt
line reads `Stage: on`, its undo line ending `; the Stops pass listed it`; at `Stage: off` nothing is stamped and Leg
1's paste line is returned. A `join` stamps nothing. `--stops` with `--backlog` or `--hand-over` is usage.

**d5. Rule 1 takes a task once, in code.** `stops[]` set-asides carry `rerouted`, the stamp of the newest `rerouted`
entry of any key on the home's `## Stops pass` (unfinished-rollout.py's `rerouted_at`, reading the entries whole, as an
attribute), and `elsewhere` reads false once it is set. `stops-record --begin --act rerouted` refuses such a stop,
unless its `last` is an `overturned` with `undoes: his`: his overturn of the pass's `his` mark is the one way past, so
each further reroute needs his fresh word. A refused reroute goes to rule 5. The unit is the home note: a dependant an
earlier reroute carried has no entry of its own and gets its own one reroute.

**d6. One run per item.** S6 takes only what this pass wrote: an `owed[]` row whose `key` and `home` are a `rerouted`
this pass closed (its `stops-record --finish` printed `[written]`, S2's `--finish` of a cut one included), and an
`unbuilt[]` wait whose `row` and `on` are a rule-2 `leg.py wait-on` this pass ran that wrote (`noChange` false). An
older item, one written before p72-4 included, is never retried and stays listed for its project's next orient, so
each item costs at most one schedule run, a run refused every time (§ 0 beside the project's unstarted note, a § 1.5
or § 3.5 leaver, step 5's cycle or collision, d2's serial drop) included. *Amended 2026-12-24 (p72-9):* an `unbuilt[]`
wait whose `row` and `on` are a `tasked` this pass wrote, or one S2 finished, is taken too, by the same bound
(§ p72-9 d4). *Amended 2026-12-24 (p72-10):* `stops-record --begin --act scheduled` now holds the one-run bound in code
(§ p72-10 d4); "what this pass wrote" stays S6's own rule. This departs from the task note's "for each
`owed[]` line and each `unbuilt[]` wait": it is the bound on a step that cuts an Engine snapshot and runs a baseline
verify.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. The run writes no note beyond its own: no `--regenerate`, no clone (§ 0's clone question takes the No), and any
   `refuse` stops it. The pass never supersedes a note.
2. `stops` adds `project` to each `owed[]` row (the home note's `project_label`) and each `unbuilt[]` row (the `on`
   note's, else `no project`). The Stage reads only `due`.
3. S6's runs are not recorded in Cleared for you here: stops.md names them as the one write it does not record, and
   [[thread-skill-followup-cleared-for-you-lists-the-stops-pass-schedule-runs]] adds the `scheduled` act.
   *Amended 2026-12-24 (p72-13):* the pass's engine moves are a second such write (§ p72-13, its Decided for you 2).
   *Amended 2026-12-24 (p72-10):* they are recorded now, one `scheduled` pair per item (§ p72-10), by
   [[thread-skill-p72-10-cleared-for-you-lists-the-stops-pass-schedule-runs]], the follow-up named here.
4. No `--ask-gates`, as under the chain.
5. `due`, and S1's `due`-0 end of the pass, are unchanged: a pass that wrote nothing has nothing for S6 (d6).
6. S3's live-chain WARN does not stop the run: it writes the second chain and returns the WARN, since waiting would
   leave the tasks in no rollout and dropping a chain is a write the pass never makes; the two chains take turns on
   any shared place (ADR 0067 d9).
7. The fork runs on the pass's own model (Fable at `high`, or Opus when the Login's allowance is spent, logged):
   § 1.5's grades and the gate sweeps are the calls the pass is on Fable for. At most one run per item (d6), and none
   in a pass with no rule-1 or rule-2 write.
8. An item whose `project` reads `no project` gets no run: schedule touches no task outside its target project.
9. S0's **Parallel cells**, its link included, is left to p72-5 unchanged.

## p72-5: the Stops pass defers and waits in a parallel rollout

Date: 2026-12-20. Task: [[thread-skill-p72-5-the-stops-pass-defers-and-waits-in-a-parallel-rollout]].

In v1 (§ p71-4) a parallel rollout's gate and set-aside took rule 3 only: a parallel defer was a retire block plus a
hand edit of `## Queue` and `## File-sets`, `dependants` read a chain only, and `write_wait` was a chain's. Rules 1, 2
and 4 went to rule 5, so a parallel stop the pass could clear reached him all the same.

**Decision.** Rules 1, 2 and 4 reach a parallel cell, each through a writer that edits no note by hand:
`reconcile-rollout.py defer --closure` for rules 1 and 4, `leg.py wait-on` on a parallel note for rule 2
(skills/repair/stops.md S0's **Parallel cells.**).

**d1. The parallel defer.** `defer --closure --tasks <t>[,<d>…] --rollout <note>` (command 6, run from the rollout's
own `root`) takes a parallel rollout's tasks out with their dependent closure: the union of `_downstream` over each
named task, a Speed fix hold excluded, each member named in `--tasks`. Leaves first (`_leaves_first`, the take-out's
order), it runs the take-out's retire block (`_retire_reads`, then `_retire_block`: the task tree removed, an OPEN PR
closed with `--delete-branch`, the integration anchor dropped), then one save of the rollout note that drops each
member's `## Queue` row and `## File-sets` line (`_drop_rollout_rows`) and writes `- <stamp> defer: [[t]] left the
queue with its closure: [[d]], …`, through Note.save's lock and journal so a lead's concurrent line stands, then the
plain defer of each member. It refuses with nothing written: a serial note (a chain's defer is unchanged), a dependant
`--tasks` does not name (exit 1), a member running, integrating, awaiting Integration or held by an undecided RACE or
UNVERIFIED (exit 3), a member's PR merged into the default branch (exit 1: `resume` lands it), a carried fix, and a
task of another rollout. A task already in no rollout is `[no-change]`, so a re-run finishes a cut one. Rules 1 and 4
run it after `--begin`, on the `tasks` it prints; its refusal is recorded `left --refused` (S5).

**d2. The dependants.** `stops` and `stop-cards` carry a parallel set-aside's or gate's `dependants` ({slug, state,
owner}, `_parallel_dependants` over the walk the reading already holds), as a chain's row carries leg.py's. A read that
fails adds one WARN and carries none, and `_stops_refuse` refuses `rerouted` and `parked` on a parallel stop with no
`dependants` (fail closed). `--begin`'s refusals of a rerouted closure that takes an owned task and of a park with a
dependant read them as on a chain.

**d3. The probe.** `defer --closure` runs from the rollout's own root, so `_stops_refuse` also refuses `rerouted` and
`parked` on a parallel stop whose rollout's `engine_snapshot:` lacks `PARALLEL_DEFER_PROBE` (`def parallel_extras(`,
read by unfinished-rollout.py's `legacy_engine`): an unstamped note is current, an unreadable snapshot legacy.

**d4. The parallel wait.** `leg.py wait-on` (command 5, guard-exempt, run from the live root) on a parallel note
dispatches, inside the Leg lock and before any chain read, to `wait_on_parallel`. `--waits-on` and `--title` name what
a `blocked` task set aside at its run, with no PR, waits on, in the chain's task-note forms (`owner:` removed, `status:
open`, `blocked-by:`, a `## Blocker diagnosis` run `Named by the Stops pass: …` with its `Waits on [[f]]` line, the `##
Stops pass` entry), through `_ParallelView`, a shim holding exactly what the reused chain functions read (`check_wait`,
`write_wait`, `free_name`, `write_followup`, `wait_withdraw`). It writes no Leg-log line and never the rollout note,
and keeps the task's tree, branch and retry counters; its lead starts it once f lands, as any dependency. `--withdraw`
stays his undo. `--broken` and `--not-taken` stay a chain's.

**d5. Only waits.** A chain that only waits is listed again by itself (§ Decision d1). A parallel rollout is not: its
stuck halt ends its heartbeat, Upkeep's one `/thread:repair` per halt finds nothing to start, and orient-all's
`sessions` gives status action 12 no item. So `wait-on` refuses a parallel wait that would leave its rollout only
waiting, its precheck run before any write: besides t, no needs-you item on the rollout of source `gate`, `set-aside`,
`hold` or `hand-over` (`PARALLEL_WAIT_KEEPS`, any owner), and no other unlanded task running, integrating, awaiting
Integration or queued with every dependency met. That stop goes straight to rule 5, so it stays in his sight. While
another such item stands the wait is taken: that item keeps the rollout on needs-you, and S6's join of a filed f puts f
in the same rollout, which its lead then builds. The rule has one copy, `_parallel_kept`, read the other way round too:
a later parallel defer (rules 1 and 4) that would take out the last such item while a wait the pass named
(`_parallel_named_waits`: queued, its latest `## Blocker diagnosis` run opening `Named by the Stops pass:`) stands on
the rollout is refused at `--begin` (`_stops_refuse`, nothing written), and goes to rule 5 too. A wait is checked when
it is written, so without this a pass that took the wait first, while that item kept the rollout listed, and then parked
or rerouted the item would leave the rollout only waiting all the same. *Amended 2026-12-24 (p72-11):* `waiting`'s
`leads` can now list such a rollout again (§ p72-11), but nothing stamps one yet and the Stage does not open the row, so
both refusals stand.

**d6. `unbuilt[]`.** `stops`' `unbuilt[]` also reads each live parallel note: each queued task's unmet dependency on a
task in no live rollout is a row `{rollout, row, on, why, project}`, read-only and never counted. S6 takes only the
waits its own pass wrote (§ p72-4 d6).

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. The parallel wait is `leg.py wait-on`'s, never a new verb: the `waits` undo (`wait-on --withdraw`), contract s1's
   eight commands, both GUARD_EXEMPT lists and engine-snapshot.md's three writers stay as they are.
2. The parallel defer runs the retire block: the pass now closes a parallel task's PR with `--delete-branch` and
   removes its tree, as the take-out and repair § 5 do. The `rerouted` and `parked` undos do not reopen it; GitHub
   keeps the refs (ADR 0070). Its Cleared for you line says so: `--begin` stamps a parallel `rerouted` or `parked`
   `retired: true`, and its did names the tree removed and the PR closed with its branch, which the undo does not
   reopen.
3. A parallel wait takes only a `blocked` task set aside at its run with no PR: a PR, Integration, a gate, a plan or
   review block go to rule 5.
4. A parallel rollout stamped before p72-5 takes rule 3 only for its defers (rules 1 and 4 go to rule 5) until it is
   rescheduled; rule 2 runs from the live root and takes it at once.
5. `unbuilt[]` reads a parallel rollout's waits (d6).
6. A wait that would leave its rollout only waiting is refused (d5). So is a later parallel defer of the pass that
   would take out the last thing keeping such a wait listed (d5's `--begin` refusal: the pass waits on f for one task
   while another set-aside keeps the rollout on needs-you, then parks or reroutes that set-aside). The residual: the
   rollout's other work finishes, or he clears its last other item himself, before f lands, and the lead halts
   `nothing can start: 0 set aside` with nothing listing it.
   [[thread-skill-p72-11-a-parallel-rollout-that-only-waits-is-listed-again]] closes it through `waiting`'s `leads`,
   which the Stage already opens (ADR 0085 d11). *Amended 2026-12-24 (p72-11):* it closes the listing half only. The
   Stage opens a Lead hand-over's `leads` row and passes a halted rollout's over, so the residual stands until its two
   follow-ups land (§ p72-11).
7. `stop_card` fills a parallel card's `dependants`, so orient's Defer takes them along. It is still a plain defer,
   which leaves their rows, File-sets lines, PR and tree;
   [[thread-skill-followup-orient-defers-a-parallel-stop-with-its-closure]] moves orient § 3.7's land to `defer
   --closure`, behind the probe. *Amended 2026-12-24 (p72-12):* it has moved (§ p72-12).

## p72-7: an orient takes a needs-you ruling from its prompt

Date: 2026-12-20. Task: [[thread-skill-p72-7-orient-takes-a-needs-you-ruling-from-its-prompt]].

Chorus's needs-you board (Chorus `skills/needs-you-board/SKILL.md` § 3) puts every stop card of his on one Board. A
card whose answer lands `reshuffle`, `steer` or `step-done` is only an orient's to land, so the board starts
`/thread:orient [[<project>]]` with one line per such ruling under the orient line, each opening
`The needs-you board took his ruling on [[<task>]]`. Until now orient § 2 ran `stop-cards` and § 3.7 put the same card
again: the line was context only, he was asked a second time, and a skip there landed the card's own `skip`, never the
answer he gave on the board.

**Decision.** An orient reads each such line from its prompt, the way it reads REPAIR_BESIDE's and ROUND_CLAUSE's
lines (§ p71-5 d6): § 2 passes it to `stop-cards` as `--board-ruling`, which matches it to the card printed for that
task, and § 3.7 lands the named option in place of putting the card
(orient § 3.7's **His rulings from the needs-you board**).

**d1. The line and its constant.** The line opens `BOARD_RULING`, named in `estate-dispatch.py` beside ROUND_CLAUSE so
Chorus's skill quotes one copy, and copied into `unfinished-rollout.py`, which loads no estate script (the NOTE_INVITE
precedent); tests/contracts/orient-stops.test.mjs s11 pins the two equal. Its form is
`BOARD_RULING [[<task>]][ in [[<rollout>]]][ (asked <askKey>)]: <option>[; his words: <words>].`, `<option>` the label
he picked, or a skipped card's `skip` followed by ` (his skip)`. `stop-cards [--board-ruling <line>]…` (repeatable)
takes one line each, and prints one `ruled[]` row per line, in order, `[]` without the flag. The command is still
read-only.

**d2. The match and its four statuses.** A line is matched against the cards left after `--left-to-repair` and
`--left-to-round`, by its task and, when it names one, its rollout (case folded). `unread`: the line does not read
(one WARN). `gone`: no card is left on it, its why a `leftOut[]` row's, else an earlier line's take, else none of his.
`put`: no card or two cards offer the option, the line's `(asked …)` is not the card's, a skip names what is no longer
the card's `skip`, the option lands outside d3's set, or the option asks his words and the line carries none; the card
stays in `cards[]`, its ids in `cardIds`, and § 3.7 puts it. `taken`: the card leaves `cards[]` (and `count`) and
rides whole in the row's `card`, which § 3.7 lands by its option's `land`.

**d3. Only BOARD_LANDS are taken.** A ruling is taken only when its option lands `reshuffle`, `steer` or `step-done`,
the lands Chorus's board leaves to an orient. Any other land is `put`.

**d4. The line's form.** Chorus's tail today, ` Context only: its card is put again at § 3.7.` (BOARD_TAIL), is
dropped while it still writes it; then one closing `.` is stripped when there is one. His words split off at the first
`; his words: `, so words holding `.`, `;` or `:` stay whole.

**d5. askKey.** Each card's `stop.askKey` is `_pass_mark_key("asked", …)` of its stop keys and its mark's proposal,
newline-joined. A line whose `(asked <k>)` differs from the card's is `put`: the stop or its proposal changed since he
ruled on it.

**d6. A default run only, and when the rulings land.** § 2 passes `--board-ruling` on a default run only; Look only,
Steer only and a dry run pass none, and the report names each such prompt line as not landed, its card put at the next
default orient. The `taken` rows land with the other answers, once the Board is sent or the last call answered, and at
once when no stop card is left to put; the seen stamp follows them. A stopped or unanswered call lands none of them and
withholds the stamp.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. A line naming a gate, defer, hand-back, Felt check, restore, dismiss or repair land is never taken from a prompt; it
   is `put`. The board lands those itself, and a sign-off is his act, seen in the session that signs it (ADR 0008).
2. A `(his skip)` line lands only while it names the card's current skip.
3. askKey folds the proposal in, because `stop.keys` does not change on a re-mark.
4. Until Chorus writes `(asked …)`, an `As proposed` line is matched by its label only: the residual risk, should the
   Stops pass re-mark the stop with another pick between the board and the orient. Reshuffle R1 reads `As proposed` as
   unclear, so R3 grills it against the proposal the card holds now, and R4 shows the row before any write. A Chorus
   follow-up writes the askKey into the line and drops its tail.
5. The lines go as CLI arguments, the felt-check precedent.
6. A `gone` line is reported and never put, since it has no card.

## p72-6: needs-you carries the Stage's sign-in holds

Date: 2026-12-24. Task: [[thread-skill-p72-6-needs-you-carries-a-stage-sign-in-hold]].

The Stage holds a serial chain on the Waiting list while no Login signed in to its next rows' MCP servers can take a Leg
(Chorus ADR 0116 § Amended 2026-12-15), where a Leg used to open and set its row aside at its preflight. A set-aside was
on needs-you; a hold was not, so nothing put the sign-in to him. The Stage now publishes its holds in
`~/.local/state/chorus/stage/sign-in-holds.json` (Chorus ADR 0116 § Built (chorus-p147-2)).

**d1. One item per hold.** `needs-you` reads that file (`read_sign_holds`) and lists one item for each hold of code
`sign-in` or `sign-in-room` on a live rollout note: source `sign-in-hold`, kind the code, rollout the chain, since the
Stage's, detail its words, and `servers`, `signed_out`, `signed_in` and `launch` as the file has them. It is in
needs_reading, so `needs-you`, `stops` and `stop-cards` read one copy. `sign-in-trial` and `room-unread` lift by
themselves within a pass or two and are never items, even if the file held one.

**d2. Whose it is.** A `sign-in` hold is his by owner rule 1 (its kind). A `sign-in-room` hold is the system's, counted
in `clearing`: a Login is signed in and lacks only room, so it lifts by itself (Chorus ADR 0131 d5: the count is his
alone).

**d3. The Stops pass never sees one.** `stops` lists no `sign-in-hold` item, in `stops[]` or in `due`: no rule of the
pass can clear a room hold, and a due one would start a pass every day it stood.

**d4. The card.** A `sign-in` hold is carded like any stop of his until it lifts. A `sign-in-room` hold that some Login
lacks the sign-in for is carded once, as the sign-in that would end its wait sooner. Both name every Login in
`signed_out`, the `launch` to open and its card's Sign in: on the Stage in rows of their own and the option, off it in
the ask's question, since an ask shows no rows. The `why` names none of them, only the rollout, the servers (three, then
how many more) and what it waits for: a Stage Board refuses a row over 300 characters, and every card with it, and four
or five Logins and a folder pass that. A server whose name reads as no tool's is given as the Stage published it. An
orient that says how many of his stops wait leaves a room hold's card out of that number (d2). The options are Leave it
(the skip), I'll sign in and In my words.

**d5. Once.** A room hold's card carries `stop.once: true`. The orient that put it adds `--put <its stop key>` to its
`stops-seen`, which keeps the key in the seen file's `put`, and `stop-cards` leaves a recorded one out. `stops-seen
--put` needs no `--project`, for a sitting over every project.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. "Once" is keyed on the card's stop key: the chain, the code and the sorted servers, never the Logins, the since or
   the Stage's words. A room hold that lifts and comes back for the same chain and servers is the same suggestion, and
   is not put again; a Login's room comes and goes with its usage limit, so a key with the since could repeat it at
   every orient.
2. The project's seen stamp does not carry it: an orient stamps only § 1's project, so a swept sub-project's hold would
   come back at every orient, and a stamp cannot tell a card put from a file that could not be read then.
3. No option says he signed in: the Stage reads the sign-in itself within a pass and starts the chain, so nothing here
   records it, and every option lands `none` or `report`.
4. A hold on a slug that is no live rollout note here is skipped with no WARN: its chain has finished, or runs in
   another vault.
5. Chorus's needs-you board and Thursday's sitting read `stop-cards` but run no `stops-seen`, so a room hold's card can
   come back there until its project's next default orient records it. A Chorus follow-up has both record it.

## p72-13: a held chain moves to the current engine

Date: 2026-12-24. Task: [[thread-skill-p72-13-a-held-chain-moves-to-the-current-engine]].

A serial chain keeps its engine snapshot until one of its Legs closes `stopped:` (ADR 0043), and three readers read a
stamped chain by the rule its own engine holds (d3). A chain no Leg can begin by itself never reaches that close, nor
does one all done, whose Complete Leg ends it, so each stayed on its old engine for good and what p71-1 and p71-2
changed never reached it. On 24 Dec there were two: `giflab-rollout-2026-11-10`, stuck, and
`quote-videos-rollout-2026-12-04`, run by hand.

**Decision.** The Stops pass moves such a chain to the current engine between its Legs: one new verb,
`engine-snapshot.py move-held --rollout <note>`, run from the live root at stops.md S1a.

**d1. The rule.** `held_move` (unfinished-rollout.py) is its one copy. The first row that fits:

| # | The chain | Moves |
|---|---|---|
| 1 | not serial; done, dropped or superseded; no `engine_snapshot:`, or an `engine_sha:` that names no commit | no |
| 2 | a Leg session stands: an open Leg (its lease lapsed or not), a restart, a closing Leg, a started hand-over | no |
| 3 | an Engine catch-up's line is open: its next Leg begin moves it | no |
| 4 | reads `paused`, `halted` or `incomplete`, or every row has left it | no |
| 5 | every counted row is done and its Complete never ran, whether or not the Waiting list lists it | yes |
| 6 | idle to a `scheduled:` date; or, with no restart standing, `stopped` (its next begin moves it) or `stalled` (repair restarts it) | no |
| 7 | the Waiting list leaves it off, one with a manual restart standing included | yes |
| 8 | listed, one repair listed again included, and another rollout holds what its next Leg writes | yes |
| 9 | listed and free | no |

A read that fails (the note, the chain, the Waiting list, a hold) is no answer: the verb refuses, and `stops` WARNs.
Rows 2, 3 and 5, an emptied chain and row 6's idle are read from the chain's parts, since `restarting` or
`awaiting-successor` can hide one; row 4's three states come before both in leg.py's order, so nothing hides them. Row
6's `stopped` and `stalled` are the chain's state on purpose: a standing restart supersedes both, since repair has
started the chain again, so rows 7 to 9 judge it whatever its last Leg closed. One that repair listed and another
rollout holds (row 8) needs the move: its next begin would move a `stopped` one (ADR 0043), but its old engine's reading
of the hold keeps that begin from coming.

Nothing starts a chain off the Waiting list (row 7), so nothing races its move but a Leg begun by hand, which meets the
lock (d2). That does not cover row 5: an all-done chain stamped `start: unattended` reads `completable`, a state the
Waiting list lists, so when nothing holds it the Stage can start its Complete Leg at any time. It moves all the same,
since that Leg is the chain's last and would run on the old engine; the lock and the second read (d2) guard it.

**d2. The move.** `move-held` reads the rule, runs the ordinary `cut` (the Green tip's), and runs the new snapshot's own
`adopt --held`, which takes the chain's Leg lock, reads the rule again and moves forward only. It writes the two stamps,
the MIGRATIONS and one `## Notes` line, `engine snapshot moved while held: <old12> → <new12> (ADR 0090 § p72-13)`.
Between Legs a chain's note is its whole state, so no runId or handle is lost. A refusal writes nothing. One window is
left, a `begin` that passed its old root's guard just before the stamps changed (engine-snapshot.md § The held move):
its `began` line comes from the old engine, and that Leg's next guarded verb refuses and is re-run from the new root.

**d3. Which chains.** The ones a legacy reader still reads by its old rule: `ENGINE_READERS` names each probe and its
task (`--surface-wait` P41-3, `def leads_back(` p71-1, `byCell` p71-2), and `old_engine` asks each in turn. The pass
leaves a chain past all three where it is, whatever its age: a move is made to be read by today's rule, never to be new.

**d4. The list and the pass.** `stops` prints `engines[]`, {rollout, project, engine, old, why}, and counts each row in
`due`, so the Stage's daily start runs a pass for one. S1a runs the verb once per row, before S2, prints one line each
and reads `stops` again. A refused row stays listed and due for the next pass. The sanctioned commands are nine.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. "Held" is wide: rows 5, 7 and 8 all move, never only a chain behind another. So a chain run by hand moves, and an
   all-done one whose Complete never ran, listed or not. Each is read by its old engine's rule until it moves.
2. A move is not recorded in Cleared for you: it clears no stop and has no undo. Its `## Notes` line, the pass's printed
   line and S7's count are its record, so stops.md and CONTEXT.md name two writes that ledger does not hold.
   *Amended 2026-12-24 (p72-10):* S6's runs are recorded there now, so a move is the one write it does not hold.
3. A move writes no `catch-up` line in the Run record: the Time-lost ledger counts those as Engine catch-ups.
4. A second `move-held` on a chain its move freed exits 5, never 0: the rule is read first, and a free chain is no
   held one.

## p72-9: a Felt check only an agent's browser or key can make waits on its task

Date: 2026-12-24. Task: [[thread-skill-p72-9-a-browser-or-key-check-waits-on-an-agent-task]].

The Stops pass makes a Felt check itself only with read-only `gh` and `git` reads (§ p72-1 d7). One an agent could make
in a browser session on the live site, or with a key already on this Mac, was marked his on its first pass, though
nothing about it needs him. Of the recorded twelve of 18 Dec that was four, so one pass took his count to 8, not to 4.

**Decision.** Such a check waits on a task an agent makes it in, which the pass files or names, and it is his only once
that task has ended with the check still open.

**d1. A second act on route `felt`.** `stops-record --act tasked --needs browser|key --what '<what to open or read, and
what should be seen>' --why '<why>' [--waits-on <F>]`, through the pass's third command, so its commands stay nine. It
refuses what `checked` refuses (a carried fix, a check that is not open). With `--waits-on` it names an open task F that
already makes the check; without it, it files one. It writes `- <stamp> tasked (felt-check <key>): [[F]] makes it:
<why>` under the checked task's `## Stops pass`, and the Cleared for you pair carries `waitsOn: [F]`, and `filed` when it
filed F. The `began` line carries F's name before F exists, so a cut act run again takes up the same F and never files a
second.

**d2. F is read live.** `needs-you` reads the entry and then F (`felt_task` and `agent_task`, unfinished-rollout.py, the
one copy of the rule). Open is `open`, `in_progress`, in review or gate-pending: the item is `system`, route `felt`, with
F as its `agentTask`, and no pass is due for it. Ended is anything else: not found, dropped or a dead tombstone, landed
while the check is still open, blocked (at its plan, its review or its run), parked, or taken out for a ruling. Then the
item is his at once, its why saying how F ended, with no second pass. A blocked F that is handed back makes the check the
system's again. An `open` line written after the entry is a new check, which the pass may route again. `felt-check
--list`, which a live rollout's lead reads every turn (execute § 6.5 (j)), reads F by the same rule: while F is open its
row says it waits on F and is no needs-you item, so no lead puts it to him to try.

**d3. What F says.** F is a loose task of the checked task's projects. It holds the check, what to look at, and two
commands, `felt-check --by agent` (ADR 0081 d3) with `--passed` or `--failed`, so F records the result itself. When only
Lachy can judge it F records nothing, says so in its own notes and finishes, and the check is his by d2. F carries
`launch: claude` and the checked note as its one `surfaces:` entry: without a launch of its own, one of this plugin's
own project goes to the session lane, which no chain runs. A browser F declares the browser extension in its own
`## Launch`; the pass still never writes one on a task it did not file (§ p72-1, Decided for you 4).

**d4. S6 schedules F.** A waiting check whose F names no live rollout is an `unbuilt[]` row, and S6 takes the ones this
pass wrote, or S2 finished (§ p72-4 d6). One S6 cannot place stays listed for its project's next orient.

**d5. The browser extension gives no sign-in pair.** Schedule's S3.7 read `claude-in-chrome` as a check that cannot run,
since `claude mcp list` never names it, and left out every row that declares it, so S6 would have left out each browser
F. It is now no pair, as a Codex launch is none (ADR 0074 d2, amended). The Leg's own preflight is its check: with no
browser F is set aside, blocked, and the check is his until F is handed back.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. `tasked` has no overturn verb. Its undo names his two ways: drop F and the check reads his at once, or try it himself
   and record it with `felt-check`.
2. The pass never files a second task for a check whose task ended: that check is his.
3. A check that is part agent work and part how it feels or looks stays his whole.
4. A blocked F counts as ended although a repair may hand it back: the check reads his for a while, then corrects itself.
5. An F left open and unplaced keeps its check the system's however long it waits. It stays in `unbuilt[]` and on its
   project's next orient; no age limit is added.
6. Whether an open task is a sitting is the pass's judgement (stops.md § Routes `felt`): the writer refuses only an F
   that is missing, ended or the checked task itself.
7. `serial-chains.py plan` takes a browser extension key passed as `--signed-out` as before: nothing sends one now, and
   a refusal would stop a whole unattended run.

## p72-10: Cleared for you lists the schedule runs

Date: 2026-12-24. Task: [[thread-skill-p72-10-cleared-for-you-lists-the-stops-pass-schedule-runs]].

S6 (§ p72-4) runs schedule for what the pass rerouted and for each wait it named, and each run writes a rollout note
stamped to start. Cleared for you held no line for it, so his 15 Dec pick ("shown to you afterwards in one list", Chorus
ADR 0131 d1) held for every act of the pass but these: a new note reached him only through the pass's output and the note.

**Decision.** Each item a run takes is one act, `scheduled`, recorded as a pair like every other.

**d1. Two processes, like `rerouted`.** Before a run, `stops-record --begin --act scheduled --key K --home H --why '…'`
once per item it takes; after it, `stops-record --finish --key K --home H` once per item. An item nothing placed is
closed `stops-record --act left --refused '<the run's stop line, or why it left>'`. All three are the pass's third
command, so its commands stay nine.

**d2. Keys and homes.** An `owed[]` row keeps its rerouted line's key, home and source. An `unbuilt[]` wait gains a key,
`_pass_mark_key("task-wait", "<row>\n<on>")` (`wait_key`, beside `broken_key`), its home the row's note and its source
`task-wait`.

**d3. No listed stop.** Neither item is a stop, so `--begin --act scheduled` finds it in `owed[]` or `unbuilt[]`
(`_stops_begin_scheduled`) and `_stops_act` and `_stops_refuse` are not bent. `left --refused` goes through `_stops_act`
unchanged, by the open `began`.

**d4. One run per item, in code.** `stops` prints `tried` on each `owed[]` and `unbuilt[]` row: the ts of the newest
`scheduled` line, or `began` of one, for its key and home, written after the line that made the item. That line is an owed
row's own rerouted line, and for a wait the newest `waits` or `tasked` line of the row that names what it waits on, whose
ts is the wait's `named`. `--begin` refuses an item already tried, a wait no pass named (a dependency he or a schedule run
declared), a wait whose `why` is not `open`, and an item that reads `no project`. The ledger knows no pass by name, so "S6
takes only what this pass wrote" stays the pass's own rule.

**d5. Done.** The act is done once at least one of its tasks was placed (`_stops_placed`): its own note names a live
rollout, or it has landed and names a rollout note that is closed, in the root or Archive. The second is a run cut after
it wrote its note: an unattended one-task rollout can land and be filed before the next pass reads the cut (d8).
`--begin` takes only tasks open in no live rollout, so a `rollout:` link it finds on one is stale: the pair keeps it as
`wasIn`, and it never counts as placed. Asking for all of the tasks would leave a partly placed closure with no line
although a note was written. The line's `placed` holds {rollout, tasks} per note, required on a `scheduled` line and
refused on any other. A task the run did not place is named in `did` and stays in `owed[]`, tried.

**d6. The words.** `did` names the note first, so a cut never loses it, then the task that waits, then what was not
placed. `undo` is one `none:` sentence, since no verb takes a start stamp off: take the stamp off before the note starts,
pause it once it runs, or repair the rollout to take only these tasks out or to reach a chain, which is never paused.

**d7. A `scheduled` line is never owed.** It carries `thenTasks` and no `then`, which `owed[]` is read from.

**d8. A cut run.** Its `began` stays open, and `tried` lets no later `--begin` supersede it. An orient that placed the
task days later would then read as the pass's run at `--finish`. So an open `began` of `scheduled` counts in `due`
whether or not it stands, and the next pass's S2 closes it: `--finish` when a task was placed, its rollout live or
closed since (d5), else `left`.

**d9. The entry.** `--finish` writes `- <stamp> scheduled (<source> <key>): placed in [[R]]: <why>` on the home note, as
every two-process act does, so S0's "each recording command writes the stop's entry and its pair" has no exception.

**d10. The project.** The line's `project` is the item's: the home's for an owed row, the awaited task's for a wait. So
it shows on the orient of the project whose rollout note was written.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. A cut run costs at most one more daily pass (d8). An orient that places the same task in the day between the cut and
   that pass is still credited to the pass.
2. S6's own `left` lines count in the orient's "how many stops the Stops pass left to him": each is work that orient
   then sees.
3. A run's item is one line, not one per task: he reads what he had stopped, and where it went.
4. S7's last line counts S6's lines in its runs and its not-scheduled items, never in `cleared` or `left`.

## p72-11: a parallel rollout that only waits is listed again

Date: 2026-12-24. Task: [[thread-skill-p72-11-a-parallel-rollout-that-only-waits-is-listed-again]].

A chain that only waits is listed again once its wait lands (§ Decision d1). A parallel rollout that halted `nothing can
start: 0 set aside` was not: nothing read its halt again (§ p72-5, Decided for you 6).

**Decision.** `unfinished-rollout.py waiting`'s `leads` holds a second kind of row: a halted parallel rollout, stamped to
start, with a task a fresh lead can start now.

**d1. The rule** (`halted_startable`). A root parallel note is listed when it is not done, dropped or superseded; it
carries `start: unattended` and a Project root; it has no `paused:`, `pause_requested` or `hold_until`; its Run record's
last open stop is a `halt` whose reason starts `nothing can start`, the reading `parallel_hold` takes; and one of its
queued tasks has every dependency landed, no future `scheduled:` and no `hold_until`. A RACE, UNVERIFIED, lane, git-env
or sign-off halt waits on a decision, so it is never listed. A Lead hand-over always carries a pause stamp, so no note is
both kinds of row. A `lead-entry` after the halt drops the row. An unreadable record lists nothing, with a WARN.

**d2. The row** is a hand-over's six keys, its title `Halted rollout: <slug>` and its `since` the halt line's ts, and one
more, `kind: "halt"`, so the Stage never has to infer a halt from a missing `paused:`. A hand-over row is unchanged.

**d3. It lists nothing in production yet.** No writer leaves the stamp on a rollout that has run: `next` clears `start:
unattended` on its first call, and `stamp-start` refuses a rollout that has run. So a row appears only for a note stamped
again after its halt. The writer is left out on purpose. The Stage passes over a row whose note reads as no hand-over, so
a stamp would start nothing by that route, and its ordinary Start when ready route could start the rollout too early: it
reads neither the Run record nor a dependency, and `wait-on` removes the `owner:` that would tell it the rollout has run.

**d4. The two refusals stay.** `wait_on_parallel`'s and the parallel defer's in `_stops_refuse` (§ p72-5 d5) keep such a
rollout in his sight until something starts it. Two follow-ups finish the job, in this order:

1. [[chorus-followup-the-stage-opens-a-halted-rollouts-lead]]: the Stage opens a `kind: halt` row, its identity the
   halt's `since`, and its Start when ready route never starts a stamped rollout with an open halt.
2. [[thread-skill-followup-a-parallel-wait-is-taken-once-the-stage-opens-its-rollout]]: a writer stamps the rollout at
   its stuck halt, and both refusals come off for a rollout so stamped.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. The refusals stay until the Stage opens the row (d4): lifting them now would leave a rollout waiting with nothing
   starting it.
2. The row's prompt is the plain `/thread:execute [[<slug>]]`. The Run record does not say whether the halted run was
   `--gated`, and a plain start of a gated run could merge without his go-ahead, so follow-up 2's writer must log it
   before any such row is opened.
3. A task held on a PR (`hold_until`) or a later date never lists its rollout, although `_parallel_kept` counts such a
   task as able to run: a fresh lead could not start it.

## p72-12: an orient defers a parallel stop with its closure

Date: 2026-12-24. Task: [[thread-skill-p72-12-orient-defers-a-parallel-stop-with-its-closure]].

Orient § 3.7 landed a parallel stop's Defer as the plain `defer`, which left each task's `## Queue` row, `## File-sets`
line, PR and task tree standing (§ p72-5, Decided for you 7).

**Decision.** It lands as `defer --closure`, the Stops pass's own parallel defer (§ p72-5 d1), on a rollout whose engine
takes it.

**d1. The card says which form.** `stop-cards` prints `stop.closure` on a parallel set-aside's or gate's card: true when
the rollout's `engine_snapshot:` carries `PARALLEL_DEFER_PROBE` (`legacy_engine`, the reading `_stops_refuse` takes; an
unstamped note is current, an unreadable snapshot is not), else false. No other card carries the key. The script reads
the probe, never the session, since orient lands a card as printed.

**d2. The land and its exits.** True lands `defer --closure --tasks <t>[,<each stop.dependants[].slug>] --rollout
<note>` from the rollout's own root; false or absent keeps the plain form. Exit 3 (a running member) and exit 1 (a merged
PR, a dependant not named) write nothing, so the stop stands and the report names why. A line that says `a re-run
finishes` (exit 1 once the trees and PRs are being retired) is run once more, and a second failure is reported as one
that may have closed the PR and removed the tree. No exit falls back to the plain defer. Before the Board or the first
call, orient names each such card and says that its Defer closes the PR.

**d3. The skip.** A card whose recommended option is a defer that lands with its closure holds on a skip: closing a PR
and deleting its branch is not undone by taking the task back (§ p72-5, Decided for you 2). A plain defer still lands on
a skip.

**Decided for you** (calls made for Lachy, ADR 0054; he can overturn any):

1. The skip holds (d3): a card he never touched closes no PR. The cost is that such a card waits for his pick.
2. The closed PR's comment no longer names the Stops pass, since his own answer now closes PRs the same way.
3. Chorus's needs-you board lands the same cards and keeps its plain defer until
   [[chorus-followup-the-needs-you-board-defers-a-parallel-stop-with-its-closure]] moves it. So the card's option text,
   which that board shares, does not say the PR closes; orient's own message does.
