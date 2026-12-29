# The Readiness grade — grading and ranking the estate's open work

The estate pass's second step (ADR 0041; CONTEXT.md § Estate). After the Estate scan, grading agents give each
project's open tasks a **Readiness grade**, one slice per project and one or several slices per agent (§ The grading
agents), and `estate-rank.py` ranks the graded work into the **Ranked slate**: candidate runs with their **Review
load**, the decision rounds, the projects that need their own orient (offered on orient-all's pick list,
`estate-dispatch.py plan`'s `pick[]`, ADR 0061, started only when ticked), and the **Unpark offer** for each parked
project with ready work. Scripts scan, the model decides: the grade is the model's half, and everything after it is
the script's. This file is the grading agents' brief and the ranking's prose contract; the script's docstring holds
its output schema. Two leads run both: `orient-all` (`${CLAUDE_PLUGIN_ROOT}/skills/orient-all/SKILL.md`), and
schedule's Pre-flight (schedule § 1.5, ADR 0047), which grades one rollout's tasks before its note is written.

**Plugin root.** This spec is read as a file, never rendered: run its commands by `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md`.

## Gradeable tasks

A task is gradeable when its row in the scan's `tasks[]` has `statusClass: active`, `inFlight: false` and at least
one live project. Its **home** is its first live project (`projects[0]`): the task is graded, ranked and run once,
there, whatever else it links. Every other open task is skipped with the first reason that fits, in this order:

- `unhomed`: no live project;
- `in flight`: in progress, in review, or in a live rollout (`_shared/vault-grammar.md` § In flight). In-flight work
  is never graded or routed again, since it already runs and a second route would start it twice. At schedule's Pre-flight on a supersede, a carried task still queued (status
  `open`, its `rollout:` naming the rollout being superseded) is gradeable (`--superseding`, ADR 0047); one that has
  started stays `in flight`;
- `hold`: any other status;
- `needs you`: a task taken out three times or more, whose scan row's `taken_out_next` holds any value but `rewrite`
  (`you`, ADR 0070 d6). His needs-you list holds it, with every take-out's diagnosis, and only his ruling frees it.

