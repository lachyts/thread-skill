# Reshuffle — orient's reshape step

Orient § 5 runs this by default after the audit (ADR 0036 d5; at once for a scoped target). It takes the
target's open work, sorts it, grills what is unclear, and writes the result at one gate. It carries
the machinery of the retired `split` and `gather` verbs (ADR 0027): roadmap forming and renames,
decomposition and task writing.

**Plugin root.** This file is read as a file, never rendered: run its commands by
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

**Write surface.** `~/repos/obsidian/Work/Tasks/`, `~/repos/obsidian/Work/Phases/`, the target
project note, a swept project note's `## Priorities` card when a Note of his corrects it
(R3, orient § 3.5) and, for pull-ins, the source project's phase and task notes (the moved notes
themselves, pointer lines, and retiring a phase the move emptied). When R3 grills **with
docs**, the interview also writes `CONTEXT.md` + `docs/adr/` in the **resolved project repo**
(never committed here: orient § 6 holds scheduling until they land). Nothing else outside the
vault: out-of-vault backlinks are reported, not rewritten (R5.3). Never git/gh. Never stamps
`rollout:` or `scope:`: orient § 6 hands parallel-shaped phases to schedule, and § 7 serial-shaped
ones under Autonomous or Mixed; schedule owns them. After the gate, a declared check's own
`--advance` moves its record (§ Declared check): the check writes it and owns how it lands, so
orient still runs no git. R3 (c) reads the repo's test-credential class, its metered keys and the read keys
(p72-3) through `rollout-settings.py --repo`, which writes nothing (its one git call is a read-only `git remote get-url origin` inside the
script). The sweep R3 (c) runs reads `[defaults] test_logins` from the same file through
`rollout-settings.py`'s resolve(repo=None), in process, only when a `credential:` gate line naming a
Login needs it: read-only, with no git. A ruled declaration (R3 (c)) is the one write outside the
vault that is not the grill's docs: `rollout-settings.py declare` writes one line of
`~/.config/thread/rollouts.toml` and one line of `rollouts.declarations.jsonl` beside it (a `read_keys`
line too, p72-3). Its git
calls are read-only: with `--repo`, `git remote get-url origin`; and on every write its reader check
(`inert-paths.py`'s `reader_check()`, through `engine-snapshot.py`'s `engine_root()`, `git_primary()`
and `snapshot_problem()`) runs `git rev-parse` (`--local-env-vars`, `--show-toplevel`,
`--path-format=absolute --git-common-dir`, `--verify -q HEAD`), `git symbolic-ref -q HEAD` and
`git status --porcelain --untracked-files=no` in the plugin root, its Primary checkout and each live
rollout's snapshot. Idea notes are never in it: the idea-pass helper alone writes a garden (orient § 1.5 and orient
§ 6), and R5.2 writes only a task's `ideas:` link to one.

**Under `--backlog`.** The write surface adds the record note, the trigger file and `wait` lines, each through
`backlog-orient.py`, and the start stamp through `stamp-start --backlog` (`skills/orient/backlog.md` § B5, § B8).

## Scoped targets

A single-note target resolves its project like this, and the gate confirms it:

- A note with `projects:` → that project. A phase note (`tags: [phase]`, or a legacy task-tagged
  note named `<project>-p<N>-…` or reading "Phase N of [[Project]]") → its **parent** project,
  and every task inherits phase N, never a nested counter.
