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
  to place.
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
  p71-4's Stops pass is what schedules such a wait.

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
before any write). A status git cannot read, or uncommitted paths in a top with no pair, is the `cell` sentinel. With no window the carry rule holds: nobody worked the row, so what it held, it holds (a row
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
deferring its row: a deferred row is outside the count on every engine.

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
2. kind `spend`, or a gate `gated_inputs.py`'s `cannot_undo` reads a class for (d2): `his`, by his ruling of 9 Dec
   2026 (a gate whose act a rollback cannot undo). The `irreversible` label decides nothing (the task's Decided for
   you).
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
here. On the Waiting list a row held by such a chain reads `held_on: system`.

**Readers.** chorus-p137-1 is the first reader of `owner`, `his`, `clearing`, `since`, `why` and `proposal`; Chorus's
`machinery.parse_needs` and the needs-you board keep reading the first eight keys, `count` and `warns`, and
`unattended.parse_waiting` passes the two new keys. p67-2 wires its hands-on row into rule 1. `leg.py`'s own `needsYou`
strings (its status and close) are plain strings Chorus never parses, and stay out of scope.

p71-2 to p71-5 add their sections here.
