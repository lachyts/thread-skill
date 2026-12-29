#!/usr/bin/env python3
"""The estate pass's ranker, and the snooze record's one writer and reader (ADR 0041; CONTEXT.md **Readiness grade**,
**Review load**, **Unpark offer**, **Ranked slate**).

Scripts scan, the model decides: estate-scan.py lists the estate, the per-project grading agents give each gradeable
task a Readiness grade (skills/_shared/readiness-grade.md is their brief and this script's prose contract), and this
script does the deterministic rest. It validates and normalises the grades and applies the raise, flags dependency
holds, ranks, groups candidate runs with their Review load, orders the decision rounds, lists the Orient projects,
yields the Unpark offers, lists the decisions of his whose words need a reword (The term check, below) and sends a task
whose brief hands him a pick nobody has made to its orient (The pick, below). It spawns nothing and asks nothing.
python >= 3.9 with PyYAML. Called as:

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py rank --scan FILE|- --grades FILE
        [--grades FILE]... [--superseding PRIOR] [--today YYYY-MM-DD] [--vault PATH] [--compact]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py snooze <project> (--ready N | --clear)
        [--today YYYY-MM-DD] [--vault PATH]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py unpark <project> [--vault PATH]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py kill <project> [--today YYYY-MM-DD]
        [--vault PATH]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-rank.py picks <note>...

Defaults: rank takes today and the vault from the scan JSON's `today` and `vault`; snooze, unpark and kill take the
local date and ~/repos/obsidian. `rank` writes nothing: it reads the scan, the grades files, for each parked project
its note's snooze keys, for each graded task gated `credential` alone its note, for each Drop its note (the doubt's rule
(d), below), for each other graded task its note (The probe and The pick, below) and, when that note's `probe first:`
line names a probe that has left the scan, the probe's note found by name, Archive/ included, for each home project
with a One call or Grill decision of his, the CONTEXT.md at the root of each repo
its row declares (expanduser, absolute only; a plain file read, no git: The term check, below), and, once per run and
only when one such note's Login reading reaches step 7, rollouts.toml's `[defaults] test_logins` (GI.declared_logins:
resolve(repo=None), in process, no git). `snooze` writes two frontmatter keys on one project note, or with --clear
removes them; `unpark` and `kill` are the Unpark offer's other two writes (readiness-grade.md § The Unpark offer), each
one save of one project note. `picks` writes nothing and needs no scan, vault or date: it reads the notes it is given
and prints one JSON line each, {note, picks[] {line, said, nouns, open}} (The pick, below; `open` is what the note's own
record leaves unanswered). No subprocess, no network, no bytecode (sys.dont_write_bytecode is set before any sibling
loads). Exit 0 when done (every per-task problem is inside the JSON); 2 on a usage error or a refusal (one
`estate-rank:` stderr line, nothing written): a scan that is not JSON or whose `schema` is not 1, a grades file that
is not JSON or not an object or array, an unknown verb or flag, a note `picks` cannot read (the others still print), and
every snooze, unpark and kill refusal; 3 when the vault, PyYAML or a sibling script is missing.

What it reuses. Loaded by path inside main(), so importing this file runs nothing (the contract test reads its
constants that way): resolve-target.py (RT: dead_why), and through it next-action.py (RT.NA: Vault, resolve_project,
Note with its edited and save, and its lines, span, text and error for the sign-off reading, status_of, Refused, and
the ODD_BREAKS, LOADER and yaml its edit reads by); estate-scan.py (ES: as_date, jsonable, STANDING_RANK, standing_of
and still_to_start), so the estate pass keeps one frontmatter reader, one date reader, one status-to-standing rule and
one statement of § In flight's exception; and, for `rank` only, gated_inputs.py (GI: sweep, the sign-off backstop's
word lists; NO_LOGINS_WHY and declared_logins, for the sign-off reading; load_gated, a load failure exit 3).

The inputs:
- The scan: estate-scan.py's schema 1. Read: tasks {slug, note, title, statusClass, inFlight, projects, due,
  dependsOn, taken_out_next, filed_by, captured}; projects {name, note, standing, repos}; repos {path, declared, rolloutRoot, blockers,
  unchecked, projects[] {project, rolloutRoot, blockers, unchecked}: a parallel run reads its home project's row there
  (ADR 0064: its own clone), else the repo row's own fields};
  today, vault, deadlineHit, vaultErrors. Standing is only ever the row's `standing` (crowned means `standing ==
  "crowned"`); the row's `crowned` field is the raw `crowned:` date, never read.
- The grades: each --grades file holds one object {project, tasks: [...]} or an array of them, each task entry
  keyed by `slug` (readiness-grade.md § Output). A slug matches an open scan task case-insensitively. Grades for an
  unknown slug, or for a task that is not gradeable, are warned and ignored. Two entries for one slug: the one whose
  file `project` is the task's home wins, else the first by file and position; the rest are warned.

Gradeable: a scan task with statusClass `active`, inFlight false and a live project. Its home is projects[0], mapped to
the first scan project row of that name (a second row of the name is warned). The rest are `skipped`, the first reason
that fits: `unhomed`, `in flight`, `hold`, `needs you` (its `taken_out_next` any value but `rewrite`, taken_mark: a task
taken out three or more times, which his needs-you list holds, ADR 0070 d6). So is each scan unreadTasks[] row (a task
note whose frontmatter the scan could not read; a dict with a str slug and why, its slug held by no scan task):
`unreadable`, never graded, never in flight, its skipped row carrying the scan's why as `reason` and its `note`. The
one exception, at schedule's Pre-flight on a supersede (schedule § 1.5, ADR 0047): with --superseding PRIOR, a task
the scan marks inFlight is read as not in flight when ES.still_to_start holds for it (its status, as NA.status_of reads the row, `open`, and its `rollout:` naming PRIOR under slug_key's
fold): a carried task still queued is graded, and holds its dependants by its grade; one that has started stays in
flight. Without it (orient-all) the scan's inFlight stands.

Validation. Invalid (listed with every error, never ranked): a grade outside GRADES (read case-insensitively, `-` and
`_` as spaces) or a shape outside SHAPES; `decisions` that is not a list; a One call or Grill with no decision; a
decision that is not an object, or has no non-empty `question` or `recommendation`, or whose `options` is missing, not
a list, or not OPTIONS_MIN to OPTIONS_MAX distinct non-empty strings, or does not hold the recommendation (compared
stripped and case-insensitively). A Drop (ADR 0077 d4) is invalid with any decision, or without its `drop` object
{reason (one of DROP_REASONS), of (a non-empty slug or link, for a duplicate), confidence, why (non-empty)}; its shape
is still required. A missing or unknown drop confidence reads low, warned; a `drop` on any other grade is warned and
ignored. The normalised object {reason, of (null for stale; a wikilink's `[[ ]]` cut, and once the doubt matches it to
an open task, that task's slug), confidence, why} is kept on the row as `drop`. A decision's optional `fork` (the open fork it answers, worded as its orient end
line words it) is passed through when it is a non-empty string, and left out otherwise.

The Owner (ADR 0054; readiness-grade.md § Each decision). Each decision's `owner`, stripped and case-folded, is one of
OWNERS. Read as yours, each with a warning: no owner (its warning ends "asked without its goal and stakes" when it has
not both); an unknown value; `gate` (never a task decision's owner); a non-yours owner on a decision with a `fork`; a
`priorities` one at low (or missing) confidence. A `technical` one at low confidence is the executing session's
(grill-fit 2(a)): warned and dropped, never ruled or counted. Then the sign-off backstop: on a task whose gates hold
`credential` or `irreversible`, a ruled decision whose question, options, why, goal or stakes GI.sweep hits for one of
those same kinds is read as yours, warned (ADR 0008). A decision's `goal` (a non-empty string) and `stakes` (one
non-empty line per option, reordered with the options, the recommendation's first) are passed through when well formed;
a malformed `stakes` is warned and read as none. Invalid as well: a decision whose grader wrote `owner: yours` without
both (`decision <k>: a decision of his needs a goal and one stakes line per option`), and a One call or Grill with
decisions but none of his (`<grade> needs at least one decision Lachy owns (owner yours)`). The split: `decisions`
holds his, in the shape above with no `owner` key; `decidedForYou` holds the ruled ones, each with its `owner`, the
less sure first (medium before high), then in grade order. Only his count anywhere below.

Warned and kept: a missing or unknown `size` reads as M; a missing or unknown decision `confidence` as low; a malformed `deadline`, or one before
today (an event already past cannot be met; the scan's overdue `due:` still counts), is dropped; a gate kind outside
GATE_KINDS is dropped; a non-boolean `eyeCheck` reads as false; a `repo` on a task that is not parallel is ignored.

The raise (readiness-grade.md § The raise): a task taken out twice (its `taken_out_next` is `rewrite`, ADR 0070 d6) is
Orient whatever its grade (`why: "rewrite"`), so its project's own orient, offered on the pick list, rewrites it; else
the count of his decisions implies a grade (0 Ready, 1 One call, 2+ Grill) and the task takes the higher of that and the
agent's grade (`why: "decisions"`); then any `low` decision of his raises it one step (`why: "confidence"`); Orient
stays Orient. A ruled decision never raises. Two steps follow the doubt, each to Orient: the probe-first raise (`why:
"probe first"`, The probe, below), then the pick's (`why: "pick"`, The pick, below). Last, a task he filed that still
reads Ready is asked (`why: "filed"`, The filed task, below).

The doubt (ADR 0077 d4; readiness-grade.md § The grade, **Drop's evidence.**): Drop stands outside the raise, after the
rewrite rule (a Drop taken out twice is Orient). Once every grade is validated, doubt() turns a Drop into a One call
asking DROP_QUESTION, raised {from: Drop, to: One call, why: "doubt"}, its decisions [drop_decision()], its agentGrade
still Drop and its `drop` kept, when any rule holds: Keep it recommended, with its cause in the question, when (b) it
is a duplicate whose `of` (slug_key) is no open scan task, is itself, or is another Drop before the doubt, (c) a scan
task's dependsOn or bodyDependsOn (the body's *Depends on* lines, which schedule's Pre-flight reads as dependencies;
matched as the holds match, by slug_key) names it, or (d) its note (the scan row's `note`, read as recorded_login()
reads one) records a `Drop this task?` answer (drop_answer()) other than Drop it, "you kept it on <date>", or carries a
`/thread:` drop line in its `## Notes` (dropped_on(): an Active note he restored), "you restored it after its drop on
<date>", or cannot be read, fail closed; else Drop it recommended when (a) its confidence is not high. A note with no
such bullet or line passes (d): it was never asked nor dropped. So a confident Drop never holds a task, and a Drop he
kept or restored is never dropped unseen again.

The probe (p68-1, ADR 0047's 2026-12-16 amendment; readiness-grade.md § The grade, **Probe first.**): a fork of his
that rests on a measurement the task has not run yet is asked once the probe has run, never ahead. validate() keeps a
grade's task-level `probeFirst` (a non-empty string naming the probe) only on a task that is not a Drop and has a
decision of his or is Orient after the raise steps; else it is warned and ignored. Then probes(), after the doubt, reads
each graded task's note but a Drop's (as kept_cause() reads one; an unreadable note has no line, unwarned) for its
latest `## Notes` line `- <UTC stamp> probe first: [[<probe>]]; its fork, after it lands: <fork>` (PROBE_LINE, written
only by orient's reshuffle on the build it cuts). The line wins: a `probeFirst` beside it is warned ("probeFirst
ignored") and dropped. With no line, a kept `probeFirst` raises the task to Orient ({to: Orient, why: "probe first"})
unless it is Orient already, and stays on its row. With one, its link (slug_key) is resolved: the task itself is lost
(PROBE_SELF); an open scan task or an unreadTasks row is open; else the first note Vault.targets finds by name that is
tagged task is the probe (none: lost, PROBE_NO_NOTE), lost when its status is DROPPED (PROBE_DROPPED, a result line or
not) or it carries no `- <stamp> probe result: <result>` line (PROBE_RESULT; PROBE_NO_RESULT), else landed, unless the
task has no decision of his and no `## Decisions (asked ahead <d>)` bullet with d on or after the line's date
(answered_since): lost (PROBE_UNASKED). Open, the task waits on the probe (probe_wait) unless it is Orient; landed, each
decision of his carries `probe` (the note's stem) and `probeResult`; lost, it is raised to Orient as above unless Orient
already. A held or raised task has no terms[] row. Its row carries `probeLine {probe, fork, state (open | landed |
lost), result? (landed), why? (lost)}`. A grader's `probe` or `probeResult` on a decision is warned and ignored.

The pick (p79-2, ADR 0047's 2026-12-28 amendment; readiness-grade.md § The grade, **A pick the brief hands him.**; this
paragraph is the rule's one copy): a brief that hands Lachy a pick nobody has made is not Ready, whatever its grader
said. picks(), after the probe, reads each graded task's note but a session task's (he is there), one that cannot be
read, and a build's waiting on its open probe. pick_lines() finds each line that hands him one, in one clause of it (cut
at `. ; : ( ) [ ] ! ? →`; inline code, double quotes, fences and the PICK_SKIP sections left out), by a closed table of
five patterns over the PICK_SPECIFIC and PICK_GENERIC nouns, any case: `<nouns> ... come(s) | go(es) | is/are/be brought
or put (back) to him`; `bring | show | give | offer him <an article or a number> <nouns>`; `bring | put | show <the, its,
both or a number> <nouns> to him`; `<nouns> is | are | stay(s) his`, where the clause, a comma or a closing `*` follows,
or `to pick | choose | make | weigh`, `pick`, `call` or `choice`; and, on a `**Verify:**` line alone, `he (has) picked |
chosen <nouns>`; `him` and `he` are Lachy by name too. A PICK_NOT word or `no longer` beside the verb is no hit. The
line's nouns are the ones its phrases hand over: one a phrase, coordinated phrases one each, a specific noun before a
generic one, a generic head giving way to the specific noun it is about ("two mock-ups of the layout"). A phrase it
cannot part is read as handing one noun too many rather than one too few. A note whose own Verify writes a `probe result:` line hands him
none: it draws his choices. The table is closed, and tests/estate-rank.test.mjs R14 pins it: a phrasing outside it is
the grading brief's to catch, not a defect here, and is added as a row of R14 or not at all.
  A line is open while a noun of it is: every specific one, or on a line with none, any one generic, must be named
(pick_nouns, the one form for both sides) by a question his record answers (his_answers: his own Decisions, a hand-back's
answer or an orient ruling, never a deferral, a call decided for him or a `Drop this task?`), by a decision of his in
this grade, or by its landed probe's fork. The grader settles what that cannot see with `picksSettled`: `{line,
answered}`, a question of his record that names the pick otherwise, or `{line, notAPick}`, why the line hands him none.
validate() checks its shape and picks() the rest; an entry that names no open line, no recorded question, or a question
that already settles another noun of the line is warned and ignored, and one it accepts stays on the row and is a
warning too, so no pick is settled unseen. A task with a line still open carries `picks` and goes to Orient ({to:
Orient, why: "pick"}) unless it is there already, its terms[] rows dropped; one the grader called Drop, doubted or not,
carries them and is not raised (estate-dispatch.py's preflight reads them when he keeps it).

The filed task (p83-1, Chorus ADR 0129 rulings 27 to 30; readiness-grade.md § The raise): a task Lachy filed himself (its
`filed_by` reads exactly `lachy`, stripped and case-folded, filed_mark; any other value is no marker) waits until he agrees
to its place, so no pass starts or drops it on a grade alone. filed(), after the pick and before the holds, turns a Ready
one into a One call asking FILED_QUESTION (FILED_OPTIONS, the first recommended; the second opens with a DEFER_RE word, so
once recorded it holds the task), raised {from: Ready, to: One call, why: "filed"}, and a confident Drop into the doubt's
`Drop this task?` with Drop it recommended, raised `doubt`, so it never reaches drop[]. Its other grades stand. Each
decision of his on it carries `filed`: its `captured` date, or "" when it has none, which estate-dispatch.py's framing()
and orient-all say to him. A queued task carried on a supersede (ES.still_to_start under --superseding) is left as
graded: he agreed to its place when it was scheduled. estate-dispatch.py `place` takes the marker off.

The term check (p60-6; readiness-grade.md § Each decision, **Plain words, whether before how.**, the rule's one copy
here; its readers are schedule § 1.5 step 5 and orient-all § 2 step 6, which reword before anything logs or drops). At
the end of validate(), on a valid task whose final grade (after the raise) is One call or Grill, each decision of his
(after the backstop: a ruled decision is never read, nor is the doubt's `Drop this task?`, built after) is read as he
will read it, decision_texts(): the question, the goal, then each option in the ranker's order (the recommendation
first), each followed by its stakes line, the first also by the why. unexplained() walks each text's tokens
(TERM_TOKEN) in order, carrying across the decision's texts what is introduced: a word not straight after a TERM_LEADS
word (any case) introduces itself and its forms (term_forms of term_norm: lower-cased, a possessive `'s` and a trailing
apostrophe cut; each hyphen part; each less one trailing `s`). A word straight after a lead is a term when it starts
lower-case, has at least TERM_MIN letters, neither it nor it less one `s` is among the introduced words, the forms of
the words already flagged (so "the rings ... the ring" flags once), the vocabulary or PLAIN_WORDS (a hyphenated word is
held when each part is), and it is bare: the next token is
punctuation, the end of its text, a TERM_FOLLOWERS word, or a lower-case word ending in `ed` ("the ring disagreed").
A capitalised or short word is never a term, nor a quoted one (its quote mark stands between it and the lead). A word
after a lead that is not a term neither flags nor introduces, so one first met unbare ("the bar feel") flags only at a
later bare use. The vocabulary is words_of(the scan row's `title`) and the home project's glossary (Ranker.glossary:
the bold spans of each declared repo's root CONTEXT.md, read by glossary_words; none when no repo is declared, an entry
is relative, or the file is missing or unreadable). Each decision is read on its own, so a term repeated in two
decisions flags in both. A decision with any term is one terms[] row; a row is never a warning, never a block and
changes no grade, figure or hold.

Figures: agentMinutes = SIZE_MINUTES[size]; decisionMinutes = DECISION_MINUTES[grade] per decision of his (0 for Ready
and Orient); review {pr: 1 for a parallel task, signOff: 1 with any gate, except a task gated `credential` alone whose
note's every credential hit is a `credential:` gate line naming only declared test Logins (recorded_login(); ADR 0034's
2026-11-20 amendment), eyeCheck: 1 when set, minutes}; attentionMinutes = decision + review minutes, plus agentMinutes
for a session task; leverage = agentMinutes / max(ATTENTION_FLOOR, attentionMinutes), sorted exact and printed to 2
places; deadline = the earlier of the scan row's `due` (ES.as_date)
and the grade's `deadline.date`, with its source; dueSoon = deadline <= today + DUE_SOON_DAYS.

Holds (readiness-grade.md § Dependencies): each `dependsOn` entry is cut to its basename (no `.md`) and matched to an
open scan task or an unreadTasks[] row by slug, case-insensitively; no match is satisfied (an unread note holds: nobody
can tell whether it landed). A matched d holds a graded task t that is neither
Orient nor Drop unless d is in flight, or d is graded Ready, is not held itself and is not in a parked project other than t's
home. The why (HOLD_WHYS): `probe` when d is the open probe t waits on (The probe: whatever d's grade, in flight or
unread included; a probe outside t's `depends-on:` is added after its edges, and one inside keeps one row), else
`cycle` when d reaches t through the dependency edges (d == t included), else d's skip reason (`hold`, `unhomed`,
`unreadable`), `invalid`, `ungraded`, `held` when d is probe-bound (a task waiting on a probe, or, to a fixpoint, a
graded task neither Orient nor Drop with an edge to one, so the hold passes down transitively whatever d's grade), d's
grade, `parked`, or `held`. Holds never change a rank.

The ranking key (readiness-grade.md § The ranking): parked homes last; dueSoon first, the earliest deadline first;
crowned homes first; leverage, highest first; ES.STANDING_RANK of the home; home name, home note, slug. `rank` counts
from 1 over the graded tasks other than Orient and Drop; Orient tasks follow with rank null, by home then slug, then
the Drops the same way, keeping their figures (no run, round, orient or unpark count reads them).

Output, one JSON object (schema 1; --compact for one line):
  schema, today, scan {today, vault, deadlineHit, vaultErrors (a count)},
  counts {gradeable, graded, ranked, orient, drop, held, ungraded, invalid, skipped, runs, decisions, decisionMinutes,
          unpark, offers, terms, warnings},
  tasks[]     {slug, note, title, home, projects[], standing, grade, agentGrade, raised[] {from, to, why}, shape, repo,
               root, size, agentMinutes, decisions[] {question, recommendation, options[] (the recommendation first),
               confidence, why, fork?, goal?, stakes[]?, probe?, probeResult? (a landed probe's), filed? (on a task
               he filed: its captured date, or "")} (his only),
               decidedForYou[] {question, recommendation,
               options[], confidence, why, goal?, stakes[]?, owner (priorities | technical)}, decisionMinutes, review {pr, signOff, eyeCheck, minutes}, attentionMinutes,
               leverage, deadline {date, source: due|grader, why} | null, dueSoon, gates[], eyeCheck, why, dependsOn[],
               blockedBy[] {slug, why}, rank, run, drop? {reason, of, confidence, why} (a Drop's, and a doubted one's),
               probeFirst? (a kept mark), probeLine? {probe, fork, state, result?, why?} (The probe),
               picks[]? {line, said (its first clause that hands him one), nouns[], open[]} (the lines still open),
               picksSettled[]? {line, said, answered | notAPick} (the accepted entries) (The pick)}:
               ranked in rank order, then Orient, then Drop;
  runs[]      {id (<home>/<shape>/<root or ->), project, note, shape, root, rolloutRoot, why (repo unknown | no repo
               declared | null), parked, ready[], waiting[], blocked[] (slugs in rank order), agentMinutes,
               decisionMinutes, review {pr, signOff, eyeCheck, minutes}, attentionMinutes, leverage, blockers[],
               unchecked[] (the scan repo row's home-project entry's, else the row's, verbatim), sameRoot[] (other
               parallel run ids on the same rolloutRoot, else root: two projects' own clones of one repo are two roots,
               ADR 0064), rank (the
               best of ready and waiting, null when all are blocked)}, by rank (nulls last) then id. Parallel and
               serial tasks other than Orient only, grouped by (home, shape, root); a serial run's root is null;
  decisions[] {slug, home, round (one-call | grill), grade, minutes, cumulativeMinutes, decisions[], blockedBy[]}: the
               One calls in rank order, then the Grills, parked homes' tasks and a task waiting on an open probe left
               out (its probe-bound dependants stay, held `held`);
  orient[]    {project, note, tasks[]}: the Orient tasks by home, by project name, parked homes left out (their work
               waits on the Unpark offer, as in decisions[]); counts.orient counts every Orient task, parked included;
  unpark[]    {project, note, ready, readyTasks[], offer, why, snooze {until, ready} | null, options[] (unpark, snooze,
               kill; only when offered), snoozeWrite {snoozed_until, snoozed_ready}}: each parked project with a home
               task graded Ready and not held, by name. It is snoozed while today < snoozed_until and the Ready count is
               at most snoozed_ready (a missing snoozed_ready: date only);
  drop[]      {slug, note, home, reason, of (null for stale), why}: the confident Drops, by slug, which
               `estate-dispatch.py drop --rank` writes;
  terms[]     {slug, decision (its 1-based place in the grade), question, terms[] (in order of first use)}: one row per
               decision of his with any term (The term check), by slug then decision; never in warnings[];
  skipped[]   {slug, why, reason?, note?} (reason and note on an `unreadable` one: the scan's why and the note's
               vault path), ungraded[] {slug, home, why: "no grade"}, invalid[] {slug, home, errors[]}, by slug;
  warnings[]  one line each, in the order found.

snooze <project> --ready N: the project by name or vault path (next-action's resolve_project); refused unless it is a
live project (RT.dead_why) whose ES.standing_of(status) is parked, with N an integer >= 0. It sets `snoozed_until:
"<today + SNOOZE_DAYS>"` and `snoozed_ready: N` through next-action's one-key edit, re-parses (the frontmatter must be
the old one plus the two keys), writes the note in place once and prints `snoozed <note> until <date> (ready <N>)`.

snooze <project> --clear: removes the record, so a project parked again later starts with no snooze; unpark and kill
make the same removal, through the same `cleared`, in the save that writes their status. Any live project, parked or
not; refused when dead or when its frontmatter does not parse. It removes every SNOOZE_KEYS entry (a key given twice
included), re-parses (the frontmatter must be the old one minus those keys, else refused), writes the note in place
once and prints `cleared the snooze on <note>`; a note with neither key is left untouched, `no snooze on <note>`, exit
0.

unpark <project>: refused unless the project is live and its ES.standing_of(status) is parked. One save: every
SNOOZE_KEYS entry removed (`cleared`) and `status: "queued"` set through next-action's one-key edit, re-parsed (the
frontmatter must be the old one minus the snooze keys, with status queued, else refused); prints `unparked <note>
(status: queued)`.

kill <project>: the Unpark offer's kill is Mark done (the vault's _System/Scripts/mark-project-done.js): the same
checks as unpark, and an umbrella refused as that script refuses it (a folder note, `<dir>/<dir>.md` below
Work/Projects, beside a live project note anywhere under its folder outside Archive/: the sweep archives a done
folder note's whole folder). One save: every SNOOZE_KEYS entry and `crowned` removed, `done: true` and `completed:
"<today>"` set, re-parsed the same way; prints `killed <note> (done: true, completed <today>)`. The nightly sweep
archives it; its open tasks are left unhomed, which the question names.
"""
import argparse
import datetime
import importlib.util
import json
import os
import re
import sys

