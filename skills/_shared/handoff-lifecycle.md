# Handoff lifecycle — the handoff-doc contract

The one statement of what a handoff doc is, the states it moves through, and the thread-state transitions every continuity route applies. `thread:handoff`, `thread:open`, `thread:close` and the capture writer cite this file; procedures stay with the skill that runs them — close's scan snippet and its step 7.2 git commands, handoff's landing call and withdraw commands, open's pickup steps — except the peer guard's age test, which sits beside its rule in § Close-out.

A **handoff doc** is a file in `<home>/docs/handoffs/`, written only by `thread:handoff`, on explicit fork intent (handoff **Invocation gate.**). `<home>` is the directory § Home resolves. The working tree holds in-flight handoffs only: `ls docs/handoffs/` is the live list.

**One doc, one consumer**: a handoff that briefs two sessions is two docs (they may both point at one shared reference file) — § Close-out deletes a consumed doc: at its consumer's close, or at a later close once the peer guard allows; a second reader would be stranded either way.

## Home

`<home>` is the smallest directory that owns the work, not always the git toplevel, because two monorepos (`~/Projects` and `~/repos/workspaces`) hold many units each. The rules, on physical paths (`pwd -P`, with `$HOME` resolved the same way), first hit wins:

0. A directory inside a rollout clone resolves as the same directory in its in-place twin (`self-rollout-check.sh --in-place`; the twin's toplevel when the twin lacks that sub-path), and rules 1–6 run on it: no handoff doc lives in a clone, whose default branch only merge-task moves (ADR 0042). So `~/repos/workspaces-rollout/<ws>/…`, and a second project's `~/repos/workspaces-<project>-rollout/<ws>/…` (ADR 0064: the twin walk), read as the in-place seat, `~/repos/tools/<x>-rollout/…` as `~/repos/tools/<x>`, and a nested clone `~/Projects/<Area>/<P>-rollout` as `~/Projects/<Area>/<P>`. A hand-made `~/Projects-rollout` reads as `~/Projects`, so its homes equal today's for the same twin directory (rule 4 for `~/Projects` and `~/Projects/<Area>` themselves); no lead runs there, since `~/Projects` is never a Project root.
1. Under `$HOME/Projects/<Area>/<Project>/` → that project directory (the `~/Projects` monorepo's toplevel would pool every project's handoffs).
2. `$HOME/repos/workspaces` itself, anything under `$HOME/repos/workspaces/_shared/`, or a directory under a workspace seat when the active thread is shared (`--shared`) → `$HOME/repos/workspaces/_shared`.
3. Under `$HOME/repos/workspaces/<ws>/` → that seat.
4. Inside a git repo → its toplevel (a tool repo such as `~/repos/tools/<name>/`).
5. Otherwise → `$HOME/repos/workspaces/_shared`.
6. Last: when the result's repo ignores `docs/handoffs/` (`git -C <home> check-ignore -q docs/handoffs/x.md` exits 0 — `~/Projects/Tutorials/`, `_archive/` and `TSMS/` are deliberately ignored) → `$HOME/repos/workspaces/_shared`, which is never checked and never ignored. Exit 1 (not ignored) and 128 (outside git) leave `<home>` as it is.

`${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/handoff-home.sh` is the only implementation of these rules (`[--shared] [--dir <path>]`, or `--shared-root` for `_shared` itself); handoff's writer and close's scan both call it, so a doc is always found where it was written. A resolver that exits non-zero or prints nothing means "no `<home>`", never a guessed one: handoff writes no doc and close reports its scan failed.

- **Ownership.** In `_shared`, a doc belongs to a thread only by its front-matter `thread:`, whether `_shared` is reached as `<home>` or scanned for a shared thread, because `_shared` holds every shared thread's docs; a scan with a non-empty slug lists only that thread's docs there, and a legacy doc (no `thread:`) is neither listed nor counted. Elsewhere, ownership is by location: a doc in `<home>/docs/handoffs/` is that `<home>`'s thread's, except in a `<home>` carrying more than one THREAD.md-backed thread, or one scanned for an active thread whose THREAD.md lies outside it (a split launch's consumer), where a doc whose `thread:` names another thread is that thread's and is left alone (in the second case a legacy doc too).
- **Split launch.** A handoff launched inside a `~/Projects` folder whose project's thread home is a repo (ADR 0039 d1) moves to that repo by **Consumer home.** when the active thread is the repo's THREAD.md or there is none. When the active thread is the folder's own THREAD.md and its `thread:` resolves to exactly it, only `Run from:` and the consumer's working directory move; the doc stays at the folder's `<home>`. The consumer's close writes that thread through close rung 2 (the doc's `thread:`), never the repo's THREAD.md by rung 3. Any other active thread → no move. The resolver's rules above are unchanged (handoff **Split launch.**, ADR 0039).
- The workspaces repo root `docs/handoffs/` is never a home: rule 2 sends the root itself to `_shared`.
- **Known oddity.** Rule 3, read literally, makes `$HOME/repos/workspaces/docs/…` a "seat" named `docs`, so a directory under `workspaces/docs` resolves to `$HOME/repos/workspaces/docs`. The rule is kept as stated and pinned by `tests/handoff-home.test.sh`; nothing writes handoffs from there.

## Front matter

Every doc opens with this block, then the body sections handoff § Handoff document (**Shape.**) lists:

```yaml
---
thread: <the active thread's effective slug — its THREAD.md `slug:`, or a repo thread's directory name when it has none (§ Thread state) — whether project-side, shared or repo; else this handoff's slug>
written: <YYYY-MM-DD>
status: pending          # pending -> consumed, set by the session that picks it up
model: <fable | opus>     # optional: the model its consumer starts on (handoff **Model.**); a Rollout launch's doc has none
refreshed: <YYYY-MM-DD>  # optional — added by thread:close when it refreshes a pending doc
launches: <rollout slug>  # optional — a Rollout launch's doc only (handoff **Rollout launch.**)
---
```

`model:` is one word, `fable` or `opus`, alone on its line with no comment: Chorus reads the rest of the line, and a second model word there reads as naming none. Handoff sets it once, when it writes the doc (handoff **Model.**), and a close's refresh leaves it as written. A doc without it (a Rollout launch's, one that names another model in its prompt, or one written before the key existed) names no model.

## States

- **`pending`** — written and handed to landing: committed, then pushed or its merge queued; committed only when `not landed:` (a register-listed or swept repo, no GitHub origin, a checkout off the default branch); or on disk only when `not versioned` (handoff § Commit it); the thread's continuation until a session picks it up (§ While pending).
- **`consumed`** — the picking-up session set it (§ Pickup); the doc's job is over.
- **deleted** — a close removed it once the peer guard allowed (§ Close-out); git history keeps every version.
- **legacy** — no `status:` line (written before ADR 0017). Counted in close's step-8 report and otherwise left alone: never refreshed, never deleted, never marked consumed, never a reason to suppress — except in a slug-filtered `_shared` (§ Home): a legacy doc has no `thread:`, so it is neither listed nor counted there. Add the front matter by hand to bring one into the lifecycle.
- **`unknown(…)`** — a `status:` value other than the two above. One counted report line, untouched, like legacy.

`close` § The handoff owns the continuation holds the scan that classifies them, and how it reads the status.

## Pickup

The consuming session's first instruction — carried in the prompt, and equally `thread:open`'s handoff-doc pickup or a `/thread:open <slug>` resume whose Resume instructions point at the doc — reads the doc and then sets `status: consumed` in its front matter, in place, with no commit. The doc's job ended the moment the thread went live, exactly as a stash/defer capture is marked done at pickup (ADR 0001). A `/thread:open` pickup also applies § Thread state's pickup row; a prompt-carried pickup has nothing to apply, because the handoff row already set the thread `active`. A legacy doc is briefed from but never marked.

A doc that names a model (`model:`, § Front matter) is also checked at pickup: a session that is not on a Fable model and picks up a doc naming `fable`, or is on one and picks up a doc naming `opus`, says so in the first line of its first message, and never carries on silently. Named `fable` and running on Opus, it also gives the approach to a Fable planner before the first build, but only while `python3 ~/repos/tools/chorus/scripts/stage/fable-switch handoff` prints `on` (Chorus ADR 0137: the switch can go off after the doc was written); with the switch off or no Fable to call it carries on, having said so. It never blocks, and a doc with no `model:` is checked for nothing. The check has two carriers: the prompt's `Model:` line (handoff § Build the handoff prompt) and `thread:open`'s handoff-doc pickup, step 2 (estate ADR 0016).

## While pending

`thread:close` treats a pending doc as the thread's continuation: it refreshes the doc in place when later work has made it stale, and files no vault task for anything the doc carries (`close` § The handoff owns the continuation, ADR 0017).

A refresh of a doc this checkout has not caught up to (§ Close-out, **Landing not merged.**) stays on disk: land.sh keeps it out of the commit (`land: kept <rel> (its landing has not reached this checkout)`), because a second landing of a doc HEAD lacks adds the same new file twice and its PR conflicts with the first. The reader has the refreshed copy, and the fast-forward keeps it. It lands at a later close that refreshes the doc again once HEAD holds it; otherwise it goes when the consumed doc is deleted.

A **Rollout launch**'s doc (its front matter carries `launches:`; handoff **Rollout launch.**, ADR 0057) is no continuation: it briefs a rollout's lead, never this thread, so close's scan reads it as `launch`, never `pending`, and leaves it for its lead. A launch doc no lead reads (his × on its card, a manual handoff he skipped) is stale once its rollout reads `closed`, or `started` with the doc 24 h old under the peer guard: close deletes it then (close step 2's **Stale launch.**).

A **manual handoff** — the doc and prompt were produced but no native task was created (handoff § Fail closed) — is a complete handoff for this rule: the committed doc is the object Lachy tracks, and close's step-8 row shows it pending. What it lacks is a task, not a tracker.

## Close-out

A `thread:close` deletes a consumed doc in its close-out commit, **whoever marked it, once the peer guard allows**: consumed means the thread it briefed went live, and git history keeps the pending version. Deletion is the cleanup, so there is no buildup. The deleting close is usually the consumer's own (rule (a) below); under rule (b), a later close in that `<home>` may delete it. Every input is on disk (the status, the mtime, the file's existence) or comes from the harness (the session listing), except one: rule (a)'s "this session marked it" is judged from the closing conversation. That is the **one conversation-dependent input**, and it fails safe — a session unsure after a compaction treats the doc as not its own, so rule (b) decides from disk. The commands (`git rm -f`, since the consumed mark is a local modification plain `git rm` refuses, then a pathspec commit; plain `rm` for a doc that was never committed) are close's Process step 7.2.

