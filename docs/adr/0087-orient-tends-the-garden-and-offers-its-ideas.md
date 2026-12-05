# 0087 — Orient tends the garden and offers its ideas

Date: 2026-12-06
Status: accepted, built by p62-10 (`thread-skill-p62-10-orient-tends-the-garden-and-offers-ideas`). Grilled with Lachy
on 24 November 2026 and phased at the `/thread:orient Thread Skill` reshuffle of 2026-12-03. Amends ADR 0040 (a project
orient spawns one idea-pass helper for its garden, and one more to record his picks) and ADR 0036 (§ 3.6's ideas Board
sits after § 3.5 and before the reshuffle, and a `Build it now` pick is loose work, so a shape that holds one is not
empty). The idea pass's half, the helper § The helper contract describes, is built in `~/.agents/skills/idea-pass/` by
`idea-pass-hands-orient-its-live-ideas-in-a-few-lines`, which depends on this task.

## Context

> "I don't think running it every day makes sense. I think that's too often. I think it needs to happen when I'm
> intentionally sitting down to do it and I feel like the Orient pass is kind of the best situation for that. … But I
> suppose I don't want to cloud up the context with conceptual stuff and then task-based stuff …"

Three projects keep an ideas garden: Narcissus, Colocated XR Lab and Live Visuals Lab. A garden is idea-pass's shape,
a project folder holding `ideas/ideas.md`, found by that shape and never registered (idea-pass's `workflow.md`
§ Discovery). Two things are missing in all three. A new idea sits untitled until someone remembers to run the idea
pass. And nothing carries a live idea across into the backlog, so the garden and the task list do not know about each
other. Orient deliberately skips garden notes (its § 2 Vault sweep reads only project-tagged notes), and that stays: the
idea notes are his conceptual thinking, and the orient is about tasks.

He settled it on 24 November 2026: the idea pass runs at a project orient, when he sits down on purpose, never on a
daily schedule; the orient then shows a short list of live ideas with no task yet, and he picks which become tasks.
Nothing crosses by itself.

## Decision

1. **When.** Only a project orient, on a default run or Steer only. Look only, a dry run, an area target, a scoped
   target, `--backlog` and orient-all's own pass run none of it. A child orient that orient-all starts is a project
   orient, and tends its garden.
2. **The garden.** The folder of the target's note, when that note is the folder's folder note (its stem equals the
   folder's name) and `<folder>/ideas/ideas.md` exists: idea-pass's Discovery shape, with no registry.
   `skills/_shared/scripts/garden.py find` says so, read-only, and says whether the garden opted out (d7) and whether
   the helper is installed.
3. **A helper, in lines.** The pass runs in its own subagent, and orient never reads an idea, `_inbox/` or trail note:
   the helper reads and writes the garden and hands back a few lines (§ The helper contract), so conceptual and task
   material stay apart. A slow pass delays orient § 3, which is built from its reply; a failed one is one `garden:`
   line and never blocks the orient.
4. **The helper contract.** § The helper contract below is the whole interface between the two repos: the marker, what
   pass mode may do in the garden and in `_inbox/`, the reply lines and their grammar, and record mode.
5. **The ideas Board.** On a default run, orient § 3.6 puts one card per `live:` line, with three picks
   (`Build it now`, `Ask again next time`, `Keep as an idea only`), and one per `inbox:` line, with
   `Split it as shown` and `Not now`. A skipped card picks nothing, and its idea or dump is offered again.
6. **Build, link and record.** A `Build it now` pick is a reshuffle item, open like loose work but never dropped, and
   R5.2 writes its task with `ideas:` naming the idea. An idea R2 finds already covered by a task the reshuffle never
   touches (a frozen one, or a landed one) is linked one way, its `tasks:` naming that task, and is never offered
   again. Orient § 6's record sends the `task`, `idea-only` and `split` lines to the helper on every default-run path:
   after the writes, a declined gate, a stopped grill or an empty shape.
7. **Opt-out.** `garden-orient: off` in the garden's own `AGENTS.md`. No `AGENTS.md`, or one with no frontmatter, takes
   part: only frontmatter that opens and cannot be read (it does not parse, is not a mapping or never closes) or an
   unreadable file opts out. Then the value: false or `off` opt out; absent, true or `on` take part; any other value,
   null included, opts out. `garden.py`'s docstring is the one copy of the schema. Narcissus opts out (it has a
   collaborator and its own route from idea to build), and this build writes its key.

## The helper contract

The idea pass builds its half against this section alone. Orient reads nothing of it but its marker and its lines.

- **The marker.** `~/.agents/skills/idea-pass/references/orient-helper.md`. Orient spawns nothing while it is absent
  (`garden.py` reads `no-helper`); the helper reads that file for both modes below.
