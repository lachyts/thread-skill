---
name: stash
description: 'Lock the current thread away dormant — out of time, not the current focus, but must not be lost. Writes a self-contained Obsidian task (NO scheduled date) routed to the right project, carrying a summary + copy-paste resume prompt, so the session can be shut down safely. Triggers on "stash this thread", "lock this in", "park this", "I''m out of time — save this", "not my focus right now, don''t lose it", or explicit /thread:stash. For "pick it up on <day>" use thread:defer instead; for "work continues right now in a new session" use thread:handoff.'
---

# /thread:stash — lock this thread in, dormant

The decisive "I'm done here *for now*, and I don't know when I'll be back" route. One job: make shutting this session down feel safe.

**Plugin root.** A command taken from text read as a file (a plugin file this skill sends you to, or this SKILL.md itself when a router or `sed` reads it instead of the Skill tool rendering it) runs by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

## Do

1. **Write the capture task** — follow `${CLAUDE_PLUGIN_ROOT}/skills/_shared/task-writer.md` exactly:
   - § 1 project routing (never orphaned, never `_Inbox`).
   - § 2 dedup (an open marked capture for this thread → update it, don't duplicate; if it had a `scheduled:` date, remove it — stash means dateless. Each unmarked match is left untouched and reported; a fresh marked capture is written only when no open marked capture exists, one at most).
   - § 4 frontmatter with **no `scheduled:` line** — that's what makes it a stash — plus `fixes:` when the set-down work fixes landed work (task-writer § 4).
   - § 4b next action — the set-down, through `next-action.py set-down` (estate ADR 0008).
   - § 5 body: summary, resume prompt (first instruction closes the capture), THREAD.md link if one exists — and § 5 **Lean capture**, which lands unlanded research first (digest, then the task) and prints the Save line in § 7.
   - § 6 THREAD.md upgrade only if the work is thread-worthy — never manufactured.
2. **Process scan, silent** (ADR 0014, 0015) — run `${CLAUDE_PLUGIN_ROOT}/skills/_shared/process-scan.md` in silent mode on every stash: NOOP prints nothing; a hit adds its row with `ledger.py add` (`process-scan.md` § Row form), never by editing the ledger, and adds one line to the confirmation.
3. **Confirm** per § 7: `→ [[<slug>]] stashed (no date) — resurfaces in /weekly's Stashed threads. <Project>.` — with a clickable task link. Then state plainly that the session is safe to end.

## Don't

- Don't ask clarifying questions when the routing is resolvable — stash is invoked at low-energy, end-of-rope moments; be fast and decisive. Ask only if the project is genuinely ambiguous (task-writer § 1.4).
- Don't run the full `thread:close` triage (memory, knowledge, commits) — stash is the lightweight exit, with two deliberate exceptions: the silent process scan (§ 2, ADR 0014), and task-writer § 5's research landing (estate ADR 0026), which saves unlanded research the capture would otherwise point at, without asking: a digest, its `Research.md` index line and a headline, sometimes an item note or an Eagle load. If the conversation obviously also produced durable decisions worth persisting, say so in one line and offer `thread:close` as a follow-up, but never block the stash on it.
- Don't schedule it. A stash with a date is a defer — dispatch to `thread:defer` if a day is mentioned.