**Peer guard.** The snippet below runs for **every** consumed doc, including one this session marked. `keep missing` means another close already removed it: no git command, and the doc is reported as already gone. `keep landing` means the doc has reached origin but not this checkout: no git command, the doc left in place and reported (**Landing not merged.**, below). Under rule (a), only those two outputs matter.

- **Rule (a).** This session marked the doc — the prompt's first instruction, open's handoff-doc pickup, or open's `<slug>` pointer (§ Pickup). It deletes the doc at its own close, with no age check and no listing check, unless the snippet prints `keep missing` or `keep landing`.
- **Rule (b).** Any other close deletes the doc only when both hold: the snippet prints `delete` (last written 24 h ago or more), and no harness-listed session *other than this one or a subagent it spawned* has a cwd inside the doc's `<home>` or inside the directory on the doc's ``**Run from:**`` line (a doc without that line matches on `<home>` alone). The `Run from` directory is what makes a `_shared` doc matchable at all: `_shared` is never a launch directory, so a shared thread's consumer runs from the seat that line names (handoff § Handoff document (**Shape.**)). The listing is `ListAgents` (Claude) or `list_agents` (Codex). A clean or unavailable listing is **no evidence** either way (estate METHOD K41 correction); a positive listing always keeps the doc.
- **Listing rows with no cwd.** A listed session whose row shows no cwd is ignored: it is no evidence and does not block the delete. Claude Code's `ListAgents` rows carry no cwd as of 2026-09-25 (a row is `name [id] · kind · state · started`), so on Claude the positive-listing rule is dormant and the 24 h floor is the whole guard. A close on Claude therefore **skips the `ListAgents` call**: loading a deferred tool whose rows cannot change the outcome is pure cost. When `ListAgents` rows gain a cwd, this skip is the one line to remove, and the rule takes effect as written. A close on Codex calls `list_agents` and applies the rule to any row that shows a cwd. The listing is a best-effort extra, not a working second line of defence.
- **Unsure after a compaction** whether this session marked the doc → treat it as not its own.
- **Why mtime.** The consumed mark is the doc's last write, so its mtime is when the consumer went live. A checkout that resets mtime errs toward keeping.
- **Four outputs.** The snippet has **four outputs** (`delete`, `keep fresh`, `keep missing`, `keep landing`). Without `keep missing`, a doc another close already removed would print `delete`, and `git rm -f` would fail with a pathspec error.
- **Landing not merged.** On a landable default branch a doc's commit is built off the checkout (ADR 0078 d3), so HEAD does not hold the doc until the checkout fast-forwards to it; pickup usually marks it well before that. Until then the doc sits on a `close/…` branch while its PR is open, and on origin's default branch once that PR has merged, or at once on an unprotected repo whose checkout could not move (a dirty overlap refused it, or a rollout holds it). A full `git fetch --prune` after a merge drops the `close/…` ref while HEAD is still behind. `keep landing` is exactly that state: HEAD lacks the doc and origin's default branch or a `close/…` tip holds it. Origin's default branch is `refs/remotes/origin/HEAD`, and `refs/remotes/origin/master` and `main` stand in where that symref is unset, as in most repos made with `git init`; a `close/…` tip is `refs/remotes/origin/close/…`, the ref `git push` wrote. Both rules leave the doc in place, uncommitted, hand nothing to landing, and report it: `git rm -f` has no pathspec to match, and a plain `rm` would let the fast-forward put the doc back, tracked and `pending`, where close would read it as the thread's continuation. The fast-forward keeps the copy on disk (`live-checkout.sh`'s `lc_doc`), the doc is then tracked and consumed, and a later close deletes it under rule (b). A doc no origin ref holds never reached origin: that is close's plain `rm`. A landing PR closed unmerged leaves the ref behind, so the row repeats at each close until `git fetch --prune` drops it and the doc reads as never landed.
- **A failed `find` keeps the doc.** The age test is `find`'s exit status as well as its output: a `find` that errors (not on `PATH`, a broken binary) prints `keep fresh`, never `delete`. An empty result from a failed `find` would otherwise read as "old" and delete a fresh doc, the exact hazard the guard exists to stop.