A fifth reason stands outside that order: `unreadable`, a note directly in Work/Tasks whose frontmatter the scan could
not read (estate-scan's `unreadTasks[]`), whatever its status, since nobody can read it. The rank's `skipped[]` row
carries the scan's why as `reason` (`frontmatter does not parse (line 7, next_action)`, say) and the note's path as
`note`. The note is named, never graded, until its frontmatter is fixed.

## The grading agents

The lead grades every home project with gradeable tasks, one slice file per project, side by side, through agents. An agent grades one slice or, when more slices are cut than the session's agent cap leaves room for, several
(orient-all § 2 step 4: `estate-dispatch.py slices`' `agents[]`). Each slice gives its agent:

- its project's scan row, its gradeable task rows, and the scan rows of the repos the project declares;
- today's date;
- this file.

Each slice is graded into one JSON object (§ Output). Under orient-all the agent writes each to the grades file its
brief names for that slice, under the pass's scratch directory; elsewhere it returns the one object, and the lead
saves it to a scratch file. The lead runs the ranker over all of them (§ The ranking), reading the files, never a
completion notice. A big project's tasks (CONTEXT.md **Big project**, ADR 0061) are graded the same way, for
the pick list's counts and the Grade log only: their decisions wait for that project's own session, where schedule's
Pre-flight (schedule § 1.5) puts them to Lachy. An answer that does not parse, or a task the ranker lists in
`invalid[]` (a decision of his without `goal` or `stakes` among the causes), gets one re-ask that names its errors; anything still invalid after that is shown as ungraded, never guessed. The agent
writes nothing but those grades files: no vault edit, no repo or git write, no fetch, and it asks Lachy nothing.

## What the agent reads

- The project's thread, at its thread home (CONTEXT.md **Thread home**; ADR 0039 d1). For a project with no code repo
  the thread is the only record of its decisions, so it is always looked for:
  - `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/thread-placement.py home --project <note>` prints the home
    repo when the project declares a qualifying one, and that repo's `THREAD.md` is the thread.
  - When it prints nothing, the project has no code repo, and its thread is its `~/Projects/<Area>/<Project>/THREAD.md`,
    or `_shared/threads/<slug>.md` for cross-workspace work (`${CLAUDE_PLUGIN_ROOT}/skills/open/SKILL.md` § Creating
    a new thread). Find it by slug with open's § Repo-thread lookup, `slug=<the project's slug>`, whose first two tiers
    are these homes (`_shared/threads/<slug>.md`, then each `~/Projects` THREAD.md by its `slug:`; a repo-tier hit is
    no home of a project without a qualifying repo). With no hit there, find it by directory name: the `THREAD.md` in
    the project's own folder, `~/Projects/<Area>/<Project>/` named like the project note (never under `_archive`).
    Only when neither finds one has the project no thread, and the grade rests on the rest of this list.
- The home repo's `docs/adr/` and `CONTEXT.md`, when there is a home repo.
- The home project note's `## Priorities` card, when it has one: his stated priorities, which settle a `priorities`
  decision, and the details he steers, which stay his.
- Each task note in full, and the notes its `depends-on:` names. For a task whose `## Notes` carry a `probe first:`
  line (§ The grade, **Probe first.**), the probe's note too, wherever the vault holds it, Archive/ included: its
  `probe result:` line is what the build's fork rests on.
- The code each task names.
- The gate sweep, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py sweep <note>...`: its hits
  are the recall floor for `gates`, never the verdict. A hit whose context names nothing the task pays for or
  authorises is dismissed. The sweep reads only the notes, and `[defaults] test_logins` from
  `~/.config/thread/rollouts.toml` (read-only, no git) when a `credential:` gate line naming a Login needs it. A hit's
  `login` field changes nothing in `gates`: a credential hit schedule would record is still a `credential` gate. Its
  sign-off is the ranker's to waive, never the grade's (§ The ranking, **Leverage**). A
  `gated_inputs: test_logins:` stderr line (exit 1) means only that the declared test Logins could not be read: every
  note still printed, so the hits stand as read (fail closed), never a sweep failure.
- The pick reading, `python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py picks <note>...`: one JSON
  line a note, with each line of it that hands Lachy a pick, the nouns that line hands him, and the ones its record
  leaves `open`. An `open` noun is the recall floor for a pick (§ The grade, **A pick the brief hands him.**): each one
  is asked, sent to Orient or settled, never passed over.

## The grade

One grade per task, as CONTEXT.md **Readiness grade** words it:

- **Ready**: an agent can finish it without inventing a decision nothing records.
- **One call**: a single decision, offered with a recommendation.
- **Grill**: a few low-level decisions, each with a recommendation drawn from the project's thread, ADRs and code.
- **Orient**: the decisions shape the project, so it needs a full-context session of its own. A decision of his he
  could answer only with the project's design in view (its ADRs, CONTEXT.md, its thread) makes the task Orient, never
  a One call.
- **Drop**: the task duplicates another open task, or is confidently stale. It moves to the archive, reversibly, and is
  recorded in the Grade log only (ADR 0077 d4).

**Drop's evidence.** A Drop carries a `drop` object, `{reason, of, confidence, why}` (§ Output), and no decisions.
`reason` is `duplicate` (it repeats another open task, named by slug in `of`) or `stale` (its work is done elsewhere,
overtaken or no longer wanted, as the evidence shows); `confidence` is `high`, `medium` or `low`; `why` is the
evidence. Any task may be dropped, his own and a big or parked project's included (ADR 0077 § Build rulings). Grade it
Drop with its confidence and never write the question yourself: the ranker asks `Drop this task?` (`Drop it` or
`Keep it`) as a One call, raised `doubt`, whenever one of its four doubt rules holds: (a) the confidence is not
`high`; (b) a duplicate's `of` is no open task, is the task itself, or is graded Drop too; (c) another open task
depends on it, by its `depends-on:` or `blocked-by:` or by its body's *Depends on* lines (which schedule's Pre-flight
reads as dependencies too); (d) its note records an answer to that question other than `Drop it`, carries the `## Notes`
line of an earlier drop (he restored it), or cannot be read. Rule (d) reads the recorded answer, so a task he kept is
graded Drop again only on new evidence, named in `why`, and the drop line, so a task he restored is never dropped
unseen again. At schedule's Pre-flight every Drop is asked, never dropped unseen, since he named the task (schedule
§ 1.5).

What counts as a fork is defined elsewhere, and used as it stands: a fork in the sense of
`${CLAUDE_PLUGIN_ROOT}/skills/_shared/grill-fit.md` steps 1 and 2. Each fork is one of three kinds (ADR 0054), and each
decision carries its `owner` (§ Each decision):

1. *His*: a genuine Lachy decision (grill-fit.md step 2(b)), Owner `yours`, or a detail his `## Priorities` card says
   he steers. It is a decision: asked, counted and charged.
2. *Ruled now*: a fork the grader settles itself, Owner `technical` or `priorities`, at `high` or `medium` confidence,
   with its evidence in `why`. It is written as a decision with its `owner`, never asked, counted or charged: the
   ranker lists it in `decidedForYou`, and schedule writes it into the task note as Decided for you.
3. *The session's*: a fork the executing session can resolve from code or data (grill-fit.md step 2(a)), "decide X
   from Y", and a `technical` one the grader can only guess at (`low`). It is not a decision, and is not listed.

A fork that an orient end line names as `fork for Lachy` and that is still open (orient § 2 Open forks; grill-fit.md
§ How a fork comes back) is his. One that an `orient ruling:` line, a `## Decisions` section, a `## Decided for you`
section or an ADR has ruled on is not a decision. A `## Decisions` answer that defers rather than picks, one that opens
with `wait`, `hold`, `keep (it) waiting`, `not yet`, `not now`, `later`, `defer` or `after` (estate-dispatch.py's
`DEFER_RE`: "Wait for the verdict", "After the studio test"), rules nothing: the fork stays his, a decision asked
again. A plan may overturn a Decided for you bullet on code evidence, and says why.

**Probe first.** Some tasks open with a probe: a measurement or spike their note runs before the build, whose result
can change what a decision of his in them means (p68-1, ADR 0047's 2026-12-16 amendment: on 10 Dec a fork put ahead
was overturned by its own task's probe and came back to him mid-run, twice). On such a task, not yet cut, mark
`probeFirst`, one line naming the probe in the note's own words, and keep the fork's own grade (One call or Grill, its
decision written as any other): the ranker raises the task to Orient (§ The raise), and orient's reshuffle cuts it
into the probe and the build (reshuffle R2). An Orient grade keeps the mark too, so the Pre-flight's line says why.
Never mark a cut build, whose `## Notes` carry a `- <stamp> probe first: [[<probe>]]; its fork, after it lands:
<fork>` line: the ranker reads that line, holds the build on its open probe whatever the grade, and warns on and
ignores a mark. Once the probe has landed (its note carries its `- <stamp> probe result: <what it found>` line), grade
the build's fork as a decision of his unless its note records the answer, and read the result to recommend: the
ranker puts the result into the question. A ruled fork and a session fork (kinds 2 and 3 above) are never marked: no
question of his rests on the probe.

**A pick the brief hands him.** A `parallel` or `serial` task whose brief hands Lachy a pick nobody has made is not
Ready, however sound the rest of it: "the wording comes to him on a card" or "bring him the options" stops the build
for him mid-run (p79-2, ADR 0047's 2026-12-28 amendment; Watch `5d389d35`: a task graded Ready over those very words
waited 35 hours for its pick). The pick is made, or its choices are shown to him, before the run, by one of three
routes:
- *You can draw the choices now*, from the note, the code and his priorities: write the pick as a decision of his, its
  options the choices themselves (the candidate words, never "A or B"), so the round asks it.
- *The choices need the build first* (a look, or a state that does not exist yet): grade Orient with `probeFirst`
  naming the build that draws them. Orient's reshuffle cuts the task, and the piece that draws the choices runs first.
- *You cannot draw them*, though no build is needed: grade Orient, and the orient draws them for its Board.

The ranker holds the grade to the note's own words: a line `picks` finds, whose noun no recorded answer and no decision
of his in the grade names, sends the task to Orient (§ The raise). Where that reading is wrong, say so in
`picksSettled` (§ Output), one entry a line: `answered`, the recorded question, word for word, that made the pick under
another name; or `notAPick`, why the line hands him none (another note or an ADR ruled the pick, it belongs to a later
task, or the words are about something else). It is never for a pick an implementer could make, since the brief gave it
to him, and he is shown each entry. The script reads a closed set of phrasings: a pick worded outside it is still yours
to catch.

**Saving research is no fork.** Research is saved without Lachy's yes (estate ADR 0026, which retired research-landing's
ask-first Step 0): a task that files research in the vault is never raised for the save, and the save is no sign-off
(§ Each decision). What to research, and what a finding decides, are forks like any other.

**The live check's tools.** Read the tools a task's live check needs (its **Verify:** line, and any check its notes
name: a real model run, a browser, a device, a signed-in account) against what the agent that runs it holds, which its
shape (§ Shape) decides. A `parallel` task's planner, implementer and judges run inside the Workflow tool, on the lead
session's tools less two: they have no native child-agent tool, so they start no subagent and no model run through
one, and no question tool, so they never reach Lachy. A `serial` task runs in a Leg, a session on its own launch's
tools that lacks the same two by rule: it starts no subagent but each code-writing task's clean-room review
(ADR 0040), and never calls the question tool (`skills/execute/legs.md` § Needs you).
A `session` task runs in his own session, which holds both, so this rule never raises it. A tool the lead itself
lacks is the shape's concern (§ Shape: execution-fit.md's parallel-shaped test needs no external tool the lead lacks).
A `parallel` or `serial` task whose check needs a child agent or a question, which the lead holds and its runner
does not, is never Ready: who runs that check, or whether it is waived, is a decision of his (owner `yours`: a
sign-off on what proves the work), written in `decisions[]` with the tool named in its `question`, so the raise makes
it at least a One call. Watch `b6c4c33c` (event-scanner-rollout-2026-10-29): a task graded Ready had a live check
that needed native child agents, which no workflow implementer or judge holds; its review came back needs-human, and
the lead ran the check on his answer.

