---
name: orient
description: 'Pick a project back up and reshuffle it: audit a project/area after time away, re-sort its open work (bugs, brain dumps, loose tasks, unstarted phases), grill what is unclear, write phases and tasks, route parallel- and serial-shaped work to rollouts and offer to execute. One plan, design note or brain dump becomes phased tasks. Triggers on "orient me on <project>", "where is <project> at overall", "reshuffle <project>", "turn these tasks into a roadmap", "split/break this plan into numbered, phased tasks", or /thread:orient [target]. One thread: thread:next.'
---

# /thread:orient — pick a project up and reshuffle it

The project-altitude sibling of `next` (ADR 0003), and the one shaping verb (ADR 0027). `next`
answers "what's my move?" for the *current thread*; `orient` answers it for a *whole project or
area* returned to after time away. It audits the balls in the air, recommends ONE best use of
Lachy's time, then reshuffles without asking (ADR 0036 d5): `--steer` routes the work as it stands and
`--look` stops at the audit. A reshuffle re-sorts all the open work, grills what is unclear and writes
the result at one gate (`reshuffle.md`). Orient then routes by the three-way execution-fit test:
it schedules parallel-shaped phases itself, steers the serial-shaped and session-lane work (a
serial rollout, a focus item, or both) and ends with the **execute handoff**.
Pointed at a single plan, design note or brain dump, it runs a **scoped reshuffle** of that note
alone.

