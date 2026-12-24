# thread-skill

## Tests

Verifier: `THREAD_SKIP_SLOW=1 THREAD_MAC_REACH=1 make test-fast`
Completion verifier: `make test`
Named re-run: `bash tests/run.sh --only {tests}`
Tests: one test file, hermetic: `bash tests/run.sh --only <test file>...`

`make test-fast` is the fast tier: the always-run checks, then only the test files the diff reaches. That reach is
declared in tests/fast-tier.map, and tests/lib/fast-tier.py's header holds its rules. A changed path the map cannot
place runs the full suite (ADR 0073 d1); an untracked one is left out with a note instead, since CI never sees it, and
`--paths` never leaves one out (the header's Changed paths). Every run, `make test` included, checks the map and names
what is missing:

- A new script under skills/*/scripts/ or hooks/ is already placed by `skills/**` or `hooks/**`; it needs only a
  test that names it (check d). It needs a map line only when it should be FULL or no test names it.
- A new tests/fixtures/<d>/ needs a `tests/fixtures/<d>/** <consumers>` line (check e).
- A new test that lists a directory joins the walkers' `** ALSO` line or an OWN-LISTINGS line (check f).
- A new test that names a hub (a `HUB` line's path) or a tests/lib helper that does joins that hub's HUB line
  (check i).
- A new `HUB` line needs a `<hub> SMOKE <test>...` line, the few suites the Mac's verify runs for it: exact paths from
  its HUB lists, none SLOW (check l, ADR 0088 d2).
- A new test that names `SKILL.md`, or sources a tests/lib helper that does, joins the tests/fast-tier.map line of each
  SKILL.md it reads, or `FOREIGN-ONLY SKILL.md` when it reads none (check k).
- A suite whose tests/ci-seconds.tsv macOS CI median reaches 180 s joins the Slow tier with a `SLOW` line, unless a
  `RETURNED <test> <date> <reason>` line returned it to the Fast tier (ADR 0084 Decided for you 2; the weekly
  Reflection files that task), and a SLOW suite measured under 150 s leaves it (check j); a script whose only tests
  are SLOW needs a non-SLOW test (check d).
  The `Verifier:` above sets `THREAD_SKIP_SLOW=1`, as GitHub's PR check does, so the Mac's verify (Integration and an
  agent's Checkpoint) leaves them out too unless the diff edits one; `make test`, the `Completion verifier:`, master's
  full suite and `make test-fast` without the flag still run them (ADR 0084 d3 and its Decided for you 1).

The `Verifier:` also sets `THREAD_MAC_REACH=1`, so the Mac's verify runs the Mac reach (ADR 0088): a hub's SMOKE list,
the walkers only when the diff adds or deletes a file, and only what the diff directly needs past a 240 predicted-second
budget. GitHub's PR check, master's full suite and `make test` keep the full reach. A walker reads the contents of the
files it lists, so on a content-only diff its check moves to the PR check, a CI round later (ADR 0088 d3's trade-off).

tests/fast-tier.map is itself FULL, so a diff that edits it runs the full suite at both Checkpoints and at
Integration: edit it only when a check names a missing line.

## Review rule: a reading holds only its window's rows

Some outputs here are read by no script: span.json's reported blocks, a score's sums, the claims a docstring
makes. A reading that sums over a span wider than its window is wrong in a way no test or gate catches. Review
round c6f5bb9/ba8597 #6 found one before it landed: freshReview kept a group whole once any round fell in the
window, so the default branch's entry folded in every round ever recorded and grew each week.

A reading's window is the [since, until] its docstring declares (CONTEXT.md's Window, a canary's arm to its
check, is another thing).

1. Every windowed or aggregated reading holds only rows inside its window, by the row unit its docstring
   declares: an instant by its parsed time (a /fresh-review round by its `reviewedAt`), a date-only row by
   `date_in()` (since's Melbourne date up to, not including, until's), a landed task by its merge. Some readers
   declare a wider unit on purpose, and are held to that unit:
   - a rollout's score (score.py, serial-score.py) reads the rollout's whole life, from its first slot-taken or
     first Leg to until, so its sums run wider than the reading's week; its Escapes are read up to now, and
     rounds per landed task count each landed task's rounds over its whole record; its `weights` reads each
     task's `scope:` from its note, and the Weight estimate (and the Weights' ranAt) from --settings, as
     attributes, now; its stuck lane (score.py's Binding) holds only time inside [since, until], and bounds a
     silence and a stop from the lines stamped at or before until, lines before since included and none after
     (ledger.py's own window reads lines after until too: two rules, each in its own docstring);
   - the Escapes sweep (reflect.py) folds landed tasks of any age; its friction rows are only the evidence
     dated in the window, and cannotShow names only the Escapes no week's friction lists (a chain's line names
     every one dated outside the window);
   - a grade episode (grades.py) counts in the window that holds its close, its acts from before since included,
     and grades' `all` holds every closed episode;
   - a Review trail (attention.py) is read whole, back to since - `TRAIL_DAYS`, once any of its rounds is in the
     window; a wait to start is a row per rollout that started in the window or is open at until; circling reads
     its own [until - `TOUCH_DAYS`, until];
   - the Monthly audit (ledger.py) reads its month;
   - the Time-lost ledger (ledger.py) bounds a stop span and an absent lead's silence from the whole record, lines
     after until included, and prices only their part inside [since, until]; it reads whether a merge hold is a --gated
     run's from the record's lines at or before the hold, as an attribute (p69-2), and each of its questions lists only
     its priced part inside [since, until], its asked an attribute that may fall before since and its answered read only
     up to until, null when the answer came later; a leaderless hand-over (p69-4) reads its T0 from the handed line,
     which may fall before since, and its E from the first later lead-entry by another session, which may fall after
     until, and prices only its part inside [since, until];
   - the master-runs reading (reflect.py's masterRuns) places each line by its `at`, never its ts; a green line's
     trailMinutes is computed at its write and reaches back to its streak's first push, before since;
   - the Slow tier return (reflect.py's slowTier) places each break by its `at` in [until - 28 days, until], wider than
     the week by design; it reads as attributes the map at the break's head, the diff since its last green, the
     checkout's selector as it is now and the checkout's current map, and counts a suite's streaks, never its rows;
   - the smoke escapes (reflect.py's smokeEscapes) place each check-red line by its ts in [since, until], deduped by
     sha; they read as attributes the green suite-ended line of that sha from any record at any time, its paired
     suite-started, and the checkout's map as it is now;
   - the size re-read (grades.py's sizes) places each timed landed episode by its end in one reading of [until - 56
     days, until], each in the newest reading that holds it, and reads as attributes the estimate now, the notes as
     they stand and the size's bug proposal lines, a filing's and a cite's alike (the newest closed one is its horizon);
   - the arms reading (arms.py) places each row by its own unit: a call by its segment's startTime, a review by its
     ts, a task's first verdict by its earliest round-1 line up to until, a landed task by its first merge, an Escape
     by the sweep's evidence date, a plan task by its first slot-taken, a rejection by its ts, and a fresh-review
     round (its freshReviewArms, p46-9) by its reviewedAt (read_review_rounds' at), never grouped by landing. It reads
     wider, as attributes and up to until: a landed task's Hands-off acts and its tokens over its whole life, a task's
     arm and exclusion from its stamp and every role-call line of it, a plan task's side and model, the plans'
     `toDate`, and the earlier `review-arms` lines;
   - Cleared for you (unfinished-rollout.py's `cleared`, p71-4) holds only closing lines whose `ts` is in [since, until],
     never a `began`; `stops` reads the whole ledger as attributes (each stop's `last`, `owed[]`, `unrecorded[]`, an
     `owed[]` or `unbuilt[]` row's `tried` and an `unbuilt[]` row's `named`, p72-10, and a handed-back row's `seen` and
     `waitingSince`, p72-1), and also a handed-back row's `## Stops pass` entries and its
     chain's Leg log whole, and a set-aside's `## Stops pass` entries whole for its `rerouted` (p72-4: the newest
     `rerouted` entry, of any age or key), and `needs-you`, `stops` and `felt-check --list` a Felt check's whole for its
     `agentTask` (p72-9: the newest `tasked`, `his` or `overturned` entry of its key, unless the check was re-opened
     since), as attributes; score.py's `human_act` reads the ledger whole for the `answered` and the
     `handed-back` lines that name a Run-record `answer-recorded` or `handed-back` line;
   - the live gap (reconcile-rollout.py's `live-gap`, ADR 0089 d9) holds only its push runs to the rollout's time, from its
     earliest linked `started:` to now, each workflow by its newest run; an open landing PR is listed whatever its age.
   A reader that reads wider says so in its docstring, the one copy of its rule, and is named here.
2. A test pins it: for each windowed reader, plant one row outside the window and assert it is absent, or adds
   nothing to a sum, as tests/reflect-weekly.test.mjs's "freshReview holds only rounds reviewed in the window"
   does.
3. Hold a diff to this rule when it touches a reader whose docstring declares a row-level window, and it widens
   that window, groups rows before it windows them, or keeps a group whole once one row is in the window. A
   reader on the list above is held to its own declared unit instead. span's `window: ` flags are the read-time
   check (reflect.py's header, "The window check"): one in a weekly reading is a bug.