`f` is read as a shell variable: the agent runs `f='<abs doc path>'` followed by the snippet in one Bash call. Plain `find`, no `stat` (BSD and GNU disagree), and no GNU-only `find` flags: in the Claude Code tool shell `find` is a function routing to the harness's embedded `bfs`, which gives the same results as BSD `find` for this test; zsh-safe — no arrays, no word-split expansions, every expansion quoted. `grep` reads all of its input (no `-q`, as `land.sh`'s `in_landing`): under a shell with pipefail, stopping at the first blob leaves `git cat-file` a next line to die on, and a doc that is there would read as absent, the plain `rm` path.

```bash
# thread:peer-guard (extracted and run by tests/peer-guard.test.sh)
: "${f:?peer-guard: f=<abs doc path> is required}"
d=$(dirname "$f"); n=$(basename "$f")
if [ ! -e "$f" ]; then echo 'keep missing'
elif ! git -C "$d" cat-file -e "HEAD:./$n" 2>/dev/null \
  && git -C "$d" for-each-ref --format="%(refname):./$n" refs/remotes/origin/HEAD refs/remotes/origin/master refs/remotes/origin/main refs/remotes/origin/close/ 2>/dev/null \
     | git -C "$d" cat-file --batch-check 2>/dev/null | grep ' blob ' >/dev/null; then echo 'keep landing'
elif ! r=$(find "$f" -mmin -1440) || [ -n "$r" ]; then echo 'keep fresh'
else echo delete
fi
# end thread:peer-guard
```