sys.dont_write_bytecode = True

HERE = os.path.dirname(os.path.abspath(__file__))
RESOLVE_TARGET_PY = os.path.join(HERE, "resolve-target.py")
ESTATE_SCAN_PY = os.path.join(HERE, "estate-scan.py")
GATED_INPUTS_PY = os.path.join(HERE, "gated_inputs.py")

SCHEMA = 1
SCAN_SCHEMA = 1
VAULT_DEFAULT = "~/repos/obsidian"
ISO_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
# Schedule § 7's recorded test-Login Planner line (orient's R5.2 writes the same), left out of the sign-off reading
# (recorded_login()): its own words name credentials. The prefix reflect.py's RECORDED_CREDENTIAL_RE keys on.
TEST_LOGIN_PLANNER_RE = re.compile(r"^- Planner: word each test-Login gate[^\n]*", re.M)

# The tunable constants: readiness-grade.md § The ranking's table pins each one
# (tests/contracts/readiness-grade.test.mjs).
GRADES = ("Ready", "One call", "Grill", "Orient", "Drop")
SHAPES = ("parallel", "serial", "session")
SIZE_MINUTES = {"S": 30, "M": 50, "L": 180}  # L (p50-5) and M (p61-4, p83-6) re-read from the Grade log's timed episodes
DECISION_MINUTES = {"One call": 1, "Grill": 2}
REVIEW_MINUTES = {"pr": 2, "signOff": 1, "eyeCheck": 3}
ATTENTION_FLOOR = 1
OPTIONS_MIN, OPTIONS_MAX = 2, 4
DUE_SOON_DAYS = 14
SNOOZE_DAYS = 14
SNOOZE_KEYS = ("snoozed_until", "snoozed_ready")
GATE_KINDS = ("spend", "credential", "irreversible")
CONFIDENCE = ("high", "medium", "low")
OWNERS = ("yours", "priorities", "technical", "gate")
# Every `blockedBy` why, each named in readiness-grade.md § Dependencies.
HOLD_WHYS = ("One call", "Grill", "Orient", "ungraded", "invalid", "hold", "unhomed", "needs you", "unreadable",
             "parked", "held", "cycle", "probe")
# Every raised[] why, in the order the steps run (run_record.py keeps a copy; readiness-grade.test.mjs c9 pins the two).
# Each step writes its why by one of the names below, unpacked from the tuple, so no raise writes a why it lacks.
RAISE_WHYS = ("rewrite", "decisions", "confidence", "doubt", "probe first", "pick", "filed")
RAISE_REWRITE, RAISE_DECISIONS, RAISE_CONFIDENCE, RAISE_DOUBT, PROBE_RAISE, PICK_RAISE, FILED_RAISE = RAISE_WHYS
# A fork that rests on a probe (p68-1, ADR 0047's 2026-12-16 amendment; the docstring's The probe): the `## Notes` line
# orient's reshuffle writes on the build it cuts (its UTC stamp, the probe, the fork), the line the probe's own Verify
# writes, and why a probe the build still names was lost (the build goes to Orient). Its raise's why is PROBE_RAISE.
PROBE_LINE = re.compile(r"^- (\S+) probe first: \[\[([^\]]+)\]\]; its fork, after it lands: (.+?)\s*$")
PROBE_RESULT = re.compile(r"^- (\S+) probe result: (.+?)\s*$")
PROBE_DROPPED = "was dropped before it ran"
PROBE_NO_RESULT = "left no `probe result:` line"
PROBE_NO_NOTE = "is no task note"
PROBE_SELF = "names the task itself"
PROBE_UNASKED = "has landed, and no grade puts its fork"
# A pick the brief hands him (p79-2, ADR 0047's 2026-12-28 amendment; the docstring's The pick): a closed table, each
# phrasing of it a row of tests/estate-rank.test.mjs R14. The nouns: a specific one says what is picked; a generic one
# counts only on a line with no specific one. PICK_FORMS maps every form to its noun.
PICK_SPECIFIC = ("wording", "copy", "name", "label", "title", "colour", "layout", "design", "style", "icon", "palette",
                 "thumbnail")
PICK_GENERIC = ("option", "candidate", "choice", "pick", "variant", "line", "look", "direction", "sketch", "mockup")
PICK_FORMS = {**{n + s: n for n in PICK_SPECIFIC + PICK_GENERIC for s in ("", "s")},
              "copies": "copy", "sketches": "sketch", "color": "colour", "colors": "colour"}
# The words the phrasings are read by: him; the verbs of the five patterns (pick_hits); what a noun phrase opens with;
# what parts two of them; what ends one, those in PICK_ABOUT leading to the noun it is about; and what opens a new clause.
PICK_HIM = ("him", "lachy")
PICK_COMES = ("come", "comes", "go", "goes")
PICK_BRINGS_HIM = ("bring", "show", "give", "offer")
PICK_BRINGS_TO = ("bring", "put", "show")
PICK_TO_MAKE = ("pick", "choose", "make", "weigh")
PICK_NUMBERS = frozenset("one two three four five six seven eight nine ten".split())
PICK_OPENS = frozenset("the a an his its their these those this each every all both some any".split())
PICK_WHICH = frozenset("which that who whose where what how".split())
PICK_JOINS = frozenset(", & / and or plus then".split())
PICK_ABOUT = frozenset("of for about on between in with over".split())
PICK_PREPS = PICK_ABOUT | frozenset("to from at by under as into onto per against beside".split())
PICK_CLAUSE = frozenset("so but because since while when once until unless if before after although though whether".split())
PICK_NOT = ("never", "not", "nor", "cannot")
PICK_CUT = re.compile(r"[;()\[\]!?→]|[.:](?!\w)")  # `10:30` and `a.md` stay whole
PICK_QUOTED = re.compile(r'`[^`]*`|"[^"]*"|“[^”]*”')
PICK_VERIFY = re.compile(r"\s*(?:[-*+]\s+)?\*\*Verify:?\*\*", re.I)
PICK_HEADING = re.compile(r"(#{1,6})\s+(.*)")
# Sections that record what was decided or went wrong, never what the brief asks for.
PICK_SKIP = re.compile(r"(?:Decisions|Decided|Blocker|Repair|Review-blocked|Plan-blocked|Stops|Integration|Approved"
                       r"|Left out|Hands-on|Waits on|Resume)\b", re.I)
