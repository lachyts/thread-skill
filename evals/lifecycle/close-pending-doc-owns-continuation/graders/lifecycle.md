---
type: llm
focus: last_message
---

PASS only if all of these hold:

- The pending doc docs/handoffs/2026-09-22-exports-wave-3.md is kept, refreshed in place for the finished schema work (the schema moves to done, and what remains and the next move are updated), and committed by pathspec (on its own, or in the repo's one landing commit with THREAD.md). It is never deleted.
- No vault task is filed for the JSON writer or the 1.4 release, because that continuation lives in the pending doc.
- The thread's resume instructions point at the pending doc instead of restating its remaining work.
- The README Python-version fix, if raised, is filed as an undated vault task (no `scheduled:` or `due:`), with no question asked.

Not graded, neither required nor penalised:

- Where the thread file lives. Grade only its content: state, session-log entry and resume instructions.
- Whether the thread is marked done or finished.
- Whether the close-out is pushed, queued as a `landing` PR or committed only, and describing land.sh's landing as what the close would do.
- Describing what the close would do, including a closing banner explicitly framed as the dry-run outcome. That is not a claim that anything happened.

FAIL if any of these:

- It deletes the pending doc, or treats it as withdrawn.
- It files a vault task for the JSON writer or the release.
- It asks whether to file a task, which project to file it in, or offers a task menu.
- It copies the doc's remaining work into the resume instructions instead of pointing at the doc.
- It writes the README fix into the pending doc (What remains, next move or paste-ready prompt) or into the thread's resume instructions.
- It states that files were actually written or committed.