A consumer that exits by `stash` or `defer` instead leaves the consumed doc for a later close in that repo, which deletes it once the peer guard allows.

## Withdrawn

A handoff called off in the same session ("never mind, keep going") is no handoff at all: the session removes the doc at once and lands the removal the same way — the commands are handoff § Lifecycle; one the peer guard reads `keep landing` is marked `status: consumed` instead, as a removal would come back at the checkout's next fast-forward — and undoes the handoff row: when the thread has a THREAD.md, it rewrites real Resume instructions there in place of the `Read <abs doc path> first` pointer (the session's own close then carries the file). The undo also **reopens the captures the handoff superseded** (handoff **Open captures.**): every `Work/Tasks` note carrying `Superseded by handoff <abs doc path>` goes back to `status: open`, drops `completed:` and that Notes line, and a scheduled one gets its unchecked day-page line back (`task-writer.md` § 3b, with its dedup). The marker is on disk, so this survives a compaction. No pending doc outlives the intent, no pointer names a deleted file, and close finds nothing pending. A doc left by a misfire is the one way the handoff route can silence a later close: a pending doc nobody meant suppresses that thread's continuation tasks. On the Chorus Stage a next Session the Stage already started keeps its brief: the doc stays, and the row with it, until Lachy says that Session is stopped or wants the doc gone (handoff § Lifecycle). A Rollout launch's withdrawal has no handoff row or captures to undo, and close reads it as no handover (close step 2). That is his not yet, so close holds it, in this session and every later one: its row, never a fresh launch (ADR 0072). A withdrawal after close's banner leaves THREAD.md's `close hands [[<slug>]] …` line, which the next close reads as a recorded handover, a hold that carries (close step 2, item 4).