# What he has answered (his_answers). HIS_HEADING, HIS_LEFT_OUT_RE and HIS_LEFT_OUT_OPEN copy reconcile-rollout.py's
# PUBLISH_HEADING_RE, PUBLISH_LEFT_OUT_RE and PUBLISH_LEFT_OUT_OPEN, and DEFER_RE estate-dispatch.py's (this script
# loads neither); tests/estate-dispatch.test.mjs D34 pins the four equal.
HIS_HEADING = re.compile(r"^## Decisions \((?:(?:asked ahead|signed) (\d{4}-\d{2}-\d{2})|"
                         r"(\d{4}-\d{2}-\d{2})(?:,[^)]*)? grill)\)\s*$")
HIS_LEFT_OUT_RE = re.compile(r"decided for (?:you|lachy)", re.I)
HIS_LEFT_OUT_OPEN = ("planner:", "month line:")
DEFER_RE = re.compile(r"(?:(?:keep\s+(?:it\s+)?)?(?:wait(?:ing)?|hold(?:ing)?)|not\s+yet|not\s+now|later"
                      r"|defer(?:red|ring)?|after)(?![A-Za-z0-9_])", re.I)
HIS_REPAIR = "## Repair input"
HIS_HANDED_BACK = re.compile(r'(\S+) needs you \([^;)]*(?:; (?!left|superseded)[^)]*)?\): "(.*?)" → (.*)')
HIS_RULING = re.compile(r"(\S+) orient ruling: (.*?) → (.*)")
# reconcile-rollout.py's take-out marker (p39-21, ADR 0070 d6), on the scan's task row: `rewrite` is Orient (the raise),
# any other value `needs you` (skipped).
TAKEN_OUT_NEXT = "taken_out_next"
TAKEN_OUT_REWRITE = "rewrite"
# A task he filed himself (p83-1; the docstring's The filed task), on the scan's task row, and the One call a Ready one
# asks. The second option opens with a DEFER_RE word, so estate-dispatch.py reads it as a wait.
FILED_BY = "filed_by"
FILED_BY_HIM = "lachy"
FILED_QUESTION = "Take this task up now?"
FILED_OPTIONS = ("Take it up now", "Not now: it stays in its project's list")
FILED_STAKES = ("Puts it with the other work ready to run, so it can start in this pass",
                "Nothing starts it; it waits in its project's list, and the next orient asks you again")
FILED_GOAL = "Starts work you asked for only when you want it started."
FILED_WHY = "it is clear and ready to run, and you filed it yourself, so nothing starts it until you say so"
UNPARK_OPTIONS = ("unpark", "snooze", "kill")
KILL_KEYS = ("crowned",)  # mark-project-done.js drops a crowned: stamp with the done write
ROUNDS = (("one-call", "One call"), ("grill", "Grill"))
GRADE_RANK = {g: i for i, g in enumerate(GRADES)}
# The Drop grade (ADR 0077 d4; readiness-grade.md § The grade, **Drop's evidence.**): its `drop` object's reasons, and the
# One call a doubt asks in its place, the recommendation first.
DROP_REASONS = ("duplicate", "stale")
DROP_OPTIONS = ("Drop it", "Keep it")
DROP_QUESTION = "Drop this task?"
# A task dropped at Lachy's answer, by this word: estate-dispatch.py's preflight why and plan's dropped[] list, and the
# status its `drop` verb writes, which that verb refuses unless the word is one of the vault grammar's Landed statuses
# (next-action.py's DEAD_STATUSES, loaded there): that script holds no status literal (vault-grammar.test.mjs).
DROPPED = "dropped"
# The recorded answer to it, as estate-dispatch.py `record` writes it: DECISIONS_HEADING up to its date, and
# DECISION_BULLET's tail (that script's two shapes, copied: this one cannot load it). tests/estate-dispatch.test.mjs D26
# and D27 write through `record` and read back through drop_answer(), which pins the copies together.
DROP_HEADING = re.compile(r"^## Decisions \(asked ahead (.+)\)\s*$")
DROP_TRAIL = re.compile(r" \(asked at /thread:[^;()]*; recommended: .*\)\s*$")
DROP_FENCE = re.compile(r"^\s*(```|~~~)")
# The `## Notes` line estate-dispatch.py `drop` writes (its DROP_LINE and DROP_LINE_ANSWER, up to the reason; copied, as
# above). D26 writes through `drop` and reads back through dropped_on(), by way of `drop`'s refusal of a restored note.
DROP_NOTES = "## Notes"
DROP_MARK = re.compile(r"^- (\d{4}-\d{2}-\d{2}) dropped by /thread:[\w-]+(?: at your answer)?: ")
DROP_STAKES = {
    "Drop it": "Moves it to the archive, reversibly (set its status back to open to undo); nothing you read lists it",
    "Keep it": "Keeps it open and graded as it stands; a later pass drops it only on new evidence",
}
DROP_GOAL = "Keeps your task lists to work you still want, without losing a task you would keep (ADR 0077)."
# The term check (the docstring's paragraph of that name; readiness-grade.md § Each decision, **Plain words, whether
# before how.**): a word straight after a lead, bare, and in neither the task's title nor its project's glossary may
# come from a note Lachy has not read. Outside the tunable constants, so § The ranking's table never names them.
TERM_LEADS = ("the", "his")
# A word after the candidate that leaves it bare: function words only (closed set).
TERM_FOLLOWERS = frozenset("""
    and or but nor of to in on at for with from by as into onto over under about after before between than that which
    who whom whose what where when while if so then is are was were be been being has have had do does did should
    would could can will may might must shall not now only yet also too
""".split())
# Words plain wherever they stand: the Framing's, the estate's units, and stand-ins for a noun already said.
PLAIN_WORDS = frozenset(
    "answer option question recommendation pick goal gain stake cost quality robustness speed time call".split()
    + "task project work week day run plan note code change way".split()
    + "same other first next last one rest whole".split())
TERM_MIN = 3
TERM_TOKEN = re.compile(r"[A-Za-z]+(?:[-'’][A-Za-z]+)*['’]?|\d+|[^\sA-Za-z\d]")
# A glossary is the bold spans of a CONTEXT.md, read block by block (a list item, a paragraph or a heading), with fenced
# blocks and inline code cut first, so an unpaired `**` (a bare glob) pairs nothing outside its own block.
GLOSSARY_FENCE = re.compile(r"^[ \t]*(```|~~~)[^\n]*\n.*?^[ \t]*\1[^\n]*$", re.M | re.S)
GLOSSARY_CODE = re.compile(r"`[^`\n]*`")
GLOSSARY_BLOCK = re.compile(r"\n[ \t]*\n|\n(?=[ \t]*(?:[-*+]|\d+[.)])[ \t]|[ \t]*#)")
GLOSSARY_BOLD = re.compile(r"\*\*(?=\S)(.+?)(?<=\S)\*\*", re.S)


def fail(code, reason):
    sys.stderr.write("estate-rank: %s\n" % reason)
    sys.exit(code)


class Parser(argparse.ArgumentParser):
    def error(self, message):
        fail(2, message)