- **Pass mode.** Orient § 1.5's prompt is
  `Read <helper> and run its pass mode on the garden at <abs path>. Reply only in its lines.` The helper runs the batch
  pass C → A → B → D → E with every ask held: whatever the pass would ask (an ambiguous classification or disposition,
  a Redundant delete, an emerging trail) comes back as a `call:` line and is not done. No idea, trail or dump is
  deleted (Pass B's Redundant disposition comes back as a `call:`); a talk capture leaves `_inbox/` only by § Talk
  captures step 5, once its words are in `ideas/`. The helper honours the opt-out (d7) itself too: an opted-out garden
  replies `opted out` alone and is not touched.
- **The inbox.** Pass mode takes in every `_inbox/talk-*.md` as batch mode does (idea-pass's `workflow.md` § Talk
  captures, his ruling of 1 Dec 2026); a passing-mention capture that section leaves in `_inbox/` is named in the
  `processed:` line, never as a dump. Every other `.md` file directly in `_inbox/` is a dump, the `_inbox/_inbox.md`
  index excepted: pass mode leaves it untouched and names it in one `inbox:` line with its proposed split. Any other
  file there (not `.md`, or in a subfolder) is named in a `call:` line. Pass mode never splits, moves or deletes a dump:
  only a `split` record does that, and only into the split he saw. A proposed title never holds `; `: the helper
  rewords it, or names the dump in a `call:` line instead.
- **The grammar.** Each reply line starts at column 0 with its prefix, and orient drops every other line unread.
  Fields are separated by ` | `, the fixed fields first and its one free-text field last, so a reader splits a line on
  ` | ` at most (fields − 1) times. A path never holds `|`, a tab or a line break: the helper never offers such a note,
  and names it in a `call:` line instead. A line break inside free text is folded into a space. `<task slug>` is the
  task note's file name less `.md`, as it stands (spaces included); an Obsidian file name never holds `|`.
- **Pass-mode lines**, in this order:
  - `processed: <text>`: what the pass did, the talk-capture intake included. Always present, unless the whole reply is
    `opted out`.
  - `call: <text>`: one per thing that needs his call, settled at a garden sitting (`/idea-pass <garden>`).
  - `inbox: <_inbox file, vault-relative> | <n> ideas | <proposed split, titles joined by "; ">`: one per dump.
  - `live: <idea path, vault-relative with .md> | <YYYY-MM-DD> | <n> links | <gist>`: at most 8. Live means
    `status: live`, not tasked and no `idea-only:`. Newest first, ties broken by most links (backlinks from other garden
    notes). An idea is tasked when its `tasks:` has an entry, or when any task note's `ideas:` names its path.
  - Or `opted out`, alone.
- **Record mode.** Orient § 6's prompt is
  `Read <helper> and run its record mode on the garden at <abs path>, on the lines below. Reply only in its lines.`,
  followed by one line per record:
  - `task | <idea path> | <task slug>` appends `"[[<task slug>]]"` to the idea's `tasks:`, creating the key when it is
    absent and never adding a duplicate. It never writes the task note. The slug may name a task orient wrote from the
    idea, or one the reshuffle found already covering it (d6).
  - `idea-only | <idea path>` sets `idea-only: <YYYY-MM-DD>`, today.
  - `split | <_inbox file> | <proposed split>` writes one idea note in `ideas/` per title shown, his words verbatim.
    The dump leaves `_inbox/` only once its words are in `ideas/`.

  Record mode touches only those keys and those files, never a body or `status:`. It replies one line per record,
  `recorded: <the line as sent>` or `refused: <the line as sent> — <why>`, and orient parses nothing past the prefix.
- **A rename.** Pass mode never renames an idea that carries `tasks:` or that a task's `ideas:` names; a rename it
  would make comes back as a `call:` line.

A pass-mode reply:

```
processed: titled 2 captures, clarified 3 notes, took in 1 talk capture, refreshed 1 trail
call: an emerging trail, `shared-floor` (4 notes): confirm or decline at /idea-pass Colocated XR Lab
inbox: Work/Projects/Interactive/Live Visuals Lab/_inbox/2026-11-23 notes during the grill.md | 3 ideas | Projection as costume; The room listens back; Latency as a material
live: Work/Projects/Interactive/Colocated XR Lab/ideas/shared-anchor-as-stage.md | 2026-11-30 | 4 links | One shared anchor is the stage | every headset reads the same floor
```

Record lines, and their replies:

```
task | Work/Projects/Interactive/Colocated XR Lab/ideas/shared-anchor-as-stage.md | colocated-xr-lab-p3-1-shared-anchor-stage
task | Work/Projects/Interactive/Colocated XR Lab/ideas/shared-anchor-as-stage.md | Sketch the projection rig
idea-only | Work/Projects/Interactive/Colocated XR Lab/ideas/shared-anchor-as-stage.md
split | Work/Projects/Interactive/Live Visuals Lab/_inbox/2026-11-23 notes during the grill.md | Projection as costume; The room listens back; Latency as a material
recorded: task | Work/Projects/Interactive/Colocated XR Lab/ideas/shared-anchor-as-stage.md | Sketch the projection rig
refused: idea-only | Work/Projects/Interactive/Colocated XR Lab/ideas/shared-anchor-as-stage.md — the idea is tasked
```

## Decided for him (overturnable)

Calls made for Lachy, never asked (ADR 0054); he can overturn any.

- **Keep as an idea only** adds `idea-only: <YYYY-MM-DD>` to the idea note's frontmatter; its body and `status:` are
  never touched, and deleting the key undoes it. **Ask again next time** writes nothing, and the idea is offered
  again.
- **The links.** Idea to task: the idea's `tasks:`, a list of quoted wikilinks (`- "[[<task slug>]]"`), as idea-pass's
  rule against a bare `[[…]]` in YAML asks (`workflow.md` § B4). Task to idea:
  `ideas: ["[[<idea path less .md>|<idea stem>]]"]`, a list like `fixes:`, since merges and decompositions join ideas
  and tasks many-to-many, in path form, since a slug can repeat across gardens. A covered idea links one way: its
  `tasks:` names the frozen or landed task, which is never written (reshuffle R1); Obsidian's backlinks show the idea
  from the task. An idea counts as tasked when its `tasks:` has an entry, or when any task note's `ideas:` names its
  path; the second test is the helper's, and it guards against a record that failed.
- **The picks go as a `choice` Board** on the Chorus Stage (`show_board`, Chorus ADR 0113 d7); off the Stage, through
  AskUserQuestion, at most four questions a call. Owner *yours*, with no recommended pick, as orient-all's pick list
  (ADR 0061): which of his ideas become work is his own call.
- **The opt-out key** is `garden-orient: off` in the garden's `AGENTS.md`, read as d7 says. PyYAML's SafeLoader reads a
  bare `off` as false, so both false and the string `off` opt out.
- **`call:` lines are listed in orient § 3** with `/idea-pass <garden>`, never carded: answering one needs the idea
  notes orient never reads, so it is settled at a garden sitting.
- **The `live:` order** is newest first, ties broken by most links, at most 8.
- **Child orients that orient-all starts tend the garden**: they are project orients (d1's reading of "project orients
  only").
- **A slow pass delays orient § 3; only a failed one is skipped** (d3). He sat down on purpose, and § 3's Garden line
  and § 3.6's Board are built from the reply; the pass can run beside § 2's audit.

## Considered options

- **A daily schedule** for the idea pass. Rejected by him: too often, and not when he is sitting down to it.
- **Orient reading idea notes inline.** Rejected: it clouds the orient's context with conceptual material.
- **Ideas crossing into the backlog by themselves.** Rejected by him: he picks.
- **A script in this repo writing idea frontmatter.** Rejected: the idea pass is the garden's one writer.
- **Tab-separated fields.** Rejected: an agent's reply may turn a tab into spaces; ` | ` survives, and the one
  free-text field sits last.
- **A single `idea:` key on a task.** Rejected: merges and decompositions join several ideas to a task.
- **An `AGENTS.md` with no frontmatter opting out.** Rejected: an `AGENTS.md` usually has none, so every new garden
  would be silently untended.
- **Leaving a covered idea untasked and offering it again.** Rejected: it has a task, and the brief offers only ideas
  with none.
- **Writing `ideas:` onto the covering task.** Rejected: a frozen or landed task is never touched.
- **A wait bound** after which orient § 3 shows `garden: still running` and puts no Board. Rejected: he sat down for
  this, a half-tended garden misleads, and it adds a state to the contract.

## Consequences

- Orient spawns subagents again, outside `--backlog`: one helper to tend the garden and one to record his picks
  (ADR 0040 amended). Neither is a batch or runs a task.
- The idea pass's own run writes garden notes before § 3.5's card and the reshuffle's gate. It is an explicit idea-pass
  run inside its garden alone, which § 1.5's spawn authorises as a project orient authorises the drift fixes. It is no
  orient write: ADR 0036 d4's count of orient's writes before the gate (as p30-6 amended it) and d5's question-free
  reshuffle stand.
- A large garden makes orient § 3 wait for its pass, partly hidden behind § 2's audit.
- Every garden reads `no-helper` until the idea pass's half lands, and orient then prints one line and otherwise runs
  as it did.
- `obsidian-schema.md` § Task does not name `ideas:` yet: a follow-up in the workspaces checkout.
