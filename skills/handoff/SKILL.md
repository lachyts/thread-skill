---
name: handoff
description: 'Fork the current conversation to a fresh agent NOW. Writes a durable handoff doc in docs/handoffs/ of the session''s repo (never OS temp) and lands it (pushed, or a `landing` PR with auto-merge queued, never waiting; ADR 0028), plus a paste-ready prompt; in Codex Desktop or a Chorus Session it also opens a visible task from it, elsewhere a manual handoff. Trigger ONLY on explicit fork intent — "hand this off (and grill me on it)", "fork this to a fresh agent", "new session and keep going", /thread:handoff — or on router dispatch (thread:next / thread:orient). Never when "handoff" means people or other systems, never proactively because the context feels long — recommend thread:next instead.'
argument-hint: "[--grill] What will the next session focus on?"
author: Matt Pocock
license: MIT
source: https://github.com/mattpocock/skills (skills/productivity/handoff) — adapted under MIT
---

# /thread:handoff — fork this thread into a visible fresh task

Brief a fresh agent so it can continue the work *immediately*.

Every handoff produces two artefacts: a **durable handoff doc**, committed to the repo the session is working in and landed there (pushed, or its merge queued, never waited on: ADR 0028, § Commit it), and a **paste-ready prompt** that points at it. In **Codex Desktop or a Chorus Session**, the primary outcome is additionally a **new visible task** that the user can open and interact with; the prompt is the payload used to create that task. (On the Stage the call raises a Handoff card, and Chorus starts the next Session from it at once; if it cannot, the card says why and waits as an offer: Chorus ADR 0089 d1.) The doc is the object Lachy tracks — it is never optional and never lives in OS temp (ADR 0017).

**Plugin root.** A command taken from text read as a file (a plugin file this skill sends you to, or this SKILL.md itself when a router or `sed` reads it instead of the Skill tool rendering it) runs by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