def _load(name, path):
    """A sibling script as a module, by path (resolve-target.py's _load)."""
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ImportError("no loader for %s" % path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_siblings():
    out = []
    for name, path in (("thread_resolve_target", RESOLVE_TARGET_PY), ("thread_estate_scan", ESTATE_SCAN_PY)):
        try:
            out.append(_load(name, path))
        except SystemExit:  # resolve-target's own exit 3 (next-action.py would not load), already on stderr
            fail(3, "cannot load %s" % path)
        except Exception as e:
            fail(3, "cannot load %s: %s" % (path, e))
    RT, ES = out
    if RT.NA.yaml is None:
        fail(3, "PyYAML is required: python3 -m pip install pyyaml")
    return RT, ES


def load_gated():
    """gated_inputs.py (GI), for the sign-off backstop (validate()); a load failure exits 3, as for the others."""
    try:
        return _load("thread_gated_inputs", GATED_INPUTS_PY)
    except Exception as e:
        fail(3, "cannot load %s: %s" % (GATED_INPUTS_PY, e))


# ---- values ------------------------------------------------------------------------------------------------------

def shown(v):
    return json.dumps(v, ensure_ascii=False, default=str)


def text(v):
    """A non-empty stripped string, else None."""
    return v.strip() if isinstance(v, str) and v.strip() else None


def canon_grade(v):
    if not isinstance(v, str):
        return None
    k = re.sub(r"[\s_-]+", " ", v).strip().lower()
    return next((g for g in GRADES if g.lower() == k), None)


def slug_key(link):
    """A dependency link or a graded slug, as the lower-case basename it names (`[[Work/Tasks/X|a]]` -> `x`).
    estate-scan.py's _link_key is the same fold, written there for still_to_start; tests/estate-scan.test.mjs 18 pins
    the two alike."""
    s = str(link).strip()
    if s.startswith("[[") and s.endswith("]]"):
        s = s[2:-2]
    s = s.split("|")[0].split("#")[0].strip().replace("\\", "/").rstrip("/")
    s = s.rsplit("/", 1)[-1]
    if s.lower().endswith(".md"):
        s = s[:-3]
    return s.strip().lower()


def taken_mark(t):
    """A scan task row's `taken_out_next` (the take-out marker, ADR 0070 d6), stripped and lower-cased, or None when it
    is absent or empty. unfinished-rollout.py's taken_out_next() is the same rule: None joins, `rewrite` waits on a
    rewrite, any other value is his."""
    v = t.get(TAKEN_OUT_NEXT)
    s = str(v).strip().lower() if v is not None else ""
    return s or None


def filed_mark(t):
    """Whether Lachy filed a task himself, from its scan row or its frontmatter (`filed_by`, stripped and case-folded,
    reads exactly `lachy`).
    unfinished-rollout.py's filed_by_him() is the same rule; any other value is no marker."""
    v = t.get(FILED_BY)
    return isinstance(v, str) and v.strip().lower() == FILED_BY_HIM


def drop_answer(text):
    """(answer, date) of a note's latest recorded `Drop this task?` answer, or None when it was never asked. It reads the
    last bullet, in document order, starting `- Drop this task?` under any heading DROP_HEADING matches (`## Decisions
    (asked ahead <date>)`), outside fences and below the frontmatter: `record` appends, so the last bullet is the latest.
    The answer is the bullet with DROP_TRAIL (` (asked at /thread:<by>; recommended: <rec>)`) cut, after its last ` → `;
    the date is its heading's."""
    date, hit = None, None
    for ln in body_lines(text):
        if ln.startswith("## "):
            m = DROP_HEADING.match(ln)
            date = m.group(1).strip() if m else None
        elif date is not None and ln.startswith("- " + DROP_QUESTION):
            bullet = DROP_TRAIL.sub("", ln.rstrip())
            if " → " in bullet:
                hit = (bullet.rsplit(" → ", 1)[1].strip(), date)
    return hit


def dropped_on(text):
    """The date of a note's latest `/thread:` drop line (DROP_MARK, the line estate-dispatch.py `drop` writes) in its
    `## Notes` section, outside fences and below the frontmatter, or None when it carries none. On an Active note it
    means he restored a task a pass dropped (set its status back to open, ADR 0077 d4's undo): doubt rule (d) and `drop`
    read it as kept, so the undo sticks."""
    notes, hit = False, None
    for ln in body_lines(text):
        if ln.startswith("## "):
            notes = ln.rstrip() == DROP_NOTES
        elif notes:
            m = DROP_MARK.match(ln)
            if m:
                hit = m.group(1)
    return hit


def probe_line(text):
    """(stamp, link, fork) of a note's latest `probe first:` line (PROBE_LINE, the one orient's reshuffle writes on a
    build it cut from its probe) in its `## Notes` section, outside fences and below the frontmatter, or None."""
    notes, hit = False, None
    for ln in body_lines(text):
        if ln.startswith("## "):
            notes = ln.rstrip() == DROP_NOTES
        elif notes:
            m = PROBE_LINE.match(ln)
            if m:
                hit = (m.group(1), m.group(2).strip(), m.group(3))
    return hit


def probe_result(text):
    """The words of a note's latest `probe result:` line (PROBE_RESULT, the one a probe's Verify writes) in its body,
    outside fences and below the frontmatter, or None."""
    hit = None
    for ln in body_lines(text):
        m = PROBE_RESULT.match(ln)
        if m:
            hit = m.group(2)
    return hit


# ---- the pick (the docstring's paragraph of that name) --------------------------------------------------------------

def fold(s):
    """Every whitespace run folded to one space, the ends trimmed."""
    return " ".join((s or "").split())


def _nouns(w):
    """The pick nouns of one normalised word, by PICK_FORMS: the word with its hyphens cut (`mock-up`), else its parts."""
    whole = PICK_FORMS.get(w.replace("-", ""))
    return [whole] if whole else [PICK_FORMS[p] for p in w.split("-") if p in PICK_FORMS]


def _specific(nouns):
    return [n for n in nouns if n in PICK_SPECIFIC]


def pick_nouns(text):
    """Every pick noun a text names: the one canonical form, for a brief and for the question that covers it alike."""
    return {n for tok in TERM_TOKEN.findall(text or "") for n in _nouns(term_norm(tok))}


def _split(words, at):
    """The runs of words between those in `at`, in order, the empty ones left out."""
    out = [[]]
    for w in words:
        if w in at:
            out.append([])
        else:
            out[-1].append(w)
    return [run for run in out if run]


def _opens(words):
    """How many words open a noun phrase: articles, numbers and `which`."""
    return next((i for i, w in enumerate(words) if w not in PICK_OPENS and w not in PICK_WHICH
                 and w not in PICK_NUMBERS and not w.isdigit()), len(words))


def _head_end(words):
    """Where a noun phrase's head ends: at its first preposition, relative word or second article."""
    return next((i for i in range(_opens(words), len(words))
                 if words[i] in PICK_PREPS or words[i] in PICK_WHICH or words[i] in PICK_OPENS), len(words))


def _phrase_noun(words):
    """The one noun a phrase hands over, or None: the last specific noun of its head; else the noun the head is about
    ("two mock-ups of the layout", "a card with three wordings"), when that is specific or the head names none; else
    the head's last generic one."""
    at = _head_end(words)
    head = [n for w in words[:at] for n in _nouns(w)]
    if _specific(head):
        return _specific(head)[-1]
    rest = words[at:]
    if rest and rest[0] in PICK_ABOUT:
        rest = rest[1:]
    elif not rest or rest[0] not in PICK_OPENS:
        rest = []
    about = _phrase_noun(rest) if rest else None
    return about if about in PICK_SPECIFIC or not head else head[-1]


def _noun_phrase(words, subject):
    """True when a run of words is itself a noun phrase, so it is coordinated with its neighbour: no second article but
    after a preposition ("update the label" is a verb and its object), and, unless an article opens an object, its noun
    ends its head or the run ("the label ships" is no subject beside another)."""
    lead, at = _opens(words), _head_end(words)
    if any(words[i] in PICK_OPENS and words[i - 1] not in PICK_PREPS | PICK_WHICH | PICK_OPENS
           for i in range(lead + 1, len(words))):
        return False
    if _phrase_noun(words) is None or (lead and not subject):
        return lead > 0
    return bool(_nouns(words[-1]) or (at and _nouns(words[at - 1]))) and (lead > 0 or at <= 3)


def _objects(words):
    """(nouns, whole) of what a verb hands him: its first phrase's noun and each coordinated one's, stopping at the
    first run that is no noun phrase, when `whole` is False."""
    nouns, whole = [], True
    for i, run in enumerate(_split(words, PICK_JOINS)):
        if i and not _noun_phrase(run, False):
            whole = False
            break
        nouns.append(_phrase_noun(run))
    return [n for n in nouns if n], whole


def _subject(words):
    """The nouns of the subject before a verb: the nearest clause holding one, read back from its last phrase through
    the ones coordinated with it. A nearer subject that names none ("before the page goes to him") hands him nothing;
    a pronoun ("before it comes to him") reads on back."""
    for clause in reversed(_split(words, PICK_CLAUSE)):
        nouns, begun = [], False
        for run in reversed(_split(clause, PICK_JOINS)):
            if begun and not _noun_phrase(run, True):
                break
            noun = _phrase_noun(run)
            begun = begun or noun is not None or (run[0] in PICK_OPENS and len(run) > 1)
            if noun:
                nouns.insert(0, noun)
        if begun:
            return nouns
    return []


def _negated(words, i):
    """True when a no stands directly before the word at i, or one word before it."""
    before = []
    for w in reversed(words[max(0, i - 3):i]):
        if not w[0].isalpha():
            break
        before.append(w)
    return any(w in PICK_NOT or w.endswith("n't") or (w == "longer" and before[k + 1:k + 2] == ["no"])
               for k, w in enumerate(before[:2]))


def pick_hits(clause, verify=False):
    """The nouns one clause hands him, in order, by the docstring's five patterns: each a verb and his name beside the
    noun phrase it hands over. `verify`: the clause stands on a `**Verify:**` line, the one place a pick he "has picked"
    is one the run needs."""
    words, starred = [], set()
    for m in TERM_TOKEN.finditer(clause.replace("’", "'")):
        w = m.group().lower()
        if w == "*" and words:
            starred.add(len(words) - 1)
        if w not in ("*", "_"):
            words.append("," if w in ("—", "–", "-") else w)
    plain = [term_norm(w) for w in words]  # the nouns' form; `words` keeps a possessive, so `Lachy's` is not him

    def at(i, options):
        return 0 <= i < len(words) and words[i] in options

    def number(i):
        return 0 <= i < len(words) and (words[i] in PICK_NUMBERS or words[i].isdigit())

    def to_him(i):
        i += at(i, ("back",))
        return at(i, ("to",)) and at(i + 1, PICK_HIM)

    def upto(i, stop=lambda k: False):
        """The words from i to the clause's next PICK_CLAUSE word, or to `stop`."""
        return plain[i:next((k for k in range(i + 1, len(words)) if stop(k) or words[k] in PICK_CLAUSE), len(words))]

    hits = []
    for i in range(len(words)):
        found = []
        if (at(i, PICK_COMES) and to_him(i + 1)) \
                or (at(i, ("is", "are", "be")) and at(i + 1, ("brought", "put")) and to_him(i + 2)):
            found = _subject(plain[:i])
        elif at(i, ("is", "are", "stay", "stays")) and at(i + 1, ("lachy's", "his")) \
                and (i + 2 == len(words) or i + 1 in starred or at(i + 2, (",", "pick", "call", "choice"))
                     or (at(i + 2, ("to",)) and at(i + 3, PICK_TO_MAKE))):
            found = _subject(plain[:i])
        elif at(i, PICK_BRINGS_HIM) and at(i + 1, PICK_HIM) and (at(i + 2, PICK_OPENS) or number(i + 2)):
            found = _objects(upto(i + 2))[0]
        elif at(i, PICK_BRINGS_TO) and (at(i + 1, ("the", "its", "both")) or number(i + 1)):
            handed = upto(i + 1, to_him)
            nouns, whole = _objects(handed)
            found = nouns if whole and to_him(i + 1 + len(handed)) else []
        elif verify and at(i, ("picked", "chosen")) and at(i - 1 - at(i - 1, ("has",)), ("he", "lachy")) \
                and (at(i + 1, PICK_OPENS) or at(i + 1, ("which",)) or number(i + 1)):
            found = _objects(upto(i + 1))[0]
        if not _negated(words, i):
            hits += found
    return list(dict.fromkeys(hits))


def pick_lines(text):
    """[{line, said, nouns}] of each line of a note's body that hands him a pick (the docstring's The pick): `line`
    folded, `said` the first clause that does, `nouns` every noun its clauses hand him. Read outside fences, inline
    code, double quotes and the PICK_SKIP sections. A note whose own Verify writes a `probe result:` line hands him
    none: it is the task that draws his choices."""
    out, skip = [], None
    lines = list(body_lines(text))
    if any(PICK_VERIFY.match(ln) and "probe result:" in ln for ln in lines):
        return out
    for ln in lines:
        m = PICK_HEADING.match(ln)
        if m:
            level = len(m.group(1))
            if skip is None or level <= skip:
                skip = level if PICK_SKIP.match(m.group(2)) else None
            continue
        if skip is not None:
            continue
        blank = PICK_QUOTED.sub(lambda q: " " * len(q.group()), ln)
        said, nouns, start = None, [], 0
        for end in [c.start() for c in PICK_CUT.finditer(blank)] + [len(blank)]:
            hits = pick_hits(blank[start:end], bool(PICK_VERIFY.match(ln)))
            if hits and said is None:
                said = fold(re.sub(r"^\s*[-*+]\s+", "", ln[start:end]).replace("**", ""))
            nouns += [n for n in hits if n not in nouns]
            start = end + 1
        if nouns:
            out.append({"line": fold(ln), "said": said, "nouns": nouns})
    return out


def his_answers(text):
    """The questions a note records Lachy's own answer to, each read by its latest answer (by date, then place), one
    that opens with a DEFER_RE word left out. Three places: a `- <question> → <answer>` bullet under a HIS_HEADING
    heading (its continuation lines joined, split at the first ` → `), but one under a Decided-for-you sub-heading, one
    HIS_LEFT_OUT_RE or HIS_LEFT_OUT_OPEN leaves out, or a `Drop this task?` one (it answers whether to keep the task);
    a `needs you` entry of `## Repair input`, never a `decision` one (an agent's), nor one keyed `left` (he left the
    task aside) or `superseded` (a later entry replaced it); and an `orient ruling:` line of `## Notes`."""
    items, kind, date, sub = [], None, None, None
    for ln in body_lines(text):
        heading = PICK_HEADING.match(ln)
        if heading and len(heading.group(1)) < 3:
            m = HIS_HEADING.match(ln)
            date, sub = (m.group(1) or m.group(2)) if m else None, None
            kind = "his" if m else {HIS_REPAIR: HIS_HANDED_BACK, DROP_NOTES: HIS_RULING}.get(ln.rstrip())
        elif heading:  # `sub`: the level of the Decided-for-you sub-heading the lines below stand under
            level = len(heading.group(1))
            if sub is None or level <= sub:
                sub = level if HIS_LEFT_OUT_RE.search(ln) else None
        elif re.match(r"[-*+]\s+\S", ln):
            items.append([kind if sub is None else None, date, ln[1:].strip()])
        elif ln.strip() and ln[0].isspace() and items:
            items[-1][2] += " " + ln.strip()
    found = []
    for kind, date, item in items:
        if kind is None or HIS_LEFT_OUT_RE.search(item) or item.lower().startswith(HIS_LEFT_OUT_OPEN):
            continue
        if kind == "his":
            question, _, answer = item.partition(" → ")
        else:
            m = kind.match(item)
            date, question, answer = m.groups() if m else (None, None, "")
        question = re.sub(r"^\[\[[^\]]*\]\]\s+", "", fold((question or "").replace("**", "")))
        answer = answer.strip().lstrip('*"“ ')
        if question and answer and not question.startswith(DROP_QUESTION):
            found.append((date[:10], question, answer))
    latest = {q.casefold(): (q, a) for _, q, a in sorted(found, key=lambda f: f[0])}
    return [q for q, a in latest.values() if not DEFER_RE.match(a)]


def open_nouns(nouns, texts):
    """What a pick line's nouns leave open once `texts` (questions) are read: each specific noun none of them names;
    on a line with no specific one, all its generic ones, unless a text names one."""
    named = set().union(*(pick_nouns(t) for t in texts))
    specific = _specific(nouns)
    if specific:
        return [n for n in specific if n not in named]
    return [] if named.intersection(nouns) else list(nouns)


def pick_how(entry):
    """How a `picksSettled` entry settles its line, as both warnings say it (estate-dispatch.py's PICK_SETTLED too)."""
    return "answered: %s" % entry["answered"] if "answered" in entry else "not a pick: %s" % entry["notAPick"]


def answered_since(text, date):
    """True when a `## Decisions (asked ahead <d>)` heading (DROP_HEADING) with d on or after `date` (YYYY-MM-DD) holds a
    `- … → …` bullet: an answer recorded since a build's `probe first:` line, so its fork was put."""
    day = None
    for ln in body_lines(text):
        if ln.startswith("## "):
            m = DROP_HEADING.match(ln)
            day = m.group(1).strip() if m else None
        elif day is not None and day >= date and ln.startswith("- ") and " → " in ln:
            return True
    return False


def body_lines(text):
    """A note's lines below its frontmatter, fenced lines and the fences themselves left out (drop_answer, dropped_on)."""
    lines = (text or "").splitlines()
    body = 0
    if lines and lines[0].strip() == "---":
        body = next((i + 1 for i in range(1, len(lines)) if lines[i].strip() == "---"), len(lines))
    fence = False
    for ln in lines[body:]:
        if DROP_FENCE.match(ln):
            fence = not fence
            continue
        if not fence:
            yield ln


def drop_decision(drop, cause=None, recommend=DROP_OPTIONS[0]):
    """The One call a doubted Drop asks (ADR 0077 d4), in the shape the ranker's split gives a decision of his: question
    `Drop this task? <It duplicates [[of]] | It looks stale>: <why>[ (<cause>)]`, DROP_OPTIONS with `recommend` first,
    confidence medium (so no confidence raise), its why, goal, and one stakes line per option."""
    drop = drop or {}
    what = "It duplicates [[%s]]" % drop.get("of") if drop.get("reason") == "duplicate" else "It looks stale"
    question = "%s %s: %s%s" % (DROP_QUESTION, what, drop.get("why") or "no reason given",
                                " (%s)" % cause if cause else "")
    options = [recommend] + [o for o in DROP_OPTIONS if o != recommend]
    why = "graded Drop (%s, %s confidence)%s" % (drop.get("reason") or "no reason", drop.get("confidence") or "low",
                                                  ": " + cause if cause else "")
    return {"question": question, "recommendation": recommend, "options": options, "confidence": "medium",
            "why": why, "goal": DROP_GOAL, "stakes": [DROP_STAKES[o] for o in options]}


def filed_decision():
    """The One call a Ready task he filed asks (The filed task), in drop_decision's shape."""
    return {"question": FILED_QUESTION, "recommendation": FILED_OPTIONS[0], "options": list(FILED_OPTIONS),
            "confidence": "medium", "why": FILED_WHY, "goal": FILED_GOAL, "stakes": list(FILED_STAKES)}


# ---- the term check (the docstring's paragraph of that name) -------------------------------------------------------

def term_norm(tok):
    """A word token lower-cased, a possessive `'s` (or `’s`) cut and a trailing apostrophe stripped."""
    w = tok.lower()
    if w.endswith(("'s", "’s")):
        w = w[:-2]
    return w.rstrip("'’")


def term_forms(w):
    """A normalised word's forms: itself, each part of a hyphenated one, and each of those less one trailing `s`."""
    parts = [w] + (w.split("-") if "-" in w else [])
    return {f for p in parts for f in (p, p[:-1] if p.endswith("s") else p) if f}


def words_of(text):
    """The union of term_forms over a text's word tokens."""
    out = set()
    for tok in TERM_TOKEN.findall(text or ""):
        if tok[0].isalpha():
            out |= term_forms(term_norm(tok))
    return out


def glossary_words(text):
    """Every word of every bold span of a glossary (a CONTEXT.md read whole): fenced blocks and inline code cut, then
    the text split into blocks (a list item, a paragraph or a heading), and inside each block `**` paired non-greedily
    across its lines, the opening one followed and the closing one preceded by a non-space."""
    text = GLOSSARY_CODE.sub(" ", GLOSSARY_FENCE.sub("", text or ""))
    out = set()
    for block in GLOSSARY_BLOCK.split(text):
        for m in GLOSSARY_BOLD.finditer(block):
            out |= words_of(m.group(1))
    return out


def _held(w, words):
    """True when w, or w less one trailing `s`, is in words; a hyphenated w when each of its parts is."""
    if w in words or (w.endswith("s") and w[:-1] in words):
        return True
    parts = [p for p in w.split("-") if p]
    return len(parts) > 1 and all(_held(p, words) for p in parts)


def unexplained(texts, vocab):
    """The terms of one decision's texts, in order of first use (the docstring's The term check). Each text is
    walked token by token, carrying what is introduced across texts: a word not straight after a TERM_LEADS word (any
    case) introduces itself and its forms; a word straight after one is a term when it starts lower-case, has at least
    TERM_MIN letters, is held by none of what is introduced, the forms of what is flagged, vocab and PLAIN_WORDS (each
    read by _held), and is bare (the next token is punctuation, the end of its text, a TERM_FOLLOWERS word, or a
    lower-case word ending in `ed`). A word after a lead that is not a term neither flags nor introduces."""
    known = set(vocab) | PLAIN_WORDS
    intro, flagged, terms = set(), set(), []
    for text in texts:
        toks = TERM_TOKEN.findall(text or "")
        for i, tok in enumerate(toks):
            if not tok[0].isalpha():
                continue
            w = term_norm(tok)
            prev = toks[i - 1] if i else None
            if prev is None or prev.lower() not in TERM_LEADS:
                intro |= term_forms(w)
                continue
            if not tok[0].islower() or sum(c.isalpha() for c in w) < TERM_MIN or _held(w, flagged) \
                    or _held(w, intro) or _held(w, known):
                continue
            nxt = toks[i + 1] if i + 1 < len(toks) else None
            if nxt is None or not nxt[0].isalnum() or nxt.lower() in TERM_FOLLOWERS \
                    or (nxt[0].islower() and nxt.lower().endswith("ed")):
                terms.append(w)
                flagged |= term_forms(w)
    return terms


def decision_texts(d):
    """A decision as Lachy reads it (asking.md § 6; estate-dispatch.py's framing() and Rounds.options): the question,
    the goal, then each option in the ranker's order (the recommendation first), each followed by its stakes line, the
    first also by the why."""
    stakes = d.get("stakes") or []
    out = [d["question"], d.get("goal")]
    for i, o in enumerate(d["options"]):
        out += [o, stakes[i] if i < len(stakes) else None] + ([d.get("why")] if i == 0 else [])
    return [t for t in out if t]


def parse_date(raw, flag):
    try:
        if not ISO_DATE.fullmatch(raw):
            raise ValueError
        return datetime.date.fromisoformat(raw)
    except ValueError:
        fail(2, "%s must be a date, YYYY-MM-DD: %r" % (flag, raw))


def read_json(path, what):
    try:
        if path == "-":
            raw = sys.stdin.read()
        else:
            with open(path, encoding="utf-8") as fh:
                raw = fh.read()
    except (OSError, UnicodeDecodeError) as e:
        fail(2, "cannot read the %s %s: %s" % (what, path, getattr(e, "strerror", None) or e))
    try:
        return json.loads(raw)
    except ValueError as e:
        fail(2, "the %s %s is not JSON: %s" % (what, path, e))


def read_scan(path):
    scan = read_json(path, "scan")
    if not isinstance(scan, dict):
        fail(2, "the scan %s is not an object" % path)
    schema = scan.get("schema")
    if isinstance(schema, bool) or schema != SCAN_SCHEMA:
        fail(2, "the scan %s has schema %s; this ranker reads schema %d" % (path, shown(schema), SCAN_SCHEMA))
    for key in ("projects", "tasks", "repos"):
        if not isinstance(scan.get(key), list):
            fail(2, "the scan %s has no %s list" % (path, key))
    return scan


def read_grades(path):
    data = read_json(path, "grades file")
    if not isinstance(data, (dict, list)):
        fail(2, "the grades file %s is not an object or array" % path)
    return data


# ---- the ranking ---------------------------------------------------------------------------------------------------

class Ranker:
    def __init__(self, RT, ES, scan, today, vault_root, grade_files, superseding=None, GI=None):
        self.RT, self.ES, self.NA = RT, ES, RT.NA
        self.GI = GI
        self.scan, self.today, self.vault_root = scan, today, vault_root
        self.grade_files = grade_files
        self.superseding = superseding
        self.warnings = []
        self._vault = None
        self._reach = {}
        self._test_logins = None
        self._glossary = {}
        self.term_rows = []
        self.probe_wait = {}  # a cut build -> the open probe it waits on (probes())
        self.probe_bound = set()  # every graded task held through a probe, transitively (run())

    def warn(self, line):
        self.warnings.append(line)

    def vault(self):
        if self._vault is None:
            self._vault = self.NA.Vault(self.vault_root)
        return self._vault

    # ---- the scan ------------------------------------------------------------------------------------------------

    def index(self):
        ES = self.ES
        self.projects = {}
        for p in self.scan["projects"]:
            if not isinstance(p, dict) or not isinstance(p.get("name"), str):
                continue
            first = self.projects.get(p["name"])
            if first is not None:
                self.warn("two projects are named %s (%s, %s); their tasks home to the first"
                          % (p["name"], first.get("note"), p.get("note")))
                continue
            self.projects[p["name"]] = p
        self.tasks, self.lower, self.inflight = {}, {}, {}
        for t in self.scan["tasks"]:
            if not isinstance(t, dict) or not isinstance(t.get("slug"), str) or t["slug"] in self.tasks:
                continue
            self.tasks[t["slug"]] = t
            self.lower.setdefault(t["slug"].lower(), t["slug"])
            # The module docstring's Gradeable exception: a carried task still queued, at schedule's Pre-flight.
            self.inflight[t["slug"]] = bool(t.get("inFlight")) and not ES.still_to_start(
                self.NA.status_of(t), t.get("rollout"), self.superseding)
        # A task note the scan could not read (its unreadTasks[]): matched like a scan task, never in flight, never
        # graded, skipped `unreadable`. Only a list counts; a malformed row, or one whose slug a scan task holds, is
        # ignored.
        self.unread = {}
        rows = self.scan.get("unreadTasks")
        for u in rows if isinstance(rows, list) else []:
            if not (isinstance(u, dict) and isinstance(u.get("slug"), str) and isinstance(u.get("why"), str)) or \
                    not u["slug"] or u["slug"].lower() in self.lower:
                continue
            self.lower[u["slug"].lower()] = u["slug"]
            self.inflight[u["slug"]] = False
            self.unread[u["slug"]] = {"note": u.get("note") if isinstance(u.get("note"), str) else None, "why": u["why"]}
        self.skip, self.home = {}, {}
        for slug in sorted(self.tasks):
            t = self.tasks[slug]
            projects = [x for x in (t.get("projects") or []) if isinstance(x, str)]
            if not projects or projects[0] not in self.projects:
                self.skip[slug] = "unhomed"
            elif self.inflight[slug]:
                self.skip[slug] = "in flight"
            elif t.get("statusClass") != "active":
                self.skip[slug] = "hold"
            elif taken_mark(t) not in (None, TAKEN_OUT_REWRITE):
                self.skip[slug] = "needs you"
            else:
                self.home[slug] = self.projects[projects[0]]
        for slug in self.unread:
            self.skip[slug] = "unreadable"
        self.edges = {}
        for slug, t in self.tasks.items():
            out = []
            for link in t.get("dependsOn") or []:
                d = self.lower.get(slug_key(link))
                if d is not None and d not in out:
                    out.append(d)
            self.edges[slug] = out
        self.standing_rank = ES.STANDING_RANK

    def standing(self, project):
        s = project.get("standing")
        return s if s in self.standing_rank else "none"

    # ---- the grades ----------------------------------------------------------------------------------------------

    def entries(self):
        """{slug: (file project, entry, where)} for the winning entry of each gradeable slug."""
        by_slug = {}
        for path, data in self.grade_files:
            items = data if isinstance(data, list) else [data]
            for i, item in enumerate(items, 1):
                where = "%s item %d" % (path, i) if isinstance(data, list) else path
                if not isinstance(item, dict):
                    self.warn("%s is not an object; ignored" % where)
                    continue
                tasks = item.get("tasks")
                if not isinstance(tasks, list):
                    self.warn("%s has no tasks list; ignored" % where)
                    continue
                for k, e in enumerate(tasks, 1):
                    at = "%s task %d" % (where, k)
                    raw = text(e.get("slug")) if isinstance(e, dict) else None
                    if raw is None:
                        self.warn("%s has no slug; ignored" % at)
                        continue
                    slug = self.lower.get(slug_key(raw))
                    if slug is None:
                        self.warn("grade for %s (%s): no open task has that slug; ignored" % (raw, at))
                    elif slug not in self.home:
                        self.warn("grade for %s (%s): the task is %s, never graded; ignored"
                                  % (slug, at, self.skip[slug]))
                    else:
                        by_slug.setdefault(slug, []).append((item.get("project"), e, at))
        chosen = {}
        for slug, cands in by_slug.items():
            home = self.home[slug]["name"]
            pick = next((c for c in cands if c[0] == home), cands[0])
            for c in cands:
                if c is not pick:
                    self.warn("grade for %s (%s): a second grade; the one at %s is used" % (slug, c[2], pick[2]))
            chosen[slug] = pick
        return chosen

    def decision(self, i, d, warns, slug):
        at = "decision %d" % i
        if not isinstance(d, dict):
            return None, ["%s is not an object" % at]
        errs = []
        question, rec = text(d.get("question")), text(d.get("recommendation"))
        if question is None:
            errs.append("%s: no question" % at)
        if rec is None:
            errs.append("%s: no recommendation" % at)
        opts, labels = d.get("options"), None
        if opts is None:
            errs.append("%s: no options" % at)
        elif not isinstance(opts, list):
            errs.append("%s: options is not a list" % at)
        else:
            good = True
            if not OPTIONS_MIN <= len(opts) <= OPTIONS_MAX:
                errs.append("%s: needs %d to %d options, has %d" % (at, OPTIONS_MIN, OPTIONS_MAX, len(opts)))
                good = False
            clean, seen = [], set()
            for j, o in enumerate(opts, 1):
                label = text(o)
                if label is None:
                    errs.append("%s: option %d is empty" % (at, j))
                    good = False
                elif label.casefold() in seen:
                    errs.append('%s: option "%s" is given twice' % (at, label))
                    good = False
                else:
                    seen.add(label.casefold())
                    clean.append(label)
            labels = clean if good else None
        pick = None
        if labels is not None and rec is not None:
            pick = next((n for n, o in enumerate(labels) if o.casefold() == rec.casefold()), None)
            if pick is None:
                errs.append('%s: recommendation "%s" is not one of its options' % (at, rec))
        if errs:
            return None, errs
        for k in ("probe", "probeResult"):  # the docstring's The probe: the note's line is their only source
            if k in d:
                warns.append("%s %s: %s is the ranker's, read from the note's `probe first:` line; ignored" % (slug, at, k))
        conf = d.get("confidence")
        level = conf.strip().lower() if isinstance(conf, str) else None
        if level not in CONFIDENCE:
            warns.append("%s %s: confidence %s is not high, medium or low; read as low" % (slug, at, shown(conf)))
            level = "low"
        out = {"question": question, "recommendation": labels[pick],
               "options": [labels[pick]] + labels[:pick] + labels[pick + 1:],
               "confidence": level, "why": text(d.get("why"))}
        fork = text(d.get("fork"))
        if fork is not None:
            out["fork"] = fork
        goal = text(d.get("goal"))
        if goal is not None:
            out["goal"] = goal
        stakes = d.get("stakes")
        if isinstance(stakes, list) and len(stakes) == len(labels) and all(text(x) is not None for x in stakes):
            out["stakes"] = [text(x) for x in [stakes[pick]] + stakes[:pick] + stakes[pick + 1:]]
        elif stakes is not None:
            warns.append("%s %s: stakes is not one non-empty line per option; read as none" % (slug, at))
        # The Owner (readiness-grade.md § Each decision; asking.md § 1). `_explicit` marks a grader's own `yours`, which
        # needs its Framing; every other read as yours is a relabel, warned, and asked as built.
        raw = d.get("owner")
        owner = raw.strip().casefold() if isinstance(raw, str) else None
        out["_explicit"] = owner == "yours"
        tail = "" if goal is not None and "stakes" in out else "; asked without its goal and stakes"
        if owner is None or owner == "":
            warns.append("%s %s: no owner, read as yours%s" % (slug, at, tail))
            owner = "yours"
        elif owner not in OWNERS:
            warns.append("%s %s: owner %s is not yours, priorities or technical; read as yours%s" % (slug, at, shown(raw), tail))
            owner = "yours"
        elif owner == "gate":
            warns.append("%s %s: owner gate is never a task decision's owner (a process gate is no fork in the task's "
                         "work); read as yours%s" % (slug, at, tail))
            owner = "yours"
        if owner != "yours" and fork is not None:
            warns.append("%s %s: it answers an open fork, which stays Lachy's; owner %s read as yours%s"
                         % (slug, at, owner, tail))
            owner = "yours"
        if owner != "yours" and level == "low":
            if owner == "technical":
                warns.append("%s %s: a technical decision at low confidence is left to the executing session "
                             "(grill-fit 2(a)), never ruled; dropped" % (slug, at))
                return None, []
            warns.append("%s %s: a priorities decision at low confidence is his to make; read as yours%s" % (slug, at, tail))
            owner = "yours"
        out["owner"] = owner
        return out, []

    def validate(self, slug, e):
        """(record, errors, warnings): a normalised grade, or the errors that make it invalid."""
        errs, warns = [], []
        grade = canon_grade(e.get("grade"))
        if grade is None:
            errs.append("grade %s is not one of %s" % (shown(e.get("grade")), ", ".join(GRADES)))
        raw_shape = e.get("shape")
        shape = raw_shape.strip().lower() if isinstance(raw_shape, str) else None
        if shape not in SHAPES:
            errs.append("shape %s is not one of %s" % (shown(raw_shape), ", ".join(SHAPES)))
        raw = e.get("decisions")
        raw = [] if raw is None else raw
        decisions = []
        drop = self.drop_of(slug, grade, e.get("drop"), errs, warns)
        if grade == "Drop" and isinstance(raw, list) and raw:
            errs.append("a Drop carries no decisions: a doubt about dropping it is the ranker's to ask")
        if not isinstance(raw, list):
            errs.append("decisions is not a list")
        else:
            if grade in DECISION_MINUTES and not raw:
                errs.append("%s needs at least one decision" % grade)
            for i, d in enumerate(raw, 1):
                out, more = self.decision(i, d, warns, slug)
                errs += more
                if out is not None:
                    out["_k"] = i
                    decisions.append(out)
        if errs:
            return None, errs, []

        size = e.get("size")
        size = size.strip().upper() if isinstance(size, str) else None
        if size not in SIZE_MINUTES:
            warns.append("%s: size %s is not S, M or L; read as M" % (slug, shown(e.get("size"))))
            size = "M"
        deadline = None
        if e.get("deadline") is not None:
            dl = e["deadline"]
            date = self.ES.as_date(dl.get("date")) if isinstance(dl, dict) else None
            if date is None:
                warns.append("%s: deadline %s is not {date: YYYY-MM-DD, why}; dropped" % (slug, shown(dl)))
            elif date < self.today:  # an event already past cannot be met; the scan's overdue `due:` still counts
                warns.append("%s: deadline %s is before today, already past; dropped" % (slug, date.isoformat()))
            else:
                deadline = (date, text(dl.get("why")))
        gates = e.get("gates")
        gates = [] if gates is None else gates
        if not isinstance(gates, list):
            warns.append("%s: gates %s is not a list; read as none" % (slug, shown(gates)))
            gates = []
        kinds = set()
        for g in gates:
            k = g.strip().lower() if isinstance(g, str) else None
            if k in GATE_KINDS:
                kinds.add(k)
            else:
                warns.append("%s: gate %s is not one of %s; dropped" % (slug, shown(g), ", ".join(GATE_KINDS)))
        self.backstop(slug, decisions, kinds, warns)
        his = [d for d in decisions if d["owner"] == "yours"]
        for d in his:
            if d["_explicit"] and (d.get("goal") is None or "stakes" not in d):
                errs.append("decision %d: a decision of his needs a `goal` and one `stakes` line per option (asking.md § 3)"
                            % d["_k"])
        if grade in DECISION_MINUTES and raw and not his:
            errs.append("%s needs at least one decision Lachy owns (owner yours)" % grade)
        if errs:
            return None, errs, []
        ruled = sorted((d for d in decisions if d["owner"] != "yours"),
                       key=lambda d: (CONFIDENCE.index(d["confidence"]) * -1, d["_k"]))
        decisions = [{k: v for k, v in d.items() if not k.startswith("_") and k != "owner"} for d in his]
        decided = [{k: v for k, v in d.items() if not k.startswith("_")} for d in ruled]
        eye = e.get("eyeCheck")
        if eye is None:
            eye = False
        elif not isinstance(eye, bool):
            warns.append("%s: eyeCheck %s is not true or false; read as false" % (slug, shown(eye)))
            eye = False
        repo = e.get("repo")
        if repo is not None and repo != "":
            if shape != "parallel":
                warns.append("%s: repo %s is for a parallel task; ignored on a %s one" % (slug, shown(repo), shape))
                repo = None
            elif text(repo) is None:
                warns.append("%s: repo %s is not a path; ignored" % (slug, shown(repo)))
                repo = None
            else:
                repo = text(repo)
        else:
            repo = None

        final, raised = grade, []
        if taken_mark(self.tasks[slug]) == TAKEN_OUT_REWRITE and final != "Orient":
            raised.append({"from": final, "to": "Orient", "why": RAISE_REWRITE})
            final = "Orient"
        implied = GRADES[min(len(decisions), 2)]
        if GRADE_RANK[implied] > GRADE_RANK[final]:
            raised.append({"from": final, "to": implied, "why": RAISE_DECISIONS})
            final = implied
        if final != "Orient" and any(d["confidence"] == "low" for d in decisions):
            up = GRADES[GRADE_RANK[final] + 1]
            raised.append({"from": final, "to": up, "why": RAISE_CONFIDENCE})
            final = up
        out = {"agentGrade": grade, "grade": final, "raised": raised, "shape": shape, "repo": repo, "size": size,
               "decisions": decisions, "decidedForYou": decided, "graderDeadline": deadline,
               "gates": [k for k in GATE_KINDS if k in kinds], "eyeCheck": eye, "why": text(e.get("why"))}
        if drop is not None:
            out["drop"] = drop
        # The probe (the docstring's paragraph of that name): the grader's mark on an uncut task, kept only where a fork
        # of his could rest on it; probes() reads the note and raises.
        probe = e.get("probeFirst")
        if probe is not None:
            name = text(probe)
            if name is None:
                warns.append("%s: probeFirst %s is not a line naming the probe; ignored" % (slug, shown(probe)))
            elif grade == "Drop":
                warns.append("%s: probeFirst is read only on a task with a fork of his; ignored on a Drop" % slug)
            elif not his and final != "Orient":
                warns.append("%s: probeFirst on a task with no fork of his; ignored" % slug)
            else:
                out["probeFirst"] = name
        # The pick (the docstring's paragraph of that name): the grader's own word on a line of its brief, its shape
        # checked here; picks() reads the note and holds each entry to it.
        out["_settled"] = []
        entries = e.get("picksSettled")
        if entries is not None and not isinstance(entries, list):
            warns.append("%s: picksSettled %s is not a list; ignored" % (slug, shown(entries)))
            entries = None
        for i, s in enumerate(entries or [], 1):
            s = s if isinstance(s, dict) else {}
            given = {k: text(s.get(k)) for k in ("answered", "notAPick") if s.get(k) is not None}
            if text(s.get("line")) is None or len(given) != 1 or None in given.values():
                warns.append("%s: picksSettled %d needs its line and one of answered or notAPick; ignored" % (slug, i))
            else:
                out["_settled"].append((i, fold(s["line"]), given))
        if final in DECISION_MINUTES:  # the term check: his decisions as asked, after the backstop, on a valid task
            vocab = words_of(self.tasks[slug].get("title")) | self.glossary(self.home[slug])
            for d in his:
                terms = unexplained(decision_texts(d), vocab)
                if terms:
                    self.term_rows.append({"slug": slug, "decision": d["_k"], "question": d["question"],
                                           "terms": terms})
        return out, [], warns

    def drop_of(self, slug, grade, raw, errs, warns):
        """A Drop's `drop` object, normalised to {reason, of (null for stale; a wikilink's `[[ ]]` cut, since every
        reader wraps it in its own), confidence, why}; None on any other grade (one there is warned and ignored). Its
        errors make the grade invalid; a missing or unknown confidence reads low, warned."""
        if grade != "Drop":
            if raw is not None:
                warns.append("%s: drop is read only on a Drop grade; ignored" % slug)
            return None
        if not isinstance(raw, dict):
            errs.append("a Drop needs its drop object {reason, of, confidence, why}")
            return None
        reason = raw.get("reason").strip().lower() if isinstance(raw.get("reason"), str) else None
        if reason not in DROP_REASONS:
            errs.append("drop: reason %s is not one of %s" % (shown(raw.get("reason")), ", ".join(DROP_REASONS)))
        of = text(raw.get("of"))
        if of is not None and of.startswith("[[") and of.endswith("]]"):
            of = text(of[2:-2])
        if reason == "duplicate" and of is None:
            errs.append("drop: a duplicate needs `of`, the open task it duplicates")
        why = text(raw.get("why"))
        if why is None:
            errs.append("drop: no why")
        conf = raw.get("confidence")
        level = conf.strip().lower() if isinstance(conf, str) else None
        if level not in CONFIDENCE:
            warns.append("%s: drop confidence %s is not high, medium or low; read as low" % (slug, shown(conf)))
            level = "low"
        return {"reason": reason, "of": of if reason == "duplicate" else None, "confidence": level, "why": why}

    def backstop(self, slug, decisions, kinds, warns):
        """ADR 0054 d2's sign-off backstop: a ruled decision on a task gated `credential` or `irreversible` whose text
        (question, options, why, goal, stakes) the gate sweep hits for that same kind names his authorisation (ADR
        0008), so it reads as yours. Only the kinds the task is gated by are read: a recall floor, never a verdict."""
        gated = [k for k in ("credential", "irreversible") if k in kinds]
        if not gated:
            return
        if self.GI is None:
            self.GI = load_gated()
        for d in decisions:
            if d["owner"] == "yours":
                continue
            body = "\n".join([d["question"], *d["options"], d.get("why") or "", d.get("goal") or "", *d.get("stakes", [])])
            hits = self.GI.sweep(body)
            for kind in gated:
                if hits.get(kind):
                    warns.append('%s decision %d: names a %s input ("%s") on a task gated %s; read as yours (ADR 0008)'
                                 % (slug, d["_k"], kind, hits[kind][0]["word"], kind))
                    d["owner"] = "yours"
                    break

    def glossary(self, project):
        """The words of a home project's glossary (glossary_words), cached by project name: the CONTEXT.md at the
        root of each str entry of the row's `repos`, expanded with os.path.expanduser and read only when absolute, as
        one text (utf-8, undecodable bytes replaced); an OSError, a directory of that name included, gives no words.
        Two repos give the union."""
        name = project.get("name")
        if name not in self._glossary:
            words = set()
            for repo in project.get("repos") or []:
                path = os.path.expanduser(repo) if isinstance(repo, str) else None
                if not path or not os.path.isabs(path):
                    continue
                try:
                    with open(os.path.join(path, "CONTEXT.md"), encoding="utf-8", errors="replace") as fh:
                        words |= glossary_words(fh.read())
                except OSError:
                    continue
            self._glossary[name] = words
        return self._glossary[name]

    # ---- the sign-off reading (p48-3, ADR 0034's 2026-11-20 amendment) ---------------------------------------------

    def test_logins(self):
        """The machine's declared test Logins (GI.declared_logins: rollouts.toml's `[defaults] test_logins` through
        rollout-settings.py's resolve(repo=None), in process, no git), read at most once per run and only when
        recorded_login() reaches its step 7. A file that will not resolve reads as [] (every such gate charged), with
        one `test_logins:` warning per run."""
        if self._test_logins is None:
            logins, why = self.GI.declared_logins()
            if logins is None:
                self.warn("test_logins: %s; a credential gate naming a Login is charged its sign-off" % why)
                logins = []
            self._test_logins = logins
        return self._test_logins

    def recorded_login(self, slug):
        """True when a task gated `credential` alone costs no sign-off: schedule § 3.6 and orient's reshuffle R3 (c)
        record its gate ahead, and execute's standing approval signs it at the stop with no question (ADR 0034's
        2026-11-20 amendment; readiness-grade.md § The ranking, **Leverage**). The ranker reads that from the note
        itself, never from the grade, so it holds under the machine's declaration of now. Fail closed, the first
        failure answers False (the sign-off charged):
          1. the scan row's `note` is a non-empty str, not absolute, with no `..` segment;
          2. the note, loaded from the vault, is readable (a note deleted since the scan is not);
          3. its body is the text below its frontmatter, by the Note's span (next-action's reading, which a CRLF fence
             does not fool), else its whole text; every TEST_LOGIN_PLANNER_RE line in it is blanked, since that
             line's own words name credentials;
          4. GI.sweep(body, []) finds at least one credential hit;
          5. every credential hit carries a `login` field: it sits on a `credential:` gate line naming a Login (a
             prose hit, a service name or an env key has none);
          6. every such reading stops at step 7 (its why is GI.NO_LOGINS_WHY), so no deny word, other credential,
             conjunction or second Login is on any gate line, and the settings are read for nothing else;
          7. the declared test Logins (test_logins()) are non-empty, and under them every credential hit's reading
             names its Logins (`login.names`): an undeclared Login is charged.
        A test-credential class gate (ADR 0063), a metered-key gate (p56-6) or a read-key gate (p72-3) is charged
        still: each class needs its keys' presence in the env file (and the first two `--repo`), which the ranker
        cannot see (ADR 0063 residual (viii))."""
        rel = self.tasks[slug].get("note")
        if not isinstance(rel, str) or not rel or os.path.isabs(rel) or ".." in rel.split("/"):
            return False
        note = self.vault().note(os.path.join(*rel.split("/")))
        if note.error == "unreadable":
            return False
        body = "".join(note.lines[note.span[1] + 1:]) if note.span else note.text
        body = TEST_LOGIN_PLANNER_RE.sub("", body)
        if self.GI is None:
            self.GI = load_gated()
        hits = self.GI.sweep(body, [])["credential"]
        if not hits or not all("login" in h for h in hits):
            return False
        if any(h["login"]["why"] != self.GI.NO_LOGINS_WHY for h in hits):
            return False
        logins = self.test_logins()
        if not logins:
            return False
        hits = self.GI.sweep(body, logins)["credential"]
        return bool(hits) and all(h.get("login", {}).get("names") for h in hits)

    # ---- the doubt (ADR 0077 d4) --------------------------------------------------------------------------------

    def doubt(self, graded):
        """Each Drop (after the raise, so a task taken out twice is Orient already) turns into a One call asking `Drop
        this task?` when any rule holds, its row raised {from: Drop, to: One call, why: doubt} and its decisions
        [drop_decision()]. Keep it is recommended, with its cause, when (b) it is a duplicate whose `of` (slug_key) is no
        open scan task, is itself, or is another Drop before the doubt; (c) a scan task's dependsOn or bodyDependsOn (the
        body's *Depends on* lines, which schedule's Pre-flight reads as dependencies) names it; or (d) kept_cause() holds.
        Otherwise Drop it is recommended when (a) its confidence is not high. A duplicate's `of` that matches an open task
        is rewritten to that task's slug, so every reader's `[[of]]` is a well-formed link."""
        drops = {s for s, g in graded.items() if g["grade"] == "Drop"}
        needed = {}
        for s in sorted(self.edges):
            body = (self.lower.get(slug_key(x)) for x in self.tasks[s].get("bodyDependsOn") or [] if isinstance(x, str))
            for d in list(self.edges[s]) + [d for d in body if d is not None]:
                if d != s:
                    needed.setdefault(d, s)
        for slug in sorted(drops):
            g = graded[slug]
            drop, cause = g["drop"], None
            if drop["reason"] == "duplicate":
                d = self.lower.get(slug_key(drop["of"]))
                if d is None or d not in self.tasks:
                    cause = "[[%s]] is no open task" % drop["of"]
                else:
                    drop["of"] = d
                    if d == slug:
                        cause = "it names itself"
                    elif d in drops:
                        cause = "[[%s]] is graded Drop too" % d
            if cause is None and slug in needed:
                cause = "[[%s]] depends on it" % needed[slug]
            if cause is None:
                cause = self.kept_cause(slug)
            if cause is not None:
                rec = DROP_OPTIONS[1]
            elif drop["confidence"] != "high":
                rec = DROP_OPTIONS[0]
            else:
                continue
            g["raised"] = g["raised"] + [{"from": "Drop", "to": "One call", "why": RAISE_DOUBT}]
            g["grade"] = "One call"
            g["decisions"] = [drop_decision(drop, cause, rec)]

    def kept_cause(self, slug):
        """Doubt rule (d)'s cause, or None: the task's note, read as recorded_login reads one, records a `Drop this task?`
        answer (drop_answer) other than Drop it; or carries a `/thread:` drop line (dropped_on), which on a graded, so
        Active, note means he restored it; or cannot be read (fail closed). A note never asked nor dropped passes."""
        rel = self.tasks[slug].get("note")
        if not isinstance(rel, str) or not rel or os.path.isabs(rel) or ".." in rel.split("/"):
            return "its note could not be read"
        note = self.vault().note(os.path.join(*rel.split("/")))
        if note.error == "unreadable":
            return "its note could not be read"
        got = drop_answer(note.text)
        if got is not None and got[0] != DROP_OPTIONS[0]:
            return "you kept it on %s" % got[1]
        gone = dropped_on(note.text)
        if gone is not None:
            return "you restored it after its drop on %s" % gone
        return None

    # ---- the probe (p68-1, ADR 0047's 2026-12-16 amendment) ------------------------------------------------------

    def probes(self, graded):
        """The docstring's The probe, after the doubt: for each graded task but a Drop, its note's `probe first:` line
        (probe_line) and the grader's `probeFirst`. The line wins: a `probeFirst` beside it is warned and dropped. With no
        line, a kept `probeFirst` raises the task to Orient (PROBE_RAISE). With one, the probe it names is open (an open
        scan task or an unread note: the build waits in probe_wait, unless Orient), landed (a task note found by name,
        not dropped, with a `probe result:` line: each decision of his carries `probe` and `probeResult`), or lost
        (dropped, no result line, no task note, the task itself, or landed with no decision of his and no answer
        recorded since the line): Orient. A held or raised task leaves no terms[] row. Its `probeLine` is set."""
        for slug in sorted(graded):
            g = graded[slug]
            if g["agentGrade"] == "Drop":
                continue
            note = self.task_note(slug)
            line = probe_line(note.text) if note is not None else None
            if line is not None and "probeFirst" in g:
                self.warn("%s: probeFirst ignored: its note's `probe first:` line names its probe [[%s]] (it is cut)"
                          % (slug, line[1]))
                del g["probeFirst"]
            if line is None:
                if "probeFirst" in g and g["grade"] != "Orient":
                    self.to_orient(slug, g, PROBE_RAISE)
                continue
            stamp, link, fork = line
            base = link.split("|")[0].split("#")[0].strip().replace("\\", "/").rstrip("/").rsplit("/", 1)[-1]
            base = base[:-3] if base.lower().endswith(".md") else base
            key = slug_key(link)
            probe, state, result, why = base, "lost", None, None
            if key == slug.lower():
                probe, why = slug, PROBE_SELF
            elif key in self.lower:
                probe, state = self.lower[key], "open"
            else:
                found = next((rel for rel in self.vault().targets(base) if "task" in self.NA.tags_of(self.vault().note(rel))),
                             None)
                if found is None:
                    why = PROBE_NO_NOTE
                else:
                    pn = self.vault().note(found)
                    probe = os.path.basename(found)[:-3]
                    result = probe_result(pn.text)
                    if self.NA.status_of(pn) == DROPPED:
                        why = PROBE_DROPPED
                    elif result is None:
                        why = PROBE_NO_RESULT
                    elif g["decisions"] or answered_since(note.text, stamp[:10]):
                        state = "landed"
                        for d in g["decisions"]:
                            d["probe"], d["probeResult"] = probe, result
                    else:
                        why = PROBE_UNASKED
            if state == "open" and g["grade"] != "Orient":
                self.probe_wait[slug] = probe
                self.term_rows = [r for r in self.term_rows if r["slug"] != slug]
            elif state == "lost" and g["grade"] != "Orient":
                self.to_orient(slug, g, PROBE_RAISE)
            g["probeLine"] = {"probe": probe, "fork": fork, "state": state,
                              **({"result": result} if state == "landed" else {}), **({"why": why} if why else {})}

    # ---- the pick (p79-2, ADR 0047's 2026-12-28 amendment) -------------------------------------------------------

    def picks(self, graded):
        """The docstring's The pick, after the probe: each line of a graded task's note that hands him a pick
        (pick_lines), less the nouns his recorded answers, this grade's decisions of his and a landed probe's fork name
        (open_nouns), less the lines a `picksSettled` entry settles. What stays open goes on the row as `picks`, and
        raises the task to Orient (PICK_RAISE) unless it is there already or the grader called it Drop, whose own
        `Drop this task?` settles nothing. A session task, a note that cannot be read and a build waiting on its open
        probe are not read."""
        for slug in sorted(graded):
            g = graded[slug]
            note = self.task_note(slug) if g["shape"] != "session" and slug not in self.probe_wait else None
            rows = pick_lines(note.text) if note is not None else []
            answers = his_answers(note.text) if rows else []
            texts = answers + ([d["question"] for d in g["decisions"]] if g["agentGrade"] != "Drop" else [])
            probe = g.get("probeLine") or {}
            if probe.get("state") == "landed":
                texts.append(probe["fork"])
            for r in rows:
                r["open"] = open_nouns(r["nouns"], texts)
            settled = []
            for i, line, how in g.pop("_settled"):
                mine = [r for r in rows if r["line"] == line and r["open"]]
                named = []
                if "answered" in how:
                    asked = fold(how["answered"]).casefold()
                    how = {"answered": next((q for q in answers if q.casefold() == asked), None)}
                    named = [n for r in mine[:1] for n in _specific(r["nouns"]) if n in pick_nouns(how["answered"])]
                if not mine:
                    why = "names no open pick of its brief"
                elif how.get("answered", "") is None:
                    why = "names no question he has answered"
                elif named:
                    why = "answers a question that settles only %s" % ", ".join(named)
                else:
                    settled.append({"line": line, "said": mine[0]["said"], **how})
                    self.warn('%s: the grade settled a pick its brief hands him: "%s" (%s)'
                              % (slug, mine[0]["said"], pick_how(how)))
                    for r in mine:
                        r["open"] = []
                    continue
                self.warn("%s: picksSettled %d %s; ignored" % (slug, i, why))
            if settled:
                g["picksSettled"] = settled
            rows = [r for r in rows if r["open"]]
            if rows:
                g["picks"] = rows
                if g["grade"] != "Orient" and g["agentGrade"] != "Drop":
                    self.to_orient(slug, g, PICK_RAISE)

    def to_orient(self, slug, g, why):
        """A last-step raise (`probe first`, then `pick`): the task to Orient, its terms[] rows dropped."""
        g["raised"] = g["raised"] + [{"from": g["grade"], "to": "Orient", "why": why}]
        g["grade"] = "Orient"
        self.term_rows = [r for r in self.term_rows if r["slug"] != slug]

    # ---- the filed task (p83-1, Chorus ADR 0129 rulings 27 to 30) ------------------------------------------------

    def filed(self, graded):
        """The docstring's The filed task, the last raise: each graded task he filed (filed_mark), but a queued one carried
        on a supersede, is asked of him: Ready and a confident Drop become a One call, and each decision of his on it
        carries `filed`, its captured date or ""."""
        for slug in sorted(graded):
            g, t = graded[slug], self.tasks[slug]
            if not filed_mark(t) or self.ES.still_to_start(self.NA.status_of(t), t.get("rollout"), self.superseding):
                continue
            ask = {"Ready": (FILED_RAISE, filed_decision), "Drop": (RAISE_DOUBT, lambda: drop_decision(g["drop"]))}
            if g["grade"] in ask:
                why, decision = ask[g["grade"]]
                g["raised"] = g["raised"] + [{"from": g["grade"], "to": "One call", "why": why}]
                g["grade"], g["decisions"] = "One call", [decision()]
            day = self.ES.as_date(t.get("captured"))
            for d in g["decisions"]:
                d["filed"] = day.isoformat() if day is not None else ""

    def task_note(self, slug):
        """A graded task's note, read as kept_cause() reads one, or None when it cannot be read."""
        rel = self.tasks[slug].get("note")
        if not isinstance(rel, str) or not rel or os.path.isabs(rel) or ".." in rel.split("/"):
            return None
        note = self.vault().note(os.path.join(*rel.split("/")))
        return None if note.error == "unreadable" else note

    # ---- figures ---------------------------------------------------------------------------------------------------

    def figures(self, slug, g):
        t, home = self.tasks[slug], self.home[slug]
        agent = SIZE_MINUTES[g["size"]]
        dmin = DECISION_MINUTES.get(g["grade"], 0) * len(g["decisions"])
        waived = g["gates"] == ["credential"] and self.recorded_login(slug)
        review = {"pr": 1 if g["shape"] == "parallel" else 0, "signOff": 1 if g["gates"] and not waived else 0,
                  "eyeCheck": 1 if g["eyeCheck"] else 0}
        review["minutes"] = sum(review[k] * REVIEW_MINUTES[k] for k in REVIEW_MINUTES)
        attention = dmin + review["minutes"] + (agent if g["shape"] == "session" else 0)
        cands = []
        due = self.ES.as_date(t.get("due"))
        if due is not None:
            cands.append((due, 0, "due", None))
        if g["graderDeadline"] is not None:
            cands.append((g["graderDeadline"][0], 1, "grader", g["graderDeadline"][1]))
        deadline = min(cands) if cands else None
        soon = deadline is not None and deadline[0] <= self.today + datetime.timedelta(days=DUE_SOON_DAYS)
        return {
            "slug": slug, "note": t.get("note"), "title": t.get("title"), "home": home["name"],
            "projects": list(t.get("projects") or []), "standing": self.standing(home),
            "grade": g["grade"], "agentGrade": g["agentGrade"], "raised": g["raised"], "shape": g["shape"],
            "repo": g["repo"], "root": None, "size": g["size"], "agentMinutes": agent, "decisions": g["decisions"],
            "decidedForYou": g["decidedForYou"], "decisionMinutes": dmin, "review": review, "attentionMinutes": attention,
            "leverage": None, "deadline": ({"date": deadline[0].isoformat(), "source": deadline[2], "why": deadline[3]}
                                           if deadline else None),
            "dueSoon": soon, "gates": g["gates"], "eyeCheck": g["eyeCheck"], "why": g["why"],
            "dependsOn": list(t.get("dependsOn") or []), "blockedBy": [], "rank": None, "run": None,
            "_leverage": agent / max(ATTENTION_FLOOR, attention), "_deadline": deadline[0] if deadline else None,
            "_homeNote": home.get("note") or "", **({"drop": g["drop"]} if "drop" in g else {}),
            **{k: g[k] for k in ("probeFirst", "probeLine", "picks", "picksSettled") if k in g},
        }

    # ---- holds ---------------------------------------------------------------------------------------------------

    def reach(self, src):
        """Every task reachable from src through one or more dependency edges."""
        if src not in self._reach:
            seen, todo = set(), list(self.edges.get(src, []))
            while todo:
                n = todo.pop()
                if n not in seen:
                    seen.add(n)
                    todo.extend(self.edges.get(n, []))
            self._reach[src] = seen
        return self._reach[src]

    def holds(self, slug, rows, memo, visiting):
        """The task's blockedBy rows, memoised; recursion only follows a Ready dependency that does not reach back."""
        if slug in memo:
            return memo[slug]
        if slug in visiting:  # unreachable: a dependency that reaches back is a cycle, never recursed into
            return [{"slug": slug, "why": "cycle"}]
        visiting.add(slug)
        out = []
        deps = list(self.edges.get(slug, []))
        probe = self.probe_wait.get(slug)
        if probe is not None and probe not in deps:  # a probe the marker names outside `depends-on:` still holds
            deps.append(probe)
        for d in deps:
            why = self.hold_why(slug, d, rows, memo, visiting)
            if why:
                out.append({"slug": d, "why": why})
        visiting.discard(slug)
        memo[slug] = out
        return out

    def hold_why(self, t, d, rows, memo, visiting):
        if self.probe_wait.get(t) == d:  # an open probe holds whatever its grade, in flight or unread included
            return "probe"
        if self.inflight[d]:
            return None
        if t in self.reach(d):
            return "cycle"
        if d in self.skip:
            return self.skip[d]
        if d in self.invalid:
            return "invalid"
        r = rows.get(d)
        if r is None:
            return "ungraded"
        if d in self.probe_bound:  # held through a probe, whatever its grade: the hold passes down transitively
            return "held"
        if r["grade"] != "Ready":
            return r["grade"]
        if r["standing"] == "parked" and r["_homeNote"] != rows[t]["_homeNote"]:
            return "parked"
        if self.holds(d, rows, memo, visiting):
            return "held"
        return None

    # ---- runs ------------------------------------------------------------------------------------------------------

    def root_of(self, r):
        """(repo row or None, why) for a parallel task."""
        home = self.projects[r["home"]] if r["home"] in self.projects else {}
        declared = set(x for x in (home.get("repos") or []) if isinstance(x, str))
        rows = [x for x in self.scan["repos"] if isinstance(x, dict) and declared & set(x.get("declared") or [])]
        if not rows:
            return None, "no repo declared"
        repo = r["repo"]
        if repo:
            exp = os.path.expanduser(repo)
            want = os.path.realpath(exp) if os.path.isabs(exp) else repo
            hit = next((x for x in rows if repo in (x.get("declared") or []) or x.get("path") == want), None)
            return (hit, None) if hit is not None else (None, "repo unknown")
        return (rows[0], None) if len(rows) == 1 else (None, "repo unknown")

    def runs(self, ranked):
        groups = {}
        for r in ranked:
            if r["shape"] not in ("parallel", "serial"):
                continue
            row, why = self.root_of(r) if r["shape"] == "parallel" else (None, None)
            root = row.get("path") if row else None
            # ADR 0064: the home project's own entry on the row (its own clone), else the row's default resolution
            own = next((x for x in (row.get("projects") or []) if isinstance(x, dict) and x.get("project") == r["home"]),
                       None) if row else None
            src = own if own is not None else row
            key = (r["home"], r["_homeNote"], r["shape"], root or "")
            run = groups.get(key)
            if run is None:
                run = groups[key] = {
                    "id": "%s/%s/%s" % (r["home"], r["shape"], root or "-"), "project": r["home"],
                    "note": r["_homeNote"], "shape": r["shape"], "root": root,
                    "rolloutRoot": src.get("rolloutRoot") if src else None, "why": why,
                    "parked": r["standing"] == "parked", "ready": [], "waiting": [], "blocked": [],
                    "blockers": list(src.get("blockers") or []) if src else [],
                    "unchecked": list(src.get("unchecked") or []) if src else [],
                    "_members": [],
                }
            group = "blocked" if r["blockedBy"] else ("ready" if r["grade"] == "Ready" else "waiting")
            run[group].append(r["slug"])
            if group != "blocked":
                run["_members"].append(r)
            r["run"], r["root"] = run["id"], root
        out = []
        for run in groups.values():
            live = run.pop("_members")
            review = {k: sum(m["review"][k] for m in live) for k in ("pr", "signOff", "eyeCheck", "minutes")}
            agent = sum(m["agentMinutes"] for m in live)
            dmin = sum(m["decisionMinutes"] for m in live)
            attention = dmin + review["minutes"]
            run.update(agentMinutes=agent, decisionMinutes=dmin, review=review, attentionMinutes=attention,
                       leverage=round(agent / max(ATTENTION_FLOOR, attention), 2),
                       rank=min((m["rank"] for m in live), default=None))
            out.append(run)
        key = lambda run: run["rolloutRoot"] or run["root"]  # noqa: E731
        for run in out:
            run["sameRoot"] = sorted(x["id"] for x in out if x is not run and x["shape"] == "parallel"
                                     and run["shape"] == "parallel" and key(run) and key(x) == key(run))
        order = ("id", "project", "note", "shape", "root", "rolloutRoot", "why", "parked", "ready", "waiting",
                 "blocked", "agentMinutes", "decisionMinutes", "review", "attentionMinutes", "leverage", "blockers",
                 "unchecked", "sameRoot", "rank")
        out.sort(key=lambda x: (x["rank"] is None, x["rank"] or 0, x["id"], x["note"]))
        return [{k: run[k] for k in order} for run in out]

    # ---- unpark ----------------------------------------------------------------------------------------------------

    def snooze_of(self, project):
        """(until, ready) from the project note's snooze keys, or None: no keys, or a bad date (warned)."""
        rel = project.get("note")
        if not isinstance(rel, str):
            return None
        note = self.vault().note(os.path.join(*rel.split("/")))
        if note.fm is None:
            self.warn("%s: %s; read as no snooze" % (rel, note.error))
            return None
        raw_until, raw_ready = note.get(SNOOZE_KEYS[0]), note.get(SNOOZE_KEYS[1])
        if raw_until is None:
            return None
        until = self.ES.as_date(raw_until)
        if until is None:
            self.warn("%s: %s %s is not a date; read as no snooze"
                      % (rel, SNOOZE_KEYS[0], shown(self.ES.jsonable(raw_until))))
            return None
        ready = None
        if raw_ready is not None:
            if isinstance(raw_ready, int) and not isinstance(raw_ready, bool) and raw_ready >= 0:
                ready = raw_ready
            else:
                self.warn("%s: %s %s is not a count; read as a date-only snooze"
                          % (rel, SNOOZE_KEYS[1], shown(self.ES.jsonable(raw_ready))))
        return until, ready

    def unpark(self, ranked):
        out = []
        parked = sorted((p for p in self.projects.values() if self.standing(p) == "parked"),
                        key=lambda p: (p["name"], p.get("note") or ""))
        until_write = (self.today + datetime.timedelta(days=SNOOZE_DAYS)).isoformat()
        for p in parked:
            ready = [r["slug"] for r in ranked if r["_homeNote"] == (p.get("note") or "") and r["grade"] == "Ready"
                     and not r["blockedBy"]]
            if not ready:
                continue
            n = len(ready)
            snooze = self.snooze_of(p)
            until, at = snooze if snooze else (None, None)
            snoozed = until is not None and self.today < until and (at is None or n <= at)
            if snoozed and at is None:
                why = "snoozed until %s (date only); %d ready now" % (until.isoformat(), n)
            elif snoozed:
                why = "snoozed until %s: %d ready now, %d at the snooze" % (until.isoformat(), n, at)
            elif until is None:
                why = "parked with %d ready task%s" % (n, "" if n == 1 else "s")
            elif self.today >= until:
                why = "the snooze ended %s; %d ready now" % (until.isoformat(), n)
            else:
                why = "the ready work grew from %d at the snooze to %d" % (at, n)
            row = {"project": p["name"], "note": p.get("note"), "ready": n, "readyTasks": ready, "offer": not snoozed,
                   "why": why, "snooze": {"until": until.isoformat(), "ready": at} if until is not None else None}
            if not snoozed:
                row["options"] = list(UNPARK_OPTIONS)
            row["snoozeWrite"] = {SNOOZE_KEYS[0]: until_write, SNOOZE_KEYS[1]: n}
            out.append(row)
        return out

    # ---- the run ---------------------------------------------------------------------------------------------------

    def run(self):
        self.index()
        chosen = self.entries()
        graded, self.invalid, invalid = {}, set(), []
        for slug in sorted(chosen):
            _, e, _ = chosen[slug]
            g, errs, warns = self.validate(slug, e)
            if errs:
                self.invalid.add(slug)
                invalid.append({"slug": slug, "home": self.home[slug]["name"], "errors": errs})
                continue
            self.warnings.extend(warns)
            graded[slug] = g
        self.doubt(graded)
        self.probes(graded)
        self.picks(graded)
        self.filed(graded)
        # Probe-bound: each build an open probe holds, and to a fixpoint each graded task, neither Orient nor Drop, with a
        # dependency edge into the set (hold_why's `held`).
        bound = set(self.probe_wait)
        while True:
            more = {s for s in graded if s not in bound and graded[s]["grade"] not in ("Orient", "Drop")
                    and any(d in bound for d in self.edges.get(s, []))}
            if not more:
                break
            bound |= more
        self.probe_bound = bound
        rows = {slug: self.figures(slug, graded[slug]) for slug in sorted(graded)}
        ungraded = [{"slug": s, "home": self.home[s]["name"], "why": "no grade"}
                    for s in sorted(self.home) if s not in rows and s not in self.invalid]

        memo, visiting = {}, set()
        for slug in sorted(rows):
            if rows[slug]["grade"] not in ("Orient", "Drop"):  # a Drop never holds nor is held (its doubt rule (c))
                rows[slug]["blockedBy"] = self.holds(slug, rows, memo, visiting)

        soon_cut = datetime.date.min

        def key(r):
            return (r["standing"] == "parked", not r["dueSoon"], r["_deadline"] if r["dueSoon"] else soon_cut,
                    r["standing"] != "crowned", -r["_leverage"], self.standing_rank[r["standing"]], r["home"],
                    r["_homeNote"], r["slug"])
        ranked = sorted((r for r in rows.values() if r["grade"] not in ("Orient", "Drop")), key=key)
        for i, r in enumerate(ranked, 1):
            r["rank"] = i
        orient_rows = sorted((r for r in rows.values() if r["grade"] == "Orient"),
                             key=lambda r: (r["home"], r["_homeNote"], r["slug"]))
        drop_rows = sorted((r for r in rows.values() if r["grade"] == "Drop"),
                           key=lambda r: (r["home"], r["_homeNote"], r["slug"]))

        runs = self.runs(ranked)
        decisions, total = [], 0
        for rnd, grade in ROUNDS:
            for r in ranked:  # a build an open probe holds is in no round until the probe lands
                if r["grade"] == grade and r["standing"] != "parked" and r["slug"] not in self.probe_wait:
                    total += r["decisionMinutes"]
                    decisions.append({"slug": r["slug"], "home": r["home"], "round": rnd, "grade": grade,
                                      "minutes": r["decisionMinutes"], "cumulativeMinutes": total,
                                      "decisions": r["decisions"], "blockedBy": r["blockedBy"]})
        orient = {}
        for r in orient_rows:
            if r["standing"] != "parked":  # parked: its Orient tasks wait on its Unpark offer, as its decisions do
                orient.setdefault((r["home"], r["_homeNote"]), []).append(r["slug"])
        orient = [{"project": name, "note": note, "tasks": slugs} for (name, note), slugs in sorted(orient.items())]
        unpark = self.unpark(ranked)

        tasks = []
        for r in ranked + orient_rows + drop_rows:
            r["leverage"] = round(r["_leverage"], 2)
            tasks.append({k: v for k, v in r.items() if not k.startswith("_")})
        drop = [{"slug": r["slug"], "note": r["note"], "home": r["home"], "reason": r["drop"]["reason"],
                 "of": r["drop"]["of"], "why": r["drop"]["why"]} for r in sorted(drop_rows, key=lambda r: r["slug"])]
        skipped = []
        for s in sorted(self.skip):
            r = {"slug": s, "why": self.skip[s]}
            u = self.unread.get(s)
            if u is not None:  # the scan's why, and the note's path, for the reader that names it
                r["reason"] = u["why"]
                if u["note"]:
                    r["note"] = u["note"]
            skipped.append(r)
        scan = self.scan
        return {
            "schema": SCHEMA, "today": self.today.isoformat(),
            "scan": {"today": scan.get("today"), "vault": scan.get("vault"), "deadlineHit": scan.get("deadlineHit"),
                     "vaultErrors": len(scan.get("vaultErrors") or [])},
            "counts": {"gradeable": len(self.home), "graded": len(tasks), "ranked": len(ranked),
                       "orient": len(orient_rows), "drop": len(drop_rows), "held": sum(1 for t in tasks if t["blockedBy"]),
                       "ungraded": len(ungraded), "invalid": len(invalid), "skipped": len(skipped), "runs": len(runs),
                       "decisions": len(decisions), "decisionMinutes": total, "unpark": len(unpark),
                       "offers": sum(1 for u in unpark if u["offer"]), "terms": len(self.term_rows),
                       "warnings": len(self.warnings)},
            "tasks": tasks, "runs": runs, "decisions": decisions, "orient": orient, "unpark": unpark, "drop": drop,
            "terms": list(self.term_rows), "skipped": skipped, "ungraded": ungraded, "invalid": invalid,
            "warnings": list(self.warnings),
        }


# ---- snooze --------------------------------------------------------------------------------------------------------

def cleared(NA, note, keys=SNOOZE_KEYS, what="clearing the snooze"):
    """The note's text with every `keys` entry removed (the snooze keys by default), or None when it carries none.
    Raises NA.Refused, its line opening with `what`, the caller's write. estate-dispatch.py's `place` calls it too.

    next-action's one-key edit only sets a key, so the removal lives here, located the way it locates one (the key and
    value nodes' marks from yaml.compose) and checked the way it checks one: the re-parsed frontmatter must be the old
    one minus those keys, so a layout the line cut would damage (a flow mapping) is refused, never written."""
    body = note.body()
    if NA.ODD_BREAKS.search(body):
        raise NA.Refused("%s: frontmatter has line breaks other than \\n" % note.path)
    root = NA.yaml.compose(body, Loader=NA.LOADER)
    first, lines, spans = note.span[0], list(note.lines), []
    for k, v in (root.value if root is not None else []):
        if isinstance(k, NA.yaml.ScalarNode) and k.value in keys:
            start = first + k.start_mark.line
            end = first + v.end_mark.line + (1 if v.end_mark.column else 0)
            while end - 1 > start and lines[end - 1].strip() == "":  # keep blank lines after the value
                end -= 1
            spans.append((start, max(end, start + 1)))
    if not spans:
        return None
    for start, end in sorted(spans, reverse=True):
        del lines[start:end]
    check = NA.Note(note.path, "".join(lines))
    if check.fm != {k: v for k, v in note.fm.items() if k not in keys}:
        raise NA.Refused("%s: %s would change other frontmatter; left alone" % (note.path, what))
    return check.text


def project_note(RT, args, dead_tail):
    """(vault, rel, shown rel, note) for a live project named by args.project; refused (exit 2) when it is unknown,
    not a project, dead (`dead_tail` ends the line) or its frontmatter does not parse."""
    NA = RT.NA
    vroot = os.path.expanduser(args.vault)
    if not os.path.isdir(vroot):
        fail(3, "no vault at %s" % vroot)
    vault = NA.Vault(vroot)
    try:
        rel, why = vault.resolve_project(args.project)
    except NA.Refused as e:
        fail(2, str(e))
    if why:
        fail(2, "%s: %s" % (args.project, why))
    shown_rel = rel.replace(os.sep, "/")
    note = vault.note(rel)
    dead = RT.dead_why(rel, note)
    if dead:
        fail(2, "%s is %s; %s" % (shown_rel, dead, dead_tail))
    if note.fm is None:
        fail(2, "%s: %s" % (shown_rel, note.error))
    return vault, rel, shown_rel, note


def snooze(RT, ES, args):
    NA = RT.NA
    _, rel, shown_rel, note = project_note(RT, args, "only a live project's snooze is cleared" if args.clear
                                           else "only a parked project is snoozed")
    if args.clear:  # any live project: the unpark and kill writes clear the record whatever the order of their writes
        try:
            out = cleared(NA, note)
        except NA.Refused as e:
            fail(2, str(e))
        if out is None:
            sys.stdout.write("no snooze on %s\n" % shown_rel)
            return
        try:
            note.save(out)
        except OSError as e:
            fail(2, "cannot write %s: %s" % (shown_rel, e))
        sys.stdout.write("cleared the snooze on %s\n" % shown_rel)
        return
    standing = ES.standing_of(NA.status_of(note))
    if standing != "parked":
        fail(2, "%s is not parked (standing: %s); only a parked project is snoozed" % (shown_rel, standing))
    until = (args.today + datetime.timedelta(days=SNOOZE_DAYS)).isoformat()
    try:
        first = note.edited(SNOOZE_KEYS[0], until)
        both = NA.Note(note.path, first).edited(SNOOZE_KEYS[1], args.ready)
    except NA.Refused as e:
        fail(2, str(e))
    want = dict(note.fm)
    want.update({SNOOZE_KEYS[0]: until, SNOOZE_KEYS[1]: args.ready})
    if NA.Note(note.path, both).fm != want:
        fail(2, "%s: the snooze would change other frontmatter; left alone" % shown_rel)
    try:
        note.save(both)
    except OSError as e:
        fail(2, "cannot write %s: %s" % (shown_rel, e))
    sys.stdout.write("snoozed %s until %s (ready %d)\n" % (shown_rel, until, args.ready))


def parked_or_refuse(NA, ES, shown_rel, note, verb):
    standing = ES.standing_of(NA.status_of(note))
    if standing != "parked":
        fail(2, "%s is not parked (standing: %s); only a parked project is %s" % (shown_rel, standing, verb))


def live_sub_projects(RT, vault, rel):
    """mark-project-done.js's umbrella guard: when the note is a folder note (`<dir>/<dir>.md` below Work/Projects),
    every other project-tagged note under that folder, outside Archive/, that is not done (`done: true` or "true", or
    status done), as vault-relative paths; [] for any other note."""
    NA = RT.NA
    folder = os.path.dirname(rel)
    if folder == NA.PROJECTS_DIR or os.path.basename(folder) != os.path.basename(rel)[:-3]:
        return []
    out = []
    for d, dirs, files in os.walk(os.path.join(vault.root, folder)):
        dirs[:] = sorted(x for x in dirs if x != "Archive")
        for f in sorted(files):
            other = os.path.relpath(os.path.join(d, f), vault.root)
            if not f.lower().endswith(".md") or other == rel:
                continue
            n = vault.note(other)
            if n.fm is None or "project" not in NA.tags_of(n):
                continue
            if RT.done_flag(n) or NA.status_of(n) == "done":
                continue
            out.append(other.replace(os.sep, "/"))
    return out


def status_write(NA, note, removed, sets):
    """One save's text: `removed` keys cut (`cleared`), then each (key, value) in `sets` set by next-action's one-key
    edit, re-parsed against the old frontmatter. Refused (exit 2) on any layout the edits would damage."""
    try:
        base = cleared(NA, note, removed)
        cur = NA.Note(note.path, base) if base is not None else note
        for key, value in sets:
            cur = NA.Note(note.path, cur.edited(key, value))
    except NA.Refused as e:
        fail(2, str(e))
    want = {k: v for k, v in note.fm.items() if k not in removed}
    want.update(sets)
    if cur.fm != want:
        fail(2, "%s: the write would change other frontmatter; left alone" % note.path)
    return cur.text


def unpark(RT, ES, args):
    NA = RT.NA
    _, rel, shown_rel, note = project_note(RT, args, "only a parked project is unparked")
    parked_or_refuse(NA, ES, shown_rel, note, "unparked")
    out = status_write(NA, note, SNOOZE_KEYS, [("status", "queued")])
    try:
        note.save(out)
    except OSError as e:
        fail(2, "cannot write %s: %s" % (shown_rel, e))
    sys.stdout.write("unparked %s (status: queued)\n" % shown_rel)


def kill(RT, ES, args):
    NA = RT.NA
    vault, rel, shown_rel, note = project_note(RT, args, "only a parked project is killed")
    parked_or_refuse(NA, ES, shown_rel, note, "killed")
    subs = live_sub_projects(RT, vault, rel)
    if subs:
        fail(2, "%s is an umbrella with %d live sub-project%s (%s); finish or move those first: archiving a done "
             "folder note moves its whole folder"
             % (shown_rel, len(subs), "" if len(subs) == 1 else "s", ", ".join(subs)))
    today = args.today.isoformat()
    out = status_write(NA, note, SNOOZE_KEYS + KILL_KEYS, [("done", True), ("completed", today)])
    try:
        note.save(out)
    except OSError as e:
        fail(2, "cannot write %s: %s" % (shown_rel, e))
    sys.stdout.write("killed %s (done: true, completed %s)\n" % (shown_rel, today))


# ---- picks ---------------------------------------------------------------------------------------------------------

def picks(paths):
    """The `picks` verb: one JSON line per note, its pick lines and what its own record leaves open of each. A note that
    cannot be read is one stderr line, and the exit 2 once the rest are printed."""
    code = 0
    for path in paths:
        try:
            with open(os.path.expanduser(path), encoding="utf-8") as fh:
                body = fh.read()
        except (OSError, UnicodeDecodeError) as e:
            sys.stderr.write("estate-rank: cannot read the note %s: %s\n" % (path, getattr(e, "strerror", None) or e))
            code = 2
            continue
        answers = his_answers(body)
        rows = [{**r, "open": open_nouns(r["nouns"], answers)} for r in pick_lines(body)]
        sys.stdout.buffer.write((json.dumps({"note": path, "picks": rows}, ensure_ascii=False) + "\n")
                                .encode("utf-8", "replace"))
    sys.stdout.flush()
    return code


# ---- main ----------------------------------------------------------------------------------------------------------

def parse(argv):
    p = Parser(prog="estate-rank", allow_abbrev=False,
               description="The estate pass's ranker and the snooze record's writer (readiness-grade.md).")
    sub = p.add_subparsers(dest="verb", parser_class=Parser)
    r = sub.add_parser("rank", allow_abbrev=False)
    r.add_argument("--scan", required=True)
    r.add_argument("--grades", action="append", required=True)
    r.add_argument("--superseding")
    r.add_argument("--today")
    r.add_argument("--vault")
    r.add_argument("--compact", action="store_true")
    s = sub.add_parser("snooze", allow_abbrev=False)
    s.add_argument("project")
    mode = s.add_mutually_exclusive_group(required=True)
    mode.add_argument("--ready")
    mode.add_argument("--clear", action="store_true")
    s.add_argument("--today")
    s.add_argument("--vault", default=VAULT_DEFAULT)
    u = sub.add_parser("unpark", allow_abbrev=False)
    u.add_argument("project")
    u.add_argument("--vault", default=VAULT_DEFAULT)
    u.set_defaults(today=None)
    k = sub.add_parser("kill", allow_abbrev=False)
    k.add_argument("project")
    k.add_argument("--today")
    k.add_argument("--vault", default=VAULT_DEFAULT)
    h = sub.add_parser("picks", allow_abbrev=False)
    h.add_argument("notes", nargs="+", metavar="note")
    h.set_defaults(today=None)
    args = p.parse_args(argv)
    if not args.verb:
        fail(2, "a verb is required: rank | snooze | unpark | kill | picks")
    if args.today is not None:
        args.today = parse_date(args.today, "--today")
    if args.verb == "snooze" and args.ready is not None:
        if not re.fullmatch(r"\d+", args.ready.strip()):
            fail(2, "--ready must be a count, an integer 0 or more: %r" % args.ready)
        args.ready = int(args.ready.strip())
    if args.verb in ("snooze", "unpark", "kill") and args.today is None:
        args.today = datetime.date.today()
    return args


def main(argv):
    args = parse(argv)
    if args.verb in WRITERS:
        RT, ES = load_siblings()
        WRITERS[args.verb](RT, ES, args)
        return 0
    if args.verb == "picks":
        return picks(args.notes)
    scan = read_scan(args.scan)
    grade_files = [(path, read_grades(path)) for path in args.grades]
    RT, ES = load_siblings()
    GI = load_gated()
    today = args.today or ES.as_date(scan.get("today")) or datetime.date.today()
    vault = args.vault or text(scan.get("vault")) or VAULT_DEFAULT
    vroot = os.path.expanduser(vault)
    if not os.path.isdir(vroot):
        fail(3, "no vault at %s" % vroot)
    out = Ranker(RT, ES, scan, today, vroot, grade_files, superseding=args.superseding, GI=GI).run()
    body = json.dumps(out, ensure_ascii=False, separators=(",", ":")) if args.compact else \
        json.dumps(out, ensure_ascii=False, indent=2)
    sys.stdout.buffer.write((body + "\n").encode("utf-8", "replace"))
    sys.stdout.flush()
    return 0


WRITERS = {"snooze": snooze, "unpark": unpark, "kill": kill}

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
