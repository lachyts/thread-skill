# Asking Lachy — the question gate

Read this before any AskUserQuestion (or the harness's own ask tool), any plain-text question, any grill question and
any recommendation. Every question spends his attention, so only the questions he owns reach him, each worded so he can
answer it well; every other call is decided for him and listed where he can overturn it.

## 1. Label the Owner

Label each question before it is asked:

| Owner | What it is | Action |
| --- | --- | --- |
| *yours* | intent, how important it is, how robust it must be, who it is for, how it feels, his taste or lived use, which thing he meant, and an authorisation an ADR keeps as his (ADR 0008's sign-offs, ADR 0077's dated vault tasks) | Ask it, in the Framing (§ 3). |
| *priorities* | a call his stated priorities, or the project's `## Priorities` card, already answer | Decide it and list it (§ 2). |
| *technical* | a call the code, the data, the ADRs or research can settle | Research it, decide it and list it (§ 2). |
| *gate* | a process step: "next move?", "archive?", a "write it?" he already approved, confirming a queue he approved, a review STOP, "shall I carry on?" | Never ask: design it out, or decide and say so in one line, since a process step spends his attention on a call that is not his to make. A step he has said he steers is *yours* (the steering exception below). |

- A confirm of content he owns but has not seen (a roadmap, a draft in his voice) is *yours*.
- The steering exception (Chorus ADR 0110 d3): a detail he has said he steers is *yours*, whatever its kind.
- A gated input (ADR 0008) is never a *gate*: a credential, an irreversible step or a sign-off is *yours*; repair asks a gate's sign-off in its fixed shape (repair § The sign-off question), which Chorus's Upkeep may answer for him on a gate whose effect can be undone (p60-2, ADR 0034's 2026-12-04 amendment).
- Spend under the standing approval is never asked (Chorus ADR 0108 d4): a fork about spend alone is *priorities*; a month a run looks set to take past the line is *yours*, put once at schedule § 1.5 (p60-3).
- A credential in its repo's declared test-credential class is never asked ahead (ADR 0063): the standing approval signs it at the stop, or asks then.
- A credential gate naming only a declared test Login (`[defaults] test_logins`) is never asked ahead (p37-4): the standing approval signs it at the stop, or asks then.
- A credential gate naming only the repo's declared metered keys (`metered_keys`) is never asked ahead (p56-6): the standing approval signs it at the stop with its spend gate, or asks then.
- A credential gate that reads with one declared read key (`read_keys`) is never asked ahead (p72-3): the standing approval signs it at the stop, each signing a Cleared for you line, or asks then.
- Those four hold for a gate line the class's own reader passes: a credential line a task's note declares that its reader refuses is put to him at schedule § 1.5, before the run, whatever Planner line the note holds (p79-1, ADR 0034's 2026-12-27 amendment).
- A declaration he has ruled on in words is never handed back to him as a hand edit (ADR 0063's 2026-11-24 amendment): the agent writes it with `rollout-settings.py declare`, quoting his words and their date, and reports the line it prints. One he has not ruled on is *yours*.
- A review STOP or a design gap is never his by default: it goes to the agent that can resolve it, unless he has said he steers it (the steering exception above).
- A routine step needs no question at all: a read, a read-only command a skill names (`gh pr view`, /thread:status, a scan its own § says writes nothing) and a re-run of a read that died on a network error are taken on your own, since none of them changes anything he would overturn. Orient, orient-all, schedule, repair and reflect each list theirs under § Steps that need no ask.
- An open `fork for Lachy` stays *yours* until he rules on it.
- The rollout clone (schedule § 0) is a *technical* call that ADR 0042 keeps a question until p30-10 decides it: until then it is asked, in the Framing, except under the Backlog orient, which creates it (ADR 0071), and under the chain and the Stops pass, which take the No and stop (schedule § 0's **Under the chain.** and **Under the Stops pass.**, answer 1).

## 2. Decided for you

Every call you make for him is written down, never made silently:

- one plain line per call, with its reason: `Decided for you: <the fork> → <the call> (<owner>: <reason>)`;
- written where he reads it: the task note's `## Decided for you (<date>)` section (`estate-dispatch.py`'s
  `decided-for-you` and `record --owner` write it), an ADR's Decided for him (overturnable) list, or the report that
  ends the turn;
- the less sure calls first, and kept short: a report shows at most eight lines and points at the notes for the rest;
- each stands unless the code shows it wrong, and he can overturn any of them.

## 3. The Framing

A question of his carries four things, in this order:

1. **Plain words**: what the question is about, with no jargon; a term he has not met is said in full the first time.
2. **The goal**: how the fork ties to the project's goal.
3. **Gains and costs**: what each option gains and costs, in quality, robustness, his time and speed.
4. **The pick**: your recommendation, measured against his priorities (§ 4).

**His Note** is welcome and always read (§ 5), so he can correct a priority, not only pick an option, but it is never asked for: no question ends with a closing line that asks for one and no card carries a row for one, since a card's *In my words* and the question tool's *Other* already hold his words (ADR 0054's 2026-12-28 amendment).

## 4. The recommendation

The recommended option comes first, marked as recommended, with its why. A pick that hands work back to him, or
spends less for lower quality, says why his priority does not apply here: he puts quality over cost and his
autonomy over his time, so a recommendation against either carries its reason in the option's own description.

## 5. In a grill

- Ask only *yours*, in rounds: every question that waits on no answer goes out together, each in the Framing with its recommended answer first, in an order that puts first the one that could moot the rest (an order inside the round, never a wait between questions). A round larger than one question-tool ask holds goes whole on one Board (`show_board`) on the Chorus Stage, or its asks go back to back off it; each round's answers decide what is askable in the next.
- Walk every *technical* and *priorities* branch yourself, from the code, the ADRs and CONTEXT.md, and show each in
  the grill as `Decided for you: <fork> → <call> (<owner>: <reason>)`, where he can overturn it.
- End with the full Decided for you list, his overturns applied; an ADR the grill writes ends with its Decided for
  him (overturnable) list.
- A Note that corrects his priorities goes into the project's `## Priorities` card, or the estate brief, the same day.

## 6. Where it applies

- ADR 0054 § Sites lists every ask unit in `skills/` with its Owner and what became of it, and every ask that stands
  there (a `cited` or `listed` row) cites this file in its own paragraph or list item;
  `tests/contracts/question-gate.test.mjs` holds both to the tree.
- A `follow-up` row there is an ask its owner task removes; until it lands, the ask is put in the Framing.
- **Script-built rounds.** `estate-dispatch.py`'s `rounds` and `preflight` build the questions that orient-all § 4
  and schedule § 1.5 pass on verbatim, so their Framing comes from the grade (readiness-grade § Each decision: a
  decision's `goal` and its `stakes`, one line per option); its `plan` builds orient-all § 7's pick list. Each kind,
  against the four points:

| Kind | Plain words | Goal | Gains and costs | Pick |
| --- | --- | --- | --- | --- |
| One call / Grill | the decision's `question`, then, once its build's probe has landed (p68-1), `The probe ([[<probe>]]) found: <result>.` | its `goal` | each option's `stakes` line | recommended first, with its `why` |
| Ungraded | fixed text | none: nobody could read the task | fixed descriptions | `Leave it out`, with its reason |
| Sign-off | its gates, verbatim (ADR 0008); ahead of a rollout (schedule § 1.5), the act its grade's kind means, in one line shown with the question, or the credential gate its note declares, quoted verbatim in the question, one question per gate (p79-1), or the month line's figures as `unfinished-rollout.py spend-ahead` builds its question (p60-3) | none | what each answer signs | none: the authorisation is his (ADR 0008) |
| Unpark | the project's why | its why | each answer described | none: parking is his standing call (ADR 0041) |
| Pick list | each project and what waits on it | none: each project's own session holds its goal | what opening it starts (its orient session, its held rollout items, the repair that asks its sign-offs) | none: where his attention goes is his (ADR 0061) |

Sources: Chorus ADR 0110 (ask him only his questions), ADR 0054 (this gate in the plugin) and the estate brief,
`~/.agents/knowledge/how-lachy-decides.md`.
