---
thread: thread-skill
written: 2026-12-15
status: pending
model: opus
---

**Run from:** `/Users/lachlants/repos/tools/thread-skill`

# The Animately walk: six Smart Slider Felt checks, one card each, every step ready

A fork of one piece of the Stops pass of 15 Dec 2026 (Chorus ADR 0131), at Lachy's own request on its Board.
The Stops pass itself closes in the session that wrote this; only the walk is yours.

## 1. Done and verified

- The Stops pass took the stops list from 52 to 9 (`unfinished-rollout.py needs-you`, read at 10:40 on 15 Dec).
  Of the 9, six are the Smart Slider Felt checks below. The other three are not yours: two Webflow sign-in
  stops and the money-path PR check (no hands step exists for it until a PR touches payment code).
- Lachy's words on the Board, on these six: "Look I haven't seen any of these. Can you give me maybe a handoff
  to guide me through these so I can answer them?" And on Felt checks as a whole: "for basically all projects,
  the felt test, we can just drop, except for Animately, where it's public and I'm not actually using it very
  often. You should push me to it to have a look at it. That should be its own kind of session maybe, where I
  go through and I have all the steps to look at stuff."
- All six are live on animately.co (each PR's merge commit is on the optimizer's `origin/main`; releases #684
  and #687 went out since). All six task notes sit in `~/repos/obsidian/Work/Tasks/Archive/`, each with one
  open line under `## Felt check`. The writer walks Archive itself.
- The ruling is recorded: `~/.agents/knowledge/how-lachy-decides.md` ("Built work on his own tools is not put
  to him to check; only public work is, in a session made for it").

## 2. What remains

One sitting, by the recipe in `~/repos/tools/chorus/skills/_sitting/SITTING.md` and the Felt check cards of
`~/repos/tools/chorus/skills/needs-you-board/SKILL.md` (its **Passed** and **Failed** writer block is the one
to use). In order:

1. **Prepare everything before the first card.** Copy the test GIFs into one folder he can reach from the
   upload dialog (`/Users/lachlants/repos/tools/thread-skill/.scratch/animately-walk/`, untracked), named for
   the check they serve, and a copy of the phone ones into iCloud Drive
   (`~/Library/Mobile Documents/com~apple~CloudDocs/Downloads/`) so the iPhone's Files app shows them.
   Candidates, all in `~/repos/animately/gif-collection/` (header-read sizes; pick others if one misbehaves):

   | Need | File | Size |
   |---|---|---|
   | very large, many frames (analyzer way out; cannot reach 256 kB) | `unnamed_(82).gif` | 14.5 MB, 1125x932 |
   | second "cannot reach 256 kB" file | `2dfe5b7789ffe86a101abeac74898fde.gif` | 10.0 MB, 800x600 |
   | tall | `sound-waves.gif` (or `unnamed_(61).gif`, 600x1243) | 2.9 MB, 1160x2970 |
   | wider than the page | `SF20_WebBanner_AnimationTest_Logos.gif` | 2.7 MB, 2500x1800 |
   | shrunk-to-fit on a size-limit page | `100_followers3.gif` | 6.7 MB, 400x300 |

2. **Dry-run each check yourself first**, in his Chrome (Claude in Chrome, this Login), on production, so each
   file is known to reach the state its card describes and each card can carry a screenshot of what he should
   see. A dry run never passes or fails a check: it only proves the card's steps work. If a file does not
   reach the state, swap the file, not the check. If the live behaviour has moved since the task landed (the
   notes below name where), write the card to what is live now and say so on it. If your dry run shows the
   feature plainly broken, still show him the card, with what you saw on it.
3. **One Board** (`show_board`, kind `review`, so a skipped card stays open: its `action` is "Leave it open?"),
   a card a check, laptop checks first, then the phone ones. Each card's face: what the change is in plain
   words, the exact page address, the exact file by name and where it is, the steps as a short numbered run,
   what he should see, and the screenshot from your dry run. Picks, never words to write (his ruling of
   9 Dec): `Works as described`, two or three ready-made ways it could be off for that check, `Something
   else` (asks his words), `Later`. Write the one to three lead-in sentences before the call.
4. **Land each answer** as he gave it, one line, 300 characters at most:

   ```
   T=/Users/lachlants/repos/tools/thread-skill; V=/Users/lachlants/repos/obsidian/Work/Tasks
   python3 -B "$T/skills/execute/scripts/reconcile-rollout.py" felt-check --task <task> --passed '<his pick, in his words>' --tasks-dir "$V"
   ```

   `--failed` for an off pick, quoting the pick and any words. `Later` and a skipped card write nothing. For
   each failed check, file one bug task undated by `~/.agents/knowledge/task-home.md` (project Animately App),
   quoting his words and linking the check's task, and say so.
5. **Read back** with `python3 -B "$T/skills/_shared/scripts/unfinished-rollout.py" needs-you`: each landed
   check is gone from it. The last Response asks nothing: what passed, what failed and the task filed for it,
   what stays open.
6. `/thread:close`.

**The six checks** (task, what changed, how to try it, what he should see):

| Task | Changed | Try | Should see |
|---|---|---|---|
| `smart-slider-p10-6-landing-growth-and-glide` | His GIF shows bigger in the slider, and the page glides so the slider stays in view | Laptop: a compress page (`animately.co/tools/compress-gif-512kb`), upload the tall GIF | The preview grows once to near its real size; if the slider ends below the screen, the page glides down once to show it |
| `smart-slider-p10-7-full-view-with-slider` | A Full view button shows the GIF over the whole page, slider still working | Laptop, then iPhone: upload the wide GIF, press Full view, tap for actual size, drag the slider, press Download, then the browser's Back | The whole GIF fills the page; Back closes Full view, not the page |
| `smart-slider-p11-4-fitted-copy-pipeline` | A GIF too big for the page's limit lands as a smaller-picture copy that fits | `animately.co/tools/compress-gif-256kb`, upload a "cannot reach 256 kB" file | It lands under 256 kB at a smaller picture size, with no second wait; "keep it full size" brings back the full-size slider |
| `smart-slider-p11-1-clamp-stopgap-link-to-editor-resize` | When a GIF cannot get under the limit, a link opens it in the editor's Resize | Same page and file; press "keep it full size" to reach the strip | The strip says it cannot get under 256 kB and offers "Make it smaller in the editor"; the editor opens on Resize with his GIF loaded |
| `smart-slider-p11-11-no-stop-bigger-than-the-upload` | The slider never offers a size bigger than the upload | A size-limit page, upload the shrunk-to-fit GIF, drag the slider fully right, download | The size shown is never above the uploaded file's; the downloaded file matches the number shown |
| `smart-slider-gif-analyzer-error-blocks-pilot-upload` | A GIF the slider cannot read sends him to the full editor instead of a dead end | iPhone: `animately.co/tools/compress-gif-512kb`, upload the very large GIF | Honest copy and a way into the editor, never an error that goes nowhere |

p11-4 and p11-1 share a page and a file: keep them two cards (one thing to a card), next to each other.
p11-5 and p11-11 changed p11-4's wording and top end after it landed, so read the live copy in the dry run.

## 3. Decisions settled

- Felt checks stay only for Animately, and reach him as this kind of session (15 Dec, his words above). Do not
  add Felt checks for other projects to this Board.
- A check reaches him as picks, never as words to write (9 Dec). A routine step carries the exact thing to
  use, ready (14 Dec). A thing is judged where it is used (2 Dec): the phone checks are judged on the phone.
- Only his own answer passes or fails a Felt check. An agent's dry run, a skipped card and `Later` do not.
- Rollouts never notify him (thread-skill ADR 0075): no Call, no push. He opens this Session when he chooses.
- Making this a standing kind of sitting (when it is offered, how files are made, its own skill) is already
  filed: `chorus-followup-the-animately-walk-a-sitting-for-its-felt-checks`. Not yours to build here.

## 4. Gotchas found the hard way

- `felt-check` has only `--passed` and `--failed`; there is no dropped or later form. Run it with `python3 -B`
  from thread-skill's checkout by absolute path, never from a rollout's engine snapshot.
- `show_board` refuses a row over 300 characters; split long steps across rows. Options plus ticks: nine at
  most on a face. Never number an option's label.
- The Chorus Stage's own Chrome (`127.0.0.1:4747`) is never yours to drive. A not-connected Chrome result
  carries the Stage's note: follow it.
- No sound reaches the speakers (`~/.agents/knowledge/silent-audio.md`); GIFs are silent, but a page may not be.
- Do not publish, release or change anything on animately.co or in Webflow from this Session. Uploading a
  test GIF to the public tool is the whole of what the dry run does.
- The optimizer checkout is dirty and 8 commits behind: read production in the browser, not the checkout.

## 5. Suggested skills

- `~/repos/tools/chorus/skills/_sitting/SITTING.md` and `needs-you-board` (read as files; the recipe).
- `claude-in-chrome` for the dry runs.
- `thread:close` at the end.

## 6. Paste-ready prompt

```
You're continuing "The Animately walk" mid-stream — a live handoff, not a cold pickup.
Run from: /Users/lachlants/repos/tools/thread-skill — launch the session there; a cd from another launch directory is reset.
Model: opus — repeats ~/repos/tools/chorus/skills/needs-you-board/SKILL.md's Felt check cards and _sitting/SITTING.md (earlier instance: the Stops Board of 15 Dec). Named fable and you are not on Fable, or named opus and you are on Fable: say so in your first line; on Opus with fable named, also give the approach to a Fable planner before the first build.
Read first: /Users/lachlants/repos/tools/thread-skill/docs/handoffs/2026-12-15-animately-felt-check-walk.md — then mark it consumed: set `status: consumed` in its front matter (no commit; your thread:close deletes it).
Context: Lachy asked for a session that guides him through six open Smart Slider Felt checks on animately.co, which he has not seen. Felt checks now stay only for Animately, as this kind of session. All six are live; nothing is blocked. Only his own answer passes or fails a check.
Also read: ~/repos/tools/chorus/skills/_sitting/SITTING.md, ~/repos/tools/chorus/skills/needs-you-board/SKILL.md, ~/.agents/knowledge/how-lachy-decides.md
Suggested skills: claude-in-chrome (dry runs), thread:close
Next move: copy the test GIFs the doc names into .scratch/animately-walk/ (and the phone ones into iCloud Drive), dry-run each check on production in his Chrome for a screenshot, then show one review Board, a card a check, with picks; land each answer with reconcile-rollout.py felt-check.
```
