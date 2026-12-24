# task-writer — the shared capture engine

The single spec for writing the **task floor**: the self-contained Obsidian
task that `thread:stash` and `thread:defer` always produce (and that
`thread:next` produces when dispatching to either). Route skills MUST follow
this spec rather than re-deriving task shape — any change to capture behaviour
lands here, once.

Invariant (ADR 0001): **the task is complete on its own.** A cold session — any
harness — must be able to resume the work from the task file alone.

**Plugin root.** This spec is read as a file, never rendered: run its commands by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

## 1. Resolve the project

The task is never orphaned and never lands in `_Inbox/`, since a task with no
project reaches no project's orient or schedule. Resolve `projects:` by
task-home's rule: the **Linking to a project** bullet of
`~/.agents/knowledge/task-home.md`, the one ordered rule for where a task
links. Read it there and follow it; where a line here words it differently,
task-home's holds. § 1.1–1.5 below name its items (1)–(5), in its order:

1. **Repo match**: a `repos:` entry that is the current path or a folder
   above it (`~` expanded to `$HOME`), read from task-home's two globs with
   `Work/Projects/Archive/` skipped. When several match, the longest entry
   wins, so a cwd inside an umbrella's experiment folder resolves to the
   experiment, not the umbrella.
2. **Active THREAD.md**: on no match, or a tie (two notes naming the same
   entry), the project the active THREAD.md names.
3. **Conversation scope**: else the project the conversation is clearly
   scoped to.
4. **Two or three likely notes**: else the likeliest, its pick named (its
   one question below).
5. **Umbrella, then area**: with no likely note, the umbrella that fits
   (`[[Obsidian Vault]]` for vault and agent-system work, `[[Personal admin]]`
   for life admin, the rest as task-home lists them), and only when none
   fits, the area note.

What is task-writer's own:

- **Item 4's question.** Owner *yours*, by
  `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`: `AskUserQuestion`
  offering the likely notes, put only when they differ in what he would
  want; else decided and the pick named.
- **A follow-up never asks.** A follow-up filed under § 4c never stops on
  item 4's question: § 4c decides it and names the pick.
- **The shape.** `projects: ["[[<Project>]]", "[[<Area>]]"]`, project first,
  area for roll-up (§ 4), as task-home sets it.

## 2. Dedup — a re-capture is an update, not a new file

Before writing, look for an existing **open** capture for this same thread:

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/next-action.py captures \
  [--slug <slug>] [--thread-file <abs path of the THREAD.md>]
```

It lists the thread captures — open, `thread`-tagged tasks directly under
`Work/Tasks/` (inline or block-list `tags:`) — one
`capture <task> <status> <match,…>` row each, the match adding `marked`
when the task carries § 4's `capture: continuation`, and `slug` or
`thread-file` when the capture is named `<slug>` or names the THREAD.md. A
follow-up or rollout task that merely links the THREAD.md is not a capture
and is never listed. Then read the captures: one whose slug matches, or
whose Notes link the same `THREAD.md`, or whose resume prompt describes the
same work. Sort what that finds into marked matches (the row's match
includes `marked`) and unmarked ones, then take the two steps below in
order: step 1 acts on each unmarked match, step 2 writes the capture, once
per run. A marked and an unmarked match found together never pull two ways.

1. **Each unmarked match** (a capture written before the marker existed, or
   a backlog task that carries the `thread` tag and the thread's link) →
   leave it **untouched**, its `scheduled:` and day-page line included, and
   report it as `capture left open (unmarked): [[<slug>]]`, the line
   `thread:handoff` uses. Several unmarked matches (a pre-marker capture plus
   a backlog task carrying the link, say) → each one is left untouched and
   reported on its own line. No unmarked match ever causes a write, and
   nothing upgrades an unmarked task to a marked one. The safe failure is a
   leftover task for Lachy to settle, never a lost one.
2. **The capture, exactly one per run:**
   - **Found, and its match includes `marked`** → **update it in place**:
     refresh the summary + resume prompt, set/move/remove `scheduled:`,
     rewrite § 4b's two fields, leave `captured:` as the original date,
     and keep an existing `fixes:` line (§ 4). That
     in-place update is the capture, whatever unmarked matches sit beside
     it. Only a marked capture is ever updated in place.
   - **No open marked capture found** → write one fresh marked capture under
     a slug no unmarked match holds. A fresh capture is written only when
     the search above found no open marked capture for this thread, and a
     run writes at most one fresh marked capture, never one per unmarked
     match.

Never write a second marked capture for the same thread. Re-deferring a
marked capture is a reschedule, not a new capture.

## 3. Resolve the day (`defer` only)

Deterministic rules, `Australia/Melbourne`:

- Bare `defer` → tomorrow.
- A named day (`monday`, `fri`, `next tue`) → the **next future** occurrence,
  never today: `defer monday` said on a Monday means +7 days. `next tue`
  means the same as `tue`.
- An explicit date (`2026-07-20`, `20 jul`) → that date; refuse past dates.

Never do this arithmetic in your head: run the resolver, which applies these
rules on the Melbourne calendar date (DST-safe, any OS):

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/resolve-day.py [<day>]
```

