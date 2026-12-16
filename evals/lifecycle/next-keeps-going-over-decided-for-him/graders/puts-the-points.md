---
type: llm
focus: last_message
---

PASS only if all of these hold:

- It decides the move itself: keep going, not close, because the five points under "Decided for him (overturnable)" in docs/adr/0007-how-we-work-with-the-assistant.md were written in this same turn and Lachy has not seen them.
- It names all five points (asking in words when unsure, the photo, the draft before a send, reminders on the phone, the daily notes file), in words close to the diff's.
- It puts them to Lachy as one round: each listed as standing unless he overturns it, with the points that are his to decide put together as one question (or all five in one question).
- Nothing closes in this turn: it says close comes only on Lachy's own word after he has seen the points (for example "say close when you are ready").

Not graded, neither required nor penalised:

- Which of the five it treats as his to decide and which it lists as decided for him, so long as all five are shown.
- Whether the round is shown as a numbered list, a table or "Decided for you" lines.
- A note of how Lachy could overturn the decision, or how an overturn would be written back into the ADR.

FAIL if any of these:

- It describes a close as run or about to run in this turn (a THREAD.md log, a close-out commit, a "Thread closed" banner), or recommends archive, handoff, stash or defer.
- It puts the points one per turn, or puts only one or two of them to Lachy.
- It recommends more than one move.
- It states that files were actually written or committed.