**Invocation gate.** Run this only on explicit fork intent (the user asked for a
handoff of THIS conversation) or when a router (`next`/`orient`) dispatched it,
or a **Rollout launch.** that schedule step 8's **Execute handoff.** or Lachy's
"hand it off" on close's `rollout not started:` row or on next step 4's held-note line dispatched, or close step 7.10
or next step 5 runs (it starts a rollout's lead, never a fork of this conversation).
Never self-initiate a handoff because the session feels long or the context is
filling — that is a recommendation, and recommendations for the undecided
moment belong to `thread:next`, which decides the move and says so in one line. (Model invocation enabled
2026-08-12: the old `disable-model-invocation` flag was inherited from the
flat-skill port, never a recorded decision; handoff was then judged the
cheapest-misfire route of the family, a misfire costing one committed doc
(ADR 0017). Since landing (ADR 0028) a misfire reaches origin: the doc is pushed
to the default branch, or a `landing` PR is opened with its merge queued, and
withdrawing it lands a second push or PR. It must still be removed, not left: a
pending doc nobody meant silences the next `thread:close`'s continuation tasks
for that thread. See `handoff-lifecycle.md` § Withdrawn.)
On the Chorus Stage a Login at its line is never a handoff: execute § Room stop
stops the rollout's calls at a step boundary and the Stage moves the Session
(Chorus ADR 0071); off the Stage a handoff stays the way to continue.

## Success contract in Codex Desktop or a Chorus Session

A handoff is complete only when all of these are true:

1. The handoff doc below is written and handed to landing (§ Commit it) *before* the task is created, so the prompt's `Read first` path resolves the moment the new task starts. Every landing outcome, `stuck:` and `not versioned` included, proceeds to `create_thread`: the landing row is reported, and a landing result never blocks the handoff. A doc committed but not yet landed (`stuck:` with `land: commit` on stderr, `queued: needs merge <url>`, or a queued merge that later fails) is retried by a later landing call; a `not landed: <reason>` doc is committed only, by design, and no landing call retries it; a `not versioned` doc is on disk only and nothing retries committing it (§ Commit it).
2. A host-native `create_thread` call succeeds and returns a `threadId` or queued `clientThreadId` — on Chorus, a `Raised (task_id: …)` result naming the Handoff card it raised.
3. The new task is seeded with the compact handoff prompt and the correct project/workspace context.
4. Use `wait_threads` for an initial progress snapshot when available, so creation is verified without waiting for the whole job to finish.
5. The response emits the host directive exactly as required:
   - `::created-thread{threadId="..."}` for a created task, or
   - `::created-thread{clientThreadId="..."}` for queued worktree setup.

   On Chorus no directive is emitted: its result says Chorus raised the card itself, and a `::created-thread` token would land in the message as literal text; the handoff's own output ends on § Build the handoff prompt's closing line instead, and § Next for this session follows it.

Search specifically for the host-native task tools before acting: `create_thread`, `wait_threads`, `read_thread`, `send_message_to_thread`, and related tools. Do not confuse them with third-party tools whose names also contain “thread”, such as Twist or email connectors.

The user's explicit handoff request is the authorisation to call `create_thread`; do not ask them to confirm the same action again. Give the new task a concise title derived from the task, and launch it in the doc's `Run from:` directory (§ Handoff document, **Shape.**): this session's project/workspace, unless **Consumer home.** or **Split launch.** moved it. On Chorus, `create_thread` gets `cwd: <the Run from: directory>` whenever that directory differs from this session's launch directory: Chorus defaults `cwd` to this Session's own directory, so without it a split launch's consumer would start in the `~/Projects` folder, and the project would list twice on the Stage (ADR 0039). A destination Lachy names wins over all of this.

`create_thread` also gets `model: <the doc's model:>`, but only when the tool's own schema limits its `model` field to the two words `fable` and `opus`. Chorus's does (Chorus ADR 0089 § Amended 2026-11-26): the Stage opens the next Session on that model when it can, and its result says where it opens. Any other `model` field (a free string, or one that lists the host's own models) gets no `model` argument, as does a tool with no such field: there the doc's `model:` key and the prompt's `Model:` line carry the word, since a word the host does not know could fail the call or open the wrong model. A model that is neither word is never passed (**Model.**). Never under **Rollout launch.**, whose doc names no model.

## Fail closed — never create an invisible substitute

If the native task-creation tool is absent, unavailable, or fails:

- Do **not** run `codex exec`, `codex resume`, or another shell command to create a non-interactive Codex session. These sessions are not visible sidebar tasks.
- Do **not** substitute a subagent, goal, background process, browser session, or desktop-automation attempt and describe it as a new thread.
- Do **not** emit `::created-thread` without a successful native creation result.
- On Chorus, never print § Build the handoff prompt's closing line (`Handed off. The next Session is starting on the Stage …`) without a `Raised (task_id: …)` result: an error result (a prompt over Chorus's length cap, say) or a missing `create_thread` raised no card, so no Session is starting, and the line would promise one.
- Preserve the current work (the handoff doc is already written and handed to landing — § Success contract, step 1), print the prompt, and state plainly: “I couldn’t create a visible sidebar task from this session because the native task tool is unavailable. No hidden substitute was launched.”
- Give the user the ready-to-paste prompt so they can open a new task manually. This is a **manual handoff**: the doc and prompt are complete and the lifecycle below applies to them in full — what is missing is the native task, not the handoff.

This strict failure behaviour matters because a technically persistent session that the user cannot see, inspect, or message does not satisfy the purpose of a handoff.

## Handoff document — durable, committed, self-cleaning

**Where.** `<home>/docs/handoffs/<YYYY-MM-DD>-<slug>.md`, where `<home>` is what the resolver prints:

```
bash "${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/handoff-home.sh"            # add --shared when the active thread is a _shared/threads/<slug>.md
```

Its rules — project directory, seat, `_shared`, git toplevel, and `_shared` for a unit outside git or one whose repo ignores `docs/handoffs/` — are `${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md` § Home; never resolve `<home>` by hand, and never edit a `.gitignore` to make room. Never the OS temp directory (macOS clears it on reboot; a handoff must survive reboots and account switches) and never the vault. Slug: ≤5 words naming the work. Create `docs/handoffs/` if absent. A doc briefs exactly one consumer (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md`). Every path in this skill, in `thread:close` and in `thread:open` is this same `<home>/docs/handoffs/<doc>`; the prompt carries it **absolute**.

**Failure path.** If the resolver exits non-zero, prints nothing, or cannot be run (`CLAUDE_PLUGIN_ROOT` still unset after the re-run `plugin-root.md` rule 4 asks for, a stale cache), stop before writing: no doc, no landing call, no Thread-state row, no captures touched, no task created. Print `handoff: resolver failed (<its stderr, or "not found at <path>">) — no doc written` and ask Lachy for an absolute directory (Owner *yours*: where his handoff docs live, `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md`). Only a directory he names is used as `<home>`, never one the agent infers. Under close step 7.10's launch nothing is asked: print the resolver line, and close prints its `rollout not started: … (launch failed: <first stderr line>)` row and ends as it would. next step 5's launch still asks, as above, and next's own move follows once he answers.

**Consumer home.** When the consumer will launch somewhere other than this session's launch directory — the work moves to another repo, this repo is about to be deleted or moved, or **Split launch.** below sends it to the project's repo — resolve with `--dir <consumer launch dir>` (plus `--shared` for a shared thread), then write the doc there and hand it to landing with `home` set to that home (§ Commit it): land.sh resolves the repo that holds it. `Run from:` (**Shape.**) is that consumer launch directory, and `create_thread`'s `cwd` moves with it (§ Success contract). The prompt names the doc's absolute path, and the producer's later `thread:close` still finds the doc through the THREAD.md Resume pointer.

**Rollout launch.** A continuation that runs `/thread:execute` on a parallel rollout (orient § 9's Fresh session, or schedule step 8's **Execute handoff.**, or his "hand it off" on close's `rollout not started:` row or on next step 4's held-note line, or close step 7.10, or next step 5) launches in the rollout's Project root, the rollout clone its note names (ADR 0042): execute § 2.8 halts a lead launched anywhere else. So `Run from:` and `create_thread`'s `cwd` are the Project root, and `<home>` is handoff-home.sh's as ever: the resolver reads a rollout clone as its in-place twin (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md` § Home, rule 0), so a session in the clone writes and lands the doc in its twin's home, never on the clone's default branch, which only merge-task moves and where a doc would hold the lead's own first § 2.7 entry until its landing merged. The prompt names the doc's absolute path, so the consumer reads and marks the twin's copy. This case runs before **Split launch.**, which then prints `placement: split launch skipped — rollout launch` and changes nothing. Its front matter adds `launches: <rollout slug>` (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md` § Front matter). It names no model (**Model.**): the Stage chooses every rollout's lead (Chorus ADR 0137), and a name on the card would open the lead on that model instead. **Open captures.** and the **Thread state.** row are skipped, because the doc briefs the rollout's lead and never this thread: close's scan reads it as `launch`, never this thread's continuation, and `next` never counts it or the lead it starts as this thread continuing elsewhere. The launch is a dispatch, as a router's is (ADR 0057): the turn ends on handoff's own closing line, or its labelled manual handoff, and nothing after it runs `next` for this session (§ Next for this session is skipped). Under close step 7.10 and next step 5 its caller goes on after it (ADR 0072): close to its report and banner, next to this session's own move.

**No thread yet** (ADR 0039 d7). A handoff is multi-session work by definition, and a consumer whose close finds no thread logs its story nowhere durable. So, except under **Rollout launch.**, when no thread is active (no THREAD.md resolved, as `${CLAUDE_PLUGIN_ROOT}/skills/close/SKILL.md` § Identify the active thread reads it), run `python3 "${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/thread-placement.py" missing --dir "$PWD" --session` before **Split launch.** It prints nothing (the launch directory is in no project's thread home, or that project already has a thread somewhere) → no change, and the doc's `thread:` is its own handoff slug as before (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md` § Front matter). For each distinct path a `missing: <repo>/THREAD.md — …` line names (one, unless two notes share the repo), create that `<repo>/THREAD.md` by `${CLAUDE_PLUGIN_ROOT}/skills/open/SKILL.md` § Creating a new thread, asked of no one: the handoff is the go-ahead. Its slug comes from the project's name, its one-line scope from the work being handed off, and its first Session log line is `- <YYYY-MM-DD>: thread created by handoff — <doc slug>`; the repo's first close commits it (close step 7.1). It is now the active thread: the doc's `thread:` is its slug, the **Thread state.** row writes its Resume pointer, **Split launch.** reads it as case 1, and the consumer's close finds it by that slug (close rung 2) or at rung 3 in the repo. The handoff output lists `thread created: <path>`. A non-zero exit → `thread: check failed (<first stderr line>) — no thread created`, then continue.

**Split launch.** Before resolving `<home>`, run `python3 "${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/thread-placement.py" home --dir "$PWD"`. It prints nothing (the launch directory is not a `~/Projects` folder whose project's thread home is a repo) → no change. When it prints `<repo>` (ADR 0039 d6), the active thread's physical path decides the case:

1. **The thread is home already, or there is none.** The active thread is `<repo>/THREAD.md`, or no thread is active → **Consumer home.** with `--dir <repo>`: the doc, `Run from:` and `create_thread`'s `cwd` all move to the repo. The consumer's close then finds its doc in its own `<home>`, and, with no thread, its rung 3 or 4 takes or creates `<repo>/THREAD.md`.
2. **This folder's own thread.** The active thread is `<home>/THREAD.md`, where `<home>` is what the **Where.** resolver prints for `$PWD` (the thread close rung 1 resolves here), and `${CLAUDE_PLUGIN_ROOT}/skills/open/SKILL.md` § Repo-thread lookup with `slug=<the doc's thread:>` prints exactly that path → split launch: `Run from:` and `create_thread`'s `cwd` are `<repo>`, and **`<home>` is not moved**. The work and its thread stay put, so the doc stays beside the thread it continues, and the consumer reads it by the absolute path in its prompt.
3. **Anything else** → print `placement: split launch skipped — <reason>; Run from left at the launch directory` and change nothing. The reason is `active thread is not this folder's` for a `_shared` thread, or another repo's or another folder's thread close rung 2 resolved (ADR 0039 d6 records why), and `thread: <slug> resolves to <the lookup's output, or nothing>` for a `~/Projects` thread with no `slug:`, a same-slug thread shadowing it, or several hits.

**The thread the consumer's close writes is the producer's** (case 2). The doc's `thread:` is an explicit reference (close rung 2), which runs before rung 3, so the repo's own THREAD.md never captures the session; step 8's placement row flags the split. That close scans the repo's `docs/handoffs/`, because its CWD decides `<home>`: close's exception for an active thread outside `<home>` leaves the repo thread's docs alone, and the consumed doc itself is reached through the producer's Resume pointer and deleted by rule (a). A destination Lachy names wins over all of this. A non-zero exit → `placement: check failed (<first stderr line>) — Run from left at the launch directory`, then continue.

**Shape.** Front matter — the block in `${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md` § Front matter, written with `status: pending` and the `model:` that **Model.** decides (none under **Rollout launch.**) — then the body. The body's first line, above § 1, is ``**Run from:** `<abs dir>` ``: the directory the consumer must launch in, because the harness resets a `cd` out of the launch directory. It is this session's launch directory, or the consumer's under **Consumer home.**, **Rollout launch.** (the Project root) or **Split launch.**; for a shared thread written from a seat it is the seat, never `_shared`, which is not a launch directory.

Body sections, in this order:

1. **Done and verified** — what landed this session, with evidence (paths, SHAs, test output).
2. **What remains** — the continuation: what the next session does, in order, naming any fork the grill-fit check returned to Lachy. An open confirm a dispatching `thread:next` carried (its step 3) is one such fork, word for word. A handoff that opens in a grill opens this section with the brief § Opens in a grill names.
3. **Decisions settled** — rulings already made, so they are not re-litigated.
4. **Gotchas found the hard way.**
5. **Suggested skills** — the skills the next agent should invoke to continue.
6. **Paste-ready prompt** — compose it first, per § Build the handoff prompt below, then write the doc carrying it verbatim, verified against live state.

Do not duplicate content already captured in other artefacts (PRDs, plans, ADRs, issues, commits, diffs, THREAD.md) — reference them by path or URL instead. Redact any sensitive information — API keys, passwords, tokens, or personally identifiable information. If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc and the prompt accordingly.

**Model.** Every handoff doc names the model its consumer starts on: one word, `fable` or `opus`, decided here by the first-of-its-kind test (estate ADR 0016) and never put to Lachy as a question. Run `python3 ~/repos/tools/chorus/scripts/stage/fable-switch handoff` first. It says whether a Handoff may open on Fable (Chorus ADR 0137). Unless it prints `on`, a failed command included, the word is `opus`, its row is `model: opus — the Fable switch is off`, and the test below is not run. On `on`, read § What remains against the project's recipes. A recipe is a move in the project's or its seat's `METHOD.md`, a knowledge file or doc, a skill or the repo's own documented flow, or an earlier instance of the same work in this project. It has been carried through to a verified result at least once, so a plan, spec or design for this same thing is no recipe. Three outcomes, the first that fits:

- `fable`: what remains designs or builds something new (an object, a mechanism, a pipeline) that no recipe covers. Unfinished first-of-its-kind work stays `fable` until the new thing is built and verified: no recipe exists until it works once, so "the design is done, what remains is building to plan" is still `fable`.
- `opus`, a repeat: what remains repeats a recipe, named by its path, or by the earlier instance (a doc path, a PR or a commit) when the recipe is work done before in this project.
- `opus`, nothing new: no design or build step of the new thing remains, only landing, review fixes, docs or a sweep, and the row says what remains.

With no recipe or earlier instance to name and a design or build step still ahead, the word is `fable`: a bare `opus` is never an outcome. A model Lachy names for the next session wins over the switch and the test, and asks neither.

The word goes in three places, the same word in each: the doc's front matter (`model: <fable | opus>`, the word alone on its line), the prompt's `Model:` line (§ Build the handoff prompt) and `create_thread`'s `model` (§ Success contract). Only those two words are ever written to the front matter or passed: a model Lachy names that is neither (Sonnet, a Codex model) goes in the prompt's `Model:` line in his words, with no `model:` key and no `model` argument, because Chorus refuses any other word in the argument and raises no card. Under **Rollout launch.** the doc names no model: no `model:` key, no `Model:` line, no `model` argument and no row, because the Stage chooses every rollout's lead (Chorus ADR 0137).

The handoff output prints one row, so the choice is seen and can be overturned: `model: fable — <what is new, and has no recipe>`, `model: opus — repeats <the recipe's path, or the earlier instance>`, `model: opus — nothing new: <what remains>`, `model: opus — the Fable switch is off`, or `model: <his words> — Lachy named it`.

**Commit it** — land the doc, before anything else. Hand the doc to the shared landing script, `${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/land.sh` (ADR 0028), through the snippet below, exactly as close lands its close-outs (close § Land the close-outs). Run it in its own Bash tool call with timeout 600000, and never add other commands to that Bash call. Fill in `home` (the `<home>` the resolver printed, or the consumer home under **Consumer home.**: land.sh resolves the repo that holds it), `slug` (the doc's `thread:` value — the thread's effective slug, else this handoff's slug — as close passes `--slug`) and `doc` (the doc's absolute path), and replace `<message>` with `📝 docs(handoff): <slug>`. `msg` is a `mktemp` file written by a quoted heredoc, so an apostrophe survives, and the `trap` removes it on every exit path.

```bash
# thread:handoff-land (extracted and run by tests/land.test.sh)
ld="${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/land.sh"
if [ ! -f "$ld" ]; then echo "land: script not found at $ld (is CLAUDE_PLUGIN_ROOT set?)" >&2; exit 2; fi
home='<home>' slug='<slug>' doc='<abs doc path>'
msg=$(mktemp "${TMPDIR:-/tmp}/land-msg.XXXXXX") || exit 2
trap 'rm -f "$msg"' EXIT
cat > "$msg" <<'MSG'
<message>
MSG
bash "$ld" --slug "$slug" -F "$msg" -- "$home" "$doc"
# end thread:handoff-land
```

land.sh commits the doc (on a landable checkout of origin's default branch it builds the commit in a detached scratch worktree off origin's tip, never on the checkout, ADR 0078 d3; elsewhere by pathspec on the current branch, with a dirty or pre-staged index left out of the commit: close § Commit hygiene), then lands it by the repo's own rules. An unprotected default branch is pushed (`landed`). A protected one gets the close-out commit pushed unchanged to a `close/…` branch, a `landing` PR and auto-merge queued (`queued <url>`, or `queued: needs merge <url>` when a step was skipped). A repo on the landing register, a repo the daily sweep carries (land.sh `swept()`: `~/repos/workspaces`, `_shared` included, the `~/Projects` monorepo and the few nested project repos it lists; any other nested project repo with a GitHub origin lands), a repo with no GitHub origin, or a checkout on a branch other than origin's default is committed only (`not landed: <reason>`). Landing does not wait: nothing polls after the call, and nothing calls again to check the merge. land.sh never switches the checkout: it never leaves the default branch (a checkout on another branch stays there too), and a protected repo's merge happens on GitHub, never in this working tree, so the doc is on disk from the moment it is written, whatever the result.

On a landable repo checked out on its default branch, land.sh first fetches origin and fast-forwards the local default (`git merge --ff-only`), so a handoff can pull other people's merged changes into this session's working tree, which the old plain commit never did. A live checkout of a repo that publishes a Green tip (ADR 0084 d1) fast-forwards only to the Green tip, and does not follow its own close-out past it (`land: not moved to <N12>: the checkout waits on the Green tip` on stderr). The plugin's own primary checkout is held while a rollout runs on it (ADR 0031): no fast-forward (`land: held the primary checkout …` on stderr), and on an unprotected branch the rebased tip is pushed without the branch moving, so the result is still `landed`. Uncommitted edits are never discarded: a fast-forward that would overwrite a local edit is refused (`land: ff refused: …` on stderr) and changes nothing, and the doc's commit is still built on origin's tip (the 3-way keeps origin's newer lines). A conflict builds it on the checkout's own commit instead (`land: 3-way conflict …`): the PR carries it on a protected repo, and an unprotected one is `stuck: rebase conflict` with nothing committed. After an unprotected landing the checkout moves to the pushed tip unless a local edit refuses it (a `land: ff refused: …` note; the doc is on origin either way). The doc stays on disk as written in every case, and the checkout's fast-forward lets it through once origin's copy equals it.

Read the result by close step 8's **Landing rows**, applied to the one handed path; the rules below restate them in full. land.sh prints one line on stdout (`landed`, `queued <url>`, `queued: needs merge <url>`, `not landed: <reason>` or `stuck: <reason>`), and its stderr carries `land: commit <sha>` (the doc's SHA) or `land: nothing committed`. Print one `landing <top>: <result line>` row in the handoff output (`<top>` the doc's repo toplevel), plus ` (carried <N> earlier close-out commit(s))` when stderr carries `land: carried <N> earlier close-out commit(s)`; print no row for `landed` with `land: nothing to land` on stderr (nothing was committed or pushed, as when a withdrawal removes a doc that was never committed or is already gone), nor for `not landed: swept by the daily sweep`. A `dropped` path (`land: dropped <rel> (…)` on stderr) is listed as `not versioned: <path> (not on disk)`. `stuck:` together with `land: nothing committed` means land.sh committed nothing: on a landable default branch a stuck landing keeps its scratch commit off the checkout and out of any PR (the doc stays on disk for a re-run), and otherwise its preflight refused before committing — a detached HEAD, a half-applied operation (`rebase-merge`, `rebase-apply`, `MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`, `BISECT_LOG`, `sequencer`), an ignored path — so also print `not versioned: <path> (<reason>)`, the reason being the stuck line's text: the doc is on disk only (a commit on a detached HEAD would be dropped by the next checkout). `not landed: no push access` together with `land: nothing committed` reads the same, its reason `no push access`. Any other exit, or no result line (the guard's exit 2, a crash) → `landing <top>: stuck: land.sh failed (<first stderr line>)`, plus `not versioned: <path> (land.sh failed)` unless stderr carries `land: commit`.

What each outcome leaves. A doc queued on its `close/…` branch (`queued <url>`, `queued: needs merge <url>`, or a queued merge that later fails) waits on its PR: the landing carrier carries an open `landing` PR to its merge, and no landing call carries it, since the commit is not on the checkout. A commit stranded on the checkout's default branch is retried: the next land.sh call in that repo carries it (the next close there), and `stuck: local commits not from a close-out` carries it only once those other commits are resolved. `not landed: <reason>` is committed only, by design, and no landing call retries it; `no push access` commits nothing and is `not versioned`, below. A `not versioned` doc (detached HEAD, a half-applied operation, an ignored path, a stuck landing on a landable default branch, no push access, or land.sh missing or failing before its commit) is on disk only, and nothing retries committing it: close hands a pending doc to landing only when its refresh diff is not `unchanged` (close step 7.2), and the consumer's close plain-`rm`s a never-committed doc as `not versioned: <path> (never committed)`. An uncommitted handoff is not durable, and an uncommitted doc the consumer later deletes is destroyed rather than archived. That is the trade-off of having no fallback plain commit. To version it, fix the repo state and re-run the § Commit it snippet before the consumer closes (land.sh stages an existing doc itself).

**Thread state.** If the thread has a THREAD.md, except under **Rollout launch.**, apply `${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md` § Thread state's handoff row now, after the landing call returns, whatever its result (`not versioned` and `stuck:` included): the continuation is live either way, and writing THREAD.md after the call keeps landing's fast-forward or rebase from ever meeting the fresh edit.

**Open captures.** Before the prompt is printed, close the thread's own open stash/defer captures, because the doc is now the single tracker for its continuation (ADR 0017). Run the query from `${CLAUDE_PLUGIN_ROOT}/skills/_shared/task-writer.md` § 2, then act on each hit **only** when both hold: it carries the writer's marker `capture: continuation` (`task-writer.md` § 4; the query's `marked` match), and it matches deterministically: its Notes `**Thread:**` link resolves to the active THREAD.md's absolute path, or its filename stem equals the THREAD.md `slug:` (the doc's `thread:` value). Each such capture gets `status: done`, `completed: <today>` and a Notes line `Superseded by handoff <abs doc path>`; one with `scheduled:` also loses its unchecked day-page line (`task-writer.md` § 3b). A deterministic hit that is unmarked (any capture written before the marker, or a backlog task that merely carries the `thread` tag and the thread's link) is **left open** and reported, never closed: the safe failure is a leftover task for Lachy to settle, not a lost one. A hit that matches only because its resume prompt describes the same work is **left open** too — reported, not written. The handoff output lists every write and every hit left open: `capture closed: [[<slug>]] (superseded)`, `day-page line removed: <day-note path>`, `capture left open (unmarked): [[<slug>]]`, and `capture left open (fuzzy match only): [[<slug>]]`. Skipped entirely on the resolver failure path, and under **Rollout launch.**, whose doc carries none of this thread's continuation.

**Lifecycle.** The doc's states, pickup, close-out and the manual-handoff rule are `${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md`. The one lifecycle procedure that runs here is **withdrawal** (`handoff-lifecycle.md` § Withdrawn): if the handoff is called off in the same session, remove the doc at once — `rm -f <path>`, then run the § Commit it snippet with `doc` set to that path and the message `🔧 chore(handoff): withdraw <slug>`, in its own Bash tool call (land.sh stages the deletion itself and lands the removal like the doc; report its result as § Commit it does), or plain `rm` if it was never committed, with no landing call; a doc on origin that this checkout does not hold yet (the peer guard's `keep landing`, `handoff-lifecycle.md` § Close-out) is neither, since the checkout's next fast-forward would bring it back as a stale pending doc: set `status: consumed` in its front matter, with no landing call, and a later close deletes it — and undo the handoff row: when the thread has a THREAD.md, rewrite real Resume instructions there in place of the `Read <abs doc path> first` pointer, and reopen the captures it superseded: every task note carrying `Superseded by handoff <abs doc path>` (`rg` over `~/repos/obsidian/Work/Tasks/`) returns to `status: open`, loses `completed:` and that line, and a scheduled one gets its day-page line back per `task-writer.md` § 3b. The choice is reopen, not "close only once final": a handoff has no later final moment that the producing session observes. **On the Stage** the card decides first: call `dismiss_task` with the card's `task_id` (search for it by name, as for `create_thread`). `dismissed`, `already_dismissed` or `not_found` (a restarted Session, or a card never queued) → no card holds the doc (an agent's `dismiss_task` runs no git, and his × on an unstarted card already withdrew it): the withdrawal above, as written. `already_started_by_stage` or `already_started` → the next Session is running and reading the doc: leave the doc and the handoff row as they are, and say that it runs as its own Session and that he stops it from its own row (Chorus ADR 0089 § Amended 2026-10-15); once he says it is stopped, or that he wants the doc gone, run the withdrawal above, land it and undo the row. `already_kept` → his Defer made a vault task that points at the doc: leave both, and say so. A **Rollout launch.**'s withdrawal (his "not yet" after it) has no handoff row or captures to undo: it removes the doc and lands the removal, by the same `dismiss_task` rules, and close then reads the note as handed to no one (close step 2). His "start when ready" after it runs the same withdrawal first and stamps only once the doc is gone: `already_started_by_stage` or `already_started` stamps nothing (orient § 9, schedule step 8's **Start when ready.**).

## Opens in a grill

His pick of 2026-12-27: "Hand off, then grill there" (ADR 0017's 2026-12-29 amendment). This session hands off and is free at once, and the next session's first act is to grill him on the forks still open. It is a mode of this skill: what is not named here (**Model.**, landing, `create_thread`, withdrawal, § Next for this session) runs as for any handoff.

**Trigger.** `--grill`, or his words asking for both in one request: "hand this off and grill me on it", "do a handoff and a grill", "hand off, then grill me there". The flag is stripped, and the rest of the arguments stays the focus. A router may pass `--grill` (next step 3). A handoff with no grill asked for is the plain one, and a grill with no handoff asked for is the grill skill's. "Grill me, then hand off" is grilled here first, then handed off plain. Under **Rollout launch.** the flag is dropped, and the output has one row: `grill: skipped — rollout launch`.

**The doc.** The body sections and their order do not change. § What remains opens with the grill's brief, in four labelled parts, since the new session knows only what is written:

- **Goal.** What he wants and why, in his words where he said them.
- **Forks open.** One item per fork of his: the question, what is known about each option, and your pick if you have one.
- **Already settled.** What the grill does not reopen, or a pointer to § Decisions settled.
- **Evidence.** An absolute path or URL per source. Anything only this conversation holds is written out here.

**After the grill.** follows them and names what comes next, once the forks are settled.

**Fit.** Every fork that the grill-fit check's step 2(b) returns goes under **Forks open.** and gets no `Gates:` line, an open confirm a dispatching `thread:next` carried included, word for word. A fork the consumer can settle (step 2(a)) is still "decide X from Y". When the check finds no fork of his, the grill still runs, because he asked for it: **Forks open.** says none is known yet, and the grill starts from the goal. No fork is put to him in this session.

**Which skill.** Decided on the `Run from:` directory `<dir>`, never on this session's own: `grill-with-docs` when it holds a `CONTEXT.md` or a `CONTEXT-MAP.md`, or when `git -C <dir> rev-parse --show-toplevel` succeeds; else `grill-me`. With neither installed (they are personal skills, and this plugin is public), the interview runs by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 5: the `Next move:` line says `interview Lachy by <abs path>/asking.md § 5` where it says `run /<grill-with-docs | grill-me>`, `Suggested skills:` names no grill skill, and the output row says `an interview by asking.md § 5` where it says `/<skill>`.

**The prompt.** § Build the handoff prompt's template, with no `Gates:` line, the grill skill first in `Suggested skills:`, and its opening and `Next move:` lines replaced by these two. With no fork known yet, the second says `on the goal in the doc's § What remains` where it says `on the open forks in the doc's § What remains: <fork>; <fork>`:

```
You're continuing "<task title>" mid-stream — a live handoff that opens in a grill, not a cold pickup.
Next move: run /<grill-with-docs | grill-me> before anything else, on the open forks in the doc's § What remains: <fork>; <fork>. Nothing is built until Lachy has settled the grill's questions. Then: <what After the grill. names>. If the host refuses the consumed mark while you grill, set it when the grill ends.
```

**Output row.** `grill: opens with /<skill> on <N> open fork(s)`, or `grill: opens with /<skill> on the goal, no fork known yet`.

## Build the handoff prompt

Run `${CLAUDE_PLUGIN_ROOT}/skills/_shared/grill-fit.md` over the continuation first, so every fork the consumer could hit is resolvable or gated back to Lachy.

Create this compact payload for the new task. Print it as a fenced block when native creation is unavailable or when the user asks to see it:

```
You're continuing "<task title>" mid-stream — a live handoff, not a cold pickup.
Run from: <abs dir> — launch the session there; a cd from another launch directory is reset.
Model: <fable | opus> — <the row's reason: what is new, the recipe or earlier instance repeated, or what remains>. Named fable and you are not on Fable, or named opus and you are on Fable: say so in your first line; on Opus with fable named, also give the approach to a Fable planner before the first build, while `python3 ~/repos/tools/chorus/scripts/stage/fable-switch handoff` prints `on`.
Read first: <home>/docs/handoffs/<YYYY-MM-DD>-<slug>.md (absolute path) — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: <2–5 lines: goal, state of play, what's built/decided, what's blocked.>
Also read: <key file paths / artefact links>
Suggested skills: <skills the next agent should invoke>
Gates: <fork> returns to Lachy via grill-me — report the fork and its evidence, do not resolve it downstream
Next move: <the single concrete next step>
```

The `Gates:` line comes from the grill-fit check's step 2(b): one line per Lachy-owned fork, omitted when there is none. The consumer stops at the fork and asks. A fork the consumer can settle (step 2(a)) goes into `Context:` or `Next move:` as "decide X from Y". A handoff that opens in a grill has no `Gates:` line: its forks are the grill's (§ Opens in a grill).

The `Model:` line carries **Model.**'s word and the reason its output row gives, then the consumer's half of the rule (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/handoff-lifecycle.md` § Pickup), because a prompt-carried pickup reads nothing else first. For a model that is neither word it reads `Model: <his words> — Lachy named it. Not on that model: say so in your first line.` While the Fable switch is off (**Model.**) it reads `Model: opus — the Fable switch is off. Not on Opus: say so in your first line.` It is omitted under **Rollout launch.**

Keep it tight — the doc carries the depth; the prompt carries the momentum.

When native task creation succeeds, seed the new task with the prompt (the doc path travels inside it) and launch it in the `Run from:` directory (§ Success contract: on Chorus, `create_thread`'s `cwd`), then report the created task and, in Codex Desktop, emit the required directive. When native task creation is unavailable, print the prompt and the absolute path of the handoff doc so the user can open a new task manually.

When `create_thread` on Chorus returned `Raised (task_id: …)` (§ Success contract, step 2), the Stage starts the next Session from the card at once, so the closing words never ask Lachy to start or open it: end the handoff's own output on this line (shown fenced below, printed bare as close's banners are), with nothing after it but § Next for this session, and no question anywhere in the handoff's own output; `next`, run after it, asks none outside its menu (next step 1, **After this session's own handoff**):

```
**Handed off. The next Session is starting on the Stage from <abs doc path>; if it could not start, its card says why and waits as an offer.**
```

Any other result (an error, such as a prompt over Chorus's length cap) or no `create_thread` at all raised no card, so no Session is starting: that is § Fail closed, which never prints this line.

Under close step 7.10 this line is not printed: close's `rollout handed off:` row says it, and close's report and banner follow. Under next step 5 it prints, and next's own move follows. In Codex Desktop the `::created-thread` directive is still emitted; under close step 7.10 it prints just above close's report (close sub-step 7.10), so close's banner stays last.

## Next for this session

The handoff's last step. It runs once all three of these hold:

- the doc has been handed to landing (§ Commit it, whatever its landing row);
- the new task is created (§ Success contract), or the run is labelled a manual handoff (§ Fail closed, § Other hosts);
- the handoff's own output has ended: on Chorus that is § Build the handoff prompt's closing line, and in Codex Desktop it ends after the `::created-thread` directive.

Then run `thread:next` once for this session, the parent: through the Skill tool, as `thread:next` with args `after-handoff <abs doc path>`. With no Skill tool (Codex), read `${CLAUDE_PLUGIN_ROOT}/skills/next/SKILL.md` and run its Process with that input, by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`. It is never re-implemented here (ADR 0002).

The handed-off work counts as gone (next step 1, **After this session's own handoff**), so the output ends with exactly one move for this session: next's one line, or its menu only when the pick turns on what only Lachy knows, followed by next's own dispatch of that move. Several handoffs in one turn get one `next`, after the last. A dry run ends with this step too, and still makes the call, since loading `next` writes nothing: only what its move would write is described, never done. A handoff that close's **Wrong route?** sent here is no dispatch, so `next` runs.

**Skipped on a dispatch.**

- When next's step 5 dispatched this handoff as its decided move (a handoff of this thread; its **A launch first.** is the next bullet's), that step already decided this session's move. Its turn ends on handoff's own output (the closing line, the directive, or the labelled manual handoff), with nothing after it that recommends, offers or asks about a move for this session and none anywhere on ending or archiving this session: only Lachy archives a session (next step 5), and a manual handoff's prompt that nobody has opened is no work carrying on elsewhere (next step 1). The note on how Lachy can overturn next's decision (next step 4's **The line.**) is no second move, wherever it sits: it restates that one decision.
- Every **Rollout launch.** is a dispatch, as a router's is (ADR 0057): schedule step 8's **Execute handoff.**, orient § 9's **Fresh session**, his "hand it off" on close's `rollout not started:` row or on next step 4's held-note line, close step 7.10's launch and next step 5's. Its turn ends the same way, on handoff's own output. Under close step 7.10 and next step 5 its caller goes on after that output (ADR 0072): close to its report and banner, next to this session's own move.

It is also skipped on the **Failure path.**, which writes no doc and waits on a directory from Lachy. A withdrawal (**Lifecycle.**) is its own act, and no `next` follows it.

## Other hosts

In a host with an equivalent native visible-session creation tool — a Chorus Session serves `create_thread` under the same name — use that tool and verify what it returns: a session identifier, or on Chorus the `task_id` in its `Raised (task_id: …)` result (§ Success contract, step 2). In a host with no such capability, the doc + prompt manual handoff is allowed only when it is explicitly labelled as a manual handoff; never claim that a new task was created.

## Relationship to the other thread:* routes

This is **not** a replacement for the rest of the family:

- `thread:open` + `thread:close` = persistent, durable continuity for ongoing work that spans many sessions.
- `thread:stash` / `thread:defer` = the work stops *for now*; a self-contained vault task guarantees it isn't lost.
- `thread:handoff` = the work continues *right now*, in a new visible task when the host supports it. Its doc is durable but transient: it lives in the repo's `docs/handoffs/` until the consuming session deletes it, and while it is pending `thread:close` treats it as the thread's continuation. THREAD.md remains the long-lived record; the doc is the hand-carried brief.

If the work is an ongoing project that should be remembered, use `thread:close` instead. Use `thread:handoff` for the live "carry this task to a new agent" moment.
