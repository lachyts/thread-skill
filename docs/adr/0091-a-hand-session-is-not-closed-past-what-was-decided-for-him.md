# 0091 — A hand Session is not closed past what was decided for him

Date: 2026-12-16
Status: accepted. Written for the vault task `thread-skill-p68-2-next-and-close-do-not-close-past-what-was-decided-for-him`
(Phase 68 · Task 2); its plan was judged over three rounds before the build. Extends ADR 0072 d3 and d4 and ADR 0082
d4 with one hold read fresh, his own words.

## Context

On 14 Dec 2026 the Chorus Session "Dot: the photo's way in, and a menu of Sessions" was closed twice in one day, and
Lachy reopened it both times. The second time, his words: "ok I think this was a wrong move to close this session. Can
you mark this as a task, or investigate this, or log this? I don't think this should have been closed yet. There were
still things that were open in terms of updates to the protocol about how we work with Dot and chorus."

What had happened. He said "Sessions go through Chorus, then write it up. /thread:next". The write-up put five points
about how he works with Dot under "Decided for him" in an ADR, and sent the next draft of his own instruction to Dot to
a rollout build through close sub-step 7.11. `/thread:next` read the round's Verify as done and chose close: nothing in
the router or in close asked whether the turn had just settled things for him that he had not seen. The close's banner
let the Stage archive the Session, so the open points left his view. Once the Session was reopened and the points put
to him, he ruled on seven of them in two rounds and overturned one ("when unsure, it is words"). The points were his.

## Decision

**d1. `next` reads the points, and a seen test.** `next` step 1's **Points decided for him, unseen** reads the points
this session wrote, a compaction summary's record of the write included, under a heading that reads "Decided for him",
"Decided for you" or "Decided for Lachy", in a decision record (an ADR in any repo) or a glossary (a CONTEXT.md). A
point is seen once a turn that showed it to him has ended and a message of his own followed that turn. Every other
point is unseen: one the turn now running wrote, one only the turn now running showed (a round answered in it
included), and one no ended turn has shown since it was written. A message another session or the Companion relays is
not his. Across a compaction a showing counts only when the summary records it and his message after it, so the error
leans toward one extra round, never toward a close. The read writes nothing; points another session wrote and a task
note's `## Decided for you` bullets never count.

**d2. `next` keeps going and puts them as one round.** With points unseen the move is keep going, never close. One
round puts every point to him, after an open confirm is settled: on the Chorus Stage one review Board, a card per
point proposing that it stands, so a skipped card stands; off the Stage the points print as Decided for you lines and
the ones he owns (Owner *yours*) go to him as one question, a technical or priorities point listed, never asked. A
confirm step 3 carries goes in the same round, ahead of the points. Each overturn is written back into the record in
that step, and close never runs in the turn that wrote or showed them, the close-first close included: close comes only
from his own next word, so the close-first line says `Close waits for your word …` and nothing is dispatched in that
turn. His word (`/thread:close`, `/thread:next` or "close it") then runs next's close-first dispatch with its settled
things, never a plain close: sub-step 7.9 still does not run, so the branch the other session may still be building on
is neither reviewed, pushed nor queued. While another session holds the thread the round still comes first, and the
archive line or the close-first line follows it. After this session's own handoff the round goes before next's one line, through a tool that returns his
answers inside the turn, its Decided for you lines printed as statements, so the Turn's last message still asks
nothing.

**d3. Close refuses, and his next message passes.** Close's **Decided for him, unseen.** runs the same read before
anything else in its Process. When it finds points unseen, close writes nothing, runs no scan, lands nothing and
launches nothing: it names each file that holds them and each point, says how to go on (rule on any of them, or his
word that they stand), and ends with step 9's NOT-closed form:
`Thread NOT closed: <N> point(s) decided for you in <file>[, <file>…] are unseen. Resolve before ending.`, every such
file named (an ADR and a CONTEXT.md, or ADRs in two repos) and `<N>` summed across them. That reply shows them, so his
next message passes: his ruling, "close it", or `/thread:close` again. A relayed message passes nothing, and close never runs in the turn that wrote or showed them, the close-first
close included. Hand Sessions only: a Leg's close, `/thread:open save` and a rollout lead's close skip the read.