**Contains no route logic of its own** beyond the reshuffle: hands-on focus
dispatches to `${CLAUDE_PLUGIN_ROOT}/skills/open/SKILL.md` (or the task's own `## Launch` block);
parallel- and serial-shaped work go to `${CLAUDE_PLUGIN_ROOT}/skills/schedule/SKILL.md`; the execute handoff runs
`${CLAUDE_PLUGIN_ROOT}/skills/execute/SKILL.md` or `${CLAUDE_PLUGIN_ROOT}/skills/handoff/SKILL.md`,
or stamps the note for the Stage. None is re-implemented here. The execution-fit test
(`${CLAUDE_PLUGIN_ROOT}/skills/_shared/execution-fit.md`) decides the lane and shape, hard, not as a
preference.

**Plugin root.** A command taken from text read as a file (a plugin file this skill sends you to, or this SKILL.md itself when a router or `sed` reads it instead of the Skill tool rendering it) runs by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

## Runtime boundary

Orient's audit, reshuffle and steering are portable, and orient spawns no child agents outside `--backlog`, save the
garden helper: ADR 0040 retired the batches of ADR 0023. Under `--backlog` it forks one `/thread:schedule` run per batch
(`skills/orient/backlog.md` § B5), as orient-all's forks do. On a project whose folder keeps an ideas garden, § 1.5
spawns one idea-pass helper to tend it and § 6 one more to record his picks (ADR 0087): each replies in a few lines,
runs no task and is never a batch. Hands-on pickup follows `open`'s contract.

Both rollout shapes go through schedule and execute's runtime gate.

## Invocation forms

```
/thread:orient Chorus                     # audit, then reshuffle (the default)
/thread:orient Chorus --steer             # audit, then steer the work as it stands (no reshaping)
/thread:orient Chorus --look              # audit only: stop after § 3 and write nothing
/thread:orient Animately --backlog        # the Backlog orient: an area's whole Backlog, batched and started (ADR 0071)
/thread:orient Animately --backlog --look # the Backlog orient's read only: print its dispositions, write nothing
/thread:orient [[Chorus]]                 # explicit wikilink form
/thread:orient                            # resolve the target from the session directory
/thread:orient [[<design, phase or brain-dump note>]]   # scoped reshuffle of that note
/thread:orient ~/.claude/plans/<plan>.md  # scoped reshuffle of an approved plan file
/thread:orient "<prose describing the work>"            # scoped reshuffle of inline prose
/thread:orient Chorus --debrief           # retired (§ 10)
```

## Process

### 1. Resolve the target

**`--debrief` stops first.** When the arguments carry `--debrief`, print § 10's line and stop,
before the resolver runs: no resolver call, no question, no read and no write.

The target is one project, one area or one note (CONTEXT.md **Target**, ADR 0036), and the resolver
runs before § 2 reads anything. Quoted prose is a scoped target, as below. Anything else, with
orient's own flags (`--steer`, `--look`, `--backlog`, and the words "steer only" or "look only") removed, goes
once to
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/resolve-target.py "<argument>"`, run from the
session directory. The argument is quoted as one word, so a `[[link]]` never meets the shell's
globbing; a bare invocation passes none. It prints one JSON object: `outcome` (`resolved`,
`candidates` or `none`), the `target`, up to three `candidates` (best first; the pick first when
resolved), a `dir_anchor` (the area the directory sits in), a one-line `reason` and a `learn_dir`.

- **Resolver failure.** If the resolver exits non-zero (2: a refused `--cwd` or a usage error; 3:
  no vault or no PyYAML), report its one `resolve-target:` line and ask in plain text for the
  target (Owner *yours*: which project he means, `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`), sweeping nothing
  before an answer. His answer goes to the resolver as an argument, and a
  second failure ends the orient with that line.
- **`resolved`** → name the pick in one line and carry on:
  `Target: <name> (<kind>; <reason>) — say stop to change it`.
- **`candidates` or `none`** → ask before any § 2 read (Owner *yours*: which project he means,
  `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`): `AskUserQuestion` with the candidates, best
  first, then `dir_anchor` when it is not already listed, up to four options. With one option, add
  `Stop — orient nothing`, because the tool needs two. With none, ask in plain text for a project
  or area name, or stop, and end the turn. A typed answer (the plain-text one, or
  `AskUserQuestion`'s `Other`) is resolved again as an argument, and keeps the first answer's
  `learn_dir` (below).
- **A stop.** When he stops a pick, re-ask as above without the stopped pick (its Owner labelled above,
  `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`). A stopped pick from
  a declared directory (rung `directory`) also names its declaring note, whose `repos:` sent the
  session there.
- **A name or wikilink** (`/thread:orient Animately`, `[[Animately]]`, a sub-project note, an alias)
  → the basenames and `aliases:` of every live project and area note under
  `~/repos/obsidian/Work/Projects/`, at any depth (archived and done notes excluded). An exact,
  case-insensitive hit or a clear fuzzy winner resolves; a close call or no match asks.
- **A single-note target** → a **scoped reshuffle**: a wikilink or vault path to a note that is not
  a project or area note (a design, phase or brain-dump note), a plan file path, or quoted prose.
  The resolver reports it as kind `note` or `file`. Its project comes from
  `${CLAUDE_PLUGIN_ROOT}/skills/orient/reshuffle.md` § Scoped targets; the area and vault folder
  follow from that project.
- **Bare invocation** → the session directory, matched against `repos:` frontmatter across
  `~/repos/obsidian/Work/Projects/**` (the longest whole-component prefix; the git root counts; a
  linked worktree reads as the same path in its main checkout; a directory several projects declare
  asks); else a workspace or launch folder (`~/repos/workspaces/_shared/state/launch-folders.json`)
  gives its area; else the directory's own name, matched within the area its parent directories
  name.
- **Vault folder and area**, for a note matched by either route: the vault
  folder is the top-level `Work/Projects/<Folder>/` the note sits in, at any
  depth, never its parent folder. The area is the note's `area:` frontmatter,
  else that folder — the same rule as process-scan rung 3. So
  `Life (area)/Audio Intake/Audio Intake.md` gives vault folder `Life (area)`
  and area `Life`. A name that matches a top-level folder takes that folder
  as the vault folder. § 2 Vault sweeps the vault folder; § 2 Threads sweeps
  the area. The resolver applies this rule and reports both as `folder` and `area` on its target
  and every option, taking the first non-empty item of a list-valued `area:`.
- The registry row (`~/repos/workspaces/_shared/workspace-registry.md`) gives the workspace dir,
  launcher aliases, and project roots. **Areas with no workspace** (Life, 2D, …) get a vault-only
  audit.
- **The learned directory.** The `learn_dir` to hold always comes from the first answer, the
  directory's, and survives everything after it in § 1: the re-ask after he stops a `resolved`
  pick, a typed or `Other` answer, and that answer's re-resolution as an argument, whose own
  `learn_dir` is null. When he lands on a *project*, from the ask, the re-ask or a typed answer,
  hold that `learn_dir` with the project's `note` field: the picked option's, or the re-resolved
  target's `note` when a typed answer resolves to a project. The learn waits for § 4. Nothing is
  held for an area pick, a confirmed first pick, Look only (`--look`), a scoped target or a dry run,
  and a directory with no `learn_dir` is never written back.

A project or scoped target narrows § 2 to that project (§ 2 Scope); an area target keeps the area
sweep.

**Under `--backlog`.** The target must be an area: a project or scoped target prints
`--backlog takes an area: <name> is a <kind>; run /thread:orient <area> --backlog` and reads nothing, and so does
`--steer` with it. A `candidates`, `none` or failure outcome stops with its line, never with a question; no Priorities
card is put and no learned directory is held (`skills/orient/backlog.md` § B1).

### 1.5. The garden

A project whose folder keeps an ideas garden (CONTEXT.md **Garden**) has the idea pass tend it here, in a helper, and
its live ideas with no task are offered at § 3.6 (ADR 0087). On a default run or Steer only on a project target, run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/garden.py find "<note>"` once, with § 1's `note`. Look only, a dry
run, an area target, a scoped target and `--backlog` run none of it; a child orient that orient-all starts is a project
orient and runs it. The finder prints one JSON object, and its `state` decides the rest:

- **`none`** — no garden: print nothing, and the orient runs exactly as before (no Garden line, no Board, no record).
- **`opted-out`** — the garden's `AGENTS.md` opted out (ADR 0087 d7): keep one `garden: <name> opted out (<reason>)`
  line for § 3. Nothing in the garden is read or spawned.
- **`no-helper`** — the idea pass's helper is not installed: keep one
  `garden: <name> not tended (no helper at <helper>)` line for § 3. Nothing is spawned.
- **`ready`** — spawn one helper subagent (Claude Code's Agent tool; Codex's subagent) with ADR 0087's pass prompt,
  `Read <helper> and run its pass mode on the garden at <path>. Reply only in its lines.`, `<helper>` and `<path>` the
  finder's `helper` and `path`. Nothing is put to him first: the project orient is the go-ahead, as it is for the drift
  fixes.

The helper may run beside § 2's audit where the harness can, and § 3 is presented only once the helper's reply is in,
however long the pass takes: § 3's Garden line and § 3.6's Board are built from it. A failed helper never blocks the
orient: no subagent tool, a failed spawn, a reply with neither `processed:` nor `opted out`, or a finder exit of 2 or 3
is one `garden:` line, and the orient carries on without a Board.

**The reply.** Keep its lines by prefix only, each at column 0: the `processed:` line, every `call:`, every `inbox:`,
the first 8 `live:` lines, or a lone `opted out` (one `garden: <name> opted out` line); every other line is dropped
unread. Its fields are separated by ` | `, the free text last: a `live:` line splits on ` | ` at most three times (its
path, its date, its links, and the rest is the gist), and an `inbox:` line at most twice (its file, its count, and the
rest is the proposed split).

**Its writes.** Orient never reads an idea, `_inbox/` or trail note, and the pass never runs in this context: the
helper alone reads and writes the garden, inside it, and hands back its lines. Those writes are the idea pass's own
run, no orient write (ADR 0087 Consequences), so § 3.5's card and the reshuffle's gate stand as they are.

### 2. Audit (read-only sweep)

**Scope by target.** An area target keeps the bullets below word for word. A project target sweeps
that project, never its whole area (ADR 0036): its note and, for a folder note, every project-tagged
note in its folder at any depth (its sub-projects); tasks whose `projects:` link it or any swept
sub-project; phase notes for each swept project; its related projects; THREAD.md in each swept
project's `repos:` directories and in the directory it was resolved from, plus `_shared/threads/`;
and Drift and the slots for each swept project.

- **Next-action slots, first** (estate ADR 0008, decision 7): each project
  note's `next_task:` and that task's `next_action:` (its title when the
  line is blank), read with
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/next-action.py read <project>…`
  — one `slot <project> live | blank | dead:<reason> | unparseable:<why> <task> <line>` row
  each. A **dead link** (CONTEXT.md **Next task**) reads as a blank slot;
  the script decides which links are dead, never judge it by eye. An
  `unparseable:<why>` slot is a live task nobody can read (its frontmatter
  does not parse, usually a free-text value holding an unquoted `: `): never
  fill over it. § 3 names it with its why, and § 4 mends it with the drift
  fixes. The slot
  is the project's standing answer; the rest of the sweep is weighed
  against it.
- **Vault**: the area note + every sub-project note (a note whose
  frontmatter `tags:` includes `project`, never a reference, garden or
  README note) under the vault folder `Work/Projects/<Folder>/`, at any
  depth; `Work/Tasks/` frontmatter sweep (`rg` for
  `projects:` matching the area or its projects — collect `status`,
  `priority`, `scheduled`, `due`, `launch`, `phase`,
  `rollout`, `tags`, `projects`, `filed_by`, `captured`), plus one body read of those task notes for orient end lines
  (`rg -n 'orient end: run'`: the end lines § 2 Open forks reads) and a second for Lachy's fork
  rulings (`rg -n 'orient ruling: '`, the lines § 5 writes); phase notes in `Work/Phases/` for the area's projects. The reshuffle
  classifies from this sweep; it does not walk the folders again.
- **Threads**: THREAD.md state lines across the area's project dirs
  (`~/Projects/<Area>/*/THREAD.md`), in `<repo>/THREAD.md` for every repo the target's projects
  declare (a code project's thread lives in its repo, ADR 0039), and in `_shared/threads/`. Skip a
  directory `bash "${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/self-rollout-check.sh" --in-place <dir>`
  names (exit 0, a rollout clone, ADR 0042) and read its in-place twin's file instead: a clone's
  THREAD.md is a copy of the twin's, never a thread.
- **Drift** (ADR 0026): run the shared reconcile step as a dry run for every project in the target
  in one Bash call,
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/reconcile-project.py --project <slug> --json`,
  saving each project's output to its own file under one `mktemp -d` directory (`<dir>/<slug>.json`)
  and printing the path and the JSON. Keep its UNAMBIGUOUS and AMBIGUOUS lists and each saved path:
  § 4 binds the apply to that file. It writes nothing to the vault.
- **Placement** (ADR 0039 d5; CONTEXT.md **Placement check**): for a project or area target, run
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/thread-placement.py audit --project "<note>" [--project "<note>"]…`
  once, with one `--project` per note swept (each its vault-relative path). Keep its summary line, its finding
  lines (`<kind>: <path> — <detail> · fix: <fix>`) and its `unchecked:` lines for § 3. Report-only: it writes
  nothing, and orient moves no thread on it. Its `missing` finding (ADR 0039 d7: a swept project whose thread home
  holds no thread while a phase of it has two or more open tasks) is the one orient acts on, by creating the
  thread in § 6's **The missing thread.** A scoped target runs none. A non-zero exit is one
  `thread-placement:` line in § 3, never a blocker.
- **Declared check** (ADR 0036 d6; CONTEXT.md **Declared check**): for a project target only, run
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/declared-check.py run "<note>"` once, with
  § 1's vault-relative `note` field and a 300-second command timeout (`timeout: 300000`). A plain
  run changes nothing. Its first line is a JSON header; for `status: ok`, read all `bytes` of the
  check's output after it, which are its entries (a long result the Bash tool saves to a file is
  read whole from that file, never from its preview). Keep the header's `digest`, and carry the
  entries to § 3 Shape and to `${CLAUDE_PLUGIN_ROOT}/skills/orient/reshuffle.md` § Declared check,
  whose gate alone runs
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/declared-check.py advance "<note>" --expect <digest>`,
  also with `timeout: 300000` (it runs the check twice).
  `undeclared` adds nothing. Any other status is its one `audit` line, and a non-zero exit its one
  `declared-check:` line: report it in § 3 and carry on, never a blocker. An area or scoped target
  runs no check.
- **Priorities card** (Chorus ADR 0110 d5; CONTEXT.md **Priorities card**): each swept project note's
  `## Priorities` section, read whole when it has one: how robust the work must be, who it is for, what matters most
  and the technical details he steers himself. Every later ask in this orient reads it (§ 3.5's own ask excepted): a
  call it answers is *priorities*, decided and listed as Decided for you, and a detail it says he steers is *yours*
  (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1). A project target whose note has none is what § 3.5 is for.
- **Related projects**: projects the target's notes link or name, and projects linking the
  target, especially ones `status: parked` or being absorbed by it. Read their unstarted phases
  and loose tasks for overlap with the target's open work (the reshuffle may pull them in).
- **Recency**: overdue `scheduled:`/`due:` dates; note staleness
  (last-modified); `git status`/`git log -3` in each project root — dirty
  trees also surface aborted-session partial edits worth flagging.
- **In flight** (the reshuffle's reach tiers use it too): as defined once in
  `${CLAUDE_PLUGIN_ROOT}/skills/_shared/vault-grammar.md` § In flight, which also holds the
  phase/task filename pattern and the status sets this sweep reads. Report it as such; never route
  it again (§ 6) and never reshuffle it: it is already under way, so a second route would start it twice.
- **Open forks** (the one definition; §§ 3, 5, 6 and 7 use it): each fork a task's latest
  orient end line names (`fork for Lachy: <fork>`) stays open until an
  `orient ruling: <fork> → <ruling>` line in its `## Notes`, timed after that end line, rules on
  it. The end line is the one orient's retired batches (§ 8) wrote into a task's `## Notes`,
  `- <UTC ISO> orient end: run <run>, job <job>, partial: fork for Lachy: <fork>; evidence: <…>`,
  with `; fork for Lachy: <fork>; evidence: <…>` appended for each further fork. A task with any
  open fork is blocked on Lachy. A ruled fork is decided: it is never
  reported, excluded or grilled again, whatever route the task takes next. A later run's end line
  supersedes the whole set.
- **Decisions waiting**: an open task tagged `decisions` (the weekly Reflection's decision task,
  ADR 0037 d5) is Lachy's, decided at Chorus's Thursday Reflection Routine through `/thread:reflect --decide`.
- **His stops** (p71-5, ADR 0090 § p71-5), for a project target only: run
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stop-cards --project "<name>" [--project "<swept sub-project>"]… [--left-to-repair <rollout>]… [--left-to-round <task>]… [--board-ruling '<line>']…`
  once, § 1's name first (its seen stamp opens the window), then one `--project` per swept sub-project. Each line of
  this session's prompt that opens `orient-all is starting /thread:repair [[<rollout>]] beside this session` adds one
  `--left-to-repair <rollout>`, and a line that opens `orient-all's own round asks the sign-offs of` adds one
  `--left-to-round <task>` per `[[<task>]]` it names: those stops are another session's this pass, and a sign-off the
  round did not ask is still put here. On a default run only, never Look only, Steer only or a dry run, each line of
  this session's prompt that opens `The needs-you board took his ruling on` adds one
  `--board-ruling '<that line, whole>'` (a `'` in it written `'\''`): his ruling there is his answer, landed at § 3.7
  (`ruled[]`). It is read-only, the needs-you list's one reading; keep its JSON for § 3's **Cleared for you** and
  § 3.7, and its `freed[]` (p67-2: the left-out rows his Done on a hands-on step freed) for
  § 6's **Freed by his Done**. A non-zero exit is one `stop-cards:` line in § 3, with no cards. An area or scoped
  target runs none, nor does `--backlog`.

**Under `--backlog`.** The task sweep is `backlog-orient.py sweep`'s rows, by the Pulse's line rules, and the slots,
drift, placement, threads and related projects run over its `projects[]` only; its `unparseable` rows go to § 4's mend
(`skills/orient/backlog.md` § B2).

### 3. Present

A situational report written for Lachy catching up, not a log:

- **Cleared for you** (p71-5; a project target): from § 2's `stop-cards`, each `cleared[]` line, numbered as printed,
  `<n>. <did> ([[<task>]], <act>, <ts>) · undo: <undo>`, a `none:` undo read as `no undo: <the rest of it>`; then, when
  `leftCount` is above 0, one line saying how many stops the Stops pass left to him since `since`. His `undo <n>` makes
  this session run that line's undo by `${CLAUDE_PLUGIN_ROOT}/skills/repair/SKILL.md` § 3's *Overturning a
  Cleared-for-you line*, his words in single quotes; a `none:` undo is never run. On Look only and a dry run the lines
  are shown and nothing is run, and the next default orient shows them again. Omitted with no lines. On Look only and
  Steer only it also says how many of his stops (`count` less each card whose `stop.once` is true, the system's: § 3.7)
  wait for the next default orient.
- **Headline** (1–2 sentences): the state of the project as a whole.
- **Balls in the air**: per-sub-project one-liners — the slot first
  (`next: <next_action> ([[<task>]])`, `unparseable: <why> ([[<task>]])`
  for an `unparseable:<why>` slot, or `No next action`), then state,
  blocker, staleness. Group: active / in-flight / stalled /
  dormant. An open decision task (§ 2 Decisions waiting) is listed first, as
  blocked on Lachy: its rule proposals and held trades wait for his yes or no. A task with an open fork (§ 2 Open forks: named by `fork for Lachy` in its latest orient
  end line, with no `orient ruling:` line for it timed after that end line) is blocked on his
  decision: name every open fork (grill-me). A ruled fork is not listed.
- **Drift**: one line, the counts plus names, split into unambiguous (fixed next, in § 4, unless
  `--look` or a scoped target (report-only then)) and ambiguous (listed for Lachy, never applied).
  Call the line the notice for those fixes only when fixes will follow (a default or `--steer` run
  on a project or area); on a `--look` run or a scoped target, say it is report-only. Omit the line
  when both lists are empty. Name a task by its action when it is not `status: done`: `landed, carried
  (status: review)` and `landed, carry-back owed (status: done)` land a fix and never close it, and a
  dry run's `phase <slug> left open: …` skipped line rides with that task.
- **Placement**: the § 2 audit's summary line, then one line per finding with its fix, and its
  `unchecked:` lines; or its one `thread-placement:` line. Omit the line on `placement: none`.
  Report-only: a misplaced thread is moved by project-structure-audit or by Lachy, never by this run. A `missing`
  finding is named as the thread this run creates before it routes (§ 6, **The missing thread.**), or, on a Look-only
  run or a dry run, as the thread the next default or Steer-only orient creates.
- **You filed these** (p83-1; Chorus ADR 0129, rulings 27 to 30): every open task of § 2's sweep whose `filed_by` reads
  `lachy` and that is not in flight, one line each, `[[<task>]] (filed <captured>)`, the date left off when it has none.
  He asked for each himself, and no unattended pass starts, batches, parks, merges or drops one until he agrees to its
  place, so this list is what keeps it in his sight: it is printed in every mode, Look only included, whole, never a
  count. One in a frozen tier (reshuffle R1) says which. Omitted when there are none.
- **Shape**: how much a reshuffle has to work with: loose tasks, brain dumps, unstarted phases,
  overlaps found in related projects, and any live rollout; plus the declared check's entries
  (§ 2), each a loose item until the reshuffle places it, or its one audit line. It names each task he filed that R1
  takes as an item, whatever its phase or body (reshuffle R1, **A task he filed**).
- **Garden** (§ 1.5): the helper's `processed:` line; each `call:` with `/idea-pass <garden>`, settled at a garden
  sitting, since answering it needs the idea notes orient never reads; and how many inbox dumps and live ideas § 3.6
  offers next (on Steer only, that they wait for the next default orient). Otherwise its one `garden:` line. Omitted
  when § 1.5 found no garden or did not run.
- **ONE recommended best use of his time**, with a one-line reason — same
  single-recommendation discipline as `next`. Everything else is context, not
  competing recommendations. Frame it as a **proposal against the slot** of
  the project it belongs to, so the two never read as competing answers:
  the slot's own task → say they agree; a different item → name the slot and
  say why this beats it; a blank slot → say the recommendation would fill it.

### 3.5. The Priorities card

Asked once per project, so every later ask can be measured against it (Chorus ADR 0110 d5): when the target is a
project and its note (§ 1's `note`) has no `## Priorities` heading, put the card to him after § 3's report and
before anything else is asked or written, in one `AskUserQuestion` call of four questions, each in the Framing of
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 3 (Owner *yours*: how robust, who it is for and what matters most
are his intent, and where he steers is his by Chorus ADR 0110 d3). Each question's options come from the audit (the
project note, its thread, its ADRs and § 3's report), the recommended one first with its why. It is no
question about the reshuffle, which still follows without one (§ 4):

1. **How robust** — production-ready or lightweight: what a failure would cost, and so how much testing, review and
   hardening the work gets.
2. **Who it is for** — him alone, a named few, or the public: whose use the work is judged by.
3. **What matters most** — the one quality the project trades the others for (quality over speed, say, or reach
   over polish).
4. **Where he steers** — the technical details he decides himself (GifLab's compression, for one), or none: a
   technical call there comes to him in the Framing, and everywhere else it is decided for him and listed.

**The write.** His answers go into the project note at once, as one `## Priorities` section inserted just before
the note's first `## ` heading (at its end when it has none), nothing else in the note changed. Each line carries
his pick in his own words, with his Note after it when he wrote one:

```
## Priorities

- **How robust:** <his answer>
- **Who it is for:** <his answer>
- **What matters most:** <his answer>
- **Where he steers:** <his answer, or "nowhere named: technical calls are decided for him">

Asked at orient, <YYYY-MM-DD>. A Note that corrects a line is written back here the same day.
```

A question he leaves unanswered is written `not answered (<YYYY-MM-DD>): the estate brief stands in`, so the card
exists and is never asked again. If he stops the whole ask, nothing is written, the orient carries on against the
estate brief (`~/.agents/knowledge/how-lachy-decides.md`) and the next orient puts the card again. Report the
write in one line with the note's `obsidian://` link.

**Once.** A note with a `## Priorities` heading is never asked again, whole or in part: § 2 reads it, and he
changes it by hand or through a Note. An area target and a scoped target put no card and write no new one: an
area's projects are asked at their own project orient, and a scoped target's project at its own. A card § 2 read
for either still takes his Note that corrects it (below). Only Look only and a dry run write nothing: they put no
card and write back no Note. Steer only asks it, like a default run.

**A Note corrects it.** Whatever the target, a Note of his on any later ask in this orient (the grill, R4's gate,
§ 6's steer) that corrects a line of a card this orient holds (one § 2 read, or the one just written
above) is written back into that card at once, the same day: that line takes his words, followed by
`(<YYYY-MM-DD>, from a Note)`, and the report says so in one line. A correction made in the grill is the one write
the reshuffle makes before its gate (reshuffle R3), and it stands if he stops the grill or declines the gate.

### 3.6. The ideas Board

On a default run, when § 1.5 kept a `live:` or `inbox:` line, his garden's ideas are put to him here, after § 3.5 and
before the reshuffle, so a `Build it now` pick joins it (ADR 0087 d5). Look only, Steer only and every run § 1.5
skipped put no Board. Nothing is written here: § 6's garden record writes his picks.

One card per kept line, in the reply's order:

- **A live idea** (each `live:` line): `id` `i<n>`; `item` its gist, verbatim; `rows` Captured (its date), Links (its
  count) and Garden (the garden's name); `options` `Build it now` (it joins the reshuffle as one item, and the task
  written from it links back to the idea), `Ask again next time` (nothing is written, and it is offered again) and
  `Keep as an idea only` (the idea is marked `idea-only:` and offered no more), each with that description.
- **An inbox dump** (each `inbox:` line): `id` `d<n>`; `item` `<n> ideas in <file name>`; `options`
  `Split it as shown` (one idea note per title, his words verbatim) and `Not now` (the dump stays in `_inbox/`, and is
  offered again); `more` `{label: "Proposed split", text: <the split, verbatim>}`.

**The ask** (Owner *yours*: which of his ideas become work is his own call,
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 3). On the Chorus Stage (`show_board` answers ToolSearch,
`select:mcp__chorus__show_board`; Chorus ADR 0113 d7) the cards go as one `choice` Board titled `Ideas to work`, after
a Lead-in of one to three sentences: what the Board is for, and that a `Build it now` pick joins the reshuffle that
follows. `choice`, so a card he skips picks nothing: a card he skips is offered again. Off the Stage each card is one
AskUserQuestion question, its options the card's, at most four questions a call, one call straight after another. Each
card is in the Framing with no recommended pick, as orient-all's pick list (ADR 0061): the picks are his alone, and each
option's description says what it does. The Note is the Board's `In my words`
(`{label: "In my words", asks_words: true}`, last on each card; off the Stage, the tool's Other).

**His words.** Typed words that clearly name a pick count as that pick. Anything else records nothing, so its idea or
dump is offered again, and § 6 reports it.

**With his stops.** On the Stage, when § 3.7 holds stop cards, they go first on this Board, before the idea cards, and
the Board is titled `Your stops and ideas`, still `choice`, one Send for both; with no idea cards the stop cards form
their own `review` Board titled `Your stops`, each card's `action` its `skip`. The Lead-in adds one sentence: "each stop
card says what a skip does: a card you skip goes ahead as proposed when that can be undone, and otherwise holds; a
sign-off, a Felt check and a merge setting never move on a skip." Off the Stage the stop cards' calls come first (§ 3.7).

### 3.7. His stops

On a default run on a project target, a child orient that orient-all starts included, the stops of his on the
project's rollouts are put to him here, after § 3.6 gathers its idea cards and before the reshuffle (p71-5, ADR 0090
§ p71-5): one card for each card § 2's `stop-cards` printed, in its order. Look only, Steer only, a dry run, an area
or scoped target and `--backlog` put none, so they land nothing and write no stamp; Steer only shows § 3's **Cleared
for you**, its count of his stops included. An empty card list puts nothing new, and still writes the seen stamp below. A card whose
`stop.once` is true (a `sign-in-room` hold, p72-6) is the system's stop, not his: it is shown once, as the sign-in that
would end the chain's wait sooner.

**Seen before it is signed.** Before the Board or the first call, each gate card's `gateText` is printed verbatim
under its `item`: no sign-off is ever asked unseen (ADR 0008). A gate card carries no pick, and one he skips holds.
Before the Board or the first call, name too each card whose `stop.closure` is true, and say that its Defer (a gate's
Decline) also closes the open PR of each task it takes out, with its branch, and removes its task tree (p72-12).

**The ask** (Owner *yours*: whether a stop of his moves, and how, is his own call,
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 3): the stop cards go as `stop-cards` prints them, each card's rows,
options and lands as printed. On the Stage they join § 3.6's Board (**With his stops.**), one Send. Off the Stage each
card's `ask` goes into AskUserQuestion's `questions` verbatim, four a call, one call straight after another, before
§ 3.6's idea questions. A picked option the card marks `asks_words` (Needs a change, In my words, Passed, Failed, and
Hand it back on a stop that left a question) takes one plain-text follow-up for his words; other typed words that
clearly name an option count as that option. A stopped or unanswered call (a Board he does not send, or *Later*) lands
nothing and writes no stamp. A card he skips lands its `skip`.

**His rulings from the needs-you board** (p72-7, ADR 0090 § p72-7). Each `ruled[]` row is a ruling he gave on Chorus's
needs-you board, which § 2 passed from this session's prompt. A ruling is taken only when its option lands
`reshuffle`, `steer` or `step-done`: a sign-off, a defer, a hand-back, a Felt check, a restore or dismiss and a repair
are his acts on the card itself (ADR 0008). A `taken` row lands by its `land` in place of putting its card, through
**Landing his answers** as if he had picked its `option` on its `card`: his `words` are that option's words, a `skip`
row is his skip, and `step-done` reads the row's `card` Detail and `stop.dependants`. A taken `Signed in` rides § 6's
steer, whose schedule S3.7 is its check. A `put` row's card is put as any other card, and the report names it: "you
ruled <option> on the needs-you board; <why>, so it is put to you again". A `gone` or `unread` row lands nothing, and
the report names it with its why. The `taken` rows land with the other answers, once the Board is sent or the last
call answered; when no stop card is left to put, they land at once, and the seen stamp follows them. A stopped or
unanswered call lands none of them and withholds the stamp. On Look only, Steer only and a dry run, § 2 passes no
`--board-ruling`, so the report names each such prompt line as not landed, and its card is put at the next default
orient.

**A claimed act is checked** (p72-1, ADR 0090 § p72-1). An option that carries `claims: "sign-in"` says he signed in,
which no writer here sees. Its `probe` lists what to check, `[{server, namespace, alias, folder}]`, `alias` and
`folder` the chain row's Launch cell.

- Land `steer` (a left-out row's `Signed in`; its entries' `alias` and `folder` are null): no check at the card. § 6's
  steer runs schedule, whose S3.7 checks every pair before any note is written and puts its `hands_steps` list and
  check-again question in this sitting when a server reads signed out. That is the check and the same-sitting miss.
- Land `hand-back` (`Hand it back` on a sign-in set-aside's card, a serial chain's row): before the land, the session
  runs schedule § Serial path S3.7's check, as S3.7 words it, for each `probe` entry. The pair is
  `<namespace>@<alias>`, or `<namespace>@claude:<folder>` when `alias` is `claude` (an alias-less row). The pair and
  fresh-shell line read the entry's `folder`, the launch folder both of S3.7's branches read: its own check applies
  only when S3.7's four conditions hold, the second being that this session opened in `folder` (by realpath);
  otherwise the fresh-shell line
  `(cd <folder> && env -u CLAUDECODE -u CLAUDE_ACCOUNT_PINNED -u CLAUDE_CONFIG_DIR zsh -c 'claude mcp list')`, once
  per distinct `folder`. The check reads one account, the one a fresh shell opens. The check never reads the Stage's
  other Logins, on the Stage or off it.
  - Every entry reads signed in: the land runs as printed; the report says `<Server>: seen signed in on <account>`.
  - An entry reads signed out (a miss): a signed-out entry stops the land and nothing is written. He is told in that
    reply, before the report: "You picked Hand it back for <task>, but <Server> still reads signed out on <account>,
    the account a new session opens. Nothing was handed back. Sign in at /mcp in a session opened with <alias> from
    <folder> (claude.ai's connector settings for a claude_ai server), then pick it again. If you signed in on another
    Login, say 'hand it back anyway': I cannot read the Stage's other Logins from here." His words to hand it back
    anyway run the land as printed, and the report says the sign-in was not seen.
  - An entry's check cannot run (S3.7's cases: a `cx-*` alias, the browser extension, a server absent from the list, a failed command; also
    an entry with no `folder`) and none reads signed out: the land runs, and the report says
    `<Server>: sign-in not checked (<why>)`.
- A miss leaves that card's stop as it stood, so it shows again at the next orient. The other cards land and the seen
  stamp is written as now.
- A `Hand it back` with no `claims` (a parallel rollout's set-aside, a set-aside that is no sign-in) lands as before,
  unchecked.

**Landing his answers**, in card order, once the Board is sent or the last call answered, by each picked option's
`land`:

- `approve-gates`, `defer` and `hand-back`: resolve each rollout's root once,
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/engine-snapshot.py resolve --rollout <rollout note>`, then run
  from `<root>`: `python3 <root>/skills/execute/scripts/reconcile-rollout.py approve-gates --tasks <t> --rollout <rollout note>`,
  `… defer --tasks <t>[,<each stop.dependants[].slug>] --rollout <rollout note>` or `… hand-back --tasks <t>` (its exit 2
  naming `/thread:repair` sends the card to `repair`; a `Hand it back` that carries `claims` lands only after **A claimed
  act is checked** above). An `engine-snapshot:` refusal is re-run once from the root it
  names; a resolve exit 3 leaves that rollout's cards unlanded, reported with its stderr line.
  - On a card whose `stop.closure` is true (p72-12, ADR 0090 § p72-12), `defer` is
    `… defer --closure --tasks <t>[,<each stop.dependants[].slug>] --rollout <rollout note>`, which also drops each
    one's `## Queue` row and `## File-sets` line, removes its tree and closes its open PR with its branch. A card with
    `stop.closure` false (an engine from before p72-5) or absent (a chain) takes the plain form above; never add
    `--closure` by your own judgement.
  - Its exits: 0 is deferred, or `[no-change]`. 3 is a member running, integrating, awaiting Integration or held by an
    undecided RACE or UNVERIFIED: nothing is written, the stop stands and the report names the member. 1 writes nothing,
    and the report gives its `ERROR:` line: a merged PR is landed by the rollout's own `resume`, never by this orient,
    and a dependant not named is on the card at the next orient. The one exception is a line that says
    `a re-run finishes`: run the same command once more. On a second failure the report gives its line and says that the
    PR may already be closed, with its branch, and the tree removed, since both go first. No exit falls back to the
    plain defer.
- `felt-passed` and `felt-failed`: from the plugin root,
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py felt-check --task <t> --passed|--failed '<his words>'`.
- `restore` and `dismiss`: the card's Detail names the command; on a live rollout its `merge-settings.py` runs from
  `<root>` with the same arguments, else the Detail's own `→ restore:` or `→ dismiss:` line as written.
- `repair`: `/thread:repair [[<rollout>]]` with his words (for `As proposed`, the pick), which it records through
  `record-answer` (repair § 3); only on a card whose `stop.live` is true, after the writers above, one rollout at a time.
- `reshuffle`: the task joins § 5 carrying his ruling (`reshuffle.md` R1, **His stop rulings**). `steer`: it rides
  § 6's steer. `report` and `none`: nothing is written, and the report names it.
- `step-done` (p67-2, a hands-on step's card): append `- <step>[; <his Note>] (done <YYYY-MM-DD>, his word)` under the
  task's `## Hands-on steps done` (made at the note's end when absent), one bullet per `step:` line of the card's
  Detail, each step verbatim, today's date. Then the task and each `stop.dependants[].slug` of a project this orient
  swept join § 6's **Freed by his Done**; a dependant of another project waits for its own project's orient, which
  reads it freed from the bullet.

**The seen stamp** is written on every default project run once § 3's report is shown, with cards or without: with
none, straight away; with cards, once his answers land. Run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/unfinished-rollout.py stops-seen --project "<name>" --at <the read's until>`,
§ 1's name and `stop-cards`' `until`, so the next default orient's **Cleared for you** opens there. Each card put with
`stop.once` true adds `--put <its stop.keys[0]>` to that command, so it is never put again (p72-6); a stopped or
unanswered call records none. Only a stopped or unanswered call withholds it (and a failed `stop-cards`,
which has no `until`). The report names what landed, what held, what went to repair or the reshuffle, each `ruled[]` row
(landed, put again, gone or unread), and each `leftOut[]` group in one line (left to the repair beside this session, or
to orient-all's round).

### 4. Reshuffle by default

No question (ADR 0036 d5): Lachy picked Reshuffle at every orient, so the audit flows straight into
the reshuffle (§ 5), which writes nothing before its gate but a Note's correction of a Priorities
card (§ 3.5), and whose grill he can stop at any question. The opt-outs come with the invocation
(§ Invocation forms):

- **Steer only** (`--steer`, or "steer only" in the arguments) — no reshaping: route the open work
  as it stands (§ 6), e.g. to schedule a serial rollout.
- **Look only** (`--look`, or "look only" in the arguments) — the audit was the deliverable; stop
  after § 3, with no writes of any kind: no drift fixes, no slot mend, no learned directory, no
  slot write.
- **An empty shape** (§ 3 Shape: nothing loose, unclear or unphased, no pull-ins, and no idea he picked to build) —
  nothing to reshuffle, so go straight to § 6's steering. A `Build it now` pick on the ideas Board (§ 3.6) is a loose
  item (reshuffle R1), so a shape that holds one is never empty and § 5 runs; § 6's garden record runs either way. A
  § 3.7 ruling that lands `reshuffle` is an item too (reshuffle R1, **His stop rulings**), so a shape that holds one is
  never empty either. A task he filed (reshuffle R1, **A task he filed**) is an item too, clear and phased or not, so a
  shape that holds one is never empty and § 5 runs; one in a frozen tier does not count.

**Drift fixes.** A default run and Steer only authorise them, as choosing Reshuffle did under ADR
0027; the § 3 Drift line is the notice, and `--look` applies none. Re-run
the reconcile step with `--apply --only <that project's saved dry-run file>` for each project whose
dry run listed unambiguous items, so the reshuffle never forms a roadmap on top of work Lachy saw
finished. `--only` writes just the items the § 2 dry run listed: a plain `--apply` recomputes and
can close work a live rollout landed between that dry run and the apply, which Lachy never saw.
Report any `New since review` items to Lachy as landed since the dry run and not applied (the next
orient lists them again), and any `Reviewed, not applied` items with their reasons:
`now ambiguous: …` needs his eye; `no longer drift (…)` is benign (closed or moved since, by the
rollout's ceremony or a mark-done). Neither is written, so both join the reshuffle's frozen
possibly-landed tier (reshuffle R1). Report a fix's landing as landed, never done (ADR 0078 d1): each
`Written` row `task <slug>: landed, carried (status: review)` is a fix at review until `prove` proves
it, and each `task <slug>: landed, carry-back owed (…)` row a done that prove carries back later; and
each `Skipped` line `phase <slug> left open: [[<task>]] lands carried (…)` is a phase left open until
that fix is proven (the vault's daily sweep closes it then), never a failed fix. If the saved file
is gone (`--only` exits 2), re-run the dry run, report its Drift line and apply from the new file.
Ambiguous items are listed for Lachy and never applied. A scoped target applies no drift fixes: it
reshapes one note, so the § 3 Drift line
is report-only for it. It goes straight to its reshuffle (`--look` still stops it after § 3).

**Unparseable slots.** Mended under the drift fixes' authority: a default run and Steer only, never
`--look`, a dry run or a scoped target. For each § 2 slot whose why starts `frontmatter does not parse`
(it names the line and key, `(line 7, next_action)`), run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/next-action.py mend <task>` once, `<task>` the
slot row's task column as it is (a path-form link's `Work/Tasks/x` included), never a hand Edit: it
quotes the plain value the YAML error names (a free-text value holding `: `, or a bare `"` inside
quotes) and re-parses the note before its one save. § 3's report was shown before this step, so each
result is reported as the mend runs, with the drift fixes' report. A `mended:<keys>` row is a call
made for him (Owner *technical*): one `Mended for you: [[<task>]] <keys> (technical: <the slot's
why>)` line there, never in the note's `## Decided for you` section; then the slot is read once
more. That is the only attempt. These are reported there too, for Lachy, each with its slot's why:
an `unmendable:` row, as printed; an exit 2, with its one `next-action:` stderr line quoted as
printed, never paraphrased (nothing was written); and a slot that still reads `unparseable`. A slot
whose why is anything else is left as § 3 named it.

**The learned directory.** A default run and Steer only also run
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/resolve-target.py --learn "<learn_dir>" "<note>"`
when § 1 held a `learn_dir`, where `<note>` is the vault-relative `note` field § 1 held with it (the
picked option's or the re-resolved target's; it carries a `/`, so the script resolves exactly that
file; never the bare name, which two projects can share), and report its one line; a refusal is
reported and never blocks. Look only learns nothing.

**Under `--backlog`.** The drift fixes and the mend run as on a default run, the mend once for each `unparseable` row
of the sweep, and then the sweep runs once more; no learned directory is written, and `--backlog --look` writes
nothing (`skills/orient/backlog.md` § B2, § B5).

### 5. Reshuffle

Run the reshape step in `${CLAUDE_PLUGIN_ROOT}/skills/orient/reshuffle.md`: the item set by reach
tier, the clear/unclear sort and proposal, the grill of what is unclear (which Lachy can stop at
any point), the one gate, the writes. With nothing to reshape (Lachy stops the grill at once and
the gate is empty), carry straight on to § 6. A task he filed is a row of R4 however early he stops the grill, so
with one in the item set the gate is never empty.

A task with an open fork (§ 2 Open forks) counts as **unclear** for R2 whatever its body says, so
R3's interview (`grill-me` or `grill-with-docs`, as R3 picks) puts each open fork and its evidence
to Lachy. His ruling is written into the task note at R5, after the gate: the respecced body
carries it, and one `## Notes` line per fork, `- <UTC ISO> orient ruling: <fork> → <ruling>`, with
`<fork>` worded as the end line words it, marks that fork decided. A fork he does not reach stays
open. Steer only skips this step, so its open forks wait for the next Reshuffle.

A task taken out twice (`taken_out_next: rewrite`, ADR 0070 d6) counts as **unclear** for R2 the same way,
whatever its body says: R2's **A task taken out twice** rewrites it from both take-outs' evidence and R5.2 removes the
marker. One taken out three times (`taken_out_next: you`) is frozen: it waits on Lachy's needs-you list.

**Under `--backlog`.** The reshuffle has no gate: B3's dispositions stand in R1 and R2's place, the decided record in
R4's, and R3's grill comes after the start (`skills/orient/backlog.md` § B3, § B4).

### 6. Route

**The missing thread** (ADR 0039 d7). Multi-session work with no thread leaves every session's close nowhere to log:
the consumer of a handoff finds no THREAD.md, and the work's story lands only in task notes. So before anything
below routes, a default or Steer-only run on a project or area target runs
`python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/thread-placement.py missing --project "<note>" [--project "<note>"]…`
once, one `--project` per note § 2 swept, after § 4's fixes and § 5's writes, so a phase the reshuffle has just
written counts. It prints one `missing: <repo>/THREAD.md — <detail> · fix: <fix>` line per project whose thread home
holds no thread while a phase of it has two or more open tasks, and nothing otherwise. For each distinct path it
names, create that `<repo>/THREAD.md` by `${CLAUDE_PLUGIN_ROOT}/skills/open/SKILL.md` § Creating a new thread, asked
of no one: this run is the go-ahead, as it is for the drift fixes. Its slug comes from the project's name, its
one-line scope from the project note, and its first Session log line is `- <YYYY-MM-DD>: thread created by orient —
<the line's detail>`; the repo's first close commits it (close step 7.1). Report `thread created: <path>` with the
line's detail. It runs before any handoff below, so a handoff's doc carries the thread's slug as its `thread:` and
the consumer's close finds the thread (close rung 2, or rung 3 in the repo). Look only and a dry run create nothing
(§ 3 names the § 2 audit's finding instead); a scoped target runs no check at all, as § 2 runs it no audit. A
non-zero exit is one `thread-placement:` line, never a blocker.

**The garden's record** (ADR 0087 d6). When § 3.6 put a Board, his picks are recorded once, before anything below
routes, whichever way the reshuffle ended: after R5's writes, after a declined gate or a stopped grill, or straight from
§ 4 on an empty shape; a run that ends before § 6 runs it first. It sends nothing when no pick asks for a record.
Otherwise it spawns the helper in record mode, with ADR 0087's record prompt (`<helper>` and `<path>` as in § 1.5) and
one line per record:

- `task | <idea path> | <task slug>` for each pair R5's Report names: a task R5.2 wrote from that idea, or the task R2
  found covering it;
- `idea-only | <idea path>` for each `Keep as an idea only`;
- `split | <_inbox file> | <its proposed split>` for each `Split it as shown`, the split as he saw it.

A `Build it now` that no Report pair holds (a row he dropped at R4, or a declined gate) sends nothing and is offered
again. Each reply line is reported as it stands. A failed spawn or no reply is one `garden:` line naming the records
not made, never a blocker: a written task's `ideas:` still keeps its idea from a second offer, and a covered idea whose
record failed is offered again, and its next orient finds it covered again.

**Freed by his Done** (p67-2, ADR 0034's 2026-12-16 amendment). On a default or Steer-only run on a project target,
before the fit test below, it takes the tasks § 3.7's `step-done` named and each task of § 2's stop-cards `freed[]`
(a left-out row whose hands-on step his Done cleared, on this orient or an earlier one). Look only and a dry run route
and remove nothing.

- **They are scheduled with no second ask about the step.** His Done is the go-ahead (Owner *gate*,
  `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 3), and the steer never names them. Schedule's Pre-flight still
  asks any decision its grade names: a held task was never graded while held, so it is graded as any task schedule
  takes for the first time.
- **Routing.** The fit test reads them as any cluster. Parallel-shaped ones join the parallel schedule's `--tasks`.
  Serial-shaped ones go to § 7 with `--tasks <row>[,<its waiting dependants>]`, decided as Autonomous for them alone,
  as `--backlog` decides it: the steer's answer, Hands-on or Not now included, never holds them, and under Autonomous
  or Mixed they join that project's one § 7 call.
- **The exit.** Before routing, orient copies verbatim each freed task's `## Left out at schedule` entries that hold
  `hands-on step`. Once § 6 is done with the task, it removes exactly those entries (and the section, when that
  empties it), whatever schedule decided, a task the fit test sent to the session lane and one § 6 kept out of every
  `--tasks` included; an entry schedule wrote during the call stays. The one exception is a task no schedule read (a
  § 0 stop, the uncommitted grill docs hold, or a run that ended before the call returned): its entries stay, and the
  next orient takes it as freed again. Its `## Hands-on steps done` bullets stay, the record of his Done.

**A task he filed and has not placed** (p83-1) goes into no `--tasks`: not the parallel schedule's below, not § 7's and
not **Freed by his Done**'s. That is every task whose `filed_by` still reads `lachy` once § 5 is done (he declined the
gate, or left its row waiting) or was never run: Steer only and Look only place nothing, since a steer says how he
spends his time, not that he agrees to a task's place. Each is named in the left-out list below.

- **Run the execution-fit test**, three-way, on each phase the reshuffle touched and on each other
  open cluster, and name its outcome: parallel-shaped, serial-shaped or session lane. Mixed sets
  split, as the fit-test doc says. Serial-shaped work on the plugin's own repo counts as session
  lane (the fit doc's ruling (c)).
- **Parallel-shaped → a parallel rollout, scheduled here.** Run
  `${CLAUDE_PLUGIN_ROOT}/skills/schedule/SKILL.md` with `--regenerate --tasks <members>`, naming
  exactly the members of the parallel-shaped phases (or clusters) on that repo: never a bare project
  run, which would also sweep up serial-shaped and session-lane phases and whatever the grill left
  unresolved. A task with an open fork (§ 2) is left out of `--tasks` until Lachy rules on it. A
  scoped target routes only the tasks its own reshuffle wrote. **At most one
  unfinished rollout per repo and project**, each project's in its own rollout clone (ADR 0064), and schedule
  § 0's unfinished-rollout check enforces it.
  `--regenerate` is orient's supersede policy: the check allows a supersede only for a paused rollout of
  this project, or a never-started one no lead holds (its unlanded tasks carry into the new one), and joins
  this project's running one, or one a lead holds (p74-4), and schedule § 0 finishes an interrupted supersede on
  its own.
  - **Schedule joined a running rollout** (`join`, ADR 0078 d6) → schedule added the tasks to this project's
    running rollout in place (schedule step 7's **Join**): orient writes no rollout, hands nothing off (§ 9) and
    starts nothing for it; it reports the Joined line and its holds, and the `--regenerate not applied` line its
    supersede policy draws.
  - **Schedule stopped at § 0** (one of its checks refused; for this check, another project's
    rollout on the repo, this project's draining or pre-protocol-5 one, two at once, or a live serial chain
    working the repo in place, where this run would share its index and HEAD (ADR 0042), any
    project's) → schedule stamped no task and
    wrote no new rollout note, so orient must schedule nothing and touch nothing else.
    The one exception is schedule's own: a `file` move or an `interrupted` finish that § 0 made
    before the refusal stays, since it completes a supersede an earlier run confirmed (an
    `interrupted` finish stamps the incomplete note, re-points task notes to it and closes out the
    prior rollout). Orient reports any such finish from schedule's output, never as "nothing
    written". The phases are written and wait; orient reports schedule's remedy and the tasks its
    `this run would have taken:` line names (each a row of the left-out list below), and names the next
    move: `/thread:status` (then `repair`) for a stuck rollout or a serial chain that has run,
    `status: dropped` on a never-started serial chain's note (dropping it frees its tasks) or run
    that chain, or a later `/thread:orient <project>` (`--steer` is enough) once
    the repo is free.
  - **Uncommitted grill docs.** If R3's grill left `CONTEXT.md` or `docs/adr/` changes
    uncommitted in the target repo, schedule nothing there either: every worktree branches from
    `origin`, which lacks them. Name them as the next move (land them through the repo's PR
    route), then an orient with `--steer` schedules.

  Schedule's own § 0 checks can still stop it with a named remedy, which orient reports.
  Schedule's Pre-flight (schedule § 1.5) may ask its decision round here (decisions and the sign-offs its grades
  name, never a confirm), and last its month-line question when the run looks set to cross the spend line (schedule
  § 1.5, p60-3), and leave Orient-graded, undecided or unsigned tasks out with their dependants, unstamped;
  orient reports them from schedule's summary.
  A serial rollout never takes parallel-shaped work; orient never re-implements the
  merge engine.
- **Serial-shaped and session-lane work → steer.** If any serial-shaped or session-lane work is
  left, steer it with `AskUserQuestion`, recommended option first (informed by the audit — e.g.
  no serial-shaped cluster → recommend Hands-on), in the Framing of `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`
  (Owner *yours*: how he spends his time on the project). A Hands-on recommendation hands work back to him, so its
  description says why: no serial-shaped cluster is left for a rollout to take:
  - **Autonomous** (offered only when a serial-shaped cluster exists) — schedule the serial-shaped
    clusters as a serial rollout (§ 7) while Lachy stays focused elsewhere. This answer IS the
    scheduling authorisation: no per-cluster confirm follows. § 9's execute handoff follows any
    note written, and the session-lane work stays where the reshuffle put it.
  - **Hands-on** — he has time for this project: if the best-focus item has a THREAD.md or capture
    task, run `open`'s pickup logic; else follow the task note's `## Launch` / `## Resume prompt`.
    No ceremony beyond that. Serial-shaped clusters stay unstamped.
  - **Mixed** (offered only when a serial-shaped cluster exists) — hand him the highest-leverage
    serial-shaped or session-lane item, as Hands-on does, AND schedule the remaining serial-shaped
    members as a serial rollout (§ 7). The handed item is left out of the serial `--tasks` list,
    and it is never a task § 6 just stamped.
  - **Not now** — leave the serial-shaped and session-lane work unstamped where the reshuffle put
    it.

  With only session-lane work, the options are Hands-on and Not now.
- **The slot write** (fill-blank only — estate ADR 0008 decision 4), after the steering answer:
  in every mode but Look only or a dry run, when the recommendation is a task note that stays
  open, run
  `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/next-action.py fill <task> [--action -]`
  (the line on stdin, grain rule and targets as
  `${CLAUDE_PLUGIN_ROOT}/skills/_shared/task-writer.md` § 4b), naming the task by its
  post-reshuffle filename. It fills only
  a blank or dead slot and a blank `next_action:`; a set slot is never
  overwritten — only a set-down or Lachy does that; the recommendation
  stays a proposal against it. Skip the write when Hands-on
  picks the task up through `open`'s pickup and it is a capture: that
  completes the capture, so the pointer would be dead the moment it landed.
  An ordinary task stays open there and gets the fill like any other.

- **The left-out list** (ADR 0078 d7), last, after the steering answer and the rollouts, whether or not a note was
  written: every open task this orient swept (§ 2; for a scoped target, the tasks its reshuffle wrote) that joined no
  rollout note this orient wrote is printed, none dropped or rolled into a count, under the heading
  `Left out of the rollout:`, one line each, `- [[<task>]]: <reason>`. Its reason is one of: `open fork: <the fork>` (§ 2 Open forks);
  `conversation-gated` (the weekly decision task's `decisions` tag names it; § 7 Exclusions); `in flight` (§ 2);
  `you filed it: it waits until you agree to its place at a default orient` (`filed_by: lachy` still on it, p83-1);
  `handed to you (Mixed)`; `Not now`; `held at your stop card (§ 3.7)` (a left-out row he left at its card);
  `hands-on step: <the step> (on your needs-you list)` (a row a hands-on step holds, p67-2);
  `Hands-on` (a serial-shaped cluster Hands-on left unstamped); `session lane`;
  `left out by schedule: <its line>` (a Pre-flight leaver, a gate, a branch collision, a `sessionLane` or `leftOut`
  row, each with schedule's own line); `would have taken: <schedule's refusal>` (schedule stopped at § 0, at § Serial path S3, or on
  uncommitted grill docs, so nothing joined); or one line of what actually held it. A task another project's work
  depends on is never left out silently: `waits-on.py write`, which every schedule (step 7, § Serial path S6) and
  every orient-all pass (§ 2) runs, rewrites every live rollout note's `## Waits on`, so the next of those runs puts
  its wait on the dependant's rollout note, whichever project's it is. An orient that leaves nothing out prints no
  heading.

**Under `--backlog`.** The parallel-shaped batches go to forked schedule runs under B6's answers, and the steer is
decided as Autonomous, with nothing put to him; B7's Left out section stands in for the left-out list
(`skills/orient/backlog.md` § B5, § B7).

### 7. Autonomous: a serial rollout

Under Autonomous or Mixed, run `${CLAUDE_PLUGIN_ROOT}/skills/schedule/SKILL.md` with
`--tasks <members>` **once per project**: each call's members are exactly that project's
serial-shaped members of the clusters § 6 named, less Mixed's handed item, plus § 6's **Freed by his Done**
serial-shaped rows and their waiting dependants (p67-2). Those get this call on any steer answer, his Done its
authority: under Hands-on or Not now, or with no steer put, the call holds them alone. Each member goes in
exactly one call, under the first project in its `projects:` that this orient swept, so no call
spans two projects: schedule's `projects:` filter is strict, and it writes one serial rollout note
per chain (schedule § Serial path). Never a bare project run: it would also sweep up the parallel-shaped and
session-lane phases (§ 6). Schedule's serial path decides chains
and surfaces (ADR 0040). The steering answer authorises every call, and § 9 follows each
note written. A project with nothing left gets no call, and orient says so. Schedule's Pre-flight (its serial
path's S3.5, schedule § Serial path) may ask its decision round here too (decisions and the sign-offs its grades
name, never a confirm), and last its month-line question when the run looks set to cross the spend line (schedule
§ 1.5, p60-3), and leave Orient-graded, undecided or unsigned members out with their dependants, unstamped;
orient reports them from schedule's summary.
Schedule's sign-ins (its serial path's S3.7, ADR 0074 d2) may put one `hands_steps` sign-in list and its check-again
question here, before any note is written: a sign-in, never a confirm. A server he will not sign in to now, or a
check that cannot run, leaves the rows needing it out with their dependants, unstamped. Orient reports each from
schedule's summary with its `sign in to <server>, then /thread:orient --steer` line. Schedule's S2.5 and S4 put no
question here, so a member held for an unsigned credential or irreversible gate leaves with its dependants,
unstamped, with its `unsigned gate` line, and orient reports it the same way (p56-3).

- **Exclusions** (kept out of every `--tasks`, each named with its reason in § 6's left-out list; the fit test already
  sends most of them to the session lane): conversation-gated tasks (need Lachy's input — say so, leave them for Hands-on or
  the next reshuffle's grill). The weekly Reflection's decision task (tagged `decisions`, § 2
  Decisions waiting) is conversation-gated and never goes into a serial rollout: Lachy decides it
  at Chorus's Thursday Reflection Routine. A task with an open fork (§ 2 Open forks: named by `fork for Lachy` in its
  latest orient end line, with no `orient ruling:` line for it timed after that end line) counts
  as conversation-gated at any age, and it stays out until Lachy rules on every open fork in a
  reshuffle grill (§ 5), which writes each ruling into the note; whatever route the task takes
  instead (Hands-on, a parallel rollout, a serial rollout, Not now), the ruling lines keep it
  decided. Also excluded: in-flight tasks (§ 2). A task whose playbook demands sign-off before
  external effects goes in with that gate declared (schedule § 3.5), so it is set aside, never run
  past (ADR 0008, ADR 0034); when that effect is a credential or irreversible gated input no bullet signs, schedule
  leaves the row out of the chain with its line instead (p56-3). A task whose note names a step only his hands can do
  (an account, his card, a headset) is held by schedule with its dependants (S2.5, p67-2): its step reaches him that
  day as a needs-you row, and on his Done it is scheduled with no second ask about the step (§ 6's **Freed by his
  Done**).
- **Schedule stopped at § 0, or on its serial path's plan or surface check** (S2, S3) → handled as
  in § 6: report its line and remedy; nothing is stamped.
- **Surface overlap or session lane.** A chain refused at S3 overlaps an unfinished parallel
  rollout's Project root: report the refusal lines and their remedy, and leave the members unstamped
  where the reshuffle put them; the next move is Hands-on or a later `/thread:orient <project>
  --steer`. A chain that overlaps a live chain is scheduled, with a WARN that they take turns by rank
  (ADR 0067 d4, d9): carry it to § 9's report. Members schedule
  sends to ruling (c)'s session lane (`serial-chains.py`'s `sessionLane`) stay unstamped: name them.
- **Uncommitted grill docs.** § 6's hold applies to any repo a member writes.

**Under `--backlog`.** Each serial fork runs under B6's answers, one per batch after every parallel batch, and its
note is listed at B8, on the Chorus Stage (off it, its Leg 1 is a paste-ready prompt) (`skills/orient/backlog.md`
§ B5, § B6).

### 8. Batches (retired)

ADR 0040 retired orient's child-agent batches (ADR 0023): orient spawns no child outside `--backlog`, save the garden
helper (§ 1.5, ADR 0087), and writes no prompt file, run journal, start claim, dispatch line or frontmatter stamp for
one; under `--backlog` it forks one
`/thread:schedule` run per batch (`skills/orient/backlog.md` § B5), never a retired batch. `dispatched:`
stamps and orient run lines already in task notes are inert history: § 2 In flight no longer reads
them, though an end line with an open fork still counts (§ 2 Open forks). Old run directories under
`.scratch/orient/` are left alone.

### 9. The execute handoff

When § 6 or § 7 wrote a rollout note, end with the execute handoff, decided and never asked (Owner *gate*: the
reshuffle routed the work to run, `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1; ADR 0057). One handoff per
parallel note written; a serial note (`shape: serial`) gets no handoff: name it, its chain and each row's launch, then
list it or print its start line (ADR 0076 d4). On the Chorus Stage (Chorus's `list_sessions` answers ToolSearch), list
it: run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py stamp-start --rollout <the note>`
from the note's engine root (`engine-snapshot.py resolve`), and print
`Listed: [[<slug>]] waits on the Waiting list; the Stage opens Leg 1 when there is room (decided: you scheduled it to run; say "not yet" to take it off)`
and its undo line; his "not yet" withholds the stamp (said after, the undo line removes it, unless Leg 1 has begun).
Off the Stage, stamp nothing, and print Leg 1's start line (`leg.py status`'s `restart.launch`) as its one start path.
For each parallel note, print
`Execute: a fresh session runs [[<slug>]] from <root> (decided: you scheduled it to run; say "not yet" to withdraw the handoff)`
(`<slug>` the note, `<root>` its Project root), then run **Fresh session** below, the decided move. Only his words
choose another of the moves: Here, Not yet or Start when ready. The one hold is a refused ladder file (schedule's
"Checklist — ladder refused" block: a settings file every call refuses, so no call could start; ADR 0048): then print
`Execute: held (the ladder file is refused, so every call would halt at its start); once it reads, say "hand it off"`
and hand nothing off. No other checklist holds it. With several notes, each gets its own handoff, and the last
handoff's closing line ends the turn.

- **Fresh session** (the decided move: a reshuffle has filled this context, and the lead runs best fresh) — run
  `${CLAUDE_PLUGIN_ROOT}/skills/handoff/SKILL.md` with its usual home, never the Project root's
  default-branch checkout (handoff-home.sh reads a rollout clone as its in-place twin; a doc
  committed on the root would hold the lead's first § 2.7 entry until its landing merged), through
  handoff's **Rollout launch.**, and this continuation: start in the Project root, then
  `/thread:execute [[<rollout>]]`. The Project root is the rollout clone the note names (ADR 0042),
  and execute § 2.8 halts a lead launched anywhere else. Handoff creates the visible task where the
  harness can, and labels it a manual handoff elsewhere. Its doc carries `launches: <slug>`.
- **Here** — on his word only: run `${CLAUDE_PLUGIN_ROOT}/skills/execute/SKILL.md` on the rollout note
  in this session, when this session was launched in the Project root
  (`bash "${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/self-rollout-check.sh" --launch-check <Project root> <this session's launch directory>`),
  and only when that check exits 0; otherwise it stays Fresh session and says why.
- **Not yet** — on his word, or held: name the rollout note and the `/thread:execute [[<rollout>]]` line, and stop.
  Said after the handoff, it is the handoff's withdrawal (handoff § Lifecycle).
- **Start when ready** — on his word: stamp `start: unattended` as a top-level frontmatter line just below
  `status:` on the rollout note § 6 or § 7 wrote (`_shared/vault-grammar.md` § Rollout start stamp), then
  end: nothing runs here and no handoff is made. Said after the handoff, it first withdraws the launch, by
  handoff § Lifecycle's `dismiss_task` rules, so no stamp ever sits beside a live launch: `dismissed`,
  `already_dismissed` or `not_found` (or no card, off the Stage) → the launch doc is removed and its removal
  landed, then the stamp; `already_started_by_stage` or `already_started` → no stamp, and it says a lead is
  already running; `already_kept` → no stamp, and it says his Defer keeps the doc. With no stamp it ends
  there. Once stamped, print the note, the `/thread:execute [[<rollout>]]` line (still valid by hand) and one line: the Chorus Stage starts a lead in its Project root once
  the note is runnable, and that lead's first `next` clears the stamp. It suits a run nobody will be
  there to start (the evening, a landing PR still queued). Outside a Chorus Stage nothing acts on the
  stamp, so it waits like Not yet. When he names the PR the start waits on (a grill's gating PR, say),
  run `python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/reconcile-rollout.py approve-queue --rollout <the note> --pr <owner/repo#N or its URL>`
  in place of the bare stamp, from the note's engine root (`engine-snapshot.py resolve`), and print its undo line:
  the note becomes an approved queue (`_shared/vault-grammar.md` § Approved queue), whose merge regenerates it and
  starts the new note with no confirm.

Execute's own runtime gate still applies wherever it runs. No rollout written → no handoff; § 6 or
§ 7 names why (a running or blocked rollout, uncommitted grill docs, a schedule blocker, or a surface
overlap with a live chain).

**Under `--backlog`.** No handoff is made and nothing is put to him first: each parallel note is stamped by
`stamp-start --backlog`, each serial note is listed on the Chorus Stage by the same `stamp-start --backlog` (off the
Stage its Leg 1 is a paste-ready prompt), and his questions follow the start (`skills/orient/backlog.md` § B7, § B8,
§ B9).

### 10. `--debrief` (retired)

`/thread:orient <target> --debrief` stops at the top of § 1, before the resolver runs or anything
is asked, and prints
`--debrief is retired (ADR 0040): orient dispatches no batches; run /thread:orient <target>`, with
`<target>` replaced by the arguments as given, less `--debrief` (nothing when no other argument was
given). It resolves, asks, reads and writes nothing.

## Don't

- **Don't turn a reported fork into a task.** A `fork for Lachy` end line is Lachy's decision
  (grill-me): § 3 surfaces it, § 5's grill puts it to him, and § 6 and § 7 hold the task back
  until he rules. Nothing spawns a task for it: his ruling, written into the note as an
  `orient ruling:` line, is what decides it.
- **Don't route in-flight work again** (§ 2): it is already under way. Don't stamp or write anything —
  the slot write included — in Look only or dry runs.
- **Don't reshuffle in-flight work.** Its scope, phase and body are frozen, since its rollout or session works from
  them; only new members may
  join its phase (`reshuffle.md` R1).
- **Don't write before the reshuffle's gate**, drift fixes, the unparseable-slot mend, the learned
  `repos:` entry (§ 4) and the
  Priorities card with the Notes that correct it (§ 3.5) aside. The gate is where Lachy sees the reshuffle before
  anything lands. The garden's idea pass (§ 1.5) is no orient write: it is the idea pass's own run, inside its garden
  alone, and the garden's record (§ 6) runs after the gate. § 3.7's answers land before the gate through their own
  writers, with the seen stamp: they are his acts on his rollouts' stops, not the reshuffle's.
- **Don't read an idea, inbox or trail note in this context**, and don't run the idea pass here: § 1.5's helper alone
  reads and writes the garden and hands back its lines (ADR 0087 d3).
- **Don't recommend more than one focus item**, and don't pad the audit —
  headline, balls in the air, drift, shape, one recommendation, then the reshuffle (§ 4): every extra item spends
  his attention on a call he did not ask for.
- **Don't re-implement siblings or the engine.** Hands-on focus runs `open`'s
  logic; parallel- and serial-shaped work go to schedule (the execution-fit test
  decides, hard); execute runs only through the execute handoff.
- **Don't put parallel-shaped work in a serial rollout**, and don't schedule a bare project run (always `--tasks`):
  the execution-fit test decides the shape, hard, and a bare run sweeps up every shape at once (§ 6).
- **Never a second unfinished parallel rollout per repo and project, and never another rollout's
  lifecycle**: schedule
  § 0 supersedes only what its unfinished-rollout check allows (this project's, paused, or never
  started with no lead holding it); this project's running one, or one a lead holds, is joined (§ 6); anything
  else waits (§ 6). Two would share one clone's
  worktrees, canary windows and default branch (ADR 0064), and another rollout's lifecycle is its own lead's. § 3.7's
  acts (a sign-off, a defer, a hand-back, a Felt check, a restore or dismiss, a repair on his words) are his answers
  landed through the needs-you writers, no lifecycle move: the rollout's own lead still runs it.
- **Don't mark a hands-on step done on anything but his word** (p67-2): a step's Done is his, written as its
  `## Hands-on steps done` bullet at § 3.7, never inferred from a signed gate, a merged task or a note's prose.
- **Don't use orient for a single live thread** — that's `next`.
- **Under `--backlog`, don't put a question before the start, or start a serial note**: its questions come last, a
  serial note is listed on the Chorus Stage at B8, never started through `create_thread`, and it never runs
  `/thread:repair` (`skills/orient/backlog.md` § B8, § B9).

## Steps that need no ask

The reads and read-only commands this skill runs (`resolve-target.py` without `--learn`, `next-action.py read`, the
reconcile dry run, `thread-placement.py audit` and `missing`, a plain `declared-check.py run`, `garden.py find`,
`unfinished-rollout.py stop-cards`, `git status`
and `git log`;
`backlog.md` and `reshuffle.md` included), and a re-run of one that died on a network error, are taken on your own:
none of them writes anything. Only the *yours* questions this skill names reach Lachy
(`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1).