## Shape

The shape is the three-way test in `${CLAUDE_PLUGIN_ROOT}/skills/_shared/execution-fit.md`, applied hard, with its
rulings (ruling (c) included: serial-shaped work for the plugin's own repo is session lane): `parallel`, `serial` or
`session`. Read the test as if every decision the grade names were already answered. A task whose only need for
Lachy is those decisions is not conversation-gated, because the decision round answers them before anything starts.
A dispatch blocker (`execution-fit.md` § Dispatch blockers) never changes the shape: the scan reports it on the repo,
or on the repo's entry for the home project (its own rollout clone, ADR 0064), and the run carries it. A `parallel` task names its `repo`, one of the project's declared `repos:` entries as written.

## Each decision

Every decision, in every grade, carries:

- `question`: the fork, in one line Lachy can answer, in plain words with no jargon.
- `options`: required, 2 to 4 distinct short labels, the answers Lachy would choose between.
- `recommendation`: always given, and always one of the options; when unsure, the best guess, with `confidence: low`.
- `confidence`: `high`, `medium` or `low`.
- `why`: the evidence for the recommendation (a file and line, an ADR, a thread line), and the pick measured against
  his priorities (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 4).
- `owner`: `yours`, `priorities` or `technical` (`${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 1); missing reads
  as `yours`. `gate` is never a task decision's owner: a process gate is no fork in the task's work, so a grade's
  `gate` warns and reads as `yours`. A decision about a credential, an irreversible step (an external publish
  included) or any sign-off (ADR 0008) is `yours`, never `technical` or `priorities`; a fork about spend alone is
  `priorities` (Chorus ADR 0108 d4: spend is never asked), its gate in `gates[]`. A fork the code, the ADRs, the
  data or research could settle is `technical` whatever the confidence, never `yours`: at low confidence it is the
  session's (§ The grade, kind 3). On 2026-10-29, 18 of 25 small-project One calls were technical (ADR 0061).
- `goal` (a decision of his): one plain sentence on how the fork ties to the project's goal.
- `stakes` (a decision of his): one plain line per option, in the options' order, saying what that option gains and
  costs (quality, robustness, his time, speed).
- `fork`: optional. When the decision answers an open fork (§ The grade), the fork worded exactly as its orient end
  line words it, so the answer is recorded as that fork's ruling too. Such a decision is `yours`.
- `probe` and `probeResult`: never written by the grader: the ranker sets them on each decision of his once the probe
  a cut build's `probe first:` line names has landed (§ The grade, **Probe first.**), from the probe's own `probe
  result:` line, and the question carries them as `The probe ([[<probe>]]) found: <result>.`. A grade's own is warned
  and ignored.

Both `goal` and `stakes` are required with `owner: yours`; a decision with no `owner` reads as yours and is asked
without them, with a warning.

The ranker checks each one and puts the recommendation first among the options, in the option's own spelling (its
`stakes` line with it), so the lead always has labels to ask with. orient-all asks the One calls (only his) through
AskUserQuestion, each in the Framing the grade carries (its `goal`, each option's `stakes`, and the recommendation
and its why: `${CLAUDE_PLUGIN_ROOT}/skills/_shared/asking.md` § 3 and § 6), and the Grills in conversation, in
the same shape, all as one run (on the Chorus Stage, cards on one Board: orient-all § 4), a Grill decision that
matters only under an earlier answer in a second run (orient-all § 5). orient-all asks a label over 40 characters
behind a short numbered label, its full text in the option's description: keep labels short.

**Plain words, whether before how.** At the Chorus orient of 1 Dec 2026, a Pre-flight asked how Thursday should weigh
"the ring" against "his words", and Lachy had to ask what the ring was. Two rules follow from it. A term is
said in full the first time it is used ("your Oura ring's morning read", never "the ring") when it is in neither the
task's title nor its project's glossary (the CONTEXT.md of a repo the project declares), or when it comes from another
project's record: the grader learns a note's words as it reads the note, and Lachy has not read that note. And a
Grill's first decision is the one whose answer could make the rest moot: ask whether he wants the thing before how to
tune it, and put a decision that matters only under one answer of an earlier decision after that decision. On 1 Dec
three questions asked how Thursday should weigh the ring against his words, and his answer was "drop whatever
machinery you have around that". The ranker checks the first rule only: each decision of his that may break it gets a
row in its output's `terms[]` (estate-rank.py's header holds the rule). A row is never a block and changes no grade:
the lead rewords a term Lachy has not met, leaves a plain word as it is, and ranks once more before anything logs or
drops (schedule § 1.5 step 5; orient-all § 2 step 6).

**The noun of a pick.** A question that covers a pick the brief hands him (§ The grade) keeps the brief's own noun, and
explains it beside it: "Which wording, meaning the exact words a visitor reads under a shrunk picture, should ship?".
The ranker matches a pick to its question by that noun, so a question that loses it, at the grade or in a later reword,
reads as the pick unasked, and the task goes to Orient. A line that hands him two picks ("the wording and the icon")
needs both nouns asked, in one question or two.

## The raise

ADR 0041: when the agent cannot recommend with confidence, the task's grade goes up. The ranker applies it in two
steps, over the order Ready, One call, Grill, Orient, after one rule that stands before both: a task taken out twice
(its scan row's `taken_out_next` is `rewrite`, ADR 0070 d6) is Orient whatever its grade (`why: "rewrite"`).
Two runs could not converge on it as written, so its project's own orient, offered on the pick list, rewrites it
from both take-outs' evidence (orient reshuffle R2's **A task taken out twice**); the agent grades it as any other task.

1. **Decisions.** The count of his decisions (owner `yours`) implies a grade (0 is Ready, 1 is One call, 2 or more is
   Grill), and the task takes the higher of that and the agent's grade. A decision ruled for him counts for nothing.
2. **Confidence.** If any decision of his has confidence `low` (or missing), the grade rises one step. Orient stays
   Orient.

Drop stands outside the raise. Its one step is the doubt (`why: "doubt"`, § The grade's **Drop's evidence.**), which
makes it a One call, and the rewrite rule still wins: a Drop taken out twice is Orient.

The next step is the probe's (§ The grade, **Probe first.**): a task marked `probeFirst` with no `probe first:` line,
and a cut build whose probe was lost (dropped, landed with no `probe result:` line, no task note, the task itself, or
landed with no decision of his and no answer recorded since the line), is Orient (`why: "probe first"`), unless it is
Orient already. A Drop is never read for it.

The next step is the pick's (§ The grade, **A pick the brief hands him.**): a `parallel` or `serial` task with a line
that hands him a pick, one of whose nouns no recorded answer, no decision of his in the grade and no accepted
`picksSettled` entry covers, is Orient (`why: "pick"`), unless it is Orient already or waits on its open probe. A Drop
is recorded, never raised: its open pick stays on its row, and the Pre-flight sends the task to orient if he keeps it.

After those comes the task he filed himself (its scan row's `filed_by` is `lachy`, p83-1; Chorus ADR 0129, rulings 27 to
30), which nothing starts or drops until he agrees to its place. Ready becomes a One call that asks `Take this task up
now?` (`why: "filed"`), and a confident Drop becomes the doubt's `Drop this task?` (`why: "doubt"`), so it is asked,
never dropped unseen. A One call, a Grill and an Orient keep their grade, and each decision of his says he filed the
task. The agent grades it as any other task.

So a Ready task with one `low` decision of his becomes One call, then Grill. A One call or a Grill with no decision of
his (owner `yours`) is invalid, never lowered: a task whose every decision is ruled is graded Ready. The output keeps the agent's grade (`agentGrade`), the result
(`grade`) and each step (`raised[]`), which the Grade log keeps (CONTEXT.md **Grade log**: `estate-dispatch.py log`
writes it, `skills/reflect/scripts/grades.py` reads it against outcomes). A doubt that a task is Ready is written as the
decision of his it may hide, owner `yours`, `confidence: low`.

## Size, deadlines and review

- `size`: `S` (under an hour of agent work), `M` (a few hours) or `L` (a day or more). A missing or unknown size reads
  as M, with a warning.
- `deadline`: `{date, why}` for an event or season about to pass that the agent finds (a launch, a festival, a
  booking window): today or later. One before today has already passed and cannot be met, so the ranker drops it
  with a warning. A task's `due:` comes from the scan, and an overdue `due:` still counts; the earlier of the two
  counts.
- `gates`: the kinds of gated input (ADR 0008) the task will need: `spend`, `credential` or `irreversible`. An
  external publish is `irreversible`, per execution-fit.md's ruling (a). A `credential` or `irreversible` kind
  is listed even when the note never words the act: schedule's Pre-flight then puts its sign-off ahead
  (schedule § 1.5), and the task's `why` names the act it means.
- `eyeCheck`: `true` when only Lachy can judge the result (how it looks, sounds, reads or feels).

Together they are the task's Review load: a parallel task's PR to read, a sign-off for its gates (none for a
`credential` gate naming only a declared test Login, which the ranker reads from the note itself: § The ranking), an
eye-check.

## Output

One object per project, holding every gradeable task of the project once:

```json
{
  "project": "<the home project's name>",
  "tasks": [
    {
      "slug": "<task slug>",
      "grade": "Ready | One call | Grill | Orient | Drop",
      "shape": "parallel | serial | session",
      "repo": "<a declared repos: entry; parallel tasks only>",
      "size": "S | M | L",
      "decisions": [
        {
          "question": "<the fork>",
          "options": ["<label>", "<label>"],
          "recommendation": "<one of the options>",
          "confidence": "high | medium | low",
          "why": "<the evidence, and the pick against his priorities>",
          "owner": "yours | priorities | technical",
          "goal": "<a decision of his: how the fork ties to the project's goal>",
          "stakes": ["<a decision of his: what each option gains and costs, one line per option>"],
          "fork": "<optional: the open fork it answers, as its orient end line words it>"
        }
      ],
      "drop": {"reason": "duplicate | stale", "of": "<the open task it duplicates; duplicate only>",
               "confidence": "high | medium | low", "why": "<the evidence>"},
      "deadline": {"date": "YYYY-MM-DD", "why": "<the event>"},
      "gates": ["spend | credential | irreversible"],
      "eyeCheck": false,
      "probeFirst": "<an uncut task whose fork rests on a probe: the probe, in the note's own words>",
      "picksSettled": [
        {"line": "<a line `picks` printed, as printed>", "answered": "<the recorded question that made its pick>"},
        {"line": "<another>", "notAPick": "<why it hands him none>"}
      ],
      "why": "<one line: the evidence for the grade and the shape>"
    }
  ]
}
```

Leave `repo` off a task that is not parallel, `deadline` off when there is none, `fork` off a decision that
answers no open fork, and `goal` and `stakes` off a ruled decision (owner `technical` or `priorities`); `decisions` is
`[]` for a Ready task with nothing to rule. Leave `drop` off every grade but Drop. Leave `probeFirst` off a task with
no probe-first gate, a cut build (its `probe first:` line names its probe) and a Drop. Leave `picksSettled` off a task
with no `open` noun in `picks`, and off a pick you ask or send to Orient. The ranker warns on and ignores an entry with
both keys or neither, a line `picks` did not print, or an `answered` that is no question he has answered or that already
settles another noun of the line, and the task goes to Orient. A Drop carries `decisions: []` and
still its `shape` and `size`, since a doubted Drop is ranked as a One call. Grades are read case-insensitively, with `-` and `_` as spaces (`one-call` is One call), and always written
back in the canonical spelling.

## Dependencies

A task's `depends-on:` and `blocked-by:` (the scan's `dependsOn`) are the only holds, as in the queue (schedule § 3).
Each entry is matched to an open scan task, or to an unread note (§ Gradeable tasks, `unreadable`), by slug,
case-insensitively, a `[[Work/Tasks/x|alias]]` read as `x`. An entry that matches neither is satisfied: it landed, it
is archived, or it is no task. An entry that matches an unread note holds, since nobody can tell whether it landed.

A matched dependency holds a graded task that is not Orient, unless:

- it is in flight: it lands without Lachy, and the queue holds the task until it merges; or
- it is graded Ready, is not held itself, and is not in a parked project other than the task's home. A dependency in
  the same parked project does not hold: unparking releases both.

Each holding dependency is listed in the task's `blockedBy[] {slug, why}`, and the why is one of:

- `One call`, `Grill` or `Orient`: its grade, after the raise;
- `ungraded` or `invalid`: it has no usable grade;
- `hold`, `unhomed`, `needs you` or `unreadable`: it is skipped for that reason (§ Gradeable tasks);
- `parked`: it is Ready, in another project that is parked;
- `held`: it is Ready but held itself, or held through a probe (its probe included, transitively, whatever its own
  grade), so holds are transitive;
- `probe`: it is the open probe a cut build's `probe first:` line names (§ The grade, **Probe first.**), whatever its
  grade, in flight or unread included, since the fork needs its result, not just its merge. It replaces that
  dependency's own row (one row per slug), and a probe outside `depends-on:` still holds;
- `cycle`: it depends on the task, directly or through others (a task that depends on itself included).

A Drop never holds a task, and is never held: a Drop another task depends on is asked instead (§ The grade's **Drop's
evidence.**, rule (c)).

A hold never moves a rank. It changes three things: a held member of a run is listed as `blocked`, outside the run's
sums, and a run with no member that can start or wait on a decision has no rank; a held task never counts toward an
Unpark offer; and a held One call or Grill stays in `decisions[]` with its `blockedBy`, since a hold by a One call or
Grill clears in the same round (the lead may skip one held by anything else). A build held by its open probe is in no
round, and is left out of `decisions[]` until the probe lands; its probe-bound dependants stay, held `held`, and the
round skips them. Ordering inside a run stays schedule's (`depends-on:` in the queue).

## The ranking

Once every answer is saved, the lead runs:

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py rank --scan <scan.json> --grades <file>...
```

It validates the grades (an invalid task is listed with every error, never guessed; a soft field that is missing or
unknown warns and takes its default), applies the raise, flags the holds and prints one JSON object (schema 1, in the
script's docstring). It writes nothing.

**The key.** The graded tasks other than Orient and Drop are ranked from 1, compared in order:

1. **Parked homes last**: a task whose home's standing is `parked` comes after every other, whatever its deadline.
2. **Due soon first**: a deadline within `DUE_SOON_DAYS` of today, overdue included, ranks first, the earliest
   first. A deadline further off counts for nothing here.
3. **Crowned homes first**: crowned means the home's standing is `crowned` (`status: crowned`),
   never the `crowned:` date, which queued projects carry too.
4. **Leverage**, highest first.
5. **Home standing**: crowned, active, queued, parked, other, none (estate-scan.py's `STANDING_RANK`).
6. **Home name, then slug**, so the order is total and a rerun is byte-equal.

Orient tasks have no rank. They follow the ranked tasks, by home and slug, and `orient[]` lists them by project, each
offered on orient-all's pick list (`estate-dispatch.py plan`'s `pick[]`, ADR 0061), started only when ticked. A parked
project is never listed there: its Orient tasks stay in `tasks[]` and wait on its Unpark offer, as its One calls and Grills do (**decisions[]** below), so the pass
starts no session on a shelved project. A parked project with no Ready work gets no offer and stays shelved; once
unparked, by an offer or by hand, the next pass lists its Orient tasks.

Drop tasks have no rank and are in no run, round or pick count: they follow the Orient tasks in `tasks[]`, and the
confident ones are listed in `drop[]`, which `estate-dispatch.py drop --rank` writes (orient-all § 2). A doubted Drop
is a One call like any other.

**Leverage** is agent work per minute of Lachy's attention: `SIZE_MINUTES[size]` over the larger of
`ATTENTION_FLOOR` and the attention minutes. Attention is deciding plus reviewing: `DECISION_MINUTES[grade]` per
decision (none for Ready), plus the Review load at `REVIEW_MINUTES` per item (a parallel task's PR, a sign-off when it
has gates, an eye-check when `eyeCheck` is set). A gate of any kind costs the sign-off, `spend` included: the ranker
sees a gate's kind, never its price, the standing approval's limit or the month line, so a spend gate the standing
approval would sign is still charged (ADR 0034's 2026-10-27 amendment, residual (x)). One exception: a task gated
`credential` alone, whose note's every credential hit is a `credential:` gate line naming only declared test Logins
(the sweep's `login.names`, under the machine's `[defaults] test_logins`; the recorded test-Login Planner line left
out), costs no sign-off, since execute's standing approval signs it at the stop (ADR 0034's 2026-11-20 amendment). The
ranker reads that from the note itself, fail closed: any other credential hit, an unreadable note, no declaration or a
refused file charges it. A test-credential class gate (ADR 0063), a metered-key gate (p56-6) or a read-key gate (p72-3) is still charged: each
class needs `--repo` and its keys' presence (ADR 0063 residual (viii)). A session task adds its whole agent time, since Lachy is there throughout.

**Runs.** The candidate runs group the ranked parallel and serial tasks by home, shape and root:

- A parallel run's root is the scan's repo row for the task's `repo`, or the home's only declared repo. Otherwise it
  has none, and its why is `repo unknown` (two or more repos and no `repo`, or a repo the home does not declare) or
  `no repo declared`. Its `rolloutRoot`, `blockers` and `unchecked` are its home project's entry on that row
  (the scan's `projects[]`: that project's own rollout clone, ADR 0064), else the row's own. Other parallel runs on
  the same `rolloutRoot` (else root) are named in `sameRoot`: a clone holds one unfinished parallel rollout at a
  time, and two projects' runs on one repo in their own clones share none (schedule § 0). estate-dispatch schedules
  another project's run on a shared one after the better-ranked run's, so its fork picks its own clone (p39-10).
- A serial run has no root: it is one candidate chain per project, which schedule's serial path keeps as one chain
  when its members share a first `projects:` link (ADR 0074 d1).
- Session-lane, Orient and Drop tasks are in no run.

Each run lists its members in rank order as `ready`, `waiting` (One call and Grill) and `blocked` (held). It sums the
agent minutes, decision minutes and Review load of its ready and waiting members, carries its home project's (else
its repo row's) `blockers` and `unchecked` verbatim (unchecked never means clear: a check nobody ran may still stop the run), and takes the best rank among its ready and waiting members,
or none when every member is blocked. The runs are listed in rank order, the unranked last.

**decisions[].** The One call tasks first (round `one-call`), then the Grill tasks (round `grill`), each in rank order,
each with its `minutes` and the `cumulativeMinutes` so far, so the lead can stop at Lachy's stated budget. The tasks
of parked projects wait on their Unpark offer and are left out.

**The constants** are starting values. tests/contracts/readiness-grade.test.mjs pins this table to the script, so a
change the weekly Reflection's grade accuracy calls for lands in both together; they are never operator settings. The
Grade log measures the grades and, through Slot hours per size, `SIZE_MINUTES`; `DECISION_MINUTES`, `REVIEW_MINUTES` and
the fortnight have no measure in the record (reflect § What the record cannot show).

`SIZE_MINUTES` L was re-read from that measure (p50-5, 2026-11-21): 77 timed L episodes over four Grade-log weeks
(2026-10-26 to 2026-11-21) ran a median 2.33 Slot hours and a mean 2.84 (weekly medians 2.05 to 3.43, quartiles 1.69
to 3.49, nine in ten under 5.1), against the 8.0 hours its 480 minutes stood for. A run sums its tasks' agent minutes,
so L's 180 sits at that mean, inside the spread. The fix was the number, not what is graded L: an L episode ran above
an M one (median 1.33 hours) in every week, so § Size, deadlines and review's bands still order the work, and they
stay the grader's scale while this table holds what each size measures.

`SIZE_MINUTES` M was re-read from the same measure (p61-4, 2026-12-05): 411 timed M episodes over the whole Grade log
ran a median 1.365 Slot hours (82 minutes) and a mean 1.697, against the 2.0 hours its 120 minutes stood for (58 in the
week to 22 Nov ran a median 1.371). M took that median to the nearest 10, 80.

M was re-read again by the rule below (p83-6, 2026-12-29): three weekly readings running (7 to 27 Dec) read it at 51 to
52 minutes, under the 60 that is a quarter off 80. The build-day read, from 7 Dec on, held 215 timed M episodes at a
median 0.856 Slot hours (51 minutes) and a mean 1.138. M takes that median to the nearest 10, 50. It is the recent pace,
not the whole log's: over all 646 timed M episodes the median is 1.157 hours (69 minutes), the slower weeks before
7 Dec (weekly medians 1.37 to 1.45 hours from 9 Nov) included. S and L stay: neither had three weekly readings agreeing.

From p61-4 the median is a size's measure, for the number and for the rule that re-reads it, and it replaces p50-5's
reasoning from the mean. Slot hours hold the lead's set-up and in-Slot waits, so a few long episodes pull a mean up
(M's sat a quarter above its median) and would swing a reading of 10 to 30 episodes, which the median rides out. The
cost is stated, not hidden: a run still sums its tasks' agent minutes, so the sum now counts each task at its size's
typical run and reads low for a run whose tasks run long. L's 180 is the one number still set from a mean. By the
median L read 2.48 hours over the whole log on 2026-12-05 (149 minutes, 0.83 of 180), inside the quarter, so nothing
re-read it then; it sat nearer its lower bound of 135 than M and S sat to theirs, and when three readings and the
build-day median fall under 135 the re-read takes L down to that median. S sat on its estimate (0.513 hours against
0.5).

Each size now re-reads itself (p61-4): a size whose median Slot minutes sit a quarter off its estimate for three
readings running (a reading of under 10 timed episodes is not read) is filed as a task by the weekly reading's
`reflect.py size-reread`, never moved as a knob. That task reads the median again on build day and changes the number
here and in the script together only when it still sits a quarter off, so no step is taken inside the margin;
skills/reflect/scripts/grades.py's header holds the rule.

| Constant | Value | What it sets |
| --- | --- | --- |
| `GRADES` | `["Ready", "One call", "Grill", "Orient", "Drop"]` | the grades: the raise's order, then Drop |
| `SHAPES` | `["parallel", "serial", "session"]` | the shapes |
| `SIZE_MINUTES` | `{"S": 30, "M": 50, "L": 180}` | agent minutes per size |
| `DECISION_MINUTES` | `{"One call": 1, "Grill": 2}` | Lachy's minutes per decision |
| `REVIEW_MINUTES` | `{"pr": 2, "signOff": 1, "eyeCheck": 3}` | Lachy's minutes per review item |
| `ATTENTION_FLOOR` | `1` | the least attention a task is charged |
| `OPTIONS_MIN` | `2` | the fewest options a decision offers |
| `OPTIONS_MAX` | `4` | the most options a decision offers |
| `DUE_SOON_DAYS` | `14` | the deadline tier's window, in days |
| `SNOOZE_DAYS` | `14` | a snooze's length, in days |
| `SNOOZE_KEYS` | `["snoozed_until", "snoozed_ready"]` | the snooze record's keys |
| `GATE_KINDS` | `["spend", "credential", "irreversible"]` | the gate kinds, gated_inputs.py's sweep keys |
| `CONFIDENCE` | `["high", "medium", "low"]` | the confidence levels |
| `OWNERS` | `["yours", "priorities", "technical", "gate"]` | asking.md § 1's Owners, `gate` read as `yours` on a decision |

**Failures.** Exit 2 is a refusal with one `estate-rank:` line (a scan or grades file that is not JSON, a scan schema
other than 1): fix the input and run it again. Exit 3 is no vault, no PyYAML, or a sibling script that will not
load. A `python3` error naming a missing script (`can't open file '/skills/…'`) is an empty plugin root, not the
script's failure: `${CLAUDE_PLUGIN_ROOT}/skills/_shared/plugin-root.md` rule 4's re-run.

## The Unpark offer

A parked project (standing `parked`) with at least one home task graded Ready after the raise and not held gets one
row in `unpark[]`: its ready count and tasks, and the offer CONTEXT.md **Unpark offer** words. Unpark it (it becomes
`status: queued`), snooze it, or kill it (done and archived). The snooze record has one writer, and the unpark and
kill writes are its siblings, so orient-all makes all three through this script:

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py snooze <project> --ready <n>
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py snooze <project> --clear
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py unpark <project>
python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py kill <project>
```

`--ready` writes two keys on the project note, beside its `status: parked`: `snoozed_until`, today plus `SNOOZE_DAYS`
(a fortnight), and `snoozed_ready`, the ready count it was snoozed at. Each row's `snoozeWrite` holds both values. It
refuses (exit 2, nothing written) anything but a live project the scan would read as parked, and any frontmatter it
cannot edit cleanly.

`--clear` removes both keys. **The unpark and kill writes clear both keys in the same save as their status write**:
a snooze outlives the parking it was given for, so a project unparked, then parked again before its `snoozed_until`,
would otherwise come back still snoozed and hide its Unpark offer. `--clear` takes any live project, parked or not
(a project unparked by hand), and a note with neither key is left untouched (`no snooze on <note>`, exit 0); it
refuses (exit 2, nothing written) a dead project and any frontmatter it cannot cut cleanly.

`unpark` sets `status: queued`; `kill` is Mark done (`done: true` and `completed:` today, any `crowned:` stamp
dropped), so the nightly sweep archives the note. Both refuse (exit 2, nothing written) anything but a live project
the scan would read as parked, and any frontmatter they cannot edit cleanly; `kill` also refuses an umbrella (a
folder note) with a live sub-project, since archiving a done folder note moves its whole folder. An unparked
project's Ready, unheld work starts in this same pass; its One calls, Grills and Orient tasks wait for the next.

The record is read only on a parked project, and cleared whenever the project leaves parked through the offer. A
project unparked by hand keeps its keys, and if it is parked again, the old snooze hides the offer for at most what is
left of its fortnight. A snoozed project is not offered again (`offer: false`, with the date and both counts in its
`why`) while today is before `snoozed_until` and its ready count, the Ready tasks not held, is at most
`snoozed_ready`. It is offered again once the fortnight is over or its ready work grows. A `snoozed_until` that is not
a date is a warning and no snooze; with no `snoozed_ready` the snooze is date-only, and the project is offered again
only when the date passes.