**d4. A write-up is one step.** `next` step 4's **Clear** says so: after a round with him (a test on his phone, a walk,
a judged Board), close is clear only once what its findings change in how he works has been walked with him, and a
round prepared for his hands and not yet run is mid-flight.

**d5. His own words stay in the hand Session.** A task that drafts a rule or instruction he pasted or said himself (a
standing prompt, an assistant's rule) is never drafted by a rollout's lead alone. Close step 2 holds it in both its
lists: `(held: his own words: [[<task>]] is drafted in this session)` for a rollout note one of whose tasks drafts it,
and `(held: his own words)` for an awaited task. Each is a hold read fresh, written as its own sentence beside the
pinned lists of holds, never inside them, so a later session reads it anew and his "hand it off" or "start it" lifts
it. `next` step 3's **His own words, drafted here.** makes the draft this session's keep-going step, with or without
points decided for him. This extends ADR 0072 d3 and d4 and ADR 0082 d4.

## Decided for him (overturnable)

- The headings that count: "Decided for him", "Decided for you" and "Decided for Lachy", with or without
  "(overturnable)" or a date, the three spellings the convention already uses in ADRs, glossaries and reports.
- The seen test is an ended turn that showed the points, then a message of his own. So a Board he answered in the turn
  that put it still waits for his next word: a close in that same turn is the 14 Dec failure with a list printed first.
- A message another session or the Companion relays into this session is not his, so it passes nothing.
- Across a compaction a showing counts only when the summary records it and his message after it; the error leans toward
  one more round or refusal.
- On the Stage the Board carries every point and a skipped card stands; off the Stage only the points he owns (*yours*)
  are asked, the rest listed as Decided for you lines.
- The close-first close (another session holds the thread, this session's process record unwritten) waits for his word
  too, on the Stage and off it.
- Close refuses before any write, never at sub-step 7.9: a close that logged the thread and landed before refusing would
  already have told the Stage the work was done.
- The own-words hold is read fresh, written beside the pinned lists of holds rather than inside them, so those lists
  stay word for word where five places copy them.
- A whole rollout note is held when one of its tasks drafts his words; his "hand it off" lifts it.
- A task note's `## Decided for you` bullets are out of scope: a rollout writes them (ADR 0054), and schedule and status
  read them.

## Considered options

- **A script that parses the session's diff for the headings:** rejected. The seen test turns on what a turn showed and
  what he said after it, which only the transcript holds, and a diff cannot tell this session's points from another's.
- **Every point written since his last answer is unseen:** rejected. A reply that listed the points, then his next
  message (a bare `/thread:next` included), already showed them; this read would put them again, one extra round in
  every hand Session that writes an ADR.
- **Option 1, a round next put in this turn passes close's read, answered or listed:** rejected. It closes in the turn
  that showed the points, the 14 Dec failure with a list printed first.
- **Narrowing every point by Owner, so only his own points hold the close:** rejected. The 14 Dec labelling is what
  failed; every point is still printed, and only whether it is asked turns on the label.
- **Close re-routing through its Wrong route? to keep going:** rejected. A refusal with the NOT-closed form shows
  the points in its own reply and keeps the Session on the Stage, and its pass is his next message.
- **The own-words hold inside the read-fresh list:** rejected. That list is copied word for word in five places, and a
  sixth item would change every copy.

## Consequences

- One extra turn after a same-turn write-up: every turn that writes an ADR's Decided for him list and then runs `next`
  or close costs one round. On the Stage a skipped card stands, and off it points are listed without asking, which keeps
  that round cheap.
- Owner labelling off the Stage can misclassify, as on 14 Dec. Every point is still printed, so he sees it either way.
- The relay rule rests on the Stage's marking of a relayed prompt (`relay_session`'s line naming the other Session's
  agent). Off the Stage every message is his.
- Holding a whole rollout note for one own-words task may over-hold; his "hand it off" lifts it.
- schedule and orient run on his own command and can still queue an own-words task: out of scope here.
- ADR 0054 § Sites gains two cited *yours* rows: next step 3's points round and close's refusal.