- A note with no `projects:` is its own project: its title is the slug and it becomes the project
  note (gains `project` in `tags:` and R5.6's surfacing).
- A plan file or inline prose has no vault node: match it to an existing project where one fits,
  else derive the slug from its title.

## Declared check

A project may declare a check on its note, `orient_check: <command>` (CONTEXT.md **Declared
check**, ADR 0036 d6). Orient § 2 runs it from the note's first `repos:` entry, for a project
target only, and carries its entries here. The command meets this contract:

- **A plain run changes nothing.** It prints the entries newer than its own record and exits 0;
  with nothing newer it prints nothing, or one line saying so. Its output must be the same bytes
  for the same readings (no clock times or run ids), because the advance compares them. A non-zero
  exit, a timeout or a start failure is one audit line, never a blocker, and its output is not
  read as entries.
- **`<command> --advance` moves the record** to what it read. The check owns its record and how it
  lands: orient runs no git, and reports the record as the check's to land.
- **One simple command** whose last word takes more arguments: no `;`, `&`, `|`, `(`, `)`, `<` or
  `>`, no `#` comment, no line break, no quote that does not start a word, and no backslash,
  backtick or `$` other than `$NAME` or `${NAME}` (so no `$(…)`), quoted or not. Quoted arguments
  and `$HOME` or `${HOME}` are fine. Anything else is refused, unrun, as one audit line.

**Hold by default.** The record moves only when every entry got a disposition at R4. An entry the
grill did not reach, a gate he holds, Steer only, Look only and a dry run all hold. Nothing newer
means no footer and no advance.

**The advance is bound to what he saw.** `advance` re-runs the plain command and moves the record
only when its output is byte-identical to the run he reviewed (the same `digest`); otherwise the
record is held with one line, and the next orient lists the entries again. An entry an open task
already covers (an earlier orient wrote it and its advance held) is proposed as **seen**, never as
a second task.

## R1. The item set

Classify from orient § 2's frontmatter sweep; don't walk the folders again. The target project(s)
are the notes whose `projects:` contains the wikilink and, for phase notes, filenames
`<slug>-p<N>-…` (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/vault-grammar.md` § Phase and task
filenames): anchored on `-p<N>-` like `reconcile-project.py`, so a sibling project `<slug>-plugin`
never matches. Skip notes tagged `rollout` and the landed statuses (vault grammar § Statuses).
Give every item its **reach tier** (CONTEXT.md **Reach tiers**):

- **In flight — frozen.** The vault grammar's definition (`vault-grammar.md` § In flight). Shown
  for context. Its scope, phase and body never change. New work may still join its phase.
- **Possibly landed — frozen too.** Anything on the reconcile step's AMBIGUOUS list (orient § 2),
  and anything orient § 4's bound apply reported as `New since review` or `Reviewed, not applied`:
  it may already have merged (the § 2 sweep predates the apply, so it can still read as open), so
  it is listed for Lachy and never moved, restamped, dropped or scheduled.
- **Thread captures — frozen too.** A `thread`-tagged task (stash/defer's capture) belongs to its
  thread and is picked up by `open`; the reshuffle shows it for context and never unbundles,
  drops, renames or re-homes it.
- **Decision tasks — frozen too.** A `decisions`-tagged task (the weekly Reflection's decision task,
  ADR 0037 d5) is Lachy's, decided at Chorus's Thursday Reflection Routine through `/thread:reflect --decide`: the
  reshuffle shows it for context and never moves, drops, renames, re-homes, grills or schedules it.
- **Unstarted — movable.** A phased task (`phase:` set) that is not in flight, and phase notes with
  no in-flight member. May be re-phased, merged, unbundled, dropped, or the phase retired.
- **Loose — open.** `tags:` contains `task` but not `thread` or `decisions`, no `phase:`, not in
  flight. Anything goes, including a re-home to another project.
- **A task he filed — open.** An open task whose `filed_by` reads `lachy` (p83-1; Chorus ADR 0129, rulings 27 to 30), not
  in flight and in none of the frozen tiers, is an item even when it is clear and phased, as a stop ruling is: he asked
  for it himself, so nothing starts it until he agrees to its place at R4. It takes the dispositions of the tier it
  would otherwise be in, plus `keeps its place` when R2 has nothing else to propose. Under `--backlog` it is frozen
  (`skills/orient/backlog.md` § B2).
- **Ideas to build — open, never dropped.** Each `Build it now` pick on orient § 3.6's Board is one item, carrying only
  its `live:` line (path and gist, ADR 0087). It is open like loose work, a re-home included, with two limits: R2 never
  proposes it for a **Drop**, since he picked it to build, and R5.2 writes it unless he drops its row at R4 or R2 finds
  a task already covering it, as a loose task when nothing else places it. It has no note until then. Nothing here
  reads the idea note.
- **His stop rulings — open.** Each orient § 3.7 card that landed `reshuffle`, and each `taken` ruling from the
  needs-you board (§ 3.7's `ruled[]`) that did, makes its task an item carrying his ruling (the option he picked, and
  his words), even a task taken out three times, whose freeze his ruling lifts (p71-5, ADR 0090 § p71-5). R2 proposes
  nothing against it: his ruling is its disposition.
  - `Run it again`: R5.2 removes `taken_out_next`, its body unchanged.
  - `Rewrite it`: R2's *A task taken out twice*, rewritten from the take-outs' evidence.
  - `Park it`: R5.4 parks it.
  - `Drop it`: R5.4 drops it, his words (else the card's proposal) its one-line reason.
  - `As proposed`, `In my words` or any other pick: **unclear**, and R3 takes up only what his words leave open.

The target project note itself is an item too when its body holds a plan with no
`## Build sequence` yet (a design section never decomposed): it is unclear by definition, R2
decomposes it and R5.5 slims it, as for a scoped design note.

Add the **related projects** orient § 2 found: their unstarted and loose items that overlap the
target are candidates to **pull in**. Their in-flight items stay where they are.

**Scoped target**: the item set is that source alone, plus any tasks already written from it. The
project's roadmap is read only for numbering.

**Under `--backlog`.** The item set is `backlog-orient.py sweep`'s rows, a held park among the frozen
(`skills/orient/backlog.md` § B2).

**Numbering**, from one listing of `Work/Phases/` (Archive included) and the task filenames:
`N_max` is the highest phase number; per phase, `M` is the highest ordinal among
`<slug>-p<N>-<M>-*` filenames (archived included) and the struck-through entries R5.2 leaves in a
phase's `## Build sequence` when a task moves out, so an ordinal is never reused. New phases
number from `N_max + 1` (P1 when the project has none); a fractional `N_max` rounds up to the
next whole phase, which is the first new one (`p3.5` → P4). Fractional naming otherwise follows
`add-phase.md` § Step 3. Existing phase numbers are **never** changed: a phase's number is in its notes'
filenames, and every link names them.

## R2. Sort and propose

Sort every non-frozen item as **clear** (its body already says what to do: goal, scope, how to
verify) or **unclear** (brain dumps, one-liners, anything whose intent needs Lachy). Then propose a
disposition for each and render the proposal:

- **A task taken out twice** (`taken_out_next: rewrite`, ADR 0070 d6) is **unclear** whatever its body says: two
  rollouts could not converge on it as written. R3 rewrites it from both take-outs' evidence, read from the rollouts
  its `taken_out_of` names (each one's `## Notes` `take-out: [[<task>]]` line, its stage and diagnosis, and the closed
  PR that line links), never from its brief: it is split, narrowed or restated, as the evidence shows. The rewrite is
  the reshuffle's own (Owner *technical*), shown as Decided for you; R3 asks Lachy only what the evidence leaves to
  his intent. R5.2 removes `taken_out_next` in the save that writes the rewrite, so the task joins one more rollout;
  a split's pieces each carry the old task's count and a link back to it (R5.2), so a piece that fails once more
  reaches him, and the old task is dropped with a line naming them. A task taken out three times (`taken_out_next:
  you`) is frozen context, unless orient § 3.7's ruling on it lifts that (R1): his needs-you list holds it, and only
  his ruling removes the marker.
- **A task left out for two checkouts** (its latest `## Left out at schedule` entry holds `one task per checkout at the
  next reshuffle`, serial-chains.py's two-checkout line, p67-1) is cut here by **One checkout per task** (below). Its
  line names what names each checkout, so a checkout it only reads moves under a **Read...** item instead of becoming a
  piece. The old task is dropped with a line naming its pieces, and each dependant's `depends-on:` names the piece it
  needs.
- **An idea to build** (R1): an idea item is **unclear** whatever its gist says (as a task taken out twice is), since
  a gist is not a body. R3 specs it from his answers and its gist, never from the idea note, which the task's builder
  reads (R5.2). A task whose `## Notes` hold R5.2's line `- unspecced: written from an idea's gist` is **unclear** too,
  whatever its body says, at every later reshuffle: R5.2 wrote it from an idea item the grill never specced, and
  removes the line in the save that writes its grilled body.
- **A task that opens with a probe-first gate** (p68-1, ADR 0047's 2026-12-16 amendment: its note runs a measurement
  or spike before its build, and the result can change what a fork of his means; schedule's Pre-flight sends it here
  with the reason `probe first: its fork is asked after the probe`) is cut in two, shown in R4's table as an unbundle.
  The **probe** is a new task with no fork of his, whose **Verify:** line writes
  `- <UTC ISO> probe result: <what it found>` under its own `## Notes` before it lands. The **build** is the old note,
  kept so its dependants keep their links: it gains `depends-on:` the probe and the `## Notes` line
  `- <UTC ISO> probe first: [[<probe>]]; its fork, after it lands: <fork>`, and its body's words stay, since the
  scripts read that line, never the prose. A task whose `## Notes` already carry a `probe first:` line is cut, and
  R2 never cuts it again, whatever its body's gate prose says, unless its `probeLine` is `lost`. A build whose
  probe left no result to read (estate-rank's `probeLine` is `lost`) is **unclear**: R3 reads what the probe left,
  then either cuts a fresh probe (its line replacing the old one) or grills the fork with what was found.
- **A task whose brief hands him a pick nobody has made** (p79-2, ADR 0047's 2026-12-28 amendment: its note says the
  wording, the layout or the options come to him; schedule's Pre-flight sends it here with the reason `its brief hands
  you a pick not yet made: <clause>`) is **unclear**, however clear the rest of its body: R3 draws the choices and asks
  the pick. When only the build can draw them (a look, or a state that does not exist yet), it is cut in two as the item
  above cuts one, its probe the task that draws the choices and its fork the pick.

```
proposed phase | members | rationale (1 line) | proposed order
```

plus lists for everything that is not a plain phase membership:

- **Unbundle** — a brain dump holding several ideas → one task per idea.
- **Move** — an unstarted task to another phase; **merge** — two items that are one change.
- **Drop** — an unstarted or loose item no longer worth doing; **retire** — an unstarted phase
  emptied by moves or drops.
- **Re-home** — a loose item that belongs to another project; **pull in** — a related project's
  unstarted or loose item that belongs here.
- **Misfits** — items that stay loose. Loose is a valid end state; not everything must be phased.
- **Frozen context** — the frozen items, read-only, so the proposal can be read against them.
- **Declared check** — each entry: a new task, a member of an existing phase or task, or **seen**
  (nothing to do).
- **Ideas to build** — each idea item (R1) gets any disposition loose work can take but **Drop**: a phase membership, a
  **merge** into an open task that already covers it, an unbundle, a re-home or a misfit. Or it is **covered**: an item
  a task the reshuffle never touches already covers (a frozen one, in flight or possibly landed, or a landed one,
  `done` or `merged`, from orient § 2's sweep) is listed under Frozen context as `covered by [[<task>]]`: no task is
  written and that task is never touched, but R5's Report names the pair, so orient § 6's record links the idea to it
  and it is never offered again. And a misfit idea item is still written, as a loose task (R5.2): it has no note to
  stay loose in.

A task may join an **existing** phase (in-flight ones included) when it clearly belongs there.
This is **a proposal, never a decision**: every row is an input to R3's interview or R4's gate.

**Decomposing a plan** (scoped targets, undecomposed project notes and large unbundles). A task is
**one independently shippable, separately verifiable unit** (about one PR, one coherent change),
not a step. A distinct artifact is one task; "and then" or "depends on the above" is a dependency
or a phase boundary, not necessarily a new task; a change spanning many files as one coherent edit
is still one task, and two tasks editing the same file as one change are one task. For each task
capture a one-line scope, the repo/cwd, the process (Spec Kit or freeform) and the runnable prompt.
Record `touches:` only from file paths the source actually names, never a guess; when files aren't
inferable, omit it and let schedule resolve it. Record dependencies ("needs X", "after X lands") as
`[[task]]` links. Phases: if the source **states phases**, honour them; otherwise infer them as
dependency layers numbered from `N_max + 1` (tasks that depend on nothing form the first new
phase, tasks depending only on those the next, and so on).

**One checkout per task** (ADR 0074 d3). Every task R2 drafts commits in one checkout, the one it
launches from, and so does every task R3 rewrites, splits or specs (a task taken out twice, an
unclear item's body). A Leg's review cannot leave its Session's cwd, so
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/serial-chains.py plan` refuses a row whose `repo:`
surfaces name a checkout other than its launch folder's (its header's Launch rule). Name each
task's one checkout as its repo/cwd. Cut a unit that would commit in two checkouts into one task
per checkout, the later one `depends-on:` the earlier, before R4's table is rendered: the roadmap
he approves is then the one schedule takes. The vault is not a checkout: a task's own notes never
count as a second one. For a checkout a task only reads, name it in a **Read...** item of its
`## Launch`, which the planner skips. It is never a `touches:` entry and never a path in another
`## Launch` item. A `touches:` entry, or a `## Launch` path below that checkout's toplevel, is a
predicted write, refused like a commit. A where-label value (**Repo:**, **Launch:**) or a span that
is a checkout's toplevel names the checkout the task works and predicts nothing there; a task
naming two checkouts (its labels, spans and predictions together) is left out at schedule with its
line, and an alias-less task opens from the one checkout it names (the header's Two checkouts and
Launch rules; p67-1). A task's `launch:` alias must open in its checkout (its
folder in `launch-folders.json`). A task in a repo with no alias in `launch-folders.json`
(`~/.agents` has none) is written alias-less: no `launch:` (or `launch: claude` when its first
project note carries a `launch:`, since the planner reads the task's `launch:` before the
project's and reads `claude` as none), and a `## Launch` whose **Launch:** item reads
`` `claude` from `<checkout>` ``, with the resume prompt's Launch line saying the same. Where R2
cannot tell which checkout a task will write (a spec not yet written decides its files), the task
names the checkout it launches from and says so in its body: it commits only there, and a change it
finds it needs in another checkout is filed as its own task and linked, never made from its session.

**Under `--backlog`.** No **Drop**: park, reopen, **obsolete** and re-home, as defined in
`skills/orient/backlog.md` § B3. Obsolete is a task's own `status: dropped` once it stops being true, never the phase **retire** above, which
applies unchanged.

## R3. Grill the unclear

An interview of Lachy's questions only (Owner *yours*, `_shared/asking.md` § 5), in rounds: every question that waits
on no answer goes out together, the one that could moot the rest first, each in the Framing, recommendation first;
a round larger than one question-tool ask holds goes whole on one Board on the Chorus Stage, or its
asks go back to back off it, and each round's answers decide what is askable next. For (b), an item's goal and intent are his; its runnable prompt, verify line and
mechanics are written by the reshuffle and shown as Decided for you. An open fork stays his whatever its kind.
Resolving:

- **(a) roadmap meaning** — what a phase means and what matters most are his. Its ordering, its
  membership by the files the items touch and its naming are decided by the reshuffle and shown as
  Decided for you; moves, drops, unbundles, re-homes and pull-ins are proposed in R4's table, where
  he can overturn any. The reshuffle never invents a phase silently or force-phases a misfit.
- **(b) per-item speccing** — every unclear item gets its decisions grilled into a real body (goal,
  runnable prompt, verify line, the shape `add-task.md` prescribes). An unbundled task quotes its
  slice of the brain dump verbatim as **His words**. A build cut from a probe-first gate (R2) is not grilled while
  its probe is an open task; once the probe has landed its fork is grilled, opening with
  `The probe ([[<probe>]]) found: <result>.` from the probe's `probe result:` line. For a pick the brief hands him
  (R2), the reshuffle draws the choices first and puts them on its Board: two to four real ones, never a description of
  one, each with an image of it in its place when the pick is a look.
- **(c) gates ahead** (ADR 0034) — a task the gated-input sweep flags (a hit of schedule § 3.6's
  `gated_inputs.py sweep` that its dismissal rule keeps, every kind read by its name and by the thing itself, p51-3),
  clear item or not:
  a spend smell is recorded, never grilled (Chorus ADR 0108 d4), so R5.2 writes its recorded
  Planner line, schedule stamps it, and the standing approval (`spend_approval_usd`, e.g. 200 USD a
  gate and a month, or off at the built-in 0) signs its gate mid-run; a limit Lachy names
  unprompted is recorded too. A credential hit whose context names only test-mode or staging use of
  keys the repo's declared class holds is recorded, never grilled (ADR 0063): R5.2 writes the
  test-credential Planner line, and the standing approval signs its gate at the stop when its keys
  are in the class's file. The class is read once from `python3
  ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/rollout-settings.py --repo <the resolved repo>`'s
  `test_credentials`. A hit inside the recorded test-credential Planner line is dismissed and listed
  as `swept, dismissed: [[task]] <word> (the recorded test-credential Planner line)`. A task that
  already holds that line is recorded, never asked. A non-zero exit, or no class, keeps the ask, and
  so does a hit naming live or production use, a key the class does not hold, or no mode. A
  credential hit the sweep reads as a declared test Login (its `login.names` set) is recorded, never
  grilled (p37-4): R5.2 writes the test-Login Planner line, and the standing approval signs its gate
  at the stop, on a Leg too. A hit inside the recorded test-Login Planner line is dismissed and
  listed as `swept, dismissed: [[task]] <word> (the recorded test-Login Planner line)`. A task that
  already holds the test-Login Planner line is recorded, never asked. A hit with no `login`, or with
  `login.names` null, keeps the ask. A `gated_inputs: test_logins:` stderr line (exit 1) means the
  declared test Logins could not be read: those hits carry no `login` and keep the ask; every note
  still printed. A credential hit whose context names only keys the repo declares as metered keys,
  or their declared services, is recorded, never grilled (p56-6, ADR 0063's 2026-11-26
  amendment), read from the same call's `metered_keys`: R5.2 writes the metered-key Planner line,
  and the spend Planner line when the note holds none, and the standing approval signs its gate at
  the stop with the spend gate that names its service. A hit inside the recorded metered-key
  Planner line is dismissed and listed as `swept, dismissed: [[task]] <word> (the recorded
  metered-key Planner line)`. A task that already holds the metered-key Planner line is recorded,
  never asked. A non-zero exit, no metered keys, a hit naming live or production use, or a key or
  service the metered keys do not declare keeps the ask. A credential hit whose context names only a
  read (read, query, list, count or fetch) made with one key the read keys declare, with its
  declared service, and no other act, is recorded, never grilled (p72-3, ADR 0063's 2026-12-20
  amendment), read from the same call's `read_keys`: R5.2 writes the read-key Planner line, and the
  standing approval signs its gate at the stop when the key is in its declared file, each signing a
  Cleared for you line. A hit inside the recorded read-key Planner line is dismissed and listed as
  `swept, dismissed: [[task]] <word> (the recorded read-key Planner line)`. A task that already
  holds the read-key Planner line is recorded, never asked. A non-zero exit, no read keys, a hit
  naming a second act, a spend, two keys, or a key or service the read keys do not declare keeps the
  ask. Any other credential, or an irreversible gate, still gets § 3.6's ask-ahead
  question in the grill: a sign-off now or none. Asked or recorded here, it is not asked again at
  schedule. This holds for a credential the note declares because R5.2 leaves its line in the form
  schedule's `preflight` reads (p79-1), and a declared line its class reader refuses is asked at
  schedule § 1.5. When the note's words do not say which declared key they mean, ask it here, never
  record it.
  A ruled declaration is written, never handed back (ADR 0063's 2026-11-24 amendment):
  when his answer in the grill rules on the declaration itself, in words that name it ("the dummy
  Login is a test Login"), run `rollout-settings.py declare` with those words quoted exactly and
  today's date, as schedule § 3.6's paragraph of that name says, name the `declared` line it prints
  in R5's **Report**, then run the sweep again for that task and handle the hit as it now reads. A
  sign-off of one gate rules on nothing, and a non-zero exit prints its line and keeps the ask.
  A gate only the Readiness grade names is not R3's to find, since the reshuffle grades nothing:
  schedule's Pre-flight puts it (schedule § 1.5), and under `--backlog` the run puts it last
  (`skills/orient/backlog.md` § B9).

Clear items are not grilled; they go straight to the gate. Grill cluster by cluster, highest value
first (the cluster holding orient's recommendation leads). **Lachy can stop at any point**: what is
resolved goes to the gate; everything unresolved stays loose, untouched, for the next reshuffle, save an idea item he
did not reach, which R5.2 writes as a loose task from its gist and R4's ideas footer shows.

**Run the interview through the user's grill skills, invoked by name, never copied**, so their
edits propagate. Resolve the project's repo from the project note's `repos:` frontmatter (expand
`~`), then:

- **Repo root has `CONTEXT.md` (or `CONTEXT-MAP.md`)** → invoke **`grill-with-docs`** (Skill tool),
  with doc writes directed at **that repo**, not the session CWD.
- **Repo resolves but has no `CONTEXT.md`** → `grill-with-docs` too, which starts one lazily at the
  first term the grill fixes; shown as Decided for you (technical: the repo is code, so its terms are
  worth keeping).
- **No resolvable repo** (vault-only project) → **`grill-me`**.
- Several `repos:` entries: prefer the one with `CONTEXT.md`; with none or several, the repo the
  items' files live in, else the first `repos:` entry, shown as Decided for you.
- **Neither skill installed** (this plugin is public; those skills are personal) → run the same
  interview shape inline, by `_shared/asking.md` § 5.

**Invoke it with these `args`**, the only way the gate reaches the skill, `<plugin root>` the root this file was read
from and `<project note>` the absolute path of the project note whose `## Priorities` card (orient § 3.5) the grill
reads: a project target's own note; a scoped target's resolved project note (§ Scoped targets); and for an area
target, the note of the project whose cluster is being grilled, one per grill invocation. A note with no card, or a
scoped target with no project note yet, passes `none`, and the grill reads the estate brief alone. Keep every Decided
for you line the grill shows: R4's footer counts them, R5.2 writes them into their tasks, and the report lists them. A
Note of his in the grill that corrects the card is written back into it at once, the same day (orient § 3.5): it is
the one write the reshuffle makes before R4's gate, and it stands if he stops the grill or declines the gate.

> Ask Lachy only the questions he owns: intent, how important, how robust, who it is for, how it feels, and a
> credential or irreversible sign-off R3 (c) names (Owner yours). Ask them in rounds: every question that waits on no
> answer goes out together, the one that could moot the rest first, and a round larger than one question-tool ask
> holds goes whole on one Board on the Chorus Stage, or its asks go back to back off it. Put each in plain words, tied
> to the goal, with what each option gains and costs and your pick against his priorities, recommended answer first.
> Read the `## Priorities` card in <project note> first, when it has one: a call it answers is
> priorities, and a detail it says he steers is his. Walk every technical branch yourself from the repo's code, ADRs
> and CONTEXT.md, and never ask it: show it in the grill as
> `Decided for you: <the fork> → <the call> (technical|priorities: <one reason>)`, which he can overturn there. An
> ADR you write ends with its Decided for him (overturnable) list. Finish with every Decided for you line, his
> overturns applied, under one `Decided for you` heading. The rule in full: § 5 of
> <plugin root>/skills/_shared/asking.md.

**Under `--backlog`.** The grill runs after the start, in `skills/orient/backlog.md` § B9, cluster by cluster, each
question holding back only its own tasks.

## R4. The gate

Print the final disposition table and get a y/n (or adjustments) **before writing any file**, a Note's correction of a
Priorities card that R3 already wrote back aside (orient § 3.5). **Owner *yours***
(`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1): the table is the roadmap (ADR 0036), so it is asked in the
Framing, with the phases' goal and what each disposition gains and costs:

```
phases to create (pN — name) | old filename → new filename | joins existing phase? | body respecced? | unbundled / moved / merged / dropped / re-homed / pulled in | misfits (stay loose)
```

A scoped target adds a **source-disposition footer**, e.g.
`source: focus-app-p3-capture-tasknotes → phase note (legacy task-tagged: retag [phase] + move to Work/Phases/)`.
Lachy may merge, split, rename, re-phase or drop rows; re-render until approved. Every row of the
re-rendered table still commits in one checkout (R2's **One checkout per task**): a merge of two
rows in different checkouts stays two rows, the later `depends-on:` the earlier, and the Framing says
why (a Leg's review cannot leave its Session's cwd); a split names each piece's one checkout. This
is where granularity is corrected cheaply: nothing exists yet.

The grill's Decided for you lines add a **decided-for-you footer**, at most 8 lines, the less sure first:
`decided for you: <n> (<fork> → <call>; …; the rest in each task note)`. He may overturn any of them here.

A declared check with entries (§ Declared check) adds a **declared-check footer**:
`declared check: <N> entries → <dispositions>; advance after the writes` when every entry has a
disposition, else `declared check: hold (<unresolved>)`. He may turn advance into hold.

Ideas he picked to build (R1) add an **ideas footer**, one entry per `Build it now` pick, joined by `; `, each one of:
`<idea stem> → <task slug> (pN)` (or `(loose)`); `<idea stem> → merged into [[<task>]]`;
`<idea stem> → covered by [[<task>]]`; `<idea stem> → not written: offered again (<why>)`. A table row from an idea
is marked `from idea <idea stem>`. A row he drops here is not written, gets no record and is offered again
(`not written: offered again`).

His stop rulings (R1) are rows like any other, each marked `ruled at your stop card: <his ruling>`
(`ruled at the needs-you board: <his ruling>` for a `taken` one). A gate he declines writes none of them, and the report
says so: the stop stays his, and the next default orient puts its card again.

A task he filed (R1) is a row too, whatever its disposition, marked `you filed this <captured date>` (no date when its
note has none), and every such row is always shown in the table, a `keeps its place` one included, never summarised or
rolled into a count. He may agree to it, change it, or say it waits. A declined gate, and a row he takes out or leaves
waiting, keep the marker, so nothing starts that task and the next orient shows it again.

**Under `--backlog`.** The table is never put to him: it goes into the record's Decided for you section
(`skills/orient/backlog.md` § B4).

## R5. Write

Note shape belongs to the writer specs; reference them, never duplicate the schema, all under
`~/repos/workspaces/_shared/knowledge/add-writers/`: `add-phase.md` (phase notes, including
dedupe and project-note surfacing), `add-project.md` (a new project note), and `add-task.md`
§ Step 4 (frontmatter, `## Notes` body, its *Phased task* bullet) plus, for a task with a launch
signal (a repo, named MCP servers, live branch state), `add-task.md` § Launch context (its
`## Launch` and `## Resume prompt` blocks).

1. **Phase notes** — `Work/Phases/<slug>-p<N>-<kebab-desc>.md`, numbered from `N_max + 1`; an
   existing phase gaining members is edited per `add-phase.md` § Step 2. A retired phase gets
   `status: dropped` and one line naming where its members went.
2. **Tasks**, each as `Work/Tasks/<slug>-p<N>-<M>-<kebab-desc>.md` (`M` = one past R1's highest
   ordinal for the phase) with `phase: N`:
   - **New tasks** (unbundles, decomposed plans) add only what the reshuffle knows on top of the
     spec: `work_depth:` (shallow / standard / deep) from size; `touches:` from R2, omitted when
     not inferable; `## Notes` opening `**Phase N · Task M** of [[<Project>]]`, then the process,
     the cwd (R2's one checkout; an alias-less task's launch written as R2's **One checkout per
     task** says), `Depends on [[...]]` links and the 1–2 line goal; the runnable prompt in the
     `## Resume prompt` block when the task qualifies for launch context, else as a fenced block
     under `## Notes`; and a closing `**Verify:**` line, and, when its deliverable is a report Lachy reads before a
     decision, a `**Read before deciding:** <the decision>` line just above it (p70-4: a Leg then fixes every confirmed
     review finding of it, ADR 0065's 2026-12-17 amendment). A task R3 respecced gets that line the same way.
   - **A task taken out twice** (R2), once rewritten: `taken_out_next:` is removed in the save that writes its new
     body (or, for a split, in the save that drops it), and `taken_out` and `taken_out_of` stay, so a third take-out
     still reaches Lachy. Each piece of a split is written with the old task's `taken_out` and `taken_out_of`, no
     `taken_out_next`, and `taken_out_from: "[[<old task>]]"`: a split never resets the count, so a piece's first
     take-out is the third, marks it `you`, and his needs-you row lists every diagnosis, the old task's take-outs
     included (reconcile-rollout.py _take_out_history reads the lines of every task `taken_out_from` names). The
     take-outs' evidence never enters the body (ADR 0033): the rewrite states the narrower work, not its history.
   - **A take-out he ruled `Run it again`** (R1, **His stop rulings**): `taken_out_next:` is removed, its body,
     `taken_out` and `taken_out_of` unchanged, so it joins the next rollout and a fourth take-out still reaches him.
   - **A probe-first cut** (R2, p68-1): the probe is written as a new task (above), its **Verify:** line writing its
     `probe result:` line, and the build keeps its note and slug, gaining `depends-on:` the probe and its
     `probe first:` line. A re-cut's fresh probe replaces that line in the same save. Once R3 grills the fork, the
     `probe first:` line is removed in the same save that writes the grilled ruling, so the build is graded as any
     other task from then on.
   - **A pick he made at R3** (p79-2): its answer is written as `- <question> → <answer>` under
     `## Decisions (<YYYY-MM-DD> grill)`, the question naming the pick by the brief's own noun ("Which wording…"): the
     ranker reads the pick as open until a question that names it is answered. In a cut made for a pick, the task that
     draws the choices gets `priority: high`, so its queue starts it first and the pick reaches him early; its
     `probe result:` line names the choices and where they are shown, and the build's `probe first:` line names the
     pick's noun in its fork.
   - **What ran** (ADR 0079 decision 5), on each task whose body R5.2 writes (a new, unbundled or decomposed task, or
     one R3 respecced), once its note exists: one `## Notes` line, `- <UTC ISO> orient ran on <model id> at <effort>`,
     this session's own model id as the harness names it and its effort (`$CLAUDE_EFFORT`; ` at <effort>` left off when
     it is unset), so a later measure of orient's work can read which model shaped the task. A task only phased, moved
     or renamed, its body unchanged apart from backlink rewrites (below), gets none: orient did not shape it. It records
     what ran and never sets it: which model a Session opens on is Chorus's (Chorus ADR 0119).
   - **The grill's Decided for you lines** (R3), on any task R5.2 writes, once its note exists, each through
     `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py record --task <slug> --owner <technical|priorities> --question <fork> --answer <call> --why <reason> --by orient`,
     which writes it under the task's `## Decided for you (<date>)`, never `## Decisions`. A refusal is reported,
     never written by hand.
   - **Phased or moved tasks** are renamed and stamped. The body gets the grilled spec when R3
     respecced it; a clear item's body is unchanged apart from backlink rewrites. A legacy `wave:` is
     removed, and a `rollout:` stamp left by a retired rollout (R1 found it not in flight) is
     cleared, so the task belongs to no rollout until schedule stamps it. A task moving out of a phase leaves its entry in that phase's
     `## Build sequence`, struck through with a pointer (`~~p3-2~~ moved to [[<new-slug>]]`), so
     its ordinal stays used.
   - **A task he filed and agreed to** (R1, p83-1): for each such row, `keeps its place` rows and those that stay loose
     included, once its other writes are made, run
     `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py place --task <slug> --by orient`,
     after any rename and with the new slug. It takes `filed_by` off and adds one `## Notes` line, so orient § 6 can
     route the task and every later pass treats it as any other. Never remove the key by hand. A row he left waiting
     gets none, and a task the gate drops or merges away needs none. A refusal is reported, and the task stays his.
   - **A task that fixes landed work** (any task R5.2 writes: new, unbundled, decomposed, phased, moved or respecced)
     carries `fixes: ["[[<landed task>]]"]`, naming the task that landed: the note whose PR merged, or a
     member schedule step 4.5 folded, accepted because it resolves through its `merged_into:`. R3 (b)
     confirms the slug when it is unclear. An existing `fixes:` survives the rename. The key's rule is
     `${CLAUDE_PLUGIN_ROOT}/skills/_shared/task-writer.md` § 4's: never a phase, a rollout or planned
     follow-on work.
   - **A task written from an idea** (a phase member, a merge's survivor, an unbundled piece, a re-homed item or a loose
     task) carries `ideas: ["[[<idea path less .md>|<idea stem>]]"]`, one entry per idea item it holds (a merge's
     survivor takes the union, as with `fixes:`), and its `## Notes` say to read each linked idea note before
     building. An item the grill specced gets the grilled body. An item the grill did not reach, or a misfit, is
     written as a loose task by the filename rule of `add-task.md` § Step 4, `Work/Tasks/<kebab-case-title>.md`, with no
     `phase:`. A task whose body is the gist (the grill did not spec it) carries the fixed `## Notes` line
     `- unspecced: written from an idea's gist`, which R2 sorts as **unclear** at every later reshuffle; R5.2 removes
     the line in the save that writes its grilled body. R5.2 writes it without reading the idea note. A covered idea
     item (R2) gets nothing here: no task is written for it.
   - **A Speed fix** (CONTEXT.md; ADR 0084 d4: work that makes the machine itself faster, measured, which
     goes first by itself) carries `speed_fix: "<citation>"`, citing its measured cause in one of the three
     evidence forms (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/vault-grammar.md` § Speed fix hold):
     - `docs/audits/<file>.md row <N>`: a suite audit's ranked change.
     - `docs/audits/<file>.md cause <words>` or `docs/audits/<file>.md#<anchor>`: a stall audit's cause.
     - `time-lost <id> [<class>]`: a Time-lost ledger line by its `id`.
     With no such evidence the task carries no mark (schedule refuses one without it). Its phase note may name
     the phase's release, `speed_fix_release: "[[<task>]]"`, any task of the phase, marked or not; otherwise the
     phase's last (highest-numbered) task releases the hold.
   - Don't set `rollout:` or `scope:`: schedule stamps them (`scope:` inferred from `touches:`).
   - **Records from R3 (c)** are written exactly as schedule step 7 does: for a spend smell, the
     `## Decisions (recorded <date>)` section holding the Planner line alone; for a limit Lachy
     named, `spend_approval_usd: <N>` (whole US dollars) when it is above the standing approval and,
     for any amount, the `## Decisions (asked ahead <date>)` section with the same two lines (its
     Spend line, naming `/thread:orient` where schedule's names `/thread:schedule`, and its Planner
     line asking for one line whose Cap is one priceable total, e.g. `cap 50 USD per Login per month across 3 Logins`, with its
     split in sub-bullets nested under the gate, ADR 0038); for a credential recorded in the repo's
     test-credential class, the test-credential Planner line (schedule step 7's, ADR 0063) in the
     `## Decisions (recorded <date>)` section; for a credential recorded as a declared test Login, the test-Login
     Planner line (schedule step 7's, p37-4) in the `## Decisions (recorded <date>)` section; for a credential
     recorded as a declared metered key, the metered-key Planner line (schedule step 7's, p56-6), and the spend
     Planner line when the note holds none, in the `## Decisions (recorded <date>)` section; for a credential
     recorded as a declared read key, the read-key Planner line (schedule step 7's, p72-3) in the
     `## Decisions (recorded <date>)` section; and a credential or
     irreversible sign-off's `## Approved gates` bullet,
     `- <kind>: <his words> (approved <date>, asked ahead at orient)`.
   - **A credential the note declares** (p79-1: a gate line in a form schedule § 1.5's `preflight` reads) is
     recorded by that line. Signed, its bullet is
     `- credential: <the gate's words>[; <his Note>] (approved <date>, asked ahead at orient)`, one bullet per
     gate, on one line: the note's own words verbatim, and the kind singular and not bold however the note
     writes it, since `preflight` and execute's claim compare the text, the claim in that form alone. Recorded,
     the line is reworded in the same save to its class's template form, the `credential:` example in schedule
     step 7's Planner line for that class, keeping its use, so `preflight` reads it as recorded. A line naming
     two credentials is split, one line each, and the one no class holds keeps its words and its question.
3. **Renames rewrite backlinks, in one pass.** First check every target basename is free, in one
   listing. Then write all the old slugs to a file and find the files that mention any of them
   with one `/usr/bin/grep -rlF -f <old-slugs-file>` (the Bash tool's `rg`/`grep` are shell
   functions a script can't call), excluding `.git`, `.obsidian`, `.smart-env` and `.trash`: a
   plain vault-wide rewrite corrupts Smart Connections' `.smart-env/*.ajson` cache. In each hit,
   rewrite every old→new pair in one edit. A link is `[[old-slug` followed by `]]`, `|`, `\|` or
   `#`, so aliased and heading links are caught and `[[old-slug-more]]` is not, and the rewrite
   covers a `fixes:` wikilink in frontmatter too. Rewrite inside the
   vault only. Links outside it (`~/Projects/**/THREAD.md`, `~/repos/workspaces/_shared/threads/`,
   the project repo's `THREAD.md` and `docs/handoffs/`) are found by the same search and **listed
   in the report** for Lachy, never edited: they are committed files in other repos.
4. **Other dispositions.** An unbundled brain dump gets an `## Unbundled into` list of its tasks;
   it is marked `status: done` only when every idea in it was unbundled. If the grill stopped
   first, it stays open with the unreached ideas in its body, for the next reshuffle. In a merge
   the survivor first takes the union of the merged items' `fixes:`, then each merged-away item
   gets `status: dropped` and `Merged into [[<survivor>]]`; a dropped item gets
   `status: dropped` and a one-line reason. A task he ruled `Park it` at his stop card (R1) gets `status: parked`, no
   `parked-by:`, and one `## Notes` line `- <date> parked at your stop card (orient § 3.7): <his words or the
   proposal>`. A re-homed item's `projects:` is switched. A
   pulled-in item is renamed into the target's roadmap, its `projects:` switched to the target,
   and its source phase note gains a pointer line
   (`Moved to [[<new-slug>]] (orient reshuffle, <date>)`); a source phase the move emptied is
   retired (`status: dropped`, naming where its members went).
5. **Scoped source disposition.** A vault source note gets a single delimited `## Build sequence`
   section: a numbered, phase-grouped `[[task]]` outline. Replace only that section, idempotently,
   never clobbering the rest. A phase-note source is also brought up to the Phase shape
   (`add-phase.md`): a legacy task-tagged note swaps `task` → `phase` in `tags:`, gains `phase: N`,
   moves to `Work/Phases/` and carries the embedded task base. A plan-file or inline source matched
   to an existing project writes nothing to the project note beyond item 6 (its phase notes carry
   the outline). Only when no project exists does it create one, per `add-project.md` (its dedupe
   and Step 3), then add the `## Build sequence` outline.
6. **Surfacing** — the project note's base blocks, per `add-phase.md` § Step 4: add whichever
   are missing, never a second copy.
7. **Misfits and unresolved items stay loose**, untouched apart from backlink rewrites. An idea item is the exception:
   it is written by R5.2, never left untouched, unless R2 found it covered. So is a task he filed whose loose place he
   agreed to: R5.2's `place` runs on it.
8. **The declared check advances, last.** When the footer said advance and every write above
   landed, run orient § 2's `advance` call with the § 2 `digest` and its `timeout: 300000` (it
   runs the check twice), and report its `audit` line. On `advanced`, also report the check's own
   lines and name its record as the check's to land. Any other status, or a non-zero exit, is that
   one line; never a blocker.

**Under `--backlog`.** R5.1 and R5.3 write nothing (no new phase, no rename), R5.2 renames nothing, and R5.4's park,
reopen, obsolete and re-home run `backlog-orient.py` (`skills/orient/backlog.md` § B5).

**Report**: phases as clickable `obsidian://` links, renames, the other dispositions, surfacing
status, misfits, out-of-vault links to fix, what the grill left unresolved, and its Decided for you list (the less
sure first, at most 8 lines, the rest in the task notes); and each idea item's outcome as `<idea path> → <task slug>`,
and a covered one's as `<idea path> → <task slug> (covered)`: orient § 6's garden record sends a `task` line for every
pair. Orient § 6 routes from here.

## Don'ts

The rules above are the contract; these are the ones most easily broken.

- **Don't touch frozen items** (in flight, possibly landed, thread captures, decision tasks) beyond
  adding new members to an in-flight phase: each is under way, may already have landed, or is another owner's (R1).
- **Don't read an idea note**, an `_inbox/` dump or a trail: an idea item carries only its `live:` line (ADR 0087 d3).
- **Don't renumber.** Existing phases and ordinals are immutable, and an ordinal is never reused: a number is in
  the notes' filenames, so a change breaks every link to them.
- **Don't write before the R4 gate**, a Note's correction of a Priorities card (R3) aside, and
  don't rename without the basename check and the backlink rewrite. The gate is where Lachy approves the
  reshuffle, and a rename without the rewrite leaves dead links.
- **Don't advance a declared check** except through `advance --expect <digest>` after R4 passed
  every entry; never run its `--advance` by hand: the digest binds the advance to the entries R4 passed (§ Declared
  check).
- **Don't copy the grill skills' instructions inline**: invoke `grill-with-docs` / `grill-me` by
  name; the inline shape is only the no-skills fallback, so the skills' own edits reach every run (R3).
- **Don't duplicate the writer-spec schema**: note shape lives in `add-writers/add-task.md`,
  `add-writers/add-phase.md` and `add-writers/add-project.md`.
- **Under `--backlog`, B4's record stands in for R4's gate** (`skills/orient/backlog.md` § B4): nothing waits on his
  word before the start.