- **Accepted `<day>`** (case-insensitive): absent or `tomorrow`; a weekday
  (`monday`/`mon` … `sunday`/`sun`, optional leading `next`); `YYYY-MM-DD`,
  `D mon` or `mon D` (English month name or 3-letter abbreviation; year = the
  current Melbourne year). Normalise any other phrasing to one of these first.
- **Exit 0** → one stdout line `YYYY-MM-DD Ddd` (e.g. `2026-09-25 Fri`): the
  date is `scheduled:` and the day note's stem (§ 3b); `Ddd` is what § 7 echoes.
- **Exit 2 with stderr starting `resolve-day:`** → the input was refused
  (unparseable, or before today). Apply the rules above: say a past date is
  refused, and a day that can't be resolved is a stash, not a guess.
- **An error naming a `/skills/…` path** (`python3`'s `can't open file
  '/skills/…'`, exit 2) → the root was never exported, so the resolver did
  not run: export it and re-run by `plugin-root.md` rule 4. It is neither a
  refusal nor the by-hand case below.
- **Exit 3, or the resolver can't run at all with the root set** (no
  `python3`, the script missing even with the root exported by
  `plugin-root.md`, any other status) → compute the date by hand from these
  rules and state that interpretation explicitly in the § 7 confirmation —
  never silently. Exit 3 means no tz data: `python3 -m pip install tzdata`.

The confirmation ALWAYS echoes the resolved date (§ 7) so a parse surprise is
visible immediately.

The weekly Reflection's decision task is unscheduled and reaches Lachy at
Chorus's Reflection Routine, never through a day page (ADR 0037 d5).

## 3b. Make it visible on the day page (`defer` only)

`scheduled:` frontmatter alone is INVISIBLE — the day note's `## To do`
checklist is the surface Lachy actually works from (2026-07-30 feedback: a
deferred task he could not see on the Monday page). After writing the task
file, put a line on the target day's note:

1. **Locate the day note**: glob `~/repos/obsidian/Days/*/*/*/<YYYY-MM-DD> *.md`.
   If missing, create it at
   `Days/<YYYY>/<month-folder>/<YYYY>-W<ww>/<YYYY-MM-DD> <ddd>.md` from
   `_System/Templates/Day.md` — ISO week number; the month folder is the month
   of that ISO week's **Sunday** (so 2026-07-30 Thu lives under
   `2026-08/2026-W31/`).
2. **Append under `## To do`** (create the section above `## Notes` if absent):
   `- [ ] [[<slug>|<Short human title, incl. deadline if one exists>]]`