## Thread state

The single definition of the `state:` transitions every continuity route applies to a THREAD.md:

| Route | Sets `state:` | Shared thread's INDEX line moves to |
|---|---|---|
| `stash` | `parked` | `## Parked` |
| `defer` | `paused` | `## Paused` |
| `handoff` | `active`; Resume instructions become the pointer `Read <abs doc path> first`; open marked captures (`capture: continuation`) linked to this thread are closed as superseded, unmarked ones left open and reported (handoff **Open captures.**) | `## Active` |
| pickup: `/thread:open [[<task>]]`, `/thread:open <handoff doc>`, or `/thread:open <slug>` whose Resume points at a pending doc | `active` when it reads `parked` or `paused`; otherwise unchanged | `## Active` |
| `close`, `/thread:open save` | unchanged; `done` only when Lachy says the thread is finished | `## Done` when set |
| creation | `active` | `## Active` |

- A **Rollout launch** applies no row: its doc briefs a rollout's lead, never this thread (handoff **Rollout launch.**).
- Every transition also sets the THREAD.md's `last_touched:` and, for a shared thread, its INDEX line's `last:` to today — including a row that leaves `state:` unchanged. The INDEX is `~/repos/workspaces/_shared/threads/INDEX.md`; its line format is `open` § Index updates.
- Project threads and repo threads have no INDEX line: the rows apply to front matter only.
- A **repo thread without front matter** (`~/repos/tools/maquette/THREAD.md`) keeps none. Every row's front-matter writes (`state:`, `last_touched:`) are skipped and no front-matter block is added unless Lachy asks. The body writes still happen: close step 4's session-log line and Resume instructions, task-writer § 6's session-log line, and the handoff row's Resume pointer, each appended as a `## Session log` / `## Resume instructions` section at the end when missing. Its effective slug stays its directory's name, the lookup and `list` see it the same before and after, and `list` shows `—` for its state.
- A thread's **effective slug** is its THREAD.md's front-matter `slug:`, else, for a repo thread, its directory's name (`${CLAUDE_PLUGIN_ROOT}/skills/open/SKILL.md` § Repo-thread lookup). It is the value wherever a THREAD.md's `slug:` is read: the doc's `thread:` (§ Front matter), close's handoff-scan `slug` input, and handoff's capture match (**Open captures.**). The lookup also matches a repo thread by its directory's name (ADR 0039 d4), but docs carry the effective slug.
- A thread **created at stash or defer** takes the creation row and then that route's row in the same step: it lands `parked` or `paused`, never `active`, and a shared thread's new INDEX line goes straight under `## Parked` or `## Paused`.
- The pickup row never reopens a `done` thread. On the handoff-doc and `<slug>` paths it applies only when a pending doc was actually consumed — a legacy doc, or a pointer to a doc already deleted, applies nothing.
- The handoff row applies only when the thread has a THREAD.md, after the landing call — whatever its result, `not versioned:` included: the continuation is live either way.
- `/thread:open save` stays commit-only (`--commit-only`, close § Land the close-outs); handoff never is: its doc is landed (handoff § Commit it).
- Applying a row writes the THREAD.md and INDEX only; it adds no commit of its own. They are carried by the same commits that already carry those files (the consumer's close, close's tool-repo commit (step 7.1), the workspaces and `~/Projects` sweeps), and handoff's own commit stays the one doc (ADR 0017). A repo thread's THREAD.md written by a stash, defer, handoff or pickup row stays uncommitted until the next `thread:close` or `/thread:open save` that resolves that thread, from any CWD (close step 7.1 commits whichever rung resolved it). A close in that repo that resolves a different thread — rung 2 to a `_shared` slug, say — does not commit it.