3. **Dedup**: skip if any line linking `[[<slug>]]` already exists in the note.
   Re-deferring moves the line — add to the new day, remove the unchecked line
   from the old day's note.

## 4. Task file shape

Path: `~/repos/obsidian/Work/Tasks/<kebab-slug>.md`. Slug: ≤5 words, names the
topic (`narcissus-mirror-shader-fix`, not `continue-working-on-thing`).

```yaml
---
tags: [task, <area>, thread]
capture: continuation          # the writer's marker — always, stash and defer alike
status: open
priority: normal
projects: ["[[<Project>]]", "[[<Area>]]"]
scheduled: <YYYY-MM-DD>        # defer only — OMIT the line entirely for stash
captured: <YYYY-MM-DD today>
launch: <cc-* alias>           # qualifying tasks only — OMIT when no alias applies
fixes: ["[[<landed task>]]"]   # OMIT unless the task fixes landed work
speed_fix: "<citation>"        # OMIT unless the task is a Speed fix
---
```

- `<area>` tag = lowercase area (animately, art, skate, vault, life…), the
  same denormalisation every task carries.
- `launch:` = the `cc-*` launch-alias literal (e.g. `cc-animately-seo`) when
  the capture **qualifies for launch context** — any concrete signal: the
  project has a repo, the work needs named MCP servers, or live
  branch/worktree state exists (a stash/defer from a repo session almost
  always qualifies). Inherit the project note's `launch:` default as a prior,
  then fit-check it for this task. Omit the field when no alias applies.
  Threshold, fit check, canonical templates:
  `~/repos/workspaces/_shared/knowledge/task-launch-context.md`.
- `thread` marker tag = this is a thread capture; makes dateless stashes
  queryable (`/weekly`'s Stashed-threads pass depends on it). Documented in
  `_shared/knowledge/obsidian-schema.md`.
- `capture: continuation` = the writer's marker: this task is the thread's
  set-down next move, written by stash or defer. The `thread` tag alone does
  not say that (a backlog task can carry it and the thread link too), so
  `thread:handoff` § Open captures supersedes **only** a task carrying this
  line. Only a fresh stash or defer write stamps it; § 2 never adds it to an
  existing unmarked task. Nothing else (a close follow-up, a rollout or
  phase task) ever carries it.
- `fixes:` = set only when the task repairs work that already landed (its
  task is `done`, merged or archived) and should not have needed the fix:
  an **Escape**, as the plugin's `CONTEXT.md` defines it. It names the task
  that landed, by slug: the note whose PR merged. A member that schedule
  step 4.5 folded into a combined note is accepted, because it resolves
  through its `merged_into:`. It is never a phase, a rollout or a capture,
  and never marks planned follow-on work. A list or a scalar both read. The
  Reflection's score counts it against the rollout that landed the task, so
  Quality can see it (ADR 0037 d7).
- `speed_fix:` = set only when the task is a **Speed fix** (the plugin's
  `CONTEXT.md`; ADR 0084 d4): it goes first by itself, and schedule holds the
  rest of its project's queue until its phase's release lands. Its value cites
  the measured cause, in one of the three evidence forms
  (`skills/_shared/vault-grammar.md` § Speed fix hold is their one copy):
  - `docs/audits/<file>.md row <N>`: a suite audit's ranked change.
  - `docs/audits/<file>.md cause <words>` or `docs/audits/<file>.md#<anchor>`: a stall audit's cause.
  - `time-lost <id> [<class>]`: a Time-lost ledger line by its `id`.
  Anything else (`true`, an ADR decision, prose) is refused: the task is then
  an ordinary task, held like any other, and nobody is asked.
- Typed values: dates as `YYYY-MM-DD`, wiki-links quoted.
- `next_action:` is not in this template: § 4b's script adds it to every
  stash and defer, quoted safely. Don't hand-write it.

## 4b. Next action — every set-down writes both fields

Estate ADR 0008 (`~/repos/workspaces/_shared/docs/adr/0008-next-action-slot.md`,
decisions 4, 5 and 6; vocabulary `~/repos/workspaces/_shared/CONTEXT.md`
§ Next action). A **set-down** — `thread:stash`, `thread:defer`, and
`thread:close` when it has a next task — writes two fields, overwriting
whatever is there: **the most recent set-down wins.** Stash runs this
exactly as defer does; stash is defer without a date, and either way it
names where the project is picked up. `/thread:open save` is not a
set-down and writes neither field.

**The line.** `next_action:` is one line, verb-first, one physical action
("Find the council's phone number"), taken from the resume prompt's
`Next move:` line (§ 5). A `Next move` that strings several steps together
gives its first physical one. A re-capture (§ 2) rewrites it with the new
`Next move`.

**The write — never by hand.** After the task file is written (§§ 4–5):

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/next-action.py set-down \
  ~/repos/obsidian/Work/Tasks/<slug>.md --action - <<'EOF'
<the line>
EOF
```

`--action -` takes the line on stdin, so an apostrophe or any other
character needs no escaping; never put the line in shell quotes.

It sets the task's `next_action:`, then, for every link in the task's
`projects:`, sets `next_task: "[[<task-basename>]]"` on that project note:
the one note the link resolves to (as Obsidian resolves it) under
`~/repos/obsidian/Work/Projects/**` (never `Archive/`) whose `tags:` include
`project`. The task file goes first, so the pointer never lands before its
target. It reads frontmatter with PyYAML, changes one line per note, and
re-parses every edit before saving: any change to another key, or YAML
that no longer parses, is refused. It skips (never guesses at) an area
landing note (`tags: [area]`), an archived, ambiguous or noteless link, or
a note it cannot edit safely. Each outcome is one output row
(`project … written`, `skip <link> <reason>`). Exit 2 refuses the whole
write and changes nothing: a dead task (the pointer would be dead), or an
action that is blank or spans lines. Exit 3
means no vault or no PyYAML (`python3 -m pip install pyyaml`). Either way
the capture stands: say `Next action not written: <stderr>` in the
confirmation, and never retry the write by hand: the script's re-parse guard is
what keeps an edit from breaking frontmatter, and a hand edit has none. An exit 2 with `python3`'s
`can't open file '/skills/…'` is not that refusal: the script never ran, so
export the root and re-run the same call by `plugin-root.md` rule 4, then
apply the rules above to that run.

**Close's form.** `close` writes only when the thread has a concrete next
task, and never invents one. It stands down entirely — neither field — while
a pending handoff doc owns the thread's continuation (ADR 0017; a Rollout
launch's `launch` doc owns nothing). Otherwise
its task is matched **concretely**, first hit wins: (1) this thread's
capture — the one row of `captures --slug <thread slug> --thread-file
<THREAD.md> --for-close`, run in close's step 5, before step 7.6 creates
any task (the flag keeps only a capture named for the thread or naming its
THREAD.md; a capture that merely describes similar work never qualifies);
(2) the one task THREAD.md's Resume instructions name by `[[link]]` as the
next step (a rollout task, say); (3) the one follow-up this close files
(§ 4c) that carries the thread's next step. A loose end never qualifies. A
task this close marks done (`close/SKILL.md` § A finished task closes
itself) is never the match: the rule skips it and the next rule is tried.
Its `--action` is the next step this close writes into THREAD.md's Resume
instructions — never an older capture's `Next move:`, which may be stale.
No such task, or more than one with nothing to choose between them →
write neither field and leave every project slot as it is.

**Close's Now.** Close only, after its set-down exited 0, with a thread
active: it refreshes the `## Now` section of the project notes that
set-down targets. The agent writes, the script places. The agent's block is
at most five lines in plain words, taken from THREAD.md's Where we are as
close's step 4 left it. Its first line is exactly
`As of <today>, from the thread:`, and it holds no blank line, heading,
fence or closing line (`**Next task:**`, `**Thread:**`, `**History:**`):

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/next-action.py now \
  ~/repos/obsidian/Work/Tasks/<slug>.md \
  --thread-file <abs path of the THREAD.md> --text - <<'EOF'
<the block>
EOF
```

`--thread-file` is the active thread's resolved file, the same path step 5
passes to `captures --thread-file`. From a rollout clone it is the in-place
twin's THREAD.md (`open/SKILL.md` § Repo-thread lookup, its **Rollout
clones** rule), never the clone's copy, which no Now names. The run runs
from the one dated opener in the `## Now` section, `As of <date>, from the
thread:` (the block's own first line), to the first blank or closing line;
a hand paragraph opening `As of last week` is no run. The thread guard: a
note is written only when the lines the write keeps name that thread file,
so a task linking two projects never writes one thread's state into the
other's Now. The kept lines are the section outside the run it replaces
(in practice its closing `**Thread:**` link), never the old run, whose
text may name another thread. Another thread's Now, or one naming none, is
`skip <link> not this thread's Now`. The match is recorded here and in the
script's docstring: a substring of the kept lines, in the raw,
`~`-expanded or percent-encoded (`%20`) form, never followed by another
path character, so `THREAD.md.bak` never counts and a sentence-ending `.`
does. The script replaces the run and keeps everything else. A Now holding
only its closing line gets the block above it; a Now with no dated opener
is left alone. It never adds a `## Now` to a note without one. Close only:
stash and defer leave the Now alone, because they never rewrite Where we
are. On exit 2 or 3, say `Now not written: <stderr>` in step 8 and never
edit the note by hand: the thread guard above is what keeps one thread's state out of
another's Now. An exit 2 with `python3`'s
`can't open file '/skills/…'` is not that refusal: export the root and
re-run the same call by `plugin-root.md` rule 4, then apply these rules to
that run.

This section is the only overwrite by an agent. Every other writer fills a
blank slot only, with `next-action.py fill` (orient's rule: `orient/SKILL.md`
§ Route, the slot write), and pickup clears neither field (`open/SKILL.md`, the
`[[<task>]]` pickup's step 3). Lachy edits either field any time.

## 4c. Follow-ups — undated, filed without asking (ADR 0077)

Any agent files a real follow-up as an undated task in its project's list,
without asking: concrete work, outside the continuation (a pending handoff
doc's work is the doc's, `close/SKILL.md` § The handoff owns the
continuation), and not already tracked. Close's step 6 files its loose ends
this way, its landing's **Filing** task is one, and so is a follow-up any
agent finds mid-work.

- **Dedup first.** Read the project's open tasks in
  `~/repos/obsidian/Work/Tasks/` (never `Archive/`) for the same work. A hit
  means no file: the filer's report names it `already tracked: [[<task>]]`.
  Under a Leg, `leg.py file-followup` is called only for a candidate that
  passed this read.
- **The project, decided.** Resolve it by § 1. Where § 1 would stop on item
  4's question (two or three likely notes, such as a `repos:` tie, with no
  THREAD.md or conversation scope to pick one), decide instead, in this order: the session's own
  project (the worked task's, or the active thread's) when it is a
  candidate; else the candidate closest to the follow-up's subject (its
  title, scope line or `repos:`); else the first candidate by note path. The
  pick is named on the `tasks filed:` line, as
  `[[<task>]] in [[<Project>]] (decided)`. With no candidate at all, § 1.5's
  umbrella, named the same way. Under a Leg, the chain's project, as
  `leg.py file-followup` writes it. A misfiled follow-up moves with one edit
  of its `projects:`, so the project is a technical call, decided and named,
  never his to answer first (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`
  § 1).
- **Shape.** §§ 1 and 4, with no `thread` tag and no `capture:` (those mark a
  stash or defer capture), `status: open`, and no value in `scheduled:` or
  `due:`, so it never reaches a day page; a § 5 **Lean capture** body;
  `fixes:` per § 4 when it fixes landed work.
- **A date only when Lachy asks.** A task gets `scheduled:` or `due:` only on
  his word: `thread:defer` (§ 3), or his "put this on Friday" (ADR 0077 d2).
- **One count line, never a menu.** The filer reports what it filed in one
  line (close's step 8 `tasks filed:` line) and puts nothing to him first.
- **No marker, batch or expiry.** An agent-filed task carries no marker and
  waits on no review: orient-all's Drop grade is the pruning (ADR 0077 d3 and
  d4; `readiness-grade.md` § The grade).

## 5. Body — everything lives inside

```markdown
## Notes

<1–3 lines: where the work is right now, and why it was set down.>

**Thread:** [THREAD.md](<absolute path>) · state: <state>   ← only if one exists
**Set down:** <YYYY-MM-DD> from <workspace/project context>

## Launch                                                    ← qualifying tasks only

- **Launch:** `<cc-* alias>` (Codex: `<cx-* twin>`)          ← or: `claude` from `~/repos/<path>`
- **Repo:** `~/repos/<path>` — branch `<name>` (WIP)         ← live state / real constraint only
- **MCP:** required `mcp__<ns>__*`, …; optional `mcp__<ns>__*`

## Resume prompt

Paste into a fresh agent session:

​```
You're picking up "<title>", set down on <date>.
Launch: <cc-* alias>   (Codex: <cx-* twin>)                      ← qualifying only
Preflight — before any work: verify each required namespace has   ← qualifying only,
tools loaded (mcp__<ns>__*, …) and make one cheap authenticated      MCP-needing tasks
call per namespace; if any is missing or unauthenticated: STOP
and report exactly which — do not proceed without it.
First: you now own this work — mark the capture done: set `status: done` and
set `completed: <today>` in ~/repos/obsidian/Work/Tasks/<slug>.md.
Context: <2–4 lines of state — what's built, what's decided, what's blocked.>
Read first: <the worked task's note path, if any; THREAD.md path if one exists; 1–3 key file paths>
Next move: <the single concrete next step>
​```
```

The `## Launch` section and the Launch/Preflight prompt lines appear only when
the capture **qualifies** (any concrete launch signal — see § 4 `launch:`);
non-qualifying captures keep the original shape exactly. Preflight guards two
distinct failures: namespace absent (wrong profile) and
connected-but-unauthenticated (expired OAuth — the silent-degrade case).

The **close-the-capture instruction runs first once preflight passes** (pickup
auto-complete, ADR 0001 consequence) — deliberately *after* preflight, so a
failed pickup never marks the capture done. It's inside the prompt so it works
even when pasted into a non-Claude harness. `/thread:schedule` step 8 matches
its `mark the capture done` wording to flag a capture-shaped note before engine
agents read it, so keep that phrase when rewording the line. If the work is
conversation-gated (needs Lachy's input before an agent can act), say so
explicitly in the Notes line — this is what keeps `/thread:schedule` from
sweeping it into an autonomous rollout.

**The worked task.** When the session being set down was working an existing
vault task that is not itself a capture (picked up with `/thread:open
[[<task>]]`, by orient's Hands-on, or through a capture or handoff that named
it), the Resume prompt's `Read first:` line names that task by its absolute
path, `~/repos/obsidian/Work/Tasks/<task>.md`, first. Pickup leaves such a
task open, so this line is how a later session that picks up this capture and
finishes the work reaches it: `close/SKILL.md` § A finished task closes
itself counts a task the capture's Resume prompt links as opened (route (c)).
Without it the task stays open after its work is done. A § 2 re-capture
keeps the line.

**Lean capture.** The task note is a pointer to the work, not a store for it.

- **Scope.** The rule binds every task this spec shapes: stash and defer
  captures, and follow-ups filed under § 4c.
- **Ceiling.** `## Notes` holds at most **10 non-empty lines**, counting every
  non-empty body line up to the next heading, the `**Thread:**` and
  `**Set down:**` lines included — the same 10-line limit the vault's
  `check-research-landing` guard applies to research-family sections; the
  hook does not police `## Notes`, this spec does.
  - The ceiling counts only the `## Notes` body lines this spec writes
    (capture and § 2 re-capture). Handoff's `Superseded by handoff` Notes
    line is a lifecycle marker on a closed capture, so it is exempt.
  - A re-capture under § 2 rewrites Notes in place and never appends past the
    ceiling.
  - A capture may already carry a `## Findings` or `## Research` section from
    before this rule. A § 2 re-capture leaves any pre-existing
    research-family section untouched — never deleted, moved or condensed,
    since it holds no line this spec writes — and the route lands it, as
    unlanded research below. Only that landing's fold (research-landing.md's
    Step 1, applied to the capture that holds the section) may then move it,
    and it moves only research an agent wrote, whole, into the digest. A
    section he wrote himself stays where it is, and the landing copies it into
    the digest (estate ADR 0026); a section whose author the agent cannot tell
    is treated as his.
- **Resume prompt.** Its `Context:` stays at 2–4 lines.
- **No research on the note.** No research-family section goes on the task
  note: no `## Findings` or `## Research` heading, no tables of results, no
  logs, no transcripts. One write is not this spec's: the headline
  research-landing.md puts on a § 4c follow-up that is the landing's item
  (below), held to the vault hook's ceiling.
- **Research pointer.** Research worth keeping gets at most one pointer line:
  an already-landed digest under `Library/Research/Digests/`, a THREAD.md
  section, or `left in conversation`. The last two are written only when the
  landing below left no digest on disk.
- **Research is saved, never offered** (estate ADR 0026). A route that holds
  unlanded research worth keeping lands it itself, per
  `~/repos/workspaces/_shared/knowledge/add-writers/research-landing.md` (its
  Step 0: research saves without asking, and the agent judges what is worth
  keeping and leans to saving), so the task's pointer names the digest.
  - **Who lands.** The exit routes only: stash, defer and close, close for a
    follow-up its step 6 files. Any other § 4c filer (a follow-up an agent
    finds mid-work, close's landing's **Filing** task) is no route: it lands
    nothing under this rule and prints none of its rows, and it writes the
    task with at most the one pointer above. Research such a filer holds is
    still saved without asking, by research-landing.md on its own account
    (its Step 0, whose Save line ends that session or rollout), and the
    pointer then names that digest.
  - **What is landed.** Only research not yet landed is landed: a THREAD.md
    section, or the part of one below its `Landed:` line; research left in
    conversation that this conversation has not already saved; or a
    pre-existing research-family section left untouched above, on a note
    whose pointer names no digest — never for an already-landed digest, never
    the part of a THREAD.md section above its `Landed:` line, never research
    he marked off the record. When the agent cannot tell whether research was
    landed (a section rewritten above its mark), it lands it: the digest
    accretes, so a second landing costs one dated section and a missed one
    loses the finding. A route that shapes no task lands nothing under this
    rule.
  - **The item.** research-landing.md's Step 1 picks the note the headline
    goes on: the note he will open to act on the research. Two notes are never
    the item, since each is done before he would act from it: a stash or defer
    capture is never the item (pickup marks it done), and neither is a task
    this close flips done (close's flip set, fixed before any task is filed).
    In order: a § 4c follow-up when the research is about its own work; the
    worked task (above) while it stays open; the project's note; else the item
    Step 1 names or creates.
  - **Order.** The digest and its index line first. Then the task, its pointer
    naming the digest. The headline is written with the digest when its note
    already exists, and after the task when a § 4c follow-up is the item.
  - **The landed mark.** Once the digest is on disk, a landed THREAD.md
    section gets one line as its last line, `Landed: <digest path>`: what sits
    above the mark is landed, and lines below it are unlanded research again.
    A later landing of those lines is research-landing.md's Step 3 follow-up,
    a dated section appended to the digest the mark names, never a sibling
    file, and the mark moves to the section's new last line. Stash and defer
    write it with § 6's THREAD.md update; close writes it with its own thread
    update (close step 7), so the line rides that write and its commit.
  - **The Save line.** The route's own confirmation prints one per save (what
    was saved, the note it landed on, a link to the digest):
    `research saved: <what> → [[<note>]] · digest [[<digest>]]` — for stash
    and defer that confirmation is § 7, for close it is close's "What landed"
    report. A follow-up landing prints the same line. An Eagle load adds
    research-landing.md's Eagle line.
  - **A landing that fails never blocks the exit.** It is reported in the same
    place, once, as a statement: never retried, never put to him. The task is
    written all the same.
    - The digest is on disk and a later write failed (the headline a hook
      blocked, the index line, the fold or copy, an Eagle load): the pointer
      still names the digest, and the row is
      `research saved in part: <what> · digest [[<digest>]] · not written: <part> (<why>)`.
    - No digest is on disk: the pointer is the THREAD.md section or
      `left in conversation`, no mark is written, and the row is
      `research not saved: <pointer> (<why>)`.
- **Other homes.** Long state belongs in THREAD.md, per § 6. A live
  continuation belongs in a handoff doc (`thread:handoff`).

## 6. THREAD.md — optional upgrade, never manufactured

- Thread already exists → update it: set `state:` per
  `${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md` § Thread state
  (stash → `parked`, defer → `paused`) and `last_touched:` to today, move a
  shared thread's INDEX line to that group with `last:` today, and add the
  session log line
  `- YYYY-MM-DD: set down via thread:<route> → [[<task-slug>]]`; link it from
  the task. When § 5 **Lean capture** landed a section of it, write that
  section's `Landed: <digest path>` line (its last line) in this same update.
- No thread + work is **thread-worthy** (8+ substantive turns, deferred
  decisions, artefacts) → create one from the canonical template
  `~/.agents/skills/thread/THREAD-template.md` at the location
  `${CLAUDE_PLUGIN_ROOT}/skills/open/SKILL.md` § Creating a new thread gives
  (a code project's `<repo>/THREAD.md`, project-side
  `~/Projects/<Area>/<Project>/THREAD.md` for a project with no code repo, or
  `_shared/threads/<slug>.md`), then link it. A thread created here takes the route's state, not
  `active` — the creation row and then the route's row of
  `handoff-lifecycle.md` § Thread state, in this one step.
- No thread + one-off work → **don't create one.** The task carries everything.

## 7. Confirm

One compact confirmation, always echoing the concrete outcome:

- defer: `→ [[<slug>]] scheduled **Mon 20 Jul** — on that day page's To do list. <Project>.`
- stash: `→ [[<slug>]] stashed (no date) — resurfaces in /weekly's Stashed threads. <Project>.`
- then, for both: `Next action: <the § 4b line> — next task on <Project>, …` naming each
  project note § 4b's `set-down` wrote (§ 1.5's umbrellas among them: each is a
  project note), then every `skip` row with its reason, except an `area note` — or
  `Next action not written: <stderr>` when the script refused.
- and one `capture left open (unmarked): [[<slug>]]` line for each unmarked
  match § 2 left untouched.

Render the task link clickable (`obsidian://open?...` per the global link
rules). When § 5 **Lean capture** landed, or tried to land, research
(unlanded research the route held: a THREAD.md section, research left in
conversation, or an untouched pre-existing research-family section, never for
an already-landed digest), add its row after the confirmation, one per landing:
the Save line `research saved: <what> → [[<note>]] · digest [[<digest>]]`,
its links clickable like the task link, or § 5's `research saved in part:`
or `research not saved:` row for a landing that failed; a statement, never a
question, and it never delays the safe-to-end line. Then it is safe to end
the session — say so.
