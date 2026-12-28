#!/usr/bin/env python3
"""The estate pass's deterministic half after the ranker (ADR 0041; CONTEXT.md **Decision round**, **Dispatch plan**).

Scripts scan, the model decides: estate-scan.py lists the estate, the grading agents grade it, estate-rank.py ranks
it, and this script does the rest that needs no judgement. It cuts the decision round to Lachy's budget and builds
its AskUserQuestion payloads (`rounds`), works out which runs go once the answers are in (`plan`), which sessions
start and with what (`sessions`), and writes each answer into its task note (`record`); `slices` cuts the scan into
the grading agents' inputs, and `log` keeps the pass's grades in the Grade log. `preflight` is schedule's Pre-flight
split (ADR 0047): which candidates queue, which leave with their Dependent closure, and the decision round for one
rollout's tasks. `decided-for-you` writes the calls a grade ruled for Lachy, never asked (ADR 0054), into the tasks a
schedule run queues. `rank-stamp` stamps the pass's estate rank on each rollout note it dispatches and re-stamps the
live ones (ADR 0067 d9; CONTEXT.md **Estate rank**). `drop` writes the Drop grade's reversible archive move (ADR 0077
d4): orient-all § 2 step 8 runs `drop --rank`, and orient-all § 4 and schedule § 1.5 run `drop --task` on his Drop it.
`place` takes `filed_by: lachy` off a task he filed, once he has agreed to its place (p83-1; Chorus ADR 0129, rulings 27
to 30): orient's reshuffle R5.2, orient-all §§ 4 and 5, and schedule §§ 1 and 1.5 run it, and nothing else removes it.
Two callers: skills/orient-all/SKILL.md (§ 6's sign-in pass runs
`preflight`, read-only, per serial entry; § 7 runs `rank-stamp` before its first `sessions`), and
skills/schedule/SKILL.md § 1.5 (and its serial
path's S3.5), which runs `slices`, `log`, `preflight --ask-gates` (with `--repo` on the parallel path), `record`
(`record --by schedule`) and `decided-for-you --by schedule --write`, and under orient-all only `preflight` and `decided-for-you --by orient-all
--write`; orient's
reshuffle R5.2 runs `record --owner --by orient` and `place --by orient`. This docstring is the only copy of the output schemas. python >= 3.9 with PyYAML (`log` and `preflight`
need none). Called as:

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py slices --scan FILE --dir DIR
        [--tasks SLUG[,SLUG]]... [--superseding PRIOR] [--cap N]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py rounds --rank FILE --scan FILE --budget N
        [--top K] [--vault PATH]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py plan --rank FILE --scan FILE
        [--decided SLUG]... [--unparked NOTE]... [--signed SLUG]... [--status SLUG=N]...
        [--rounds FILE --assume-answered] [--vault PATH]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py sessions --plan FILE [--wrote PATH]...
        [--status SLUG=N]... [--open NAME|NOTE|LABEL]... [--typed TEXT]... [--launch-folders PATH] [--vault PATH]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py record --task SLUG|PATH --question Q
        --answer A (--recommended R [--fork F] | --owner priorities|technical [--why W]) [--by orient-all|schedule]
        [--superseding PRIOR] [--today YYYY-MM-DD] [--vault PATH]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py decided-for-you --rank FILE
        --tasks SLUG[,SLUG]... [--by orient-all|schedule] [--superseding PRIOR] [--write] [--today YYYY-MM-DD]
        [--vault PATH]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py log --rank FILE --scan FILE [--model ID]
        [--effort E] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py preflight --rank FILE --scan FILE
        --tasks SLUG[,SLUG]... [--kept SLUG]... [--decided SLUG]... [--dep A=B]... [--ask-gates] [--repo DIR]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py rank-stamp --rank FILE --plan FILE
        [--wrote NOTE]... [--at ISO] [--vault PATH] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py drop (--rank FILE | --task SLUG|PATH --why W)
        [--by orient-all|schedule] [--superseding PRIOR] [--today YYYY-MM-DD] [--vault PATH] [--dry-run]
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/estate-dispatch.py place --task SLUG|PATH
        --by orient|orient-all|schedule [--vault PATH]

Defaults: rounds, plan and sessions take the vault from the scan's (or the plan's) `vault`; record takes
~/repos/obsidian and the local date, place ~/repos/obsidian, decided-for-you ~/repos/obsidian and the rank's `today`, rank-stamp the plan's
`vault`, drop --vault, else the rank's `scan.vault`, else ~/repos/obsidian, and the local date. sessions takes
resolve-target's launch-folders file (RT.LAUNCH_FOLDERS_DEFAULT, ~/repos/workspaces/_shared/state/launch-folders.json)
unless --launch-folders names one; a missing or unreadable one fails only an orient item's launch rung, with its
reason (below). Only `slices` (its own
files under --dir), `record` (one task note), `decided-for-you --write` (the task notes it names), `log` (grades.jsonl,
through run_record), `rank-stamp` (the rollout notes it stamps; never with --dry-run), `drop` (the task notes it
drops; never with --dry-run) and `place` (one task note) write; rounds, plan, sessions, preflight and decided-for-you without --write write nothing and are
byte-deterministic for the same inputs (preflight's inputs include `~/.config/thread/rollouts.toml` when a note declares
a credential one of its classes could record). No subprocess (but `preflight --repo`'s one local `git remote get-url
origin`, through rollout-settings.py), no network, no bytecode (sys.dont_write_bytecode is set before
any sibling loads). Exit 0 when done; 1 when `log` cannot write a line (run_record's warning above it; orient-all § 8
and schedule step 8 report it as a caveat), `rank-stamp` stops at a note it cannot write (orient-all § 7 re-runs it
once; § 8 reports a second as a caveat), or `drop --rank` refuses a task (orient-all § 8's caveat); 2 on a usage error
or a refusal (one `estate-dispatch:` stderr line,
nothing written): an unknown verb or flag, a scan, rank or plan that is not JSON or whose `schema` is not 1, a
--needs-you file that is not unfinished-rollout.py needs-you's JSON (an object with an `items` list), a negative budget, a bad --status or --wrote, an --open naming no pick entry, an existing slice file, rank-stamp's bad
--at or an --at earlier than a live stamp, every record
refusal, every `drop --task` and `place` refusal, an empty decided-for-you --tasks, a grade line whose field
run_record refuses (a task whose name has no key is skipped, never refused), and preflight's own refusals (an empty
--tasks; a --kept, --decided or --dep slug outside --tasks; a --dep not given as A=B; a --hands-on with no `=`, an empty
step, a step holding `|` or `;`, a slug outside --tasks, or a --kept slug; a --repo that is no directory); 3 when the
vault, PyYAML or a sibling script is missing.

Big projects (ADR 0061; CONTEXT.md **Big project**). estate-scan.py's project rows carry ownSession {own, by, repo,
invalid?}. A project is big when its row's own is true; a task is homed big through own_of (the first scan row of its
home's name, as the ranker maps a home; a row with none reads small), a rollout through rollout_home (its first
`projects[]` link, resolved as a link by NA.Vault.resolve_project, to its scan row by note, else by name). A big
project keeps its own session: rounds asks none of its One calls, Grills, sign-offs or Unpark offer, plan schedules
none of its runs, and sessions starts none of its live rollouts' items, unless Lachy ticks it on orient-all § 7's pick
list (plan's pick[] and pickAsk, sessions' --open and --typed); ticked, a live rollout of its own whose pending
sign-offs a repair can ask (sign_off_repair) gets that repair even where status gives no item (own_item), and its
orient leaves that rollout's stops to the repair (the orient lines, below). Its tasks
are still graded and logged, for the pick list's counts and the Grade log, and preflight, record, decided-for-you and
log are unchanged, so schedule's Pre-flight inside a big project's own session asks its decisions there.

What it reuses. Loaded by path inside main(), so importing this file runs nothing (the contract tests read its
constants that way): estate-rank.py (ER: Ranker's index, the gradeable rule; slug_key; DECISION_MINUTES and
REVIEW_MINUTES), and through ER.load_siblings resolve-target.py's next-action.py (NA: Vault, Note, status_of,
OPEN_STATUSES, links_in, tags_of) and estate-scan.py (ES: first_link, link_live and in_flight, vault-grammar.md
§ In flight stated once, and still_to_start, its one exception); `preflight` loads ER alone, for slug_key, and
gated_inputs.py (GI: open_credentials, declared_classes, gate_line and body_of, and with `--ask-gates` sweep and
gate_kind; stdlib only, so `preflight` still needs no PyYAML);
reconcile-rollout.py (RR: Note, GATE_PENDING_SECTION, GATE_BOUNCE_SECTION,
PROJECT_ROOT_RE, _shape and _start_unattended, the start stamp's reader; _dep_status and _fold_unit, the dependency
rule a rollout row waits on); and, for `sessions` and `rank-stamp` only, leg.py (LEG:
split_cells, LAUNCH_RE, LINK_RE and QUEUE, the serial Queue's row grammar, and launch_line, a Leg's launch line;
order_key and parse_log, the rank's order, for rank-stamp) and serial-chains.py (SC: read_chain_copies and copy_folder,
a Chain copy's folder, ADR 0067 d2; read_estate_rank, the stamp's one parser, for rank-stamp; load_launch_folders and
resolve_launch, an orient item's launch rung); for `sessions` only when it builds an orient item, thread-placement.py
(TP: qualifying, first_qualifying, strictly_below and PROJECTS_PRUNE; never its Estate, whose Git() runs git) and RT's
Index, Home and real; and, for `log` only,
run_record.py (RRec:
check, emit, events_dir, normalise_slug, title_key, GRADE_LOG and RESERVED: the Grade log's one writer is run_record
itself).

slices --scan F --dir D [--tasks SLUG[,SLUG]]... [--superseding PRIOR] [--cap N]: one file per home project with
gradeable tasks
(ER's rule: statusClass active, not in flight, a live first project), `D/<NN>-<kebab name>.json`, NN from 01 in the
scan's project order, holding {project (the scan row), tasks[] (its gradeable scan task rows), repos[] (the scan repo
rows whose declared paths meet the project's `repos:`), today}. It creates D; any target file that already exists is
exit 2 with nothing written. Prints {homes[] {project, note, file, tasks}, gradeable, skipped}. --tasks (schedule
§ 1.5's graded set) keeps only the named tasks that are gradeable, matched by ER.slug_key, so a home with none gets
no file, and adds notGradeable[] {slug, why, note?}, in the order named: each named task that is not gradeable, why the
Ranker's skip reason (`unhomed`, `in flight`, `hold`), the scan's own why for a task note it could not read (its
unreadTasks[], which the Ranker folds in: `frontmatter does not parse (line N, <key>)`, say), or `not in the scan` for
a slug that names no note; note is the task's vault path whenever the scan row or the unread row has one.
--superseding passes the prior to the Ranker, so a carried task still queued is gradeable (ER's Gradeable exception).
gradeable and skipped count the whole scan either way, skipped each unread task too (the Ranker's `unreadable`). With
neither flag (orient-all § 2) the output carries no notGradeable[], and its skipped now includes each unread task.
  The agent cap (p50-2): every output also carries cap, the session's agent cap (--cap, a positive whole number, else
  AGENT_CAP_ENV when it holds one, else AGENT_CAP_DEFAULT; a bad --cap is exit 2), and agents[] {files[], tasks}, the
  slice files grouped for the grading agents by fit_agents: at most the room the status agents leave, which is the cap
  less one per scan rollout but never less than half the cap (the status agents take at most cap // 2 of the first
  message, so a busy estate still grades on cap - cap // 2 agents; with --tasks, which starts none, the whole cap), at
  least one agent while any slice is cut, the largest slices first, each to the group with the fewest tasks, so a big
  slice keeps its agent and the small ones are batched; every file in exactly one entry, in slice order, tasks the
  entry's task count. Without --tasks it adds status {start, later}: how many of the status agents fit beside the
  grading ones in the first message (the cap less agents[], at most the scan's rollouts), and how many wait for an
  earlier agent to return.

rounds --rank R --scan S --budget N [--top K=15] [--needs-you F] [--vault V]: the decision round, cut to N minutes.
  --needs-you F (p71-5, ADR 0090 § p71-5 d5; rounds and plan alike): F is unfinished-rollout.py needs-you's JSON, and
  each scan rollout's pending sign-offs are its gate items (source `gate`, his and the system's, by slug_key of their
  rollout; read_needs_you), [] when it names none: apply_needs_you writes them to the rollout's summary
  `pendingSignOffs` (a dict summary) and to scan["signOffList"], which pending_slugs reads first. A rollout a WARN says
  needs-you could not read (NEEDS_YOU_UNREAD: `<slug>: [a note under the tasks dir ]cannot be read`) keeps the scan's.
  It is the same list orient § 3.7 reads, which puts only his.
  Sign-offs: each scan rollout's pending sign-offs (pending_slugs: --needs-you's list, else its summary's
  `pendingSignOffs`, else with a null summary the scan's open tasks at status RR.GATE_PENDING_STATUS whose `rollout:`
  names it), as {slug, rollout, note, gateText, gates[], bounced, bounce, ask,
  why}: gateText is RR.Note(task).section_text(RR.GATE_PENDING_SECTION), raw; gates[] its non-empty lines, a leading
  bullet mark stripped (the lines `reconcile-rollout.py approve-gates` signs, sub-bullets included); bounced is
  has_heading(RR.GATE_BOUNCE_SECTION) and bounce that section's text. ask is true unless why is `status unread` (a
  null summary), `paused` (a stamped pause other than pausedFor sign-off), `draining` (pause_requested) or `needs you`
  (its setAside entry carries needsHuman): repair § 1 runs approve-gates under no other pause. After the unread, paused
  and draining checks, and in place of `needs you` (repair asks a Needs-you question too), `own session` when the
  rollout's home (rollout_home) is big: it waits on that project's own session, where opening the project starts the
  repair that asks it (sessions, own_item), and is charged nothing. Every asked sign-off is asked whatever the budget,
  and charged first at REVIEW_MINUTES.signOff each.
  The cut, in order, after the sign-offs: the rank's One calls (decisions[] round one-call, in order) at
  DECISION_MINUTES['One call'] per decision; the offered Unpark rows at the One-call minute each; the Grills at their
  rank `minutes`. The first item that does not fit the minutes left stops the cut: it and everything after it go to
  later[]. A big project's One calls and Grills are never staged, and a big parked project's Unpark row is never
  offered (it sits last on plan's pick list). A small decision task that waits on a big project's task (a rank hold
  whose dependency is homed big, or a dependsOn link matched by ER.slug_key to an open scan task, not in flight, homed
  big) goes to skipped[] with ownSession {project, slug}, the first such, charged nothing. A decision task whose holds
  this pass can never clear (a `blockedBy` why other than One call, Grill and held, followed through `held`
  dependencies with a memo and a cycle guard; a hold on a big project's task never clears) goes to skipped[], charged
  nothing; one bound to an open probe (probe_bound: a `probe` hold, or a `held` one whose dependency is bound, p68-1)
  carries `probe`, the probe's slug, since the first pass after it lands asks it.
  Payloads: up to QUESTIONS_MAX questions per AskUserQuestion call, sign-offs first, then One calls, then Unpark offers;
  each {question, header (HEADERS, at most 12 chars), multiSelect: false, options[] {label, description}}. Every
  question opens with `[[slug]]` or `[[project]]`, so every text is unique. A label is at most LABEL_MAX chars, "
  (Recommended)" counted: a longer option is asked as `<k>. <leading words>…` (k its 1-based place, so labels stay
  distinct), its description opening with the full text. A One call's options are the decision's, the recommendation
  first and marked " (Recommended)", described by framing(): with the decision's `stakes` (one line per option, ADR
  0054 d8), each option's stakes line, the recommended one's ending " Recommended: <why>"; without, the grader's why
  on the recommendation and the bare label on the rest. A One call's text is `[[slug]] <question>`, then FILED_SAID
  (`You filed this task yourself on <date>.`; FILED_SAID_UNDATED with no date) when its decision carries `filed`, a task
  he filed (p83-1), then PROBE_FOUND
  (`The probe ([[<probe>]]) found: <result>.`) when its decision carries a landed probe's `probe` and `probeResult`
  (p68-1), then its `goal` when it has one; a sign-off's are `Sign off` (its description lists exactly the gates[] it
  signs) and `Not now`; an Unpark offer's are unpark, snooze and kill (the kill names the project's open tasks). No
  question ends by asking for his Note (ADR 0054's 2026-12-28 amendment); sign-offs and Unpark offers carry no
  recommendation (the authorisation is his, ADR 0008; parking is his standing call, ADR 0041).
  Output: {schema, today, budget, top[] {rank, slug, home, grade, shape, size, leverage, dueSoon, deadline, review,
  blockedBy} (small homes' ranked tasks only), live[] {slug, note, project (its home's name, or null), ownSession (its
  home is big), shape, progress, paused, pausedFor, pauseRequested, awaitingSignOff, live, pendingSignOffs[], error},
  signOffs[], oneCalls[] {slug, home, minutes, decision, blockedBy}, unpark[] (the rank's rows, offered and in budget),
  grill[] {slug, home, minutes, decisions[], blockedBy}, later[] {kind, slug|project, minutes}, skipped[] {kind, slug,
  blockedBy, ownSession? {project, slug}, probe?}, asks[][] (AskUserQuestion's `questions`, one array per call), index[]
  {question, kind (sign-off | one-call | unpark), slug|project, note, labels[], texts[] (each label's full text),
  recommended (texts[0] for a One call, else null), fork?, bounced?, drop? (true on a One call the ranker doubted out
  of Drop: its `Drop this task?`, ADR 0077; its oneCalls[] entry carries the same)}, minutes {signOffs, oneCalls, unpark, grill, used,
  budget}, ownSession[] {project, note, by, repo, ready (graded Ready, unheld), oneCalls, grills, decisions (his, over
  its One calls and Grills, a probe-bound one left out), orient, signOffs (pending on its live rollouts), unpark (an offered Unpark row held back)}
  (one per big project with any of them, in scan order: what waits on its own session), warnings[] (one line per
  project whose `orient:` key is neither own nor sweep, naming what its design record made it), waitsOn[] {rollout,
  task, dependency, project} (each live rollout's scan `waitsOn[]`, in scan order: ADR 0078 d7, listed at orient-all
  § 3 and § 8)}.

plan --rank R --scan S [--decided SLUG]... [--unparked NOTE]... [--signed SLUG]... [--status SLUG=N]...
  [--rounds F --assume-answered] [--needs-you F]: what the pass schedules and starts once the answers are in.
  --needs-you is rounds'. --status is sessions'
  (each status agent's action number, SLUG a scan rollout, N 1 to 13, else exit 2), read only for the pick list's
  held items.
  Decided: a task graded Ready, or named by --decided; with --assume-answered, also every oneCalls[] and grill[] slug
  in F (the dry run's reading: every in-budget decision answered). A doubt answered Drop it is dropped, whatever
  --decided says (ADR 0077): each rank row whose raised[] holds why `doubt` has its note (the vault joined to its
  `note`) read through ER.drop_answer, and a recorded Drop it dated the rank's `today` (this pass's answer; an older one
  is a past pass's, which a doubt he never reached this pass does not repeat) takes it out of decided; it is never a
  member, undecided or held, and is listed once in dropped[]. A note that cannot be read leaves the row as it is. An
  answer that defers is no decision either (p63-3, Plan.waits_of): a decided task (a big project's aside) whose latest
  recorded answer to one of its rank decisions opens with a DEFER_RE word (`wait`, `hold`, `keep (it) waiting`, `not
  yet`, `not now`, `later`, `defer`, `after`), an offered option or his own words alike, is taken out of decided,
  whatever --decided says, so it is in no run and holds its dependants as an undecided task does; it is never listed
  undecided, and is listed once in waits[] with WAIT_WHY. A member is scheduled when it is decided and every
  hold on it clears: a One call or Grill hold when the dependency is decided and clear, a `held` hold when the
  dependency is clear, a `parked` hold when the dependency's home is in --unparked (by name or note) and it is clear;
  no other hold ever clears (memo and cycle guard), nor any hold whose dependency is homed big.
  The dependencies. reconcile-rollout's _dep_status holds a rollout row until each dependency lands, so a member is
  scheduled only with every dependency it needs scheduled too. A rank dependsOn[] link is matched as the ranker
  matches it (ER.slug_key) to an open scan task, else read through RR._dep_status and RR._fold_unit over the vault's
  task notes (a lazy copy of RR._scan's index): one landed, or open and in flight (a live rollout lands it), is
  satisfied; an open one not in flight (a merged tombstone's unit too) is needed, unless this pass dropped it (above),
  which holds the member as `dependency dropped`; one that left the scan without landing (status dropped, an `archived`
  tag, the Archive folder) holds the member as `dependency dropped` too, and a link to no task note as `dependency not
  found`, since nothing ever lands them. A rank hold on a dropped task is written in held[] as `dependency dropped`.
  A big project's run waits first of all, why {kind: own session}: its members are every slug of the run in rank
  order, none of them held or undecided here, and it never takes a root, so the pre-hold below holds a small member
  that needs one of its tasks (worded `dependency not scheduled`). --decided, --unparked or --signed naming a big task
  or project changes nothing of it.
  A run is scheduled when it has members left; it is parallel with a root, or serial; its repo row has no blocker
  (`unchecked` passes: schedule § 0 is the gate); it is not parked, unless unparked here (then only its Ready, unheld
  members go); and no better-ranked parallel run of its projectSlug is on its root (keyed on rolloutRoot when set, else
  root). That is the root contest: a clone holds one project's unfinished rollout, and two names of one projectSlug
  name one clone (ADR 0064 d1), so a run whose projectSlug a better-ranked run on the root has waits `same root`. A
  parallel run that meets only other projects' better-ranked runs there is scheduled after them (p39-10), its after[]
  naming them: the scan read the clone free for each, but once the earlier forks' notes are written its schedule fork's
  § 0 `clone` reads them and picks this project's own clone, or stops before writing when every clone is held. Before
  that root contest, the pre-hold: a member whose needed dependency can never go this pass, whatever the contest
  decides (undecided or held, session-lane or in no run, a member of a run that waits parked, blocker, repo unknown
  or no repo declared, or itself pre-held: transitively, to a fixpoint), is held, so the contest never hands a root to
  a run that would only lose its members afterwards. What the pre-hold cannot foresee is a dependency in a run that
  loses the contest: after it, each scheduled member with a needed dependency no entry holds is held, and the runs are
  chosen again, since a run can lose every member and free its root. Those holds only grow, so the plan is stable and
  never flips back; a member held so whose dependencies a later round did schedule stays held this pass, and goes
  next pass. Every other run waits, with why {kind: parked | nothing decided | repo unknown | no repo declared |
  blocker | same root | dependency not scheduled | dependency scheduled late, detail}; the last two are a run whose
  every member the dependencies took, worded from the final schedule: `dependency not scheduled` naming only the
  dependencies no entry holds, else `dependency scheduled late` naming the ones a later round scheduled; the why kinds
  also include `own session` (above).
  Schedule entries: {run, project, note, projectSlug, batchKeys[], shape, root, rolloutRoot (as the scan read it: an
  entry with after[] takes the clone its fork's § 0 picks), origin (the scan repo row's `github` at the root,
  lower-cased, or null), after[] (the runs, in rank order, it was scheduled after on its root; [] for most), members[],
  args ("--tasks a,b,c", never --regenerate), batch, review {pr, signOff, eyeCheck, minutes}}. projectSlug is the name
  NFKD-folded to ASCII and lower-cased, apostrophes (' and ’) deleted, every other run outside [a-z0-9] made a `-`, the
  ends trimmed ("Lachy's Tools" -> lachys-tools). batchKeys are the name's alphanumerics-only lower-case forms, taken
  NFKD-folded to ASCII and with non-ASCII dropped ("Café" -> cafe, caf): two entries whose keys meet may name the same
  note, and schedule step 6's naming (glob, then write) is not atomic, so they never share a batch; nor do two parallel
  entries on one origin (ADR 0064: two projects' runs on one repo each read schedule § 0's `clone` before the other's
  note lands, so side by side both could pick the same clone). Parallel entries, in rank order, each take the lowest
  batch from 1 holding no entry whose keys meet theirs and none on their origin, and after the batch of every run in
  its after[] (whatever the origin: a repo with no `github` has none); serial entries each take a batch of their own
  after the last parallel one, in rank order. Listed by batch, then rank. The root contest is keyed on each run's
  rolloutRoot (its home project's own clone, estate-rank.py), so two projects' runs on one repo in their own clones
  are both scheduled with no after[].
  rollouts[]: one per scan rollout, {slug, note, project (its home's name, rollout_home, or null), projectNote (its
  home's note, or null), ownSession (its home is big), shape, projectRoot, pausedFor, pendingSignOffs[] (its summary's,
  --needs-you's list once applied), roundAsks[] (the pending sign-offs § 4's round asks, those rounds' signOffs[] marks
  `ask`: Rounds.sign_offs over the same rank and scan), owners? (the `owner:` tags of its open
  tasks), holds[], canExecute, canRepair, reinstate}. holds, in this order: superseded (supersededBy), lineage
  (another live rollout's supersedes names it), version (protocol_version not 5), incomplete, serial (status § 5
  reads a chain by its own S rules, which STATUS_ACTIONS never maps), paused, draining (pause_requested), catching up
  (pausedFor catch-up under either stamp, p54-14: an Engine catch-up, the live lead's own move, in place of paused or
  draining, so no reinstate item starts), handing over (pausedFor hand-over under either stamp, p55-5: a Lead
  hand-over, the engine's own, a fresh lead resumes it, in place of paused or draining, so no reinstate item starts),
  live queue
  (running + integrating > 0), start stamp (RR._start_unattended: the Stage starts it), status unread (a null
  summary). reinstate: awaitingSignOff with every pending sign-off in --signed. canExecute: no hold, or reinstate
  with paused the only hold. canRepair: none of superseded, lineage, version, serial and status unread.
  The pick list (orient-all § 7, ADR 0061): pick[] holds every big project with anything waiting on its own session,
  counted as rounds' ownSession[] counts it (ready, decisions, orient, signOffs) plus heldItems (each live rollout of
  its own whose --status action own_item gives an execute or repair item: live_item's, else a repair for its pending
  sign-offs when sign_off_repair holds; signOffRepairs[] names the repairs that ask them), and every small project in
  the rank's orient[] (parked homes out), whose counts are its Orient tasks alone. weight is ready + decisions + orient
  + signOffs + heldItems; an entry with none is left out. Ranked: parked last; dueSoon (any of its counted tasks) first,
  the earliest deadline first; crowned (standing crowned) first; weight, highest first; then the ready count; then the
  oldest `captured` among its counted tasks (none last); then name, then note. pickAsk is AskUserQuestion's `questions`
  for it: [] with no entry, else one question {question (PICK_QUESTION), header HEADERS["pick"],
  multiSelect true, options[]}: the top PICK_MAX entries, each labelled by label_for, its description opening
  `[[<link>]]: ` with its non-zero counts and what opening it starts (a big project's orient session, its held rollout
  items, and the repair that asks its sign-offs), then PICK_NONE. link is the name, or, for a twin (an entry whose name
  another entry shares under pick_fold: two SEO.md in different folders), its note's path less `.md`. A twin's label
  carries its `k. ` prefix, every twin's, the first included, as does a none word or a label taken. pickIndex {question,
  labels[], names[] (null for PICK_NONE), notes[]} maps each label back, or null with no entry. No recommendation: where
  his attention goes is his.
  Output: {schema, vault, today, schedule[], waiting[] {run, project, note, shape, root, rolloutRoot, members[], why},
  rollouts[], reinstate[], orient[] {name, note, area[]} (the rank's, whatever the budget; informational: an orient
  starts only from the pick list), held[] {slug, run, grade,
  blockedBy (the rank holds that stand, then, for a member the dependencies took, read against the final schedule:
  {slug, why: `dependency not scheduled`} for each needed dependency no entry holds, `dependency dropped` or
  `dependency not found` for each that never lands, or, when none of those is left, {slug, why: `dependency scheduled
  late`} for each it was held on), probe? (p68-1: on a One call or Grill only, the probe it is bound to, probe_bound;
  a Ready task held on a probe-bound dependency has no question, so it carries none; a member not decided that is
  bound is held, never undecided, since its question waits on the probe)}, undecided[] {slug, run, grade} (a deferred
  one and a probe-bound one left out), waits[] {slug, run,
  grade, why} (by slug: each task an answer deferred, why WAIT_WHY naming the question and his answer), sessionLane[] {slug, home, grade} (small homes
  only, Drop and dropped rows left out), dropped[] {slug, run} (by slug), pick[] {name, note, own, by, parked, crowned, dueSoon, deadline, ready, decisions, orient, signOffs, heldItems,
  weight, oldest, rollouts[] (its live rollouts' slugs; [] for a small project), signOffRepairs[], link}, pickAsk[],
  pickIndex}.

sessions --plan P [--wrote PATH]... [--status SLUG=N]... [--open NAME|NOTE|LABEL]... [--typed TEXT]...: the sessions
  to start, in start order. STATUS_ACTIONS maps
  each status § 4 **Recommended action** rule (its number, as a status agent reports it) to the item it may start:
  6 and 13 an execute, 8 a reinstate, 7 and 11 a repair, every other number none (o10 pins the table to the rules).
  --wrote: each note a § 6 schedule fork wrote, directly in the vault's Work/Tasks (else exit 2). A parallel one
  (RR._shape) is an execute item in its Project root (no root: manual); a serial one is a `leg` item for Leg 1, in
  its `## Queue` row 1's launch folder (inside its Chain copy when the note carries `chain_copies:`, SC.copy_folder),
  with its `launch` line (LEG.launch_line: `<alias> from <folder>` for a row with no Chain copy, a copy's paste line
  otherwise), manual when
  its alias starts `cx-` (legs.md § Hand over) or its `chain_copies:` is malformed (the item's why says so). On the
  Chorus Stage, orient-all § 7 step 4 lists every Leg item with a launch (`reconcile-rollout.py stamp-start` on its
  `note`) whatever its `manual`, and never starts it (P44-4, ADR 0076 d4): `manual` and `tldr` are read only where a
  Leg item is still started or pasted, § 7 step 4.6's `create_thread` in a host with no Chorus Stage, and steps 5 and
  6 off it.
  --status SLUG=N: SLUG one of plan.rollouts[], N an integer 1 to 13 (else exit 2). An execute item only with
  canExecute, a reinstate only with reinstate and canExecute (so a sign-off pause that every gate signed but another
  hold stands on, serial, a start stamp or a drain, gets none), a repair only with canRepair (live_item); every live
  rollout that gets no item goes to left[] {rollout, action (null: status unread), holds[], why}. A big project's
  rollout (its plan row's ownSession) takes own_item, so a pending sign-off a repair can ask gets one; one whose item
  its project was not opened for goes to left[] too, why OWN_HELD and held: execute | repair.
  The pick list's answers. --open: each label ticked on it (orient-all § 7), matched by pick_hits against plan.pick[]
  under pick_fold (casefolded and NFKD-normalised, whitespace collapsed, wrapping quotes, `[[ ]]` and a trailing `.md`
  dropped): a pickIndex label first, which opens its own option alone, else pick_match (its name, link, note or note
  stem; a name two entries share opens both); PICK_NONE or a NONE_WORDS answer opens nothing, and any other that
  matches no entry is exit 2. --typed: his typed words, split on `,`, `;` and line breaks; each piece is tried whole,
  and only then split on " and " (so "Morning and Weekly Commands" still matches); a none word opens nothing, a match
  opens its project, and the rest are listed in unmatched[], in order, never an exit 2. Each piece and part is read
  as it stands first, then with its lead-in and tail cut (typed_name, p63-3: "Also open Chorus", "and Chorus", "open
  Chorus too"), matched by the same pick_hits rules a bare name gets. An opened project's live
  rollouts get their allow-list items.
  Orient items: one per opened pick entry, in pick order, prompt `/thread:orient [[<link>]]`, with one more line per
  --wrote note whose `projects:` resolves to that project, naming it, one line per repair item this pass starts on a
  rollout of its project (a big entry's `rollouts`, a small one's the plan rows whose projectNote is its note): the
  SIGN_OFF_LINE for a repair that asks pending sign-offs, else the REPAIR_LINE, both opening REPAIR_BESIDE, so its
  orient § 3.7 leaves that rollout's stops to the repair (`stop-cards --left-to-repair`); and last PICK_LINE with its
  counts (a big project) or PICK_LINE_SMALL (a small one, ticked for its Orient tasks), after, on a small one whose
  rollouts' roundAsks name any, one ROUND_LINE naming those gates, so its orient § 3.7 leaves only them to the pass's
  own round (`stop-cards --left-to-round <task>`). Its title is `Orient: <link>`. Order: the
  written-note items (in --wrote order), the live execute items by slug, the repair items by slug, the orient items
  last. A title over TITLE_MAX is cut to TITLE_MAX - 1 chars plus "…".
  An orient item's folder (p66-1; orient_folder, the one copy of the rule): its cwd is the first of these rungs that
  answers, and cwdFrom names which, so it opens in its own project and never in the pass's own folder:
  1. `home`: the note's thread home, TP.first_qualifying over TP.qualifying(realpath ~/repos), as `thread-placement.py
     home --project` prints it;
  2. `projects`: ~/Projects/<Area>/<Project> when it is a directory, <Area> the RT Target's `area` and <Project> its
     `name`;
  3. `launch`: the folder its project note's `launch:` alias (RR._scalar; empty or `claude`, case aside, is no alias)
     opens in, SC.resolve_launch over the launch-folders file (by_alias, then plain_aliases), the item's link its slug;
  4. `repos`: its first `repos:` entry (realpath'd) strictly below realpath ~/Projects, with no path component below it
     in TP.PROJECTS_PRUNE, that is a directory.
  A pick entry whose note is no live project note in RT.Index (archived, done or gone since the plan) reads rung 3
  alone, from its note as it stands (a missing file has no alias). With none, cwd and cwdFrom are null, manual is
  true, and notStarted is `no folder: ` then the misses joined by `; `, in rung order: `home: no qualifying repo`;
  `projects: ~/Projects/<Area>/<Project> missing` (the path in tilde form) or `projects: no area`; `launch: no alias`
  or `launch: ` then resolve_launch's refusal line; `repos: no declared folder below ~/Projects`; for a note that is
  not live, `<note> is not a live project note` in place of the home, projects and repos misses (`no folder:
  Work/Projects/X.md is not a live project note; launch: no alias`). orient-all § 7 step 3 never starts such an item.
  thread-placement.py, RT.Index and the launch-folders file are read only when an orient item is built.
  Output: {schema, today, items[] {kind (execute | leg | repair | orient), rollout | project, note, title, cwd,
  cwdFrom? (orient items), alias?, launch?, prompt, tldr, manual, notStarted? (an orient item with no cwd), why},
  left[] {rollout, action, holds[], why, held?}, unmatched[]}. A repair item with no Project root is manual, as an
  execute item is.

log --rank R --scan S [--model ID] [--effort E] [--dry-run]: the pass's grades into the Grade log (p25-4; CONTEXT.md
  **Grade log**), at orient-all § 2 step 7 (never on a dry run) and at schedule § 1.5 on every run that grades (all but
  an orient-all fork, whose estate pass logged them). One run_record `grade` line per rank tasks[] entry, Orient
  included, in rank order, and Drop rows too (grade Drop, no rank; a doubted row raised ["doubt"]): task its key
  (grade_key below), project its home, grade, agentGrade, shape and size;
  decisions the count of its decisions[], his decisions only (owner yours, ADR 0054: a decision ruled for him, in
  decidedForYou[], is never counted, so lines before ADR 0054 are not comparable), and low those whose confidence is
  low; held true when its blockedBy[] is non-empty; gates its gates[]; raised the `why` of each raised[] step, when
  there is one; rank when it is not null; linked the scan row's `rollout`, through run_record's normalise_slug, when it
  is a slug and not a reserved name; model and effort, --model and --effort verbatim, on every line of the pass, each
  left off when not given or empty (p46-6, ADR 0079 decision 5: the model and effort the pass's graders ran on, which
  the lead names; nothing here reads a ladder, and neither is part of the digest, so a rerun that names them differently
  still completes the same pass). The pass shares one minted id, g-<UTC YYYYMMDDTHHMMSSZ>-<6 hex>, and one ts, and its
  digest is the first 12 hex of sha1 over the rank file's realpath, the rank's `today` and the sorted (slug, grade,
  agentGrade, shape, size) tuples: orient-all's $S is a fresh mktemp per pass, so two passes never share a digest, and a
  rerun of one pass keeps it. The key (p34-6): a slug is normalise_slug's; estate-scan's slug is the raw file stem, so a
  titled vault note (spaces, capitals, an em dash: a quick capture's) is keyed by run_record's title_key and its line
  carries the exact name as `note`, which grades.py looks the note up by. A slug-named task holds its key first,
  whatever the rank order, and a titled name holds its key next, in rank order, so a titled name whose key another
  graded task of the pass holds, or a name with no ASCII letter or digit, has no key and is skipped: one
  `estate-dispatch: skipped <slug>: <why>` stderr line each, and the rest are still logged. Every other line passes
  run_record's check before any is written. A (digest, task) already in grades.jsonl is skipped: with every task there
  it prints `exists <pass> (<n> grade(s))`; with some, it writes the rest under that pass's id and ts, printing
  `completed <pass>: <k> more`, so a pass whose write stopped part-way is completed by a rerun; else
  `logged <n> grade(s), pass <id>`. Any of the three ends `; <k> skipped (no key): <slug>, ...` when a task was skipped
  (orient-all § 8 reports it as a caveat). --dry-run prints each line (`would log grade <task>: <fields>`) and that
  outcome after `dry run, nothing written: `, and writes nothing. A torn grades.jsonl line is skipped, and a log that
  cannot be read counts as empty.

record --task SLUG|PATH --question Q --answer A --recommended R [--fork F] [--by B] [--superseding PRIOR] [--today D]:
  one answer into its task. Q, A, R and F have every whitespace run (newlines included) folded to one space, and Q
  loses a leading link to its own task (`[[<slug>]] `, as a rounds or preflight index text opens; ER.slug_key
  compares), so the note never links to itself and a rerun with the bare question is [no-change]. Refused (exit 2, the file byte-identical): no such task note directly
  in Work/Tasks, a note that is not a `task`, a status outside Active (NA.status_of not in NA.OPEN_STATUSES), a task
  in flight (ES.in_flight over ES.link_live of its `rollout:`), unless --superseding names the prior and
  ES.still_to_start holds (schedule § 1.5's carried task still queued: open, its `rollout:` that prior; one that has
  started is still refused), a value empty after the fold (Q after its link is cut too), and a --fork that the latest
  `orient end:` line in its `## Notes` does not name as `fork for Lachy: F`. The bullet `- <Q> → <A> (asked at
  /thread:<B>; recommended: <R>)`, B the --by caller (orient-all, the default, or schedule), extends in place the
  section DECISIONS_HEADING of the same date (after its last line, before the next `## ` heading outside a fence),
  else opens that section at the note's end (schedule step 7's form). --fork also appends RULING_LINE (orient § 5's) as the last `## Notes`
  line. One in-place write (the inode kept), printing `recorded <note>: <Q> → <A>`; nothing to add prints
  `<note>: <Q> → <A> [no-change]`, exit 0.
  --owner priorities|technical writes a call made for Lachy instead (ADR 0054 d3): the bullet
  `- <Q> → <A> (decided for you at /thread:<B>, <owner>: <W>)` (`: <W>` dropped with no --why) under DECIDED_HEADING
  of the same date, a new section opening with DECIDED_PREAMBLE; never under DECISIONS_HEADING. --recommended with
  it exits 2 (the call is the answer), and so does --fork (an open fork stays his); --by orient (reshuffle R5.2) is
  allowed only with --owner. The same refusals hold. Without --owner, --recommended is required.

decided-for-you --rank R --tasks SLUG[,SLUG]... [--by B] [--superseding PRIOR] [--write] [--today D]: the calls the
  rank ruled for Lachy (each task row's decidedForYou[], the less sure first) for the named tasks, matched by
  ER.slug_key, in --tasks order and then the rank's. Output: {schema, today, items[] {slug, note, question, answer
  (the recommendation), options[], owner, confidence, why}, skipped[] {slug, why: not in the rank}, written[] {slug,
  question}, unchanged[], refused[] {slug, question, why}}. Read-only without --write. With --write, each item goes
  through record's core with --owner (its own owner) and --by B: a refusal (a task in flight since the scan, say) is
  listed in refused[] and the rest are still written, exit 0; a rerun is all unchanged. Exit 2 on a usage error, a
  rank that is not JSON or not schema 1, or an empty --tasks; 3 when --write finds no vault or no PyYAML.

rank-stamp --rank R --plan P [--wrote NOTE]... [--at ISO] [--vault V] [--dry-run]: the estate rank (ADR 0067 d9;
  CONTEXT.md **Estate rank**), orient-all § 7's step before its first `sessions`. It stamps `estate_rank: <n>` and
  `estate_rank_at: "<pass time>"` (serial-chains.py's ESTATE_RANK_KEYS) on every note the pass wrote and re-stamps every
  live rollout note in its current order, 1..K under one pass time, so a later pass ranks above an earlier one and a
  full pass never flips a live pair.
  The live set: each plan.rollouts[] note that still exists, is not dead (NA.DEAD_STATUSES: done, merged or dropped),
  carries no `superseded` hold
  (or `superseded_by:`) or `lineage` hold, and is no --wrote note, in leg.py's order_key order (LEG.parse_log's first
  `began`, SC.read_estate_rank, `captured:`: a chain that has begun before one that has not, then its old stamp, then
  the first to begin, else the earlier schedule, else slug). The rest go to excluded[] {note, why}. The new set: the
  --wrote notes (each directly in the vault's Work/Tasks, else exit 2), by the best rank.tasks[].rank among their Queue
  and linked members (ER.slug_key; RR._scan), a null rank last, then in --wrote order: a live run keeps its place ahead
  of this pass's dispatches, since a pass cannot grade work in flight.
  The pass time: --at, else now (local time, second precision, with its offset), moved to one second after the latest
  live `estate_rank_at` when it is not later, so the pass is always later than every live stamp; an --at earlier than a
  live stamp is exit 2.
  The writes, in order (the live notes, then the new ones): each through RR.Note.set (after `shape:`, else
  `protocol_version:`) and save, which re-applies the edit under the note lock to a fresh read, so an edit made since
  the read is kept; a note whose stamp already equals (n, at) is left unchanged. The first write that fails (a lock
  timeout, a read-only note, a note gone) stops the run: that note and every later one keep their old bytes, and the
  order still stands, since the stamped prefix carries the newest pass and so sorts first within each tier in its old
  relative order, the untouched suffix keeps its old keys and so its old relative order, and the tier, the key's first
  component, never crosses. A new note left unstamped ranks below every stamped one in its tier, the safe default.
  Output: {schema, at, stamped[] {note, rank, was ({n, at} or null)}, unchanged[], excluded[] {note, why}, failed {note,
  why} | null, notReached[], dryRun}, each note vault-relative. Exit 1 when `failed` is set (orient-all § 7 runs the
  line once more; a second exit 1 is § 8's caveat); --dry-run writes nothing.

preflight --rank R --scan S --tasks SLUG[,SLUG]... [--kept SLUG]... [--decided SLUG]... [--dep A=B]... [--ask-gates]
          [--hands-on SLUG=STEP]... [--repo DIR]:
  schedule § 1.5's split of its candidates (ADR 0047). It reads the two files and the note (the scan's `vault` joined to
  its row's `note`) of each One call or Grill named --decided and of each candidate its gates are read for (below).
  Schedule § 1.5 passes --ask-gates; an orient-all fork, its sign-in pass, the chain and the Stops pass pass none, and
  without it no gate is read from a grade: the credential gates a note declares are read on every call, flag or not
  (p79-1). --repo is the parallel path's checkout, whose own classes can record one of them. Schedule § 1.5 passes
  --hands-on for each step its **A hands-on step** paragraph holds (p67-2), repeatable and never comma-split, each step joined with
  ` | ` into the out row's reason; without --hands-on the output is today's, byte for byte. --tasks is every
  candidate, deduplicated by ER.slug_key in first-seen order (a scan task is shown by its scan slug); --kept,
  --decided and --dep (each repeatable, --kept and --decided also comma-joined) must name candidates. Each candidate,
  in order:
  - kept (a carried task that has started): in, `kept`, never graded or asked;
  - graded Ready (the rank's tasks[]): in, `ready`;
  - One call or Grill: in as `decided` when named --decided and its note records every answer; out as `undecided`
    when not named; named but unrecorded (p51-4, Watch ae344381: a planner stops on his question mid-run), out as
    `unrecorded`, never asked, its reason UNRECORDED_ANSWER naming the first of the rank's decisions with no
    `- <question> → ` bullet under a `## Decisions (asked ahead <date>)` heading (the question folded, a leading link
    to its own task cut, as record writes it), UNRECORDED_RULING naming a decision's fork that its `## Notes` does not
    rule (orient § 2 Open forks, read as record reads it: the latest `orient end:` line in `## Notes` names the fork,
    and a ` orient ruling: <fork> → ` line in `## Notes` comes after that end line; a ruling before a later end line
    that names the fork again rules nothing), or UNRECORDED_NOTE when the note cannot be read;
  - graded Drop, or doubted out of Drop (its raised[] holds why `doubt`; ADR 0077): not named --decided, out as
    `drop`, asked in the round (below), never left out unseen, since he named the task; `drop` is not among LEAVES, since
    it rests on his answer. Named --decided, in as `decided` only when its note records the answer, read after the first
    closure step: a doubt row's rank decision through unrecorded() first, then ER.drop_answer: Keep it stays in, but
    with `picks` on its rank row leaves as `orient`, with its `home` and PICK_FIRST (p79-2: he kept a task whose brief
    still hands him a pick, which a Drop is never raised for); Drop it leaves as `dropped`; none, or any other answer,
    leaves as `unrecorded`, UNRECORDED_ANSWER naming
    `Drop this task?` (UNRECORDED_NOTE when the note cannot be read);
  - Orient: out (`orient`, with its `home`), decided or not; its reason PROBE_LOST when its rank row's `probeLine` state
    is lost (p68-1: its probe was dropped, left no result, or is no task note, its line names the task itself, or the
    probe landed and no grade puts the fork, so orient puts its fork), else
    PROBE_FIRST when the row carries `probeFirst` (an uncut task whose fork rests on a probe: orient's reshuffle cuts
    it), else PICK_FIRST when it carries `picks` (p79-2: its brief hands him a pick nobody has made, so orient draws the
    choices), else none;
  - waiting (schedule § 3, ADR 0078 d7): a candidate not kept, not Orient and readable, one of whose dependencies (its
    scan `dependsOn`, then its `bodyDependsOn`, the body's *Depends on* lines and `## Depends on` paragraph) is no
    candidate and is nobody's to build: a scan task not in flight (its `rollout:` links no live rollout, its status
    neither in_progress nor Review), or an unread note. It is out (`waits`, decided or not, never asked), via that
    first dependency as the scan shows it, its reason `<status>, on no live rollout` (with FILED_WAITS after it for a
    task he filed, which no pass starts until he agrees, p83-1; WAITS_UNREAD for an unread note) and its `project` the dependency's first project when it has one. A dependency the scan lacks (done, merged,
    dropped, or no task) and one in flight hold nothing: the queue holds the dependant until a rollout lands it. A
    cut build's open probe (its rank row's `probe` hold, p68-1) counts as such a dependency too, even outside its
    `depends-on:`, so `waits` wins whenever the probe is outside the candidates and nobody is building it;
  - probe (p68-1, ADR 0047's 2026-12-16 amendment): a cut build whose rank row holds a `probe` row, its probe a
    candidate or in flight: out (`probe`, decided or not, never asked), via the probe as shown, its reason PROBE_WAIT.
    The probe schedules alone; the next schedule (a join, ADR 0078 d6) or orient-all pass after it lands puts the
    fork, with its result;
  - not readable (the scan's unreadTasks[], a key no scan task holds): out (`unreadable`, its reason the scan's why
    and its note), decided or not; no schedule can stamp a note that does not parse;
  - hands-on (named --hands-on, p67-2, ADR 0034's 2026-12-16 amendment): out (`hands-on`, its reason its steps joined
    with ` | `), decided or not, never graded or asked: it waits for a step only his hands can do, and needs-you lists
    it, his, from its `## Left out at schedule` line. It counts in `out`, never in `ungraded`;
  - not graded (the rank's invalid[], ungraded[] or skipped[], or no scan row): ungraded, its reason `invalid: <the
    errors>`, the rank's why (`no grade`, a skip reason) or `not in the scan`, with STATUS_OUTSIDE in place of a skip
    reason `in flight` or `hold` when the scan row's statusClass is `hold` (its own status is the cause: a carried
    task at an empty status, which carry queues but ES.still_to_start does not); in when decided (`queued as it
    stands`), else out (`ungraded`).
  The Dependent closure, in two steps. The edges are each candidate's scan `dependsOn` and `bodyDependsOn`, matched by
  ER.slug_key among the candidates, and each --dep (A depends on B). A kept candidate never leaves; one whose
  dependency is out, or that waits as above, gives one warnings[] line naming it. First what leaves whatever Lachy
  answers (LEAVES): every candidate that depends on an Orient, unreadable, waiting, hands-on or probe one (directly or not)
  leaves as `dependency` (Ready, decided, undecided or ungraded alike), via its first dependency in that closure. Only
  then is a One call's or Grill's note read, for one still in as `decided`: unrecorded, it leaves as above (so one
  already out through a LEAVES dependency keeps its `dependency` why, its note unread). With --ask-gates (p56-2, ADR
  0034), next, each candidate whose why is still `ready`, `decided` or `undecided`, in --tasks order, has its gates
  read (gates_of): a `credential` or `irreversible` kind its rank row's `gates` names (ASK_GATE_KINDS; a `gates` that
  is not a list names none, and a task naming none has no note read; `spend` is never read, Chorus ADR 0108 d4) is
  swept when gated_inputs.py's one-argument sweep hits that kind in the note's body outside its `## Approved gates`
  section, or when a line of that section is a gate of that kind (its leading `<kind>:`, GI.gate_kind: a signed
  gate), else open. The section (APPROVED_GATES_SECTION, the first such heading outside a fence, to the next `## `)
  is read apart from the rest: a bullet signs its own kind alone, and its free words are swept for no kind, so an
  `irreversible:` bullet that names a service never clears `credential`. One still in with an open kind leaves as
  `unsigned`, its reason UNSIGNED_GATE naming the open kinds, or UNSIGNED_NOTE, every named kind open, when the note
  cannot be read (fail closed); an `undecided` one keeps its why.
  In the same pass, with --ask-gates or without it, the credential gates a note declares are read (p79-1, ADR 0034's
  2026-12-27 amendment; gates_step), the grade naming a gate or not: for a candidate whose why is one of GATED_WHYS
  (those three, and an `ungraded` or `queued as it stands` one), GI.open_credentials says which are signed, which a
  declared class records and which are open (gated_inputs.py's part 15, the one copy of the rule). An open one is no
  longer swept: `credential` is an open kind, the candidate leaves as `unsigned` when it is in (an `undecided` or
  `ungraded` one keeps its why), its reason DECLARED_GATE quoting each, after UNSIGNED_GATE's when another kind is open
  too. The classes are GI.declared_classes(--repo)'s, read at most once and only for a gate one could record; a file
  that will not resolve records none, and gives one warnings[] line when such a gate stays open. A note that cannot be
  read declares nothing. Kept, Orient, waiting, probe, unreadable, hands-on, dropped and unrecorded candidates, and
  every one already out as `dependency`, are never read for either. Then a candidate still in
  leaves, to a fixpoint, when a dependency is out (an `unsigned` one included): `dependency`, via the first such
  dependency.
  The round: one question per AskUserQuestion call, each candidate still out undecided or ungraded after the closure,
  so never an unreadable task nor one already out through an Orient or unreadable dependency, which leaves whatever the
  answer: the One calls in rank order (`[[slug]] <question>`), then each `drop` candidate in --tasks order, kind
  one-call with `drop: true` (a doubt row's rank decision, a Drop row's ER.drop_decision(drop, None, "Drop it")), then
  each Grill's decisions in rank order (`[[slug]] (k/n) <question>`), each text
  followed by FILED_SAID when its decision carries `filed` (p83-1), PROBE_FOUND when its decision carries a landed probe's `probe` and `probeResult` (p68-1) and its `goal`
  when it has one (framing(), as rounds), then the ungraded in --tasks order
  (`[[slug]] could not be graded (<reason>): leave it out of this rollout, or queue it as it stands?`,
  UNGRADED_OPTIONS, `Leave it out` recommended, its description and UNGRADED_WHY saying why over his autonomy). The gate
  questions come between the Grills and the ungraded, in rank order (a task with no rank row last) and ASK_GATE_KINDS
  order within a task. Each open declared gate is one of its own, so he can sign one and leave another (`[[slug]]
  <DECLARED_QUESTION>`, quoting the gate whole, its `{of}` ` (k of n)` when the task has more than one;
  GATE_OPTIONS with DECLARED_DESCRIPTIONS). With --ask-gates each other open kind is one, none for a note that cannot be
  read (`[[slug]]
  <GATE_QUESTION>`, its `{says}` GATE_SAYS quoting the rank row's `why` as the grader's reason, empty
  with none; GATE_OPTIONS with GATE_DESCRIPTIONS). None is recommended: the authorisation is his, ADR 0008. Only his
  decisions and the sign-offs his grades name or his notes declare are asked: the rank's decisions[] hold only his
  (ADR 0054). Options are
  built as rounds builds them (label_for, the recommendation first and marked, framing()'s descriptions); HEADERS
  gives each header. An ungraded answer is never recorded (schedule § 1.5), and a gate answer goes through no
  `record`: schedule § 1.5 writes a signed gate's `## Approved gates` bullet, which the final call then reads as
  signing its kind, or for a declared gate that gate alone.
  warnings[]: the kept tasks' lines and CLASSES_UNREAD (above), then one PICK_SETTLED line for each pick of a candidate
  not kept that its grade settled (its rank row's `picksSettled`, p79-2), in or out, in --tasks order.
  Output: {schema, today, counts {candidates, graded, ready, oneCall, grill, orient, drop, ungraded, kept, decided, in,
  out}
  (graded, the grades and ungraded over the candidates not kept), tasks[] {slug, grade, decided, in, why, via?,
  reason?, gates?, swept?, recorded?}, queue[] (the slugs in, in --tasks order), out[] {slug, grade, why, via?, reason?,
  gates?, declared?, line?, home?, project?, note?}, asks[][] (one question each), index[] {question, kind (one-call |
  grill | gate | ungraded), slug, note, decision {question, options[], recommendation, why?, fork?} (an ungraded one's synthesised from
  UNGRADED_QUESTION; a `gate` row has none), gate? (a `gate` row's kind), act? and pending? (a declared gate's
  text, and whether it stands under `## Gated inputs (awaiting sign-off)`), labels[], texts[], recommended (texts[0];
  null for a `gate` row), k?, n?, fork?, drop? (true on a `Drop this task?` question)}, warnings[]}. gates (the kinds still open) is on an `unsigned` row alone, and
  swept (the named kinds not open: hit outside the section, or signed by a bullet of their own) on a tasks[] row whose
  list is not empty, only with --ask-gates. declared (each open declared gate's text) and line (GI.gate_line over them,
  the `## Left out at schedule` line a run that puts no round writes) are on every out[] row that has one, whatever its
  why; recorded ([{gate, class}], GI.open_credentials') on a tasks[] row a class records a gate of. It still writes
  nothing, and --ask-gates leaves counts' keys unchanged (its `in` and `out` move with the tasks the flag leaves out);
  counts' `drop` counts the candidates graded Drop (a doubted one counts as the One call it is).

drop (--rank R | --task SLUG|PATH --why W) [--by B] [--superseding PRIOR] [--today D] [--vault V] [--dry-run]: the Drop
  grade's archive move (ADR 0077 d4), through drop_core, which mirrors record's core. --rank writes each rank drop[] row
  (the confident Drops; orient-all § 2 step 8); --task one task he answered Drop it on (orient-all § 4, schedule § 1.5),
  W his answer's decision why. Refused, the file byte-identical: no such task note directly in Work/Tasks, a note that
  cannot be read, a note that is not a `task`, a status outside Active, a task in flight (ES.in_flight over
  ES.link_live of its `rollout:`), unless --superseding names the prior and ES.still_to_start holds (record's exception:
  schedule § 1.5's carried task still queued), a task he kept: ER.drop_answer reads a recorded `Drop this task?` answer
  other than Drop it (a note never asked passes), and a task he restored: ER.dropped_on reads an earlier drop's `## Notes`
  line on the Active note, unless his latest recorded answer is a Drop it dated --today (so an undo sticks until he
  answers Drop it again); and, with --rank only, a task he filed (ER.filed_mark: only his own answer drops it, p83-1).
  The write: `status: <ER.DROPPED>` (refused unless it is one of NA.DEAD_STATUSES, the Landed
  set) and `completed: "<today>"` through NA.Note.edited, re-parsed (the frontmatter must be the old one plus those two
  keys), then one `## Notes` line, DROP_LINE (`- <today> dropped by /thread:<B>: <duplicates [[of]] | stale>: <why>
  (reversible: ...)`) or with --task DROP_LINE_ANSWER (`... at your answer: <W> ...`), extending the section in place
  or opening it at the note's end; one in-place write, printing `dropped <note> (<what>)`. The nightly sweep archives
  the note; to undo, set its status back to open and move it out of Archive/. An already-dropped note prints `<note>:
  already dropped [no-change]`; --dry-run prints `would drop <note> (<what>)` and writes nothing. --rank goes on past a
  refusal, one `estate-dispatch: drop refused <slug>: <why>` stderr line each, and exits 1 when any was refused; --task
  exits 2 on its refusal. --by B is orient-all (the default) or schedule.

place --task SLUG|PATH --by B [--vault V]: a task he filed, placed once he has agreed to its place (p83-1). Until then
  its `filed_by: lachy` (ER.filed_mark) keeps every unattended pass from starting, batching, parking or dropping it; the
  caller runs this only on his own answer or words, and says which it is with --by (orient, orient-all or schedule;
  required). It removes that one key (ER.cleared: re-parsed, every other key as it was) and adds one `## Notes` line,
  PLACE_LINE, extending the section in place or opening it at the note's end; one in-place write, printing `placed
  <note>`. A note without the marker, another `filed_by` value included, prints `<note>: no filed_by: lachy to remove
  [no-change]`, exit 0, and is not written. Refused (exit 2, the file byte-identical): no such task note directly in
  Work/Tasks, a note that cannot be read or is not a `task`, and a Landed one (NA.DEAD_STATUSES).
"""
import argparse
import datetime
import hashlib
import importlib.util
import json
import os
import re
import secrets
import sys
import unicodedata
from pathlib import Path

sys.dont_write_bytecode = True

HERE = os.path.dirname(os.path.abspath(__file__))
SKILLS = os.path.dirname(os.path.dirname(HERE))
ESTATE_RANK_PY = os.path.join(HERE, "estate-rank.py")
LEG_PY = os.path.join(SKILLS, "execute", "scripts", "leg.py")
SERIAL_CHAINS_PY = os.path.join(HERE, "serial-chains.py")
RUN_RECORD_PY = os.path.join(HERE, "run_record.py")
THREAD_PLACEMENT_PY = os.path.join(HERE, "thread-placement.py")

SCHEMA = 1
RANK_SCHEMA = 1
SCAN_SCHEMA = 1
PLAN_SCHEMA = 1
VAULT_DEFAULT = "~/repos/obsidian"
ISO_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
FENCE = re.compile(r"^\s*(```|~~~)")

# AskUserQuestion's shape, as far as this script builds it (orient-all § Risks: assumed, not read from the tool); who is
# asked and how: `skills/_shared/asking.md`.
QUESTIONS_MAX = 4
LABEL_MAX = 40
RECOMMENDED = " (Recommended)"
ELLIPSIS = "…"
HEADERS = {"sign-off": "Sign-off", "one-call": "One call", "unpark": "Unpark", "grill": "Grill", "ungraded": "Ungraded",
           "pick": "Open", "gate": "Gate ahead"}
# schedule § 1.5's question for a task the grading could not grade (its options, the recommendation first).
UNGRADED_OPTIONS = ("Leave it out", "Queue it as it stands")
UNGRADED_QUESTION = "could not be graded ({why}): leave it out of this rollout, or queue it as it stands?"
UNGRADED_DESCRIPTIONS = ("Leaves it out of this rollout, with every task that depends on it; the next schedule grades it "
                         "again. Recommended over autonomy because nobody could read it for a decision of yours: queued "
                         "unread, it can build the wrong thing, which costs you more than one schedule's wait",
                         "Queues it ungraded: it runs this rollout without you, and an open decision it hides is met at "
                         "its start, by its plan")
UNGRADED_WHY = ("nobody could read it for a decision of yours; queued unread it can build the wrong thing, and quality "
                "over speed outweighs one schedule's wait")
STATUS_OUTSIDE = "status outside Active"  # an ungraded candidate's reason when its own status is the cause
# The Pre-flight whys that leave whatever Lachy answers, with their Dependent closure: an Orient task (ADR 0047), a
# task whose note the scan could not read, which no schedule can stamp, and a task that waits on a task outside the
# candidates that nobody is building (schedule § 3, ADR 0078 d7), which would only block mid-run, and a task a hands-on
# step holds (p67-2, ADR 0034's 2026-12-16 amendment: --hands-on), which waits for his hands, not his answer, and a
# build that waits on its open probe (p68-1, ADR 0047's 2026-12-16 amendment), whose fork is put once the probe lands.
LEAVES = ("orient", "unreadable", "waits", "hands-on", "probe")
WAITS_UNREAD = "its note does not parse"  # a `waits` leaver's reason when its dependency is an unread note
# A fork that rests on a probe (p68-1, ADR 0047's 2026-12-16 amendment; estate-rank.py's The probe): an uncut task's
# Orient reason, a cut build's `probe` reason while its probe is open, an Orient reason once its probe was lost, and the
# words a decision's question carries once its probe has landed (framing()).
PROBE_FIRST = "probe first: its fork is asked after the probe"
PROBE_WAIT = "probe first: its fork is asked after [[{probe}]] lands"
PROBE_LOST = "probe first: [[{probe}]] {why}; its fork goes to orient"
PROBE_FOUND = "The probe ([[{probe}]]) found: {result}."
# A task he filed (p83-1; estate-rank.py's The filed task): what a decision's question says first, so he can tell it from
# work a pass found (orient-all § 5 writes the same words), and what a `waits` reason adds when the dependency is one.
FILED_SAID = "You filed this task yourself on {date}."
FILED_SAID_UNDATED = "You filed this task yourself."
FILED_WAITS = ", and you filed it: it waits for you"
# A pick the brief hands him (p79-2, ADR 0047's 2026-12-28 amendment; estate-rank.py's The pick): an Orient reason, and
# the warning that shows him each one the grade settled by itself. `said`, the brief's clause, is cut to SAID_MAX.
PICK_FIRST = "its brief hands you a pick not yet made: {said}"
PICK_SETTLED = "[[{slug}]]: the grade settled a pick its brief hands you: \"{said}\" ({how})"
SAID_MAX = 160
# An `unrecorded` leaver's reasons (p51-4, Watch ae344381): a One call or Grill named --decided whose note holds no
# record of an answer, so its planner would stop on his question mid-run. The first names the decision with no
# `## Decisions` bullet, the second a fork with no `orient ruling:` line in `## Notes` after the latest `orient end:`
# line that names it (orient § 2 Open forks), the third a note preflight cannot read.
UNRECORDED_ANSWER = "no recorded answer to: {question}"
UNRECORDED_RULING = "no `orient ruling:` line for its fork: {fork}"
UNRECORDED_NOTE = "its note cannot be read"
# `preflight --ask-gates` (p56-2, ADR 0034): a `credential` or `irreversible` kind a task's grade names (its rank row's
# `gates`) is open when gated_inputs.py's sweep reads no hit of it in the note outside `## Approved gates` and no line
# of that section is a gate of that kind. The task leaves as `unsigned` (UNSIGNED_GATE,
# its kinds "an irreversible", "a credential" or "a credential and an irreversible"; UNSIGNED_NOTE when the note cannot
# be read), and each open kind is one sign-off question, with no recommendation (ADR 0008). Spend is never read here
# (Chorus ADR 0108 d4). A signed gate is an `## Approved gates` bullet: it signs its own kind (its leading `<kind>:`)
# and no other, whatever its words hit. APPROVED_GATES_SECTION is reconcile-rollout.py's heading of that name, copied:
# `preflight` loads no reconcile-rollout.py.
GATED_INPUTS_PY = os.path.join(HERE, "gated_inputs.py")
ASK_GATE_KINDS = ("credential", "irreversible")
APPROVED_GATES_SECTION = "## Approved gates"
GATE_OPTIONS = ("Sign it off now", "Leave it out")
GATE_QUESTION = ("its grade names {a} {kind} sign-off its note never words{says}. The act is named above: sign it off "
                 "now, or leave this task out of this rollout?")
GATE_SAYS = " (the grade says: {why})"  # the rank row's `why`, the grader's reason, never the act being signed
GATE_DESCRIPTIONS = ("Signs exactly the act named above: the sign-off is written into the task note now, the act with "
                     "your Note beside it when you give one, and the task queues",
                     "Leaves this task out of this rollout, with every task that depends on it; nothing is written, and "
                     "the next schedule puts the sign-off again")
UNSIGNED_GATE = "its grade names {kinds} sign-off its note never words, and none is signed"
UNSIGNED_NOTE = UNRECORDED_NOTE
# A credential gate a note declares (p79-1, ADR 0034's 2026-12-27 amendment), read on every `preflight` call: the whys it
# is read for, its reason, and its question, one a gate, which quotes the gate in the note's own words.
GATED_WHYS = ("ready", "decided", "undecided", "ungraded", "queued as it stands")
DECLARED_GATE = "its note declares a credential sign-off nothing gives: {gates}"
DECLARED_QUESTION = ('its note declares a credential sign-off nothing gives{of}: "{gate}". Sign it off now, or leave this '
                     'task out of this rollout?')
DECLARED_DESCRIPTIONS = ("Signs exactly the act quoted above and no other: the sign-off is written into the task note now, "
                         "with your Note beside it when you give one, and the task queues once none of its sign-offs is "
                         "left", GATE_DESCRIPTIONS[1])
CLASSES_UNREAD = "the declared credential classes could not be read (%s), so each gate one could record is asked"
SIGN_OFF_OPTIONS = ("Sign off", "Not now")
TOP_DEFAULT = 15
# Claude Code caps a session's live subagents (AGENT_CAP_ENV, AGENT_CAP_DEFAULT when unset): a launch past it is
# refused, so `slices` fits orient-all § 2 step 4's agents under it (p50-2).
AGENT_CAP_ENV = "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS"
AGENT_CAP_DEFAULT = 20
TITLE_MAX = 60  # create_thread's title (skills/execute/legs.md § Hand over)
KILL_NAMES_MAX = 8

# A big project keeps its own session (ADR 0061; CONTEXT.md **Big project**): estate-scan.py's ownSession says which.
# Nothing of one is asked, scheduled or started here unless Lachy ticks it on orient-all § 7's pick list, one
# AskUserQuestion multiSelect question of the top PICK_MAX projects and PICK_NONE (AskUserQuestion's four options).
OWN_SESSION = "own session"
OWN_HELD = "own session: open it from the pick list"
SMALL = {"own": False, "by": None, "repo": None}
PICK_MAX = 3
PICK_NONE = "Not now"
NONE_WORDS = ("none", "not now", "nothing", "no", "neither", "skip")
# A typed piece's lead-in and tail around a project's name (p63-3): "Also open X", "and X", "open X too". typed_name cuts
# them, and a piece is read so only once its whole words named no project.
TYPED_LEAD = re.compile(r"^(?:(?:and|also|plus|then|please)\s+)*(?:open\s+)?", re.I)
TYPED_TAIL = re.compile(r"\s+(?:too|as well|also)$", re.I)
PICK_QUESTION = ("Which projects should open their own session now? Each one orients there, asks its own decisions and "
                 "schedules its own rollout; the whole ranked list is printed above, and you can type any project on it.")
PICK_NONE_DESCRIPTION = "Opens nothing: each project waits for the next pass's pick list"
# The orient prompt's last line for a project ticked on the pick list: a big project's (its counts), else a small
# project's, ticked for its Orient tasks alone (the pass asks and schedules the rest of its work).
PICK_LINE = ("Ticked on orient-all's pick list on {date} ({counts}): this project keeps its own session, so its One "
             "calls and Grills are asked here and its rollout is scheduled here.")
PICK_LINE_SMALL = "Ticked on orient-all's pick list on {date} for its {orient}."
# A small project's orient line for the sign-offs the pass's own round (§ 4) asks on its rollouts (plan rollouts[]'s
# roundAsks, p71-5, ADR 0090 § p71-5 d6): only those leave its § 3.7 (`stop-cards --left-to-round <task>`, one per
# gate ROUND_CLAUSE's line names). A sign-off the round leaves unasked (a paused, draining, catching-up, handing-over
# or unread rollout, a Needs-you question, no gates) is named by no line, so the orient puts it.
ROUND_CLAUSE = "orient-all's own round asks the sign-offs of"
ROUND_LINE = ROUND_CLAUSE + " {gates} this pass; leave those to it."
# An orient's prompt line for each repair item the pass starts on a rollout of its own project (p71-5, ADR 0090 § p71-5
# d6): the repair asks that rollout's stops this pass, so the orient's § 3.7 leaves them to it (`stop-cards
# --left-to-repair <rollout>`, read off REPAIR_BESIDE). A repair that asks pending sign-offs (own_item) names them.
REPAIR_BESIDE = "orient-all is starting /thread:repair [[{rollout}]] beside this session"
SIGN_OFF_LINE = (REPAIR_BESIDE + ", which asks its pending sign-offs ({gates}) and that rollout's other stops; leave "
                 "them to it.")
REPAIR_LINE = REPAIR_BESIDE + ", which asks that rollout's stops; leave them to it."
# A child orient's prompt line for each ruling he gave on Chorus's needs-you board (p72-7, ADR 0090 § p72-7), one per
# ruling under its first line: orient § 2 passes each such line, on a default run only, as `stop-cards --board-ruling`
# (unfinished-rollout.py parses it, from its own copy). No line is built here: the constant is named here so Chorus's
# skill quotes one copy.
BOARD_RULING = "The needs-you board took his ruling on"
# `--needs-you`'s unread rollouts: a needs-you WARN that leaves a rollout's items unlisted (unfinished-rollout.py's
# rollout_needs and needs_reading), so its sign-offs fall back to the scan's.
NEEDS_YOU_UNREAD = re.compile(r"^WARN: (\S+): (?:a note under the tasks dir )?cannot be read")

# schedule step 7's ask-ahead heading and orient § 5's ruling line (tests/contracts/orient-all.test.mjs o4).
DECISIONS_HEADING = "## Decisions (asked ahead {date})"
RULING_LINE = "- {stamp} orient ruling: {fork} → {answer}"
DECISION_BULLET = "- {question} → {answer} (asked at /thread:{by}; recommended: {recommended})"
# A recorded answer that defers its task rather than deciding it (p63-3): it opens, in any case, with `wait` or `hold`
# (`keep` or `keep it` before either: "Keep it waiting"), `not yet`, `not now`, `later`, `defer` or `after` ("After the
# studio test") as a whole word, an option the grader offered ("Wait") or his own words ("Wait for the verdict") alike.
# plan leaves its task out of every run, in waits[] with WAIT_WHY; readiness-grade.md reads it as ruling no fork.
DEFER_RE = re.compile(r"(?:(?:keep\s+(?:it\s+)?)?(?:wait(?:ing)?|hold(?:ing)?)|not\s+yet|not\s+now|later"
                      r"|defer(?:red|ring)?|after)(?![A-Za-z0-9_])", re.I)
DECISION_TRAIL = re.compile(r" \(asked at /thread:[^;()]*; recommended: .*\)$")
WAIT_WHY = "your answer defers it: {question} → {answer}"
RECORD_BY = ("orient-all", "schedule")
# A call made for Lachy, never asked (ADR 0054 d3): its own heading, never `## Decisions`, so no reader of a recorded
# human decision takes it for one (tests/contracts/question-gate.test.mjs q4).
DECIDED_HEADING = "## Decided for you ({date})"
DECIDED_PREAMBLE = ("Calls made for Lachy, never asked (ADR 0054): each stands unless the code shows it wrong, a plan that "
                    "departs from one says why, and none signs a gated input (ADR 0008); he can overturn any here.")
DECIDED_BULLET = "- {question} → {answer} (decided for you at /thread:{by}, {owner}: {why})"
DECIDED_OWNERS = ("priorities", "technical")
DECIDED_BY = RECORD_BY + ("orient",)
NOTES_HEADING = "## Notes"
END_MARK = " orient end: "
FORK_MARK = "fork for Lachy: "

# status/SKILL.md § 4's **Recommended action** rules: number -> (the item it may start here, the rule's opening
# words). tests/contracts/orient-all.test.mjs o10 pins every entry to the rule it names.
STATUS_ACTIONS = {
    1: (None, "`superseded_by:`"),
    2: (None, "Named by another rollout's `supersedes:`"),
    3: (None, "Predates the queue"),
    4: (None, "Unsupported protocol version"),
    5: (None, "`incomplete`"),
    6: ("execute", "Every task merged"),
    7: ("repair", "An open escalation"),
    8: ("reinstate", "`paused`"),
    9: (None, "`pause_requested`"),
    10: (None, "A live queue"),
    11: ("repair", "Any drift flag"),
    12: (None, "Awaiting Integration"),
    13: ("execute", "Nothing started"),
}
HOLDS = ("superseded", "lineage", "version", "incomplete", "serial", "paused", "draining", "catching up", "handing over",
         "live queue", "start stamp", "status unread")
NO_REPAIR = frozenset({"superseded", "lineage", "version", "serial", "status unread"})
# plan's own dependency holds (blockedBy whys), and the why kinds of a run they empty.
DEP_UNSCHEDULED = "dependency not scheduled"
DEP_LATE = "dependency scheduled late"
DEP_DROPPED = "dependency dropped"
DEP_MISSING = "dependency not found"
# The Drop grade's archive move (ADR 0077 d4; `drop`): the task note's one `## Notes` line, and how to undo it.
DROP_LINE = "- {today} dropped by /thread:{by}: {what}: {why} (reversible: {undo})"
DROP_LINE_ANSWER = "- {today} dropped by /thread:{by} at your answer: {why} (reversible: {undo})"
DROP_UNDO = "set status back to open and move it out of Archive/"
# The one `## Notes` line `place` adds as it takes `filed_by: lachy` off (p83-1).
PLACE_LINE = "- {stamp} placed by {by}: he agreed to its place; filed_by removed"


def doubted(row):
    """True for a rank row the ranker doubted out of Drop into a One call (its raised[] holds why `doubt`)."""
    return any(isinstance(r, dict) and r.get("why") == "doubt" for r in (row or {}).get("raised") or [])


def fail(code, reason):
    sys.stderr.write("estate-dispatch: %s\n" % reason)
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


def load(name, path):
    try:
        return _load(name, path)
    except SystemExit:
        fail(3, "cannot load %s" % path)
    except Exception as e:
        fail(3, "cannot load %s: %s" % (path, e))


class Mods:
    """The siblings, loaded once in main()."""

    def __init__(self, leg=False):
        self.ER = load("thread_estate_rank", ESTATE_RANK_PY)
        self.RT, self.ES = self.ER.load_siblings()  # its own one-line exit 3 on a missing sibling or PyYAML
        self.NA = self.RT.NA
        self.RR = load("thread_reconcile_rollout", self.ES.RECONCILE_ROLLOUT_PY)
        self.LEG = load("thread_leg", LEG_PY) if leg else None
        self.SC = load("thread_serial_chains", SERIAL_CHAINS_PY) if leg else None


# ---- values ------------------------------------------------------------------------------------------------------

def emit(out):
    sys.stdout.buffer.write((json.dumps(out, ensure_ascii=False, indent=2) + "\n").encode("utf-8", "replace"))
    sys.stdout.flush()


def fold(s):
    """Every whitespace run, newlines included, folded to one space; the ends trimmed."""
    return " ".join((s or "").split())


def parse_date(raw, flag):
    try:
        if not ISO_DATE.fullmatch(raw):
            raise ValueError
        return datetime.date.fromisoformat(raw)
    except ValueError:
        fail(2, "%s must be a date, YYYY-MM-DD: %r" % (flag, raw))


def read_json(path, what, schema):
    try:
        with open(path, encoding="utf-8") as fh:
            raw = fh.read()
    except (OSError, UnicodeDecodeError) as e:
        fail(2, "cannot read the %s %s: %s" % (what, path, getattr(e, "strerror", None) or e))
    try:
        data = json.loads(raw)
    except ValueError as e:
        fail(2, "the %s %s is not JSON: %s" % (what, path, e))
    if not isinstance(data, dict):
        fail(2, "the %s %s is not an object" % (what, path))
    got = data.get("schema")
    if isinstance(got, bool) or got != schema:
        fail(2, "the %s %s has schema %s; this script reads schema %d"
             % (what, path, json.dumps(got), schema))
    return data


def read_scan(path):
    scan = read_json(path, "scan", SCAN_SCHEMA)
    for key in ("projects", "tasks", "repos", "rollouts"):
        if not isinstance(scan.get(key), list):
            fail(2, "the scan %s has no %s list" % (path, key))
    return scan


def read_needs_you(M, path):
    """(gates, unread) from unfinished-rollout.py needs-you's JSON (p71-5): gates {slug_key(rollout): sorted unique task
    slugs} over its items of source `gate` that name a rollout and a task, his and the system's; unread the slug_keys of
    the rollouts a WARN says it could not read (NEEDS_YOU_UNREAD). Exit 2 on a file that will not read, is not JSON or
    has no `items` list."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError, UnicodeDecodeError):
        data = None
    if not isinstance(data, dict) or not isinstance(data.get("items"), list):
        fail(2, "--needs-you %s: not unfinished-rollout.py needs-you's JSON" % path)
    key, gates = M.ER.slug_key, {}
    for i in data["items"]:
        if isinstance(i, dict) and i.get("source") == "gate" and isinstance(i.get("rollout"), str) and \
                isinstance(i.get("task"), str) and i["rollout"] and i["task"]:
            gates.setdefault(key(i["rollout"]), set()).add(i["task"])
    unread = set()
    for w in data.get("warns") or []:
        m = NEEDS_YOU_UNREAD.match(w) if isinstance(w, str) else None
        if m:
            unread.add(key(m.group(1)))
    return {k: sorted(v) for k, v in gates.items()}, unread


def apply_needs_you(M, scan, path):
    """With --needs-you, each scan rollout the list read takes the list's sign-offs (read_needs_you): its summary's
    `pendingSignOffs`, when the summary is a dict, and scan["signOffList"][slug_key], [] when the list names none, which
    pending_slugs reads first. An unread rollout keeps the scan's. In place; a None path changes nothing."""
    if path is None:
        return scan
    gates, unread = read_needs_you(M, path)
    listed = scan.setdefault("signOffList", {})
    for r in scan["rollouts"]:
        if not isinstance(r, dict):
            continue
        k = M.ER.slug_key(r.get("slug") or "")
        if k in unread:
            continue
        listed[k] = list(gates.get(k, []))
        if isinstance(r.get("summary"), dict):
            r["summary"]["pendingSignOffs"] = list(listed[k])
    return scan


def read_rank(path):
    rank = read_json(path, "rank", RANK_SCHEMA)
    for key in ("tasks", "runs", "decisions", "orient", "unpark"):
        if not isinstance(rank.get(key), list):
            fail(2, "the rank %s has no %s list" % (path, key))
    return rank


def vault_root(arg, data):
    v = arg or (data.get("vault") if isinstance(data.get("vault"), str) else None) or VAULT_DEFAULT
    root = os.path.expanduser(v)
    if not os.path.isdir(root):
        fail(3, "no vault at %s" % root)
    return os.path.realpath(root)


def today_of(data):
    raw = data.get("today")
    if isinstance(raw, str) and ISO_DATE.fullmatch(raw):
        return raw
    return datetime.date.today().isoformat()


def project_slug(name):
    """The name as schedule step 6's note slug: NFKD-folded to ASCII, lower-cased, apostrophes deleted, every other
    run outside [a-z0-9] a `-`, the ends trimmed."""
    s = name.replace("'", "").replace("’", "")
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def batch_keys(name):
    """The name's alphanumerics-only lower-case forms, NFKD-folded to ASCII and with non-ASCII dropped."""
    folded = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    dropped = name.encode("ascii", "ignore").decode("ascii")
    return sorted({re.sub(r"[^a-z0-9]", "", x.lower()) for x in (folded, dropped)})


def status_key(v):
    """A raw `status:` value read as vault-grammar.md § Statuses reads one: lower-cased, `-` as `_`."""
    return str(v or "").strip().lower().replace("-", "_")


def titled(title, most=TITLE_MAX):
    return title if len(title) <= most else title[:most - 1] + ELLIPSIS


def pick_first(picks):
    """PICK_FIRST over a rank row's `picks`: the first line's clause, and how many more there are."""
    more = " (and %d more)" % (len(picks) - 1) if len(picks) > 1 else ""
    return PICK_FIRST.format(said=titled(picks[0]["said"], SAID_MAX)) + more


def is_five(v):
    return (isinstance(v, int) and not isinstance(v, bool) and v == 5) or (isinstance(v, str) and v.strip() == "5")


# ---- big projects and the pick list (ADR 0061) -------------------------------------------------------------------

def is_own(row):
    """True when a scan project row is a big project: its ownSession's `own` is true."""
    o = (row or {}).get("ownSession")
    return isinstance(o, dict) and o.get("own") is True


def own_of(scan, name):
    """The ownSession of the project named `name`, read from the first scan row of that name (as the ranker maps a
    home); no row, or a row with none, reads small (SMALL)."""
    row = next((p for p in scan["projects"] if isinstance(p, dict) and p.get("name") == name), None)
    o = (row or {}).get("ownSession")
    return dict(o, own=o.get("own") is True) if isinstance(o, dict) else dict(SMALL)


def rollout_home(vault, scan, row):
    """The scan project row a rollout belongs to: its first `projects[]` link, resolved as a link
    (NA.Vault.resolve_project), matched to a scan row by note, else by name; None when it names no live project."""
    links = [x for x in row.get("projects") or [] if isinstance(x, str) and x.strip()]
    if not links:
        return None
    rows = [p for p in scan["projects"] if isinstance(p, dict)]
    rel, _ = vault.resolve_project(links[0], link=True)
    if rel:
        hit = next((p for p in rows if p.get("note") == rel.replace(os.sep, "/")), None)
        if hit is not None:
            return hit
    name = links[0].strip().replace("\\", "/").rsplit("/", 1)[-1]
    name = name[:-3] if name.lower().endswith(".md") else name
    return next((p for p in rows if p.get("name") == name), None)


def pending_slugs(M, scan, row):
    """A rollout's pending sign-offs: the needs-you list's (`signOffList`, apply_needs_you), else its scan summary's
    `pendingSignOffs`, or with a null summary the scan's open tasks at status RR.GATE_PENDING_STATUS whose `rollout:`
    names it."""
    ER, RR = M.ER, M.RR
    key = ER.slug_key(row.get("slug") or "")
    listed = (scan.get("signOffList") or {}).get(key) if isinstance(scan.get("signOffList"), dict) else None
    if listed is not None:
        return list(listed)
    s = row.get("summary")
    if isinstance(s, dict):
        return [x for x in (s.get("pendingSignOffs") or []) if isinstance(x, str)]
    gate = status_key(RR.GATE_PENDING_STATUS)
    return sorted(t["slug"] for t in scan["tasks"] if isinstance(t, dict) and status_key(t.get("status")) == gate
                  and t.get("rollout") and ER.slug_key(t["rollout"]) == key)


def parse_status(raws, slugs, what):
    """{slug: N} from each `--status SLUG=N`: SLUG one of `slugs` (the rollouts of the plan or the scan, `what`), N an
    integer 1 to 13, status § 4's **Recommended action** number; anything else is exit 2."""
    status = {}
    for raw in raws or []:
        slug, sep, n = raw.partition("=")
        if not sep or slug not in slugs:
            fail(2, "--status %s: name a rollout of the %s as SLUG=N" % (raw, what))
        if not re.fullmatch(r"\d+", n.strip()) or not 1 <= int(n) <= 13:
            fail(2, "--status %s: N is the status § 4 action number, 1 to 13" % raw)
        status[slug] = int(n)
    return status


def live_item(r, n):
    """(kind, why): what a live rollout gets at status § 4 action n through the allow-list (STATUS_ACTIONS), behind the
    plan's holds on its row r. `execute` for 6 and 13 with canExecute, and for 8 (the reinstate) with reinstate and
    canExecute too; `repair` for 7 and 11 with canRepair; else None, with why it gets nothing."""
    kind, words = STATUS_ACTIONS[n]
    # canExecute is every hold clear, but for the sign-off pause when every gate is signed (reinstate): so a
    # reinstate needs both, and a sign-off pause with any other hold (serial, a start stamp, a drain) gets nothing.
    if kind in ("execute", "reinstate") and r.get("canExecute") and (kind == "execute" or r.get("reinstate")):
        return "execute", ("status action 8: the sign-off pause, every gate signed this pass" if kind == "reinstate"
                           else "status action %d: %s" % (n, words))
    if kind == "repair" and r.get("canRepair"):
        return "repair", "status action %d: %s" % (n, words)
    if kind is None:
        why = "status action %d (%s) starts nothing from here" % (n, words)
    elif kind == "reinstate" and r.get("reinstate"):
        why = "status action 8 (%s): every gate signed, but held by %s" % (
            words, ", ".join(h for h in r.get("holds") or [] if h != "paused") or "nothing")
    elif kind == "reinstate" and r.get("pausedFor") == "sign-off":
        why = "status action 8 (%s): a gate is still unsigned, so the sign-off pause holds" % words
    elif kind == "reinstate" and "catching up" in (r.get("holds") or []):
        why = "status action 8 (%s): an Engine catch-up: the live lead moves it, nothing to reinstate" % words
    elif kind == "reinstate" and "handing over" in (r.get("holds") or []):
        why = "status action 8 (%s): a Lead hand-over: a fresh lead resumes it, nothing to reinstate here" % words
    elif kind == "reinstate" and "paused" in (r.get("holds") or []) and r.get("pausedFor") == "quiet":
        # p69-4: a Stage quiet's drained pause holds as `paused`, so the pass starts nothing and the reinstate stays his
        # when the Stage's does not land (11-13)
        why = ("status action 8 (%s): paused for a Stage quiet: the Stage reinstates it when the quiet ends, else the "
               "reinstate is yours" % words)
    elif kind == "reinstate" and "paused" in (r.get("holds") or []):
        why = "status action 8 (%s): paused by you: the reinstate is yours" % words
    elif kind == "reinstate":
        why = "status action 8 (%s), but the plan reads no sign-off pause to reinstate" % words
    else:
        why = "status action %d (%s) held by %s" % (n, words, ", ".join(r.get("holds") or []) or "nothing")
    return None, why


def sign_off_repair(r):
    """True when a repair can ask the plan row r's pending sign-offs: it has some, canRepair, and no drain, Engine
    catch-up, Lead hand-over or pause but the sign-off pause holds it (repair runs approve-gates under no other pause;
    rounds' sign-off rule)."""
    holds = r.get("holds") or []
    return bool(r.get("pendingSignOffs")) and bool(r.get("canRepair")) and "draining" not in holds \
        and "catching up" not in holds and "handing over" not in holds \
        and ("paused" not in holds or r.get("pausedFor") == "sign-off")


def own_item(r, n):
    """(kind, why): what a big project's live rollout r gets at status action n once Lachy opens the project (ADR
    0061): live_item's item, else a repair when sign_off_repair holds, since only repair asks its sign-offs there (a
    sign-off-paused rollout with an unsigned gate reads action 8, which live_item gives nothing)."""
    kind, why = live_item(r, n)
    if kind is None and sign_off_repair(r):
        return "repair", "status action %d: %s waiting on its own session, which repair asks" % (
            n, plural(len(r["pendingSignOffs"]), "pending sign-off"))
    return kind, why


def waiting_on(M, rank, scan, vault):
    """{note: w}, one per scan project row: what of its open work the pass sees. w is {ready (graded Ready, no
    blockedBy), oneCalls, grills, decisions (his, over its One calls and Grills), orient, signOffs (pending on its live
    rollouts, pending_slugs), tasks[] (its rank rows, Drop rows left out: a Drop counts nothing, ADR 0077),
    rollouts[] (its scan rollout rows)}. A task is homed by its rank `home`, the first scan row of that name (the
    ranker's mapping); a rollout by rollout_home. A probe-bound One call or Grill (probe_bound, p68-1) counts in no
    decision count: its question waits on its probe, never on him."""
    first, out = {}, {}
    rows = {t["slug"]: t for t in rank["tasks"] if isinstance(t, dict) and isinstance(t.get("slug"), str)}
    for p in scan["projects"]:
        if isinstance(p, dict) and isinstance(p.get("note"), str):
            first.setdefault(p.get("name"), p)
            out[p["note"]] = {"ready": 0, "oneCalls": 0, "grills": 0, "decisions": 0, "orient": 0, "signOffs": 0,
                              "tasks": [], "rollouts": []}
    for t in rank["tasks"]:
        p = first.get(t.get("home")) if isinstance(t, dict) else None
        if p is None:
            continue
        w, grade = out[p["note"]], t.get("grade")
        if grade == "Drop":  # never on the pick list: no dueSoon, deadline or oldest from it (a doubt is a One call)
            continue
        w["tasks"].append(t)
        if grade == "Ready" and not t.get("blockedBy"):
            w["ready"] += 1
        elif grade in ("One call", "Grill") and probe_bound(rows, t.get("slug")) is None:
            w["oneCalls" if grade == "One call" else "grills"] += 1
            w["decisions"] += len(t.get("decisions") or [])
        elif grade == "Orient":
            w["orient"] += 1
    for r in sorted((x for x in scan["rollouts"] if isinstance(x, dict)), key=lambda x: str(x.get("slug"))):
        p = rollout_home(vault, scan, r)
        if p is not None and p.get("note") in out:
            out[p["note"]]["rollouts"].append(r)
            out[p["note"]]["signOffs"] += len(pending_slugs(M, scan, r))
    return out


def plural(n, word):
    return "%d %s%s" % (n, word, "" if n == 1 else "s")


def counts_text(e):
    """A pick entry's non-zero counts, in one phrase."""
    parts = [plural(e.get(k) or 0, word) for k, word in (("ready", "ready task"), ("decisions", "waiting decision"),
                                                         ("orient", "Orient task"), ("signOffs", "pending sign-off"),
                                                         ("heldItems", "held rollout item")) if e.get(k)]
    return ", ".join(parts) or "nothing counted"


def pick_fold(word):
    """A pick-list name as pick_match compares it: NFKD-normalised and case-folded, whitespace collapsed, wrapping
    quotes and `[[ ]]` dropped, then a trailing `.md` and trailing sentence marks."""
    s = " ".join(unicodedata.normalize("NFKD", str(word or "")).casefold().split())
    while True:
        t = s.strip().strip("\"'`“”‘’").strip()
        if t.startswith("[[") and t.endswith("]]"):
            t = t[2:-2].strip()
        if t == s:
            break
        s = t
    if s.endswith(".md"):
        s = s[:-3]
    return " ".join(s.rstrip(".!?").split())


def pick_match(entry, word):
    """True when `word` names the pick entry: its name, its link, its note or its note's stem, under pick_fold."""
    w = pick_fold(word)
    note = entry.get("note") or ""
    names = (entry.get("name"), entry.get("link"), note, note.rsplit("/", 1)[-1])
    return bool(w) and any(isinstance(x, str) and pick_fold(x) == w for x in names)


def pick_hits(pick, labels, word):
    """The pick entries `word` opens: the one whose option label (pickIndex: {label: note}) it is, under pick_fold,
    before any other reading, so a ticked label opens only its own option; else every entry pick_match names."""
    w = pick_fold(word)
    note = next((n for lb, n in labels.items() if w and pick_fold(lb) == w), None)
    if note is not None:
        return [e for e in pick if e["note"] == note]
    return [e for e in pick if pick_match(e, word)]


def typed_name(piece):
    """A typed piece with its lead-in (TYPED_LEAD: `also`, `and`, `plus`, `then`, `please`, then an optional `open`) and
    its tail (TYPED_TAIL: `too`, `as well`, `also`) cut, trailing sentence marks first, or None when nothing is cut or
    nothing is left: "Also open Chorus", "and Chorus" and "open Chorus too." each read "Chorus"."""
    s = str(piece or "").strip().rstrip(".!?").strip()
    t = TYPED_TAIL.sub("", TYPED_LEAD.sub("", s, count=1), count=1).strip()
    return t if t and t != s else None


def none_word(word):
    """True for a typed or ticked answer that opens nothing: PICK_NONE or one of NONE_WORDS."""
    return pick_fold(word) in {pick_fold(x) for x in NONE_WORDS + (PICK_NONE,)}


# ---- slices ------------------------------------------------------------------------------------------------------

def split_slugs(values):
    """Each repeated SLUG[,SLUG] value as one list of stripped, non-empty slugs, in the order given."""
    return [s.strip() for v in values or [] for s in v.split(",") if s.strip()]


def agent_cap(raw):
    """The session's agent cap: --cap when given (a positive integer, else exit 2), else AGENT_CAP_ENV when it holds
    one, else AGENT_CAP_DEFAULT. The env value is the harness's, so one that is not a positive integer reads as unset.
    isdecimal, never isdigit: a digit int() refuses (`²`) is a bad --cap (exit 2) or an unset env, never a traceback."""
    if raw is not None:
        if not raw.strip().isdecimal() or int(raw) < 1:
            fail(2, "--cap %s: not a positive whole number" % raw)
        return int(raw)
    env = (os.environ.get(AGENT_CAP_ENV) or "").strip()
    return int(env) if env.isdecimal() and int(env) >= 1 else AGENT_CAP_DEFAULT


def fit_agents(sizes, cap, rollouts):
    """orient-all § 2 step 4's first message under the agent cap: (groups, start). The status agents, one per scan
    rollout, take at most half the cap (cap // 2), so the grading agents keep a floor of the rest,
    cap - min(rollouts, cap // 2), however busy the estate; the grading groups are fixed when they start, while a status
    agent past the half can wait for an earlier agent to return (status.later). groups: the slices (their task counts,
    in slice order) grouped into at most that room, at least one while any slice is cut: the largest first, each to the
    group holding the fewest tasks (the lower index on a tie), so a big slice keeps an agent to itself and the small
    ones are batched; lists of slice indexes, each ascending, ordered by their first. start: the status agents that fit
    beside them, min(rollouts, cap - len(groups)), so room the grading agents leave unused goes to status."""
    k = min(cap - min(rollouts, cap // 2), len(sizes))
    groups, loads = [[] for _ in range(k)], [0] * k
    for i in sorted(range(len(sizes)), key=lambda i: (-sizes[i], i)):
        g = min(range(k), key=lambda g: (loads[g], g))
        groups[g].append(i)
        loads[g] += sizes[i]
    return sorted((sorted(g) for g in groups), key=lambda g: g[0]), min(rollouts, cap - k)


def cmd_slices(args):
    scan = read_scan(args.scan)
    cap = agent_cap(args.cap)
    M = Mods()
    today = scan.get("today")
    ranker = M.ER.Ranker(M.RT, M.ES, scan, None, None, [], superseding=args.superseding)
    ranker.index()
    wanted, not_gradeable = None, []
    if args.tasks:  # schedule § 1.5's graded set: only these, and why each named task that is not gradeable is not
        wanted, seen = set(), set()
        for raw in split_slugs(args.tasks):
            key = M.ER.slug_key(raw)
            if not key or key in seen:
                continue
            seen.add(key)
            slug = ranker.lower.get(key)
            if slug is None:
                not_gradeable.append({"slug": raw, "why": "not in the scan"})
            elif slug not in ranker.home:
                # A task the scan could not read carries the scan's why (`frontmatter does not parse (line N, key)`),
                # any other its skip reason; each its note.
                unread = ranker.unread.get(slug)
                row = {"slug": slug, "why": unread["why"] if unread else ranker.skip[slug]}
                note = (unread or ranker.tasks.get(slug) or {}).get("note")
                if isinstance(note, str):
                    row["note"] = note
                not_gradeable.append(row)
            else:
                wanted.add(slug)
    by_home = {}
    for slug in sorted(ranker.home):
        if wanted is None or slug in wanted:
            by_home.setdefault(ranker.home[slug]["name"], []).append(slug)
    plan, n = [], 0
    for p in scan["projects"]:
        if not isinstance(p, dict) or p.get("name") not in by_home or ranker.projects.get(p["name"]) is not p:
            continue
        n += 1
        name = p["name"]
        declared = set(x for x in (p.get("repos") or []) if isinstance(x, str))
        repos = [r for r in scan["repos"] if isinstance(r, dict) and declared & set(r.get("declared") or [])]
        tasks = [ranker.tasks[s] for s in by_home[name]]
        fname = "%02d-%s.json" % (n, project_slug(name) or "project")
        plan.append((fname, {"project": p, "tasks": tasks, "repos": repos, "today": today}))
    d = os.path.expanduser(args.dir)
    taken = [f for f, _ in plan if os.path.lexists(os.path.join(d, f))]
    if taken:
        fail(2, "%s already holds %s; slices never overwrite" % (d, ", ".join(taken)))
    try:
        os.makedirs(d, exist_ok=True)
        for fname, body in plan:
            with open(os.path.join(d, fname), "x", encoding="utf-8") as fh:
                fh.write(json.dumps(body, ensure_ascii=False, indent=2) + "\n")
    except OSError as e:
        fail(2, "cannot write the slices under %s: %s" % (d, e))
    out = {"homes": [{"project": b["project"]["name"], "note": b["project"].get("note"), "file": os.path.join(d, f),
                      "tasks": [t["slug"] for t in b["tasks"]]} for f, b in plan],
           "gradeable": len(ranker.home), "skipped": len(ranker.skip)}
    # The grading agents start beside one status agent per scan rollout (orient-all § 2 step 4), up to half the cap;
    # schedule's Pre-flight (--tasks) starts no status agent.
    rollouts = 0 if wanted is not None else len(scan["rollouts"])
    groups, start = fit_agents([len(b["tasks"]) for _, b in plan], cap, rollouts)
    out["cap"] = cap
    homes = out["homes"]
    out["agents"] = [{"files": [homes[i]["file"] for i in g], "tasks": sum(len(homes[i]["tasks"]) for i in g)}
                     for g in groups]
    if wanted is None:
        out["status"] = {"start": start, "later": rollouts - start}
    else:
        out["notGradeable"] = not_gradeable
    emit(out)


# ---- rounds ------------------------------------------------------------------------------------------------------

def label_for(k, full, recommended, numbered=False):
    """(label, shortened): the option's label, at most LABEL_MAX chars with the suffix counted; numbered, it carries
    its `k. ` prefix even when it fits (the pick list's twins)."""
    suffix = RECOMMENDED if recommended else ""
    prefix = "%d. " % k
    if len(full) + len(suffix) <= LABEL_MAX and not numbered:
        return full + suffix, False
    if numbered and len(prefix) + len(full) + len(suffix) <= LABEL_MAX:
        return prefix + full + suffix, False
    room = LABEL_MAX - len(prefix) - len(ELLIPSIS) - len(suffix)
    words, cut = full.split(), ""
    for w in words:
        nxt = (cut + " " + w) if cut else w
        if len(nxt) > room:
            break
        cut = nxt
    if not cut:
        cut = full[:room].rstrip()
    return prefix + cut + ELLIPSIS + suffix, True


def framing(d):
    """(suffix, descriptions): a rank decision's Framing (asking.md § 3, ADR 0054 d8). The suffix follows the question
    text: FILED_SAID when the decision carries a string `filed` (a task he filed, p83-1; FILED_SAID_UNDATED when it is
    empty), then PROBE_FOUND when it carries a string `probe` and `probeResult` (a landed probe's, p68-1; the result's
    trailing `.` and spaces cut first), then its `goal`, when it has one: "" with none. The descriptions, one per
    option in the decision's order (the recommendation first): with `stakes` (one non-empty line per option, as
    estate-rank.py passes it), each option's stakes line, the recommended one's ending " Recommended: <why>";
    without, the why on the recommendation and nothing on the rest (Rounds.options shows a bare label then)."""
    fulls = list(d.get("options") or [])
    why = d.get("why") or "the grader's recommendation"
    stakes = d.get("stakes")
    if isinstance(stakes, list) and fulls and len(stakes) == len(fulls) and \
            all(isinstance(x, str) and x.strip() for x in stakes):
        descs = [stakes[0].strip() + " Recommended: " + why] + [x.strip() for x in stakes[1:]]
    else:
        descs = [why] + ["" for _ in fulls[1:]]
    probe, result = d.get("probe"), d.get("probeResult")
    found = result.strip().rstrip(". ") if isinstance(result, str) else ""
    filed, suffix = d.get("filed"), ""
    if isinstance(filed, str):
        suffix = " " + (FILED_SAID.format(date=filed) if filed else FILED_SAID_UNDATED)
    if isinstance(probe, str) and probe.strip() and found:
        suffix += " " + PROBE_FOUND.format(probe=probe.strip(), result=found)
    goal = d.get("goal")
    suffix += " " + goal.strip() if isinstance(goal, str) and goal.strip() else ""
    return suffix, descs


def probe_bound(rows, slug, seen=None):
    """The probe a rank task waits on (p68-1), or None: the slug of its `blockedBy` row with why `probe`, else the
    probe a `held` row's dependency is bound to, followed recursively (seen guards a cycle). rows is the rank's tasks by
    slug."""
    seen = set() if seen is None else seen
    if slug in seen:
        return None
    seen.add(slug)
    for h in (rows.get(slug) or {}).get("blockedBy") or []:
        if not isinstance(h, dict):
            continue
        if h.get("why") == "probe":
            return h.get("slug")
        if h.get("why") == "held":
            got = probe_bound(rows, h.get("slug"), seen)
            if got:
                return got
    return None


class Rounds:
    def __init__(self, M, rank, scan, vroot, budget, top):
        self.M, self.rank, self.scan, self.vroot = M, rank, scan, vroot
        self.budget, self.top = budget, top
        self.rows = {t["slug"]: t for t in rank["tasks"] if isinstance(t, dict) and isinstance(t.get("slug"), str)}
        self._clear = {}
        self.vault = M.NA.Vault(vroot)
        self.open = {}  # the scan's open tasks by lower-case slug, the first one kept
        for t in scan["tasks"]:
            if isinstance(t, dict) and isinstance(t.get("slug"), str):
                self.open.setdefault(t["slug"].lower(), t)

    def home_of(self, slug):
        """A task's home: its rank row's, else its open scan row's first live project."""
        row = self.rows.get(slug)
        if row is not None:
            return row.get("home")
        t = self.open.get(str(slug or "").lower())
        return (t.get("projects") or [None])[0] if t else None

    def big(self, name):
        return own_of(self.scan, name)["own"]

    def big_dep(self, slug):
        """{project, slug} of the first big project's task a decision task waits on: a rank hold whose dependency is
        homed big, else a dependsOn link matched (ER.slug_key) to an open scan task, not in flight, homed big; or
        None. Such a task waits on that project's own session (ADR 0061), so this round never asks it."""
        row = self.rows.get(slug) or {}
        for h in row.get("blockedBy") or []:
            home = self.home_of(h.get("slug"))
            if home is not None and self.big(home):
                return {"project": home, "slug": h.get("slug")}
        for link in row.get("dependsOn") or []:
            t = self.open.get(self.M.ER.slug_key(link))
            home = (t.get("projects") or [None])[0] if t else None
            if t and not t.get("inFlight") and home is not None and self.big(home):
                return {"project": home, "slug": t["slug"]}
        return None

    # A hold this pass can clear: One call or Grill (asked in this round), or held by such a chain; never a hold on a
    # big project's task, whose decisions wait on its own session.
    def clears(self, slug, visiting):
        if slug in self._clear:
            return self._clear[slug]
        if slug in visiting:
            return False
        visiting.add(slug)
        ok = True
        for h in (self.rows.get(slug) or {}).get("blockedBy") or []:
            why = h.get("why")
            home = self.home_of(h.get("slug"))
            if home is not None and self.big(home):
                ok = False
                break
            if why in ("One call", "Grill"):
                continue
            if why == "held" and self.clears(h.get("slug"), visiting):
                continue
            ok = False
            break
        visiting.discard(slug)
        self._clear[slug] = ok
        return ok

    def task_note(self, slug):
        row = next((t for t in self.scan["tasks"] if isinstance(t, dict) and t.get("slug") == slug), None)
        return row.get("note") if row and isinstance(row.get("note"), str) else "Work/Tasks/%s.md" % slug

    def sign_offs(self):
        RR = self.M.RR
        out = []
        for r in sorted((x for x in self.scan["rollouts"] if isinstance(x, dict)), key=lambda x: str(x.get("slug"))):
            s = r.get("summary")
            slugs = pending_slugs(self.M, self.scan, r)
            needs = {e.get("slug") for e in (s.get("setAside") or [])
                     if isinstance(e, dict) and e.get("needsHuman")} if isinstance(s, dict) else set()
            own = is_own(rollout_home(self.vault, self.scan, r))
            for slug in slugs:
                rel = self.task_note(slug)
                text, gates, bounced, bounce = "", [], False, ""
                path = Path(os.path.join(self.vroot, *rel.split("/")))
                try:
                    note = RR.Note(path)
                    text = note.section_text(RR.GATE_PENDING_SECTION)
                    gates = [re.sub(r"^[-*]\s+", "", ln.strip()) for ln in text.split("\n") if ln.strip()]
                    bounced = note.has_heading(RR.GATE_BOUNCE_SECTION)
                    bounce = note.section_text(RR.GATE_BOUNCE_SECTION) if bounced else ""
                except (OSError, ValueError, UnicodeDecodeError):
                    pass
                if not isinstance(s, dict):
                    why = "status unread"
                elif s.get("pausedFor") == "catch-up" and (s.get("paused") or s.get("pause_requested")):
                    why = "catching up"   # an Engine catch-up (p54-14, either stamp): the lead's own move, never his
                elif s.get("pausedFor") == "hand-over" and (s.get("paused") or s.get("pause_requested")):
                    why = "handing over"   # a Lead hand-over (p55-5, either stamp): the engine's own, never his
                elif s.get("paused") and s.get("pausedFor") != "sign-off":
                    why = "paused"
                elif s.get("pause_requested"):
                    why = "draining"
                elif own:  # a big project's sign-off waits on its own session, whose repair asks it (ADR 0061)
                    why = OWN_SESSION
                elif slug in needs:
                    why = "needs you"
                else:
                    why = None
                out.append({"slug": slug, "rollout": r.get("slug"), "note": rel, "gateText": text, "gates": gates,
                            "bounced": bounced, "bounce": bounce, "ask": why is None and bool(gates), "why":
                            why if why or gates else "no gates under %s" % RR.GATE_PENDING_SECTION})
        return out

    def live(self):
        out = []
        for r in sorted((x for x in self.scan["rollouts"] if isinstance(x, dict)), key=lambda x: str(x.get("slug"))):
            s = r.get("summary") if isinstance(r.get("summary"), dict) else None
            counts = (s or {}).get("counts") or {}
            home = rollout_home(self.vault, self.scan, r)
            out.append({"slug": r.get("slug"), "note": r.get("note"), "project": (home or {}).get("name"),
                        "ownSession": is_own(home), "shape": r.get("shape"),
                        "progress": (s or {}).get("progress"), "paused": (s or {}).get("paused"),
                        "pausedFor": (s or {}).get("pausedFor"),
                        "pauseRequested": bool((s or {}).get("pause_requested")),
                        "awaitingSignOff": bool((s or {}).get("awaitingSignOff")),
                        "live": (counts.get("running") or 0) + (counts.get("integrating") or 0),
                        "pendingSignOffs": list((s or {}).get("pendingSignOffs") or []), "error": r.get("error")})
        return out

    def run(self):
        ER = self.M.ER
        sign = self.sign_offs()
        asked = [x for x in sign if x["ask"]]
        so_min = len(asked) * ER.REVIEW_MINUTES["signOff"]
        left = self.budget - so_min
        one_min = ER.DECISION_MINUTES["One call"]
        stages = []
        for d in self.rank["decisions"]:
            if not isinstance(d, dict) or self.big(d.get("home")):  # a big project's own session asks them
                continue
            kind = "one-call" if d.get("round") == "one-call" else "grill"
            mins = one_min * len(d.get("decisions") or []) if kind == "one-call" else d.get("minutes") or 0
            stages.append((0 if kind == "one-call" else 2, kind, d, mins))
        for u in self.rank["unpark"]:
            if isinstance(u, dict) and u.get("offer") and not self.parked_big(u):
                stages.append((1, "unpark", u, one_min))
        stages.sort(key=lambda x: x[0])  # stable: rank order inside each stage
        one_calls, unpark, grill, later, skipped = [], [], [], [], []
        mins = {"one-call": 0, "unpark": 0, "grill": 0}
        stopped = False
        for _, kind, item, m in stages:
            hold = self.big_dep(item["slug"]) if kind != "unpark" else None
            if hold is not None:
                skipped.append({"kind": kind, "slug": item["slug"], "blockedBy": item.get("blockedBy") or [],
                                "ownSession": hold})
                continue
            if kind != "unpark" and not self.clears(item["slug"], set()):
                skipped.append({"kind": kind, "slug": item["slug"], "blockedBy": item.get("blockedBy") or []})
                probe = probe_bound(self.rows, item["slug"])
                if probe:  # its question waits on the probe (p68-1): the first pass after it lands asks it
                    skipped[-1]["probe"] = probe
                continue
            if stopped or m > left:
                stopped = True
                later.append({"kind": kind, ("project" if kind == "unpark" else "slug"):
                              item["project"] if kind == "unpark" else item["slug"], "minutes": m})
                continue
            left -= m
            mins[kind] += m
            if kind == "one-call":
                one_calls.append({"slug": item["slug"], "home": item.get("home"), "minutes": m,
                                  "decision": (item.get("decisions") or [None])[0],
                                  "blockedBy": item.get("blockedBy") or []})
                if doubted(self.rows.get(item["slug"])):  # the ranker's `Drop this task?` (ADR 0077)
                    one_calls[-1]["drop"] = True
            elif kind == "grill":
                grill.append({"slug": item["slug"], "home": item.get("home"), "minutes": m,
                              "decisions": item.get("decisions") or [], "blockedBy": item.get("blockedBy") or []})
            else:
                unpark.append(item)
        questions, index = [], []
        for so in asked:
            self.sign_off_q(so, questions, index)
        for oc in one_calls:
            self.one_call_q(oc, questions, index)
        for u in unpark:
            self.unpark_q(u, questions, index)
        texts = [q["question"] for q in questions]
        if len(set(texts)) != len(texts):
            fail(2, "two questions share a text; every question must open with its own [[slug]] or [[project]]")
        asks = [questions[i:i + QUESTIONS_MAX] for i in range(0, len(questions), QUESTIONS_MAX)]
        top = [{"rank": t.get("rank"), "slug": t.get("slug"), "home": t.get("home"), "grade": t.get("grade"),
                "shape": t.get("shape"), "size": t.get("size"), "leverage": t.get("leverage"),
                "dueSoon": t.get("dueSoon"), "deadline": t.get("deadline"), "review": t.get("review"),
                "blockedBy": t.get("blockedBy") or []}
               for t in self.rank["tasks"] if isinstance(t, dict) and t.get("rank") is not None
               and not self.big(t.get("home"))][:self.top]
        used = so_min + mins["one-call"] + mins["unpark"] + mins["grill"]
        return {"schema": SCHEMA, "today": self.rank.get("today") or today_of(self.scan), "budget": self.budget,
                "top": top, "live": self.live(), "signOffs": sign, "oneCalls": one_calls, "unpark": unpark,
                "grill": grill, "later": later, "skipped": skipped, "asks": asks, "index": index,
                "minutes": {"signOffs": so_min, "oneCalls": mins["one-call"], "unpark": mins["unpark"],
                            "grill": mins["grill"], "used": used, "budget": self.budget},
                "ownSession": self.own_session(), "warnings": self.warnings(),
                "waitsOn": [dict(rollout=r["slug"], **w) for r in self.scan["rollouts"] if isinstance(r, dict)
                            for w in r.get("waitsOn") or []]}

    def parked_big(self, u):
        """True for an Unpark row of a big project: no offer here, it sits last on the pick list (ADR 0061)."""
        row = next((p for p in self.scan["projects"] if isinstance(p, dict) and p.get("note") == u.get("note")), None)
        return is_own(row) if row is not None else self.big(u.get("project"))

    def own_session(self):
        """One row per big project with anything waiting on its own session, in scan order."""
        waits = waiting_on(self.M, self.rank, self.scan, self.vault)
        offers = {u.get("note"): bool(u.get("offer")) for u in self.rank["unpark"] if isinstance(u, dict)}
        out = []
        for p in self.scan["projects"]:
            if not is_own(p) or p.get("note") not in waits:
                continue
            w, o = waits[p["note"]], p["ownSession"]
            row = {"project": p.get("name"), "note": p["note"], "by": o.get("by"), "repo": o.get("repo")}
            row.update({k: w[k] for k in ("ready", "oneCalls", "grills", "decisions", "orient", "signOffs")})
            row["unpark"] = offers.get(p["note"], False)
            if any(row[k] for k in ("ready", "oneCalls", "grills", "orient", "signOffs", "unpark")):
                out.append(row)
        return out

    def warnings(self):
        """One line per project whose `orient:` key is neither own nor sweep: its design record decides."""
        out = []
        for p in self.scan["projects"]:
            o = p.get("ownSession") if isinstance(p, dict) else None
            if isinstance(o, dict) and "invalid" in o:
                out.append("[[%s]] (%s): orient: %s is neither own nor sweep, so its design record decides: %s" % (
                    p.get("name"), p.get("note"), json.dumps(o["invalid"], ensure_ascii=False),
                    "big" if o.get("own") is True else "small"))
        return out

    @staticmethod
    def options(fulls, descriptions, recommend):
        opts, labels = [], []
        for k, (full, desc) in enumerate(zip(fulls, descriptions), 1):
            label, short = label_for(k, full, recommend and k == 1)
            if short:
                desc = full + (" — " + desc if desc and desc != full else "")
            opts.append({"label": label, "description": desc or full})
            labels.append(label)
        return opts, labels

    def sign_off_q(self, so, questions, index):
        n = len(so["gates"])
        text = "[[%s]] in [[%s]]: sign off its %d gated input%s, shown verbatim above?" % (
            so["slug"], so["rollout"], n, "" if n == 1 else "s")
        if so["bounced"]:
            text += (" The plan judge bounced this plan (ADR 0038): its feedback is under %s."
                     % self.M.RR.GATE_BOUNCE_SECTION)
        # no pick: the authorisation is his (ADR 0008)
        descs = ["Signs exactly: " + " · ".join(so["gates"]), "Leaves it set aside; nothing is written"]
        opts, labels = self.options(SIGN_OFF_OPTIONS, descs, False)
        questions.append({"question": text, "header": HEADERS["sign-off"], "multiSelect": False, "options": opts})
        index.append({"question": text, "kind": "sign-off", "slug": so["slug"], "rollout": so["rollout"],
                      "note": so["note"], "labels": labels, "texts": list(SIGN_OFF_OPTIONS), "recommended": None,
                      "bounced": so["bounced"]})

    def one_call_q(self, oc, questions, index):
        d = oc["decision"] or {}
        fulls = [o for o in d.get("options") or []]
        suffix, descs = framing(d)
        text = "[[%s]] %s%s" % (oc["slug"], d.get("question") or "", suffix)
        opts, labels = self.options(fulls, descs, True)
        row = self.rows.get(oc["slug"]) or {}
        questions.append({"question": text, "header": HEADERS["one-call"], "multiSelect": False, "options": opts})
        entry = {"question": text, "kind": "one-call", "slug": oc["slug"], "note": row.get("note"), "labels": labels,
                 "texts": fulls, "recommended": fulls[0] if fulls else None}
        if d.get("fork"):
            entry["fork"] = d["fork"]
        if oc.get("drop"):
            entry["drop"] = True
        index.append(entry)

    def unpark_q(self, u, questions, index):
        p = next((x for x in self.scan["projects"] if isinstance(x, dict) and x.get("note") == u.get("note")), {})
        open_tasks = [t for t in p.get("tasks") or [] if isinstance(t, str)]
        n, ready = len(open_tasks), u.get("ready") or 0
        names = ", ".join(open_tasks[:KILL_NAMES_MAX]) + (
            " and %d more" % (n - KILL_NAMES_MAX) if n > KILL_NAMES_MAX else "")
        sw = u.get("snoozeWrite") or {}
        # no pick: parking is his standing call (ADR 0041)
        text = "[[%s]]: %s. Unpark, snooze or kill it?" % (
            u["project"], u.get("why") or "parked with %d ready task%s" % (ready, "" if ready == 1 else "s"))
        descs = ["status: queued; its Ready, unheld work starts this pass",
                 "asked again after %s, or sooner if its Ready work grows past %s"
                 % (sw.get("snoozed_until"), sw.get("snoozed_ready")),
                 "Mark done (done: true); its %d open task%s left unhomed%s" % (
                     n, " is" if n == 1 else "s are", ": " + names if names else "")]
        opts, labels = self.options(("unpark", "snooze", "kill"), descs, False)
        questions.append({"question": text, "header": HEADERS["unpark"], "multiSelect": False, "options": opts})
        index.append({"question": text, "kind": "unpark", "project": u["project"], "note": u.get("note"),
                      "labels": labels, "texts": ["unpark", "snooze", "kill"], "recommended": None,
                      "snoozeReady": sw.get("snoozed_ready")})


def cmd_rounds(args):
    rank, scan = read_rank(args.rank), read_scan(args.scan)
    M = Mods()
    apply_needs_you(M, scan, args.needs_you)
    vroot = vault_root(args.vault, scan)
    emit(Rounds(M, rank, scan, vroot, args.budget, args.top).run())


# ---- plan --------------------------------------------------------------------------------------------------------

class TaskIndex:
    """reconcile-rollout _scan's dependency index, read lazily: the stem (lower-cased) of every note under Work/Tasks,
    Archive included, to (path, RR.Note), a root copy preferred over an archived one. RR._fold_unit and RR._dep_status
    read it only through get(), so only the notes a dependency names are parsed."""

    def __init__(self, RR, tasks_dir):
        self.RR, self.tasks_dir, self.paths, self.found = RR, tasks_dir, {}, {}
        if tasks_dir.is_dir():
            for p in sorted(tasks_dir.rglob("*.md")):
                self.paths.setdefault(p.stem.lower(), []).append(p)

    def get(self, key, default=None):
        if key not in self.found:
            self.found[key] = None
            for p in sorted(self.paths.get(key, ()), key=lambda x: x.parent != self.tasks_dir):
                try:
                    self.found[key] = (p, self.RR.Note(p))
                    break
                except (OSError, ValueError):
                    continue
        got = self.found[key]
        return default if got is None else got


class Plan:
    def __init__(self, M, rank, scan, vroot, decided, unparked, signed, status):
        self.M, self.rank, self.scan, self.vroot = M, rank, scan, vroot
        self.rows = {t["slug"]: t for t in rank["tasks"] if isinstance(t, dict) and isinstance(t.get("slug"), str)}
        self.decided = {s for s, t in self.rows.items() if t.get("grade") == "Ready"} | set(decided)
        # A doubt answered Drop it (ADR 0077): its note records the answer, so it is dropped whatever --decided says.
        self.dropped = self.dropped_of()
        self.decided -= self.dropped
        self.unparked = set(unparked)
        self.signed = set(signed)
        self.status = status
        self._clear, self._deps, self._index, self._vault = {}, {}, None, None
        self.open = {}  # the scan's tasks (open: not landed, not archived) by lower-case slug, the first one kept
        for t in self.scan["tasks"]:
            if isinstance(t, dict) and isinstance(t.get("slug"), str):
                self.open.setdefault(t["slug"].lower(), t)
        # An answer that defers (p63-3): its task is undecided, listed once in waits[], never in a run.
        self.waits = self.waits_of()
        self.decided -= set(self.waits)

    def index(self):
        if self._index is None:
            self._index = TaskIndex(self.M.RR, Path(self.vroot) / self.M.NA.TASKS_DIR)
        return self._index

    def dropped_of(self):
        """The rank rows the ranker doubted out of Drop (doubted()) whose note's latest recorded `Drop this task?` answer
        (ER.drop_answer) is Drop it, dated the rank's `today`: this pass's answer, never a past pass's on a doubt he did
        not reach this time. Only those notes are read; one that cannot be read is not dropped (the fork's preflight
        fails closed on it)."""
        out, today = set(), self.rank.get("today")
        for slug, t in self.rows.items():
            if not doubted(t) or not isinstance(t.get("note"), str):
                continue
            try:
                with open(os.path.join(self.vroot, *t["note"].split("/")), encoding="utf-8") as f:
                    got = self.M.ER.drop_answer(f.read())
            except (OSError, ValueError):
                continue
            if got == (self.M.ER.DROP_OPTIONS[0], today):
                out.add(slug)
        return out

    def waits_of(self):
        """{slug: why} for each decided task whose latest recorded answer to one of its rank decisions defers
        (DEFER_RE), why WAIT_WHY over the first such. Only a decided task with decisions[] is read: its note (the vault
        joined to its rank row's `note`), each decision's latest `- <question> → <answer>` bullet of decision_bullets,
        the question folded and a leading link to its own task cut as record writes it, the answer with record's
        ` (asked at …; recommended: …)` trail cut. A note that cannot be read, or a decision with no bullet, defers
        nothing (Pre-flight's unrecorded check holds the rest). A big project's task is never read: its own session asks
        and schedules it."""
        out = {}
        for slug in sorted(self.decided):
            if self.big_task(slug):  # its own session asks and schedules it (ADR 0061): --decided changes nothing of it
                continue
            t = self.rows.get(slug) or {}
            decisions = [d for d in t.get("decisions") or [] if isinstance(d, dict) and isinstance(d.get("question"), str)]
            if not decisions or not isinstance(t.get("note"), str):
                continue
            try:
                with open(os.path.join(self.vroot, *t["note"].split("/")), encoding="utf-8") as f:
                    lines = f.read().splitlines()
            except (OSError, ValueError):
                continue
            bullets = decision_bullets(lines)[1]
            name = os.path.basename(t["note"])[:-3]
            for d in decisions:
                q = without_self_link(fold(d["question"]), name, self.M.ER.slug_key)
                lead = "- %s → " % q
                got = [b[len(lead):] for b in bullets if b.startswith(lead)]
                answer = DECISION_TRAIL.sub("", got[-1]).strip() if got else ""
                if answer and DEFER_RE.match(answer):
                    out[slug] = WAIT_WHY.format(question=q, answer=answer)
                    break
        return out

    def vault(self):
        """The vault's NA.Vault, built once: the owners read and rollout_home resolve through it."""
        if self._vault is None:
            self._vault = self.M.NA.Vault(self.vroot)
        return self._vault

    def deps(self, slug):
        """[(dependency, why)], in dependsOn[] order: each dependency that would hold the task's rollout row, read as
        the module docstring's plan paragraph on dependencies says. DEP_UNSCHEDULED marks one needed (an open scan
        task, not in flight, that a scheduled entry must hold); DEP_DROPPED and DEP_MISSING one that never lands."""
        if slug in self._deps:
            return self._deps[slug]
        RR, out = self.M.RR, []
        for link in (self.rows.get(slug) or {}).get("dependsOn") or []:
            key = self.M.ER.slug_key(link)
            t = self.open.get(key)
            if t is None:
                if not key or RR._dep_status(key, self.index())[0]:
                    continue
                t = self.open.get(RR._fold_unit(key, self.index())[0].lower())
            if t is None:
                found = self.index().get(key)
                dep = (found[0].stem, DEP_DROPPED) if found else (key, DEP_MISSING)
            elif t.get("inFlight"):
                continue
            else:
                dep = (t["slug"], DEP_DROPPED if t["slug"] in self.dropped else DEP_UNSCHEDULED)
            if all(d != dep[0] for d, _ in out):
                out.append(dep)
        self._deps[slug] = out
        return out

    def big_task(self, slug):
        """True when the task is homed in a big project (ADR 0061): its rank row's home, else its open scan row's."""
        row = self.rows.get(slug)
        t = self.open.get(str(slug or "").lower())
        home = row.get("home") if row is not None else ((t.get("projects") or [None])[0] if t else None)
        return home is not None and own_of(self.scan, home)["own"]

    def home_unparked(self, slug):
        t = self.rows.get(slug) or {}
        note = next((r.get("note") for r in self.rank["runs"] if slug in (r.get("ready") or [])
                     + (r.get("waiting") or []) + (r.get("blocked") or [])), None)
        return t.get("home") in self.unparked or (note is not None and note in self.unparked)

    def clear(self, slug, visiting):
        """Every hold on the task clears this pass."""
        if slug in self._clear:
            return self._clear[slug]
        if slug in visiting:
            return False
        visiting.add(slug)
        ok = True
        for h in (self.rows.get(slug) or {}).get("blockedBy") or []:
            d, why = h.get("slug"), h.get("why")
            if self.big_task(d):  # a big project's own session schedules it, never this pass
                good = False
            elif why in ("One call", "Grill"):
                good = d in self.decided and self.clear(d, visiting)
            elif why == "held":
                good = self.clear(d, visiting)
            elif why == "parked":
                good = self.home_unparked(d) and self.clear(d, visiting)
            else:
                good = False
            if not good:
                ok = False
                break
        visiting.discard(slug)
        self._clear[slug] = ok
        return ok

    def clear_one(self, h):
        d, why = h.get("slug"), h.get("why")
        if self.big_task(d):
            return False
        if why in ("One call", "Grill"):
            return d in self.decided and self.clear(d, set())
        if why == "held":
            return self.clear(d, set())
        if why == "parked":
            return self.home_unparked(d) and self.clear(d, set())
        return False

    def origin_of(self, root):
        """The scan repo row's GitHub <owner>/<name> at a parallel run's root, lower-cased, or None (ADR 0064: two parallel
        entries on one origin never share a batch)."""
        if not root:
            return None
        row = next((r for r in self.scan.get("repos") or [] if isinstance(r, dict) and r.get("path") == root), None)
        g = row.get("github") if row else None
        return g.lower() if isinstance(g, str) and g else None

    def choose(self, late):
        """(held, undecided, entries, waiting, lost): the runs chosen with every slug in `late` held. lost is the set
        of members the dependencies took; a waiting row that lost every member carries `_lost` for run() to word."""
        held, undecided, runs = {}, {}, []
        for order, run in enumerate(r for r in self.rank["runs"] if isinstance(r, dict)):
            slugs = sorted(set((run.get("ready") or []) + (run.get("waiting") or []) + (run.get("blocked") or []))
                           - self.dropped,  # a doubt answered Drop it is never a member, undecided or held
                           key=lambda s: (self.rows.get(s, {}).get("rank") is None,
                                          self.rows.get(s, {}).get("rank") or 0, s))
            parked = bool(run.get("parked"))
            unparked = parked and (run.get("project") in self.unparked or run.get("note") in self.unparked)
            members, lost = [], []
            if own_of(self.scan, run.get("project"))["own"]:
                # A big project's run waits on its own session (ADR 0061): every member listed, none held or
                # undecided here, and it never takes a root.
                runs.append((order, run, False, slugs, [], True, True))
                continue
            for s in slugs:
                t = self.rows.get(s) or {}
                if s in late:  # only ever a former member, so decided with every rank hold clear
                    lost.append(s)
                elif parked:
                    if t.get("grade") == "Ready" and not t.get("blockedBy"):
                        members.append(s)
                    elif unparked:  # a probe-bound one is held: its question waits on its probe (p68-1)
                        (undecided if t.get("grade") != "Ready" and not probe_bound(self.rows, s) else held)[s] = t
                elif s not in self.decided:
                    (held if probe_bound(self.rows, s) else undecided)[s] = t
                elif not self.clear(s, set()):
                    held[s] = t
                else:
                    members.append(s)
            # A run that waits whatever the root contest decides: parked, rootless or blocked.
            fixed = (parked and not unparked) or (run.get("shape") == "parallel" and not run.get("root")) \
                or bool(run.get("blockers"))
            runs.append((order, run, parked and not unparked, members, lost, fixed, False))
        # The pre-hold, before any root is contested: a member whose dependency can never go this pass, whatever the
        # contest decides, is held, transitively. Only a member of a run the contest can schedule may go.
        pool = {s for _, _, _, members, _, fixed, _ in runs if not fixed for s in members}
        while True:
            out = {s for s in pool if any(why != DEP_UNSCHEDULED or d not in pool for d, why in self.deps(s))}
            if not out:
                break
            pool -= out
        entries, waiting, roots, gone = [], [], {}, set()
        for order, run, still_parked, members, lost, fixed, big in runs:
            if not fixed:
                lost = lost + [s for s in members if s not in pool]
                members = [s for s in members if s in pool]
            for s in lost:
                held[s] = self.rows.get(s) or {}
                gone.add(s)
            why, after = None, []
            if big:
                why = {"kind": OWN_SESSION, "detail": "a big project (ADR 0061): its own session schedules its work; "
                       "tick it on the pick list to open it"}
            elif still_parked:
                why = {"kind": "parked", "detail": "the project is parked: its Unpark offer decides"}
            elif not members and lost:
                why = {"kind": DEP_UNSCHEDULED, "detail": None}  # worded by run() from the final schedule
            elif not members:
                why = {"kind": "nothing decided", "detail": "no member is decided with every hold clear"}
            elif run.get("shape") == "parallel" and not run.get("root"):
                kind = run.get("why") or "repo unknown"
                why = {"kind": kind, "detail": "a parallel run needs one declared repo to root it"
                       if kind == "repo unknown" else "the project declares no repos:"}
            elif run.get("blockers"):
                why = {"kind": "blocker", "detail": "; ".join("%s: %s" % (b.get("check"), b.get("why"))
                                                              for b in run["blockers"] if isinstance(b, dict))}
            elif run.get("shape") == "parallel":
                # The root contest: one run per projectSlug on a root. Another project's run there goes after the
                # better-ranked ones, so its fork's § 0 `clone` reads their notes and picks its own clone (p39-10).
                key = run.get("rolloutRoot") or run.get("root")
                took, slug = roots.setdefault(key, []), project_slug(run.get("project") or "")
                same = next((rid for rid, s in took if s == slug), None)
                if same is not None:
                    why = {"kind": "same root", "detail": "%s goes on %s" % (same, key)}
                else:
                    after = [rid for rid, _ in took]
                    took.append((run.get("id"), slug))
            row = {"run": run.get("id"), "project": run.get("project"), "note": run.get("note"),
                   "shape": run.get("shape"), "root": run.get("root"), "rolloutRoot": run.get("rolloutRoot"),
                   "members": members}
            if why:
                row["why"] = why
                if why["detail"] is None:
                    row["_lost"] = lost
                waiting.append(row)
                continue
            review = {k: sum((self.rows[m].get("review") or {}).get(k) or 0 for m in members)
                      for k in ("pr", "signOff", "eyeCheck", "minutes")}
            name = run.get("project") or ""
            row.update(projectSlug=project_slug(name), batchKeys=batch_keys(name), args="--tasks " + ",".join(members),
                       batch=None, review=review, origin=self.origin_of(run.get("root")), after=after, _order=order)
            entries.append(row)
        return held, undecided, entries, waiting, gone

    def run(self):
        # The pre-hold (choose) foresees every dependency that cannot go whatever the root contest decides. What it
        # cannot foresee is a dependency in a run that loses its root: its dependants are held after the contest, and
        # the runs are chosen again, since a run can lose every member and free its root. `late` only grows, so this
        # stops within one round per task, and the plan never flips back.
        late = {}
        while True:
            held, undecided, entries, waiting, gone = self.choose(late)
            scheduled = {m for e in entries for m in e["members"]}
            more = {}
            for e in entries:
                for m in e["members"]:
                    missing = [d for d, _ in self.deps(m) if d not in scheduled]
                    if missing:
                        more[m] = missing
            if not more:
                break
            late.update(more)

        def dep_holds(s):
            """Its dependency holds, read against the final schedule: only dependencies still not scheduled, or, when a
            later round scheduled every one, the ones it was held for, as DEP_LATE."""
            out = [{"slug": d, "why": why} for d, why in self.deps(s) if why != DEP_UNSCHEDULED or d not in scheduled]
            return out or [{"slug": d, "why": DEP_LATE} for d in late.get(s) or []]

        def probe_of(s, t):
            """{probe: <slug>} for a held One call or Grill bound to a probe (probe_bound, p68-1), else {}: only a
            question waits on a probe, so a Ready task held on a probe-bound dependency carries none."""
            probe = probe_bound(self.rows, s) if t.get("grade") in ("One call", "Grill") else None
            return {"probe": probe} if probe else {}

        for w in waiting:
            lost = w.pop("_lost", None)
            if lost is None:
                continue
            holds = [h for s in lost for h in dep_holds(s)]
            absent = sorted({h["slug"] for h in holds if h["why"] != DEP_LATE})
            if absent:
                w["why"]["detail"] = "every member left depends on a task no scheduled run holds: " + ", ".join(absent)
            else:
                w["why"] = {"kind": DEP_LATE, "detail": "every member left was held before its dependency was "
                            "scheduled, and goes next pass: " + ", ".join(sorted({h["slug"] for h in holds}))}
        # Batches: parallel entries take the lowest batch whose keys never meet theirs and that holds no entry on their
        # origin (ADR 0064: two schedule forks on one origin would each read § 0's clone before the other's note lands),
        # and after every batch of their after[] (its runs come earlier in rank order, so they hold a batch already);
        # serial ones follow, one each.
        batches, batch_of = [], {}
        for e in (x for x in entries if x["shape"] == "parallel"):
            keys = set(e["batchKeys"]) | ({"\0origin:" + e["origin"]} if e.get("origin") else set())
            floor = max((batch_of.get(r, 0) for r in e["after"]), default=0)
            for i, b in enumerate(batches):
                if i >= floor and not keys & b:
                    b |= keys
                    e["batch"] = i + 1
                    break
            else:
                batches.append(set(keys))
                e["batch"] = len(batches)
            batch_of[e["run"]] = e["batch"]
        n = len(batches)
        for e in (x for x in entries if x["shape"] != "parallel"):
            n += 1
            e["batch"] = n
        entries.sort(key=lambda e: (e["batch"], e["_order"]))
        order = ("run", "project", "note", "projectSlug", "batchKeys", "shape", "root", "rolloutRoot", "origin",
                 "after", "members", "args", "batch", "review")
        schedule = [{k: e[k] for k in order} for e in entries]
        rollouts = self.rollouts()
        pick = self.pick(rollouts)
        projects = {p.get("note"): p for p in self.scan["projects"] if isinstance(p, dict)}
        orient = [{"name": o.get("project"), "note": o.get("note"), "area": list((projects.get(o.get("note")) or {})
                   .get("area") or [])} for o in self.rank["orient"] if isinstance(o, dict)]
        run_of = {}
        for r in self.rank["runs"]:
            for s in (r.get("ready") or []) + (r.get("waiting") or []) + (r.get("blocked") or []):
                run_of[s] = r.get("id")
        out = {
            "schema": SCHEMA, "vault": self.vroot, "today": self.rank.get("today") or today_of(self.scan),
            "schedule": schedule, "waiting": waiting, "rollouts": rollouts,
            "reinstate": [r["slug"] for r in rollouts if r["reinstate"]], "orient": orient,
            "held": [dict({"slug": s, "run": run_of.get(s), "grade": t.get("grade"),
                           "blockedBy": [{"slug": h.get("slug"), "why": DEP_DROPPED} if h.get("slug") in self.dropped
                                         else h for h in t.get("blockedBy") or [] if not self.clear_one(h)]
                           + (dep_holds(s) if s in gone else [])}, **probe_of(s, t)) for s, t in sorted(held.items())],
            "undecided": [{"slug": s, "run": run_of.get(s), "grade": t.get("grade")}
                          for s, t in sorted(undecided.items()) if s not in self.waits],
            "waits": [{"slug": s, "run": run_of.get(s), "grade": self.rows[s].get("grade"), "why": why}
                      for s, why in sorted(self.waits.items())],
            "sessionLane": [{"slug": t["slug"], "home": t.get("home"), "grade": t.get("grade")}
                            for t in sorted(self.rows.values(), key=lambda t: t["slug"])
                            if t.get("shape") == "session" and t.get("grade") not in ("Orient", "Drop")
                            and t["slug"] not in self.dropped and not own_of(self.scan, t.get("home"))["own"]],
            self.M.ER.DROPPED: [{"slug": s, "run": run_of.get(s)} for s in sorted(self.dropped)],
            "pick": pick,
        }
        out.update(self.pick_ask(pick))
        return out

    def pick(self, rollouts):
        """orient-all § 7's pick list (ADR 0061), ranked: every big project with anything waiting on its own session
        (Ready unheld work, his decisions, Orient tasks, pending sign-offs, or a held live-rollout item: a live rollout
        of its own whose --status action gives an execute or repair item), and every small project with an Orient task
        (the rank's orient[], parked homes out). A small project's counts are its Orient tasks alone: the pass asks and
        schedules the rest of its work."""
        waits = waiting_on(self.M, self.rank, self.scan, self.vault())
        rows = {r["slug"]: r for r in rollouts}
        oriented = {o.get("note"): o for o in self.rank["orient"] if isinstance(o, dict)}
        captured = {}
        for t in self.scan["tasks"]:
            if isinstance(t, dict) and isinstance(t.get("slug"), str):
                c = str(t.get("captured") or "")[:10]
                captured.setdefault(t["slug"], c if ISO_DATE.fullmatch(c) else None)
        entries = []
        for p in self.scan["projects"]:
            w = waits.get(p.get("note")) if isinstance(p, dict) else None
            if w is None:
                continue
            big = is_own(p)
            if big:
                tasks = w["tasks"]
                items = {}  # each live rollout of its own that opening it starts an item for (own_item)
                for r in w["rollouts"]:
                    slug = r.get("slug")
                    kind = own_item(rows[slug], self.status[slug])[0] \
                        if slug in self.status and slug in rows else None
                    if kind:
                        items[slug] = kind
                counts = {"ready": w["ready"], "decisions": w["decisions"], "orient": w["orient"],
                          "signOffs": w["signOffs"], "heldItems": len(items)}
                mine = [r.get("slug") for r in w["rollouts"]]
                asks = [s for s, kind in items.items() if kind == "repair" and sign_off_repair(rows[s])]
            elif p["note"] in oriented:
                slugs = set(oriented[p["note"]].get("tasks") or [])
                tasks = [t for t in w["tasks"] if t.get("slug") in slugs]
                counts = {"ready": 0, "decisions": 0, "orient": len(tasks), "signOffs": 0, "heldItems": 0}
                mine, asks = [], []
            else:
                continue
            weight = sum(counts.values())
            if not weight:
                continue
            dates = sorted((t.get("deadline") or {}).get("date") for t in tasks
                           if isinstance(t.get("deadline"), dict) and isinstance(t["deadline"].get("date"), str))
            olds = sorted(c for c in (captured.get(t.get("slug")) for t in tasks) if c)
            e = {"name": p.get("name"), "note": p["note"], "own": big, "by": (p.get("ownSession") or {}).get("by"),
                 "parked": bool(p.get("parked")), "crowned": p.get("standing") == "crowned",
                 "dueSoon": any(t.get("dueSoon") for t in tasks), "deadline": dates[0] if dates else None}
            e.update(counts)
            e.update(weight=weight, oldest=olds[0] if olds else None, rollouts=mine, signOffRepairs=asks)
            entries.append(e)
        entries.sort(key=lambda e: (e["parked"], not e["dueSoon"], (e["deadline"] or "") if e["dueSoon"] else "",
                                    not e["crowned"], -e["weight"], -e["ready"], e["oldest"] is None, e["oldest"] or "",
                                    str(e["name"]), e["note"]))
        # Two notes of one name (two SEO.md in different folders): each is linked by its note's path, which names
        # it alone, in its option, its orient prompt and its session's title.
        folds = {}
        for e in entries:
            folds[pick_fold(e["name"])] = folds.get(pick_fold(e["name"]), 0) + 1
        for e in entries:
            twin = folds[pick_fold(e["name"])] > 1 and e["note"].lower().endswith(".md")
            e["link"] = e["note"][:-3] if twin else e["name"]
        return entries

    @staticmethod
    def pick_ask(pick):
        """{pickAsk, pickIndex}: the pick list as one AskUserQuestion `questions` array of one multiSelect question,
        the top PICK_MAX entries and PICK_NONE; with no entry, pickAsk is [] and pickIndex null."""
        if not pick:
            return {"pickAsk": [], "pickIndex": None}
        opts, labels, names, notes = [], [], [], []
        for k, e in enumerate(pick[:PICK_MAX], 1):
            link = e.get("link") or e["name"]
            label = label_for(k, e["name"], False)[0]
            # A name another entry shares (a twin: its link is its note's path) is numbered, every one of them, the
            # first included; so is a none word, and any label already taken.
            if link != e["name"] or none_word(label) or pick_fold(label) in {pick_fold(x) for x in labels}:
                label = label_for(k, e["name"], False, numbered=True)[0]
            if e["own"]:
                starts = "its orient session, which asks its One calls and Grills and schedules its rollout"
                if e["heldItems"]:
                    starts += ", and its %s" % plural(e["heldItems"], "held rollout item")
                if e.get("signOffRepairs"):
                    starts += ". Its pending sign-offs are asked by the repair it starts"
            else:
                starts = "its orient session"
            opts.append({"label": label, "description": "[[%s]]: %s. Opening it starts %s." % (
                link, counts_text(e), starts)})
            labels.append(label)
            names.append(e["name"])
            notes.append(e["note"])
        opts.append({"label": PICK_NONE, "description": PICK_NONE_DESCRIPTION})
        return {"pickAsk": [{"question": PICK_QUESTION, "header": HEADERS["pick"], "multiSelect": True, "options": opts}],
                "pickIndex": {"question": PICK_QUESTION, "labels": labels + [PICK_NONE], "names": names + [None],
                              "notes": notes + [None]}}

    def rollouts(self):
        RR, ER = self.M.RR, self.M.ER
        rows = [r for r in self.scan["rollouts"] if isinstance(r, dict)]
        named = {ER.slug_key(r["supersedes"]) for r in rows if r.get("supersedes")}
        owners = {}
        vault = self.vault()
        for t in self.scan["tasks"]:
            if isinstance(t, dict) and t.get("rollout") and isinstance(t.get("note"), str):
                owner = vault.note(os.path.join(*t["note"].split("/"))).get("owner")
                if isinstance(owner, str) and owner.strip():
                    owners.setdefault(ER.slug_key(t["rollout"]), set()).add(owner.strip())
        asks = {}   # the sign-offs § 4's round asks, by rollout: Rounds.sign_offs, the one copy of its `ask` rule
        for so in Rounds(self.M, self.rank, self.scan, self.vroot, 0, TOP_DEFAULT).sign_offs():
            if so["ask"]:
                asks.setdefault(so["rollout"], []).append(so["slug"])
        out = []
        for r in sorted(rows, key=lambda x: str(x.get("slug"))):
            s = r.get("summary") if isinstance(r.get("summary"), dict) else None
            note, stamped, shape = None, False, "parallel"
            try:
                note = RR.Note(Path(os.path.join(self.vroot, *str(r.get("note")).split("/"))))
                stamped, shape = RR._start_unattended(note), RR._shape(note)
            except (OSError, ValueError, UnicodeDecodeError):
                pass
            counts = (s or {}).get("counts") or {}
            holds = set()
            if r.get("supersededBy"):
                holds.add("superseded")
            if ER.slug_key(r.get("slug") or "") in named:
                holds.add("lineage")
            if not is_five(r.get("protocolVersion")):
                holds.add("version")
            if s and s.get("incomplete"):
                holds.add("incomplete")
            if shape == "serial":
                holds.add("serial")
            catching = bool(s and s.get("pausedFor") == "catch-up" and (s.get("paused") or s.get("pause_requested")))
            if catching:
                holds.add("catching up")   # an Engine catch-up (p54-14): the live lead's own move, no reinstate
            handing = bool(s and s.get("pausedFor") == "hand-over" and (s.get("paused") or s.get("pause_requested")))
            if handing:
                holds.add("handing over")   # a Lead hand-over (p55-5): a fresh lead resumes it, no reinstate here
            if s and s.get("paused") and not catching and not handing:
                holds.add("paused")
            if s and s.get("pause_requested") and not catching and not handing:
                holds.add("draining")
            if (counts.get("running") or 0) + (counts.get("integrating") or 0) > 0:
                holds.add("live queue")
            if stamped:
                holds.add("start stamp")
            if s is None:
                holds.add("status unread")
            holds = [h for h in HOLDS if h in holds]
            pending = [x for x in (s or {}).get("pendingSignOffs") or [] if isinstance(x, str)]
            reinstate = bool(s and s.get("awaitingSignOff") and all(p in self.signed for p in pending))
            home = rollout_home(vault, self.scan, r)
            row = {"slug": r.get("slug"), "note": r.get("note"), "project": (home or {}).get("name"),
                   "projectNote": (home or {}).get("note"), "ownSession": is_own(home), "shape": shape,
                   "projectRoot": r.get("projectRoot"), "pausedFor": (s or {}).get("pausedFor"),
                   "pendingSignOffs": pending, "roundAsks": asks.get(r.get("slug"), [])}
            mine = owners.get(ER.slug_key(r.get("slug") or ""))
            if mine:
                row["owners"] = sorted(mine)
            row.update(holds=holds, canExecute=not holds or (reinstate and holds == ["paused"]),
                       canRepair=not (set(holds) & NO_REPAIR), reinstate=reinstate)
            out.append(row)
        return out


def cmd_plan(args):
    rank, scan = read_rank(args.rank), read_scan(args.scan)
    if args.assume_answered and not args.rounds:
        fail(2, "--assume-answered needs --rounds")
    if args.rounds and not args.assume_answered:
        fail(2, "--rounds is read only with --assume-answered (the dry run)")
    decided = list(args.decided or [])
    if args.rounds:
        r = read_json(args.rounds, "rounds", SCHEMA)
        decided += [x.get("slug") for x in (r.get("oneCalls") or []) + (r.get("grill") or [])
                    if isinstance(x, dict) and isinstance(x.get("slug"), str)]
    status = parse_status(args.status, {r.get("slug") for r in scan["rollouts"] if isinstance(r, dict)}, "scan")
    M = Mods()
    apply_needs_you(M, scan, args.needs_you)
    vroot = vault_root(args.vault, scan)
    emit(Plan(M, rank, scan, vroot, decided, args.unparked or [], args.signed or [], status).run())


# ---- sessions ----------------------------------------------------------------------------------------------------

def queue_row1(M, note):
    """(alias, folder) of the `## Queue` table's first data row, read with leg.py's own row grammar, or (None, None)."""
    LEG = M.LEG
    found = note._section_bounds(LEG.QUEUE)
    if found is None:
        return None, None
    lines, start, end = found
    for k in range(start + 1, end):
        cells = LEG.split_cells(lines[k])
        if len(cells) < 3 or not LEG.LINK_RE.search(cells[1]):
            continue
        m = LEG.LAUNCH_RE.match(cells[2])
        return (m.group(1), m.group(2)) if m else (None, None)
    return None, None


def orient_folder(M, TP, index, home, qual, vault, entry, lf):
    """(cwd, cwdFrom, notStarted) for an opened pick entry's orient item: the header's Orient items rungs, the first that
    answers; with none, (None, None, the `no folder: ` line). `lf` is (load_launch_folders' data, its path, its error)."""
    rel = entry["note"]
    link = entry.get("link") if isinstance(entry.get("link"), str) else entry["name"]
    t = index.by_rel.get(rel.replace("/", os.sep))  # None: not a live project note (archived, done, gone)
    misses = []
    if t is not None:
        repo = TP.first_qualifying(t, qual)
        if repo:
            return repo, "home", None
        misses.append("home: no qualifying repo")
        if t.area:
            folder = os.path.join(home.projects, t.area, t.name)
            if os.path.isdir(folder):
                return folder, "projects", None
            misses.append("projects: %s missing" % home.tilde(folder))
        else:
            misses.append("projects: no area")
    else:
        misses.append("%s is not a live project note" % rel)
    alias = M.RR._scalar(vault.note(rel).get("launch"))
    if not alias or alias.lower() == "claude":
        misses.append("launch: no alias")
    else:
        folder, why = M.SC.resolve_launch(link, alias, *lf)
        if folder:
            return folder, "launch", None
        misses.append("launch: %s" % why)
    if t is not None:
        projects = M.RT.real(home.projects)
        for d in t.declared:
            pruned = set(os.path.relpath(d, projects).split(os.sep)) & TP.PROJECTS_PRUNE
            if TP.strictly_below(d, projects) and not pruned and os.path.isdir(d):
                return d, "repos", None
        misses.append("repos: no declared folder below ~/Projects")
    return None, None, "no folder: " + "; ".join(misses)


def cmd_sessions(args):
    plan = read_json(args.plan, "plan", PLAN_SCHEMA)
    for key in ("rollouts", "orient", "schedule", "pick"):
        if not isinstance(plan.get(key), list):
            fail(2, "the plan %s has no %s list" % (args.plan, key))
    rollouts = {r["slug"]: r for r in plan["rollouts"] if isinstance(r, dict) and isinstance(r.get("slug"), str)}
    status = parse_status(args.status, rollouts, "plan")
    pick = [e for e in plan["pick"] if isinstance(e, dict) and isinstance(e.get("note"), str)]
    pidx = plan.get("pickIndex") if isinstance(plan.get("pickIndex"), dict) else {}
    labels = {lb: n for lb, n in zip(pidx.get("labels") or [], pidx.get("notes") or [])
              if isinstance(lb, str) and isinstance(n, str)}
    hits = lambda word: pick_hits(pick, labels, word)  # noqa: E731
    opened, unmatched = set(), []
    for raw in args.open or []:  # each label ticked on the pick list
        if none_word(raw):
            continue
        got = hits(raw)
        if not got:
            fail(2, "--open %s: no project on the plan's pick list is named so" % raw)
        opened |= {e["note"] for e in got}
    # A piece names a project whole, or after its lead-in and tail are cut (typed_name), by the same rules either way.
    named = lambda word: hits(word) or (hits(typed_name(word)) if typed_name(word) else [])  # noqa: E731
    for raw in args.typed or []:  # his typed words: each piece whole first, then split on " and "
        for piece in (x.strip() for x in re.split(r"[,;\r\n]+", raw)):
            if not piece or none_word(piece):
                continue
            got = named(piece)
            if got:
                opened |= {e["note"] for e in got}
                continue
            for part in (x.strip() for x in re.split(r"\s+and\s+", piece, flags=re.I)):
                if not part or none_word(part):
                    continue
                got = named(part)
                if got:
                    opened |= {e["note"] for e in got}
                elif part not in unmatched:
                    unmatched.append(part)
    opened_rollouts = {r for e in pick if e["note"] in opened for r in e.get("rollouts") or []}
    M = Mods(leg=True)
    RR, NA = M.RR, M.NA
    vroot = vault_root(args.vault, plan)
    tasks_dir = os.path.realpath(os.path.join(vroot, NA.TASKS_DIR))
    vault = NA.Vault(vroot)
    today = today_of(plan)
    wrote = []
    for p in args.wrote or []:
        full = os.path.realpath(os.path.expanduser(p))
        if os.path.dirname(full) != tasks_dir or not full.endswith(".md") or not os.path.isfile(full):
            fail(2, "--wrote %s: not a note directly in %s" % (p, tasks_dir))
        wrote.append(full)
    items = []
    for full in wrote:
        slug = os.path.basename(full)[:-3]
        rel = os.path.relpath(full, vault.root).replace(os.sep, "/")
        try:
            note = RR.Note(Path(full))
        except (OSError, ValueError, UnicodeDecodeError) as e:
            fail(2, "--wrote %s: %s" % (full, e))
        if RR._shape(note) == "serial":
            alias, folder = queue_row1(M, note)
            bad = None
            try:   # ADR 0067 d2: a chain in Chain copies opens Leg 1 in row 1's folder inside its copy
                pairs = M.SC.read_chain_copies(note)
            except ValueError as e:
                pairs, bad = None, "chain_copies: %s: fix the note" % e
            copy = M.SC.copy_folder(folder, pairs) if pairs and folder else None
            items.append({"kind": "leg", "rollout": slug, "note": rel, "title": titled("Leg 1: %s" % slug),
                          "cwd": copy or (os.path.expanduser(folder) if folder else None), "alias": alias,
                          "launch": M.LEG.launch_line(alias, folder, copy) if alias and folder else None,
                          "prompt": "/thread:execute [[%s]]\nLeg 1 of the serial chain; the brief is the rollout "
                                    "note: %s" % (slug, full),
                          "tldr": "Leg 1 of the serial rollout orient-all scheduled this pass. It works the chain's "
                                  "first tasks and hands the rest on.",
                          "manual": bool(bad) or not alias or alias.startswith("cx-") or not folder,
                          "why": bad or "written this pass"})
        else:
            m = RR.PROJECT_ROOT_RE.search(note._body)
            cwd = os.path.expanduser(m.group(1).strip()) if m else None
            items.append({"kind": "execute", "rollout": slug, "note": rel, "title": titled("Execute: %s" % slug),
                          "cwd": cwd, "prompt": "/thread:execute [[%s]]" % slug,
                          "tldr": "Runs the parallel rollout orient-all scheduled this pass, to the end.",
                          "manual": cwd is None, "why": "written this pass"})
    executes, repairs, left, asking = [], [], [], set()
    for slug in sorted(rollouts):
        r = rollouts[slug]
        n = status.get(slug)
        if n is None:
            left.append({"rollout": slug, "action": None, "holds": r.get("holds") or [], "why": "status unread"})
            continue
        big = r.get("ownSession") is True
        # A big project's rollout also gets a repair for its pending sign-offs (own_item): only repair asks them.
        kind, why = own_item(r, n) if big else live_item(r, n)
        root = os.path.expanduser(r["projectRoot"]) if r.get("projectRoot") else None
        if kind and big and slug not in opened_rollouts:
            # A big project's item waits until he ticks the project on the pick list (ADR 0061).
            left.append({"rollout": slug, "action": n, "holds": r.get("holds") or [], "why": OWN_HELD, "held": kind})
        elif kind == "execute":
            executes.append({"kind": "execute", "rollout": slug, "note": r.get("note"),
                             "title": titled("Execute: %s" % slug), "cwd": root,
                             "prompt": "/thread:execute [[%s]]" % slug,
                             "tldr": "Moves a live rollout on, as its status report recommends.",
                             "manual": root is None, "why": why})
        elif kind == "repair":
            if big and sign_off_repair(r):  # this repair asks its sign-offs (repair § 1), whatever sent it
                asking.add(slug)
            only = STATUS_ACTIONS[n][0] != "repair"  # sent by its sign-offs alone (own_item), not by status
            repairs.append({"kind": "repair", "rollout": slug, "note": r.get("note"),
                            "title": titled("Repair: %s" % slug), "cwd": root, "prompt": "/thread:repair [[%s]]" % slug,
                            "tldr": "Asks a live rollout's pending sign-offs, held for its project's own session."
                            if only else "Sorts out a live rollout that status says needs repair.",
                            "manual": root is None, "why": why})
        else:
            left.append({"rollout": slug, "action": n, "holds": r.get("holds") or [], "why": why})
    orients = []
    projects = {}
    for full in wrote:
        rel = os.path.relpath(full, vault.root)
        for link in NA.links_in(vault.note(rel).get("projects")):
            prel, why = vault.resolve_project(link, link=True)
            if prel:
                projects.setdefault(prel.replace(os.sep, "/"), []).append(os.path.basename(full)[:-3])
    picked = [e for e in pick if e["note"] in opened and isinstance(e.get("name"), str)]
    repaired = {x["rollout"] for x in repairs}
    if picked:  # the folder rungs' readers, only when an orient item is built
        TP = load("thread_placement", THREAD_PLACEMENT_PY)
        home = M.RT.Home()
        index = M.RT.Index(vault)
        qual = TP.qualifying(M.RT.real(os.path.join(home.root, "repos")))
        lf_path = os.path.expanduser(args.launch_folders or M.RT.LAUNCH_FOLDERS_DEFAULT)
        lf, lf_err = M.SC.load_launch_folders(lf_path)
    for e in picked:  # only the projects ticked on the pick list, in its order
        link = e.get("link") if isinstance(e.get("link"), str) else e["name"]
        cwd, cwd_from, not_started = orient_folder(M, TP, index, home, qual, vault, e, (lf, lf_path, lf_err))
        lines = ["/thread:orient [[%s]]" % link]
        for slug in projects.get(e["note"], []):
            lines.append("orient-all wrote [[%s]] for this project on %s and is starting its execute; leave that "
                         "rollout to it, its tasks are in flight." % (slug, today))
        # One line per repair the pass starts on a rollout of this project (p71-5): that repair asks the rollout's
        # stops, so the orient's § 3.7 leaves them to it; a big entry's rollouts are its own, a small one's the plan
        # rows its note homes.
        mine = (e.get("rollouts") or []) if e.get("own") is True else \
            [s for s in sorted(rollouts) if rollouts[s].get("projectNote") == e["note"]]
        for slug in mine:
            if slug in asking:
                lines.append(SIGN_OFF_LINE.format(rollout=slug, gates=", ".join(
                    "[[%s]]" % g for g in rollouts[slug]["pendingSignOffs"])))
            elif slug in repaired:
                lines.append(REPAIR_LINE.format(rollout=slug))
        if e.get("own") is True:
            lines.append(PICK_LINE.format(date=today, counts=counts_text(e)))
        else:
            gates = [g for slug in mine for g in rollouts[slug].get("roundAsks") or [] if isinstance(g, str)]
            if gates:
                lines.append(ROUND_LINE.format(gates=", ".join("[[%s]]" % g for g in gates)))
            lines.append(PICK_LINE_SMALL.format(date=today, orient=plural(e.get("orient") or 0, "Orient task")))
        item = {"kind": "orient", "project": e["name"], "note": e["note"], "title": titled("Orient: %s" % link),
                "cwd": cwd, "cwdFrom": cwd_from, "prompt": "\n".join(lines),
                "tldr": "Orients this project in its own session: ticked on the pick list, it asks its own decisions "
                        "and schedules its own rollout.",
                "manual": cwd is None, "why": "ticked on the pick list"}
        if cwd is None:
            item["notStarted"] = not_started
        orients.append(item)
    emit({"schema": SCHEMA, "today": today, "items": items + executes + repairs + orients, "left": left,
          "unmatched": unmatched})


# ---- rank-stamp (ADR 0067 d9) ---------------------------------------------------------------------------------------

def queue_slugs(M, note):
    """The slugs the `## Queue` table's rows link, in order, read with leg.py's own row grammar."""
    LEG, out = M.LEG, []
    found = note._section_bounds(LEG.QUEUE)
    if found is None:
        return out
    lines, start, end = found
    for k in range(start + 1, end):
        cells = LEG.split_cells(lines[k])
        m = LEG.LINK_RE.search(cells[1]) if len(cells) >= 3 else None
        if m:
            out.append(m.group(1).strip())
    return out


def cmd_rank_stamp(args):
    rank = read_rank(args.rank)
    plan = read_json(args.plan, "plan", PLAN_SCHEMA)
    if not isinstance(plan.get("rollouts"), list):
        fail(2, "the plan %s has no rollouts list" % args.plan)
    M = Mods(leg=True)
    RR, LEG, SC, ER = M.RR, M.LEG, M.SC, M.ER
    LEG.rr, LEG.sc = RR, SC   # order_key and parse_log read through them, as leg.py's main sets them
    vroot = vault_root(args.vault, plan)
    tasks_dir = os.path.realpath(os.path.join(vroot, M.NA.TASKS_DIR))
    rel = lambda full: os.path.relpath(full, vroot).replace(os.sep, "/")  # noqa: E731
    wrote = []
    for p in args.wrote or []:
        full = os.path.realpath(os.path.expanduser(p))
        if os.path.dirname(full) != tasks_dir or not full.endswith(".md") or not os.path.isfile(full):
            fail(2, "--wrote %s: not a note directly in %s" % (p, tasks_dir))
        if full not in wrote:
            wrote.append(full)
    at_ts = None
    if args.at is not None:
        at_ts = RR._parse_ts(args.at)
        if at_ts is None or not re.match(r"\d{4}-\d{2}-\d{2}T", args.at.strip()):
            fail(2, "--at %r is not an ISO time" % args.at)
    stamp_of = lambda note: SC.read_estate_rank(note, RR._parse_ts)  # noqa: E731
    live, excluded = [], []
    for r in plan["rollouts"]:
        if not isinstance(r, dict) or not isinstance(r.get("note"), str):
            continue
        full = os.path.realpath(os.path.join(vroot, *r["note"].split("/")))
        if full in wrote:
            continue
        holds = r.get("holds") if isinstance(r.get("holds"), list) else []
        why, note = None, None
        if not os.path.isfile(full):
            why = "gone"
        else:
            try:
                note = RR.Note(Path(full))
            except (OSError, ValueError, UnicodeDecodeError) as e:
                why = "unreadable: %s" % e
        if why is None and RR._status(note) in M.NA.DEAD_STATUSES:   # the vault grammar's one dead set: done, dropped
            why = RR._status(note)
        if why is None and ("superseded" in holds or RR._valued(note.get("superseded_by"))):
            why = "superseded"
        if why is None and "lineage" in holds:
            why = "lineage"
        if why is not None:
            excluded.append({"note": rel(full), "why": why})
            continue
        began = next((e["stamp"] for e in LEG.parse_log(note) if e["kind"] == "began"), None)
        live.append((LEG.order_key(os.path.basename(full)[:-3], began, stamp_of(note), note.get("captured")), full,
                     note))
    live.sort(key=lambda x: x[0])
    ranks = {}
    for t_ in rank["tasks"]:
        if isinstance(t_, dict) and isinstance(t_.get("slug"), str) and isinstance(t_.get("rank"), int) \
                and not isinstance(t_.get("rank"), bool):
            k = ER.slug_key(t_["slug"])
            ranks[k] = min(ranks.get(k, t_["rank"]), t_["rank"])
    new = []
    for i, full in enumerate(wrote):
        try:
            note = RR.Note(Path(full))
        except (OSError, ValueError, UnicodeDecodeError) as e:
            fail(2, "--wrote %s: %s" % (full, e))
        members = [ER.slug_key(s) for s in queue_slugs(M, note)]
        members += [p.stem.lower() for p, _n in RR._scan(Path(full), Path(tasks_dir))[0]]
        best = min((ranks[s] for s in members if s in ranks), default=None)
        new.append(((best is None, best or 0, i), full, note))
    new.sort(key=lambda x: x[0])
    stamps = [s["ts"] for s in (stamp_of(n) for _k, _f, n in live) if s]
    latest = max(stamps) if stamps else None
    if at_ts is not None:
        if latest is not None and at_ts.timestamp() < latest:
            fail(2, "--at %s is earlier than a live rollout's estate_rank_at: a pass time is never earlier than a live "
                    "stamp" % args.at)
        pass_at = at_ts
    else:
        pass_at = datetime.datetime.now().astimezone().replace(microsecond=0)
        if latest is not None and pass_at.timestamp() <= latest:
            pass_at = datetime.datetime.fromtimestamp(int(latest) + 1).astimezone()
    at = pass_at.isoformat(timespec="seconds")
    stamped, unchanged, failed, not_reached = [], [], None, []
    for n, (_k, full, note) in enumerate(live + new, 1):
        if failed is not None:
            not_reached.append(rel(full))
            continue
        was = stamp_of(note)
        if was is not None and was["n"] == n and was["at"] == at:
            unchanged.append(rel(full))
            continue
        if not args.dry_run:
            try:
                note.set("estate_rank", str(n), after=("shape", "protocol_version"))
                note.set("estate_rank_at", '"%s"' % at, after=("estate_rank",))
                note.save()   # under the note lock, re-applied to a fresh read: an edit made since the read is kept
            except (OSError, ValueError) as e:
                failed = {"note": rel(full), "why": "%s: %s" % (type(e).__name__, e)}
                continue
        stamped.append({"note": rel(full), "rank": n, "was": {"n": was["n"], "at": was["at"]} if was else None})
    emit({"schema": SCHEMA, "at": at, "stamped": stamped, "unchanged": unchanged, "excluded": excluded,
          "failed": failed, "notReached": not_reached, "dryRun": bool(args.dry_run)})
    return 1 if failed is not None else 0


# ---- record ------------------------------------------------------------------------------------------------------

def body_headings(lines, first):
    """[(index, stripped text)] of every `## ` line from `first` on, outside a fence."""
    out, fence = [], False
    for i in range(first, len(lines)):
        ln = lines[i].rstrip("\r\n")
        if FENCE.match(ln):
            fence = not fence
            continue
        if not fence and ln.startswith("## "):
            out.append((i, ln.strip()))
    return out


def section_span(lines, first, heading):
    """(heading index, end index) of the first `heading` outside a fence, or None."""
    heads = body_headings(lines, first)
    for k, (i, text) in enumerate(heads):
        if text == heading:
            return i, heads[k + 1][0] if k + 1 < len(heads) else len(lines)
    return None


def decision_bullets(lines):
    """(body, bullets) of a note's lines: body the index of its first line below the frontmatter (0 with none), bullets
    each line under any `## Decisions (asked ahead <date>)` heading (DECISIONS_HEADING, any date) outside a fence,
    folded, in note order, so the last bullet for a question is its latest answer (record appends). The one walk of
    record's bullets: Pre-flight's unrecorded() and plan's waits_of both read them so."""
    asked = DECISIONS_HEADING.split("{date}")[0]  # `## Decisions (asked ahead `, any date
    body, bullets, fence, heading = 0, [], False, ""
    if lines and lines[0].strip() == "---":
        body = next((i + 1 for i in range(1, len(lines)) if lines[i].strip() == "---"), len(lines))
    for ln in lines[body:]:
        if FENCE.match(ln):
            fence = not fence
            continue
        if fence:
            continue
        if ln.startswith("## "):
            heading = ln.strip()
        elif heading.startswith(asked):
            bullets.append(fold(ln))
    return body, bullets


def insert_last(lines, span, line):
    """`line` placed after the section's last non-blank line (just under its heading, after a blank, when empty)."""
    h, end = span
    last = max((i for i in range(h + 1, end) if lines[i].strip()), default=None)
    if last is None:
        return lines[:h + 1] + ["\n", line + "\n"] + lines[h + 1:]
    if not lines[last].endswith("\n"):
        lines = lines[:last] + [lines[last] + "\n"] + lines[last + 1:]
    return lines[:last + 1] + [line + "\n"] + lines[last + 1:]


SELF_LINK = re.compile(r"\[\[([^\[\]]*)\]\](?:\s+|$)")


def without_self_link(q, slug, slug_key):
    """The folded question with a leading link to its own task (`[[<slug>]] `, as a rounds index text opens) cut, so
    the bullet never links the note to itself and the bare question reads as the same answer."""
    m = SELF_LINK.match(q)
    return q[m.end():] if m and slug_key("[[%s]]" % m.group(1)) == slug.lower() else q


def latest_end_forks(lines, span):
    """(index, forks) of the last `orient end:` line in the section, or (None, [])."""
    hit = None
    for i in range(span[0] + 1, span[1]):
        if END_MARK in lines[i]:
            hit = i
    if hit is None:
        return None, []
    forks = []
    for piece in lines[hit].rstrip("\r\n").split(FORK_MARK)[1:]:
        forks.append(fold(re.split(r";\s*evidence:|;", piece, maxsplit=1)[0]))
    return hit, forks


class Refusal(Exception):
    """A record refusal: its exit code and its one `estate-dispatch:` line (nothing written)."""

    def __init__(self, code, reason):
        super().__init__(reason)
        self.code = code


def decided_bullet(q, a, by, owner, why):
    """DECIDED_BULLET, its `: {why}` dropped when there is no why."""
    form = DECIDED_BULLET if why else DECIDED_BULLET.replace(": {why}", "")
    return form.format(question=q, answer=a, by=by, owner=owner, why=why or "")


def record_core(M, vault, task, question, answer, today, by, recommended=None, fork=None, owner=None, why=None,
                superseding=None):
    """(status, line): one answer, or with `owner` one call made for Lachy, into its task note (the module docstring's
    record paragraph). status is `recorded` or `no-change`, line what `record` prints. Raises Refusal on every record
    refusal, the file byte-identical. Shared by `record` and `decided-for-you --write`."""
    NA, ES = M.NA, M.ES
    q, a = fold(question), fold(answer)
    rec = fold(recommended) if recommended is not None else None
    fork = fold(fork) if fork is not None else None
    why = fold(why) if why is not None else None
    for flag, v in (("--question", q), ("--answer", a), ("--recommended", rec), ("--fork", fork)):
        if v == "":
            raise Refusal(2, "%s is empty" % flag)
    try:
        rel = vault.resolve_task(task)
    except NA.Refused as e:
        raise Refusal(2, str(e))
    shown = rel.replace(os.sep, "/")
    q = without_self_link(q, os.path.basename(rel)[:-3], M.ER.slug_key)
    if q == "":
        raise Refusal(2, "--question is empty once its leading [[%s]] is stripped" % os.path.basename(rel)[:-3])
    note = NA.Note.load(os.path.join(vault.root, rel))
    if note.fm is None:
        raise Refusal(2, "%s: %s" % (shown, note.error))
    if "task" not in NA.tags_of(note):
        raise Refusal(2, "%s is not a task note" % shown)
    st = NA.status_of(note)
    if st not in NA.OPEN_STATUSES:
        raise Refusal(2, "%s is at status %s, not Active; a decision is written only into Active work" % (shown, st or "none"))
    link = ES.first_link(NA, note.get("rollout"))
    if ES.in_flight(st, ES.link_live(NA, vault, link)) and not ES.still_to_start(st, link, superseding):
        raise Refusal(2, "%s is in flight (vault-grammar.md § In flight); its run owns the note, so the answer is not "
                         "written" % shown)
    lines = list(note.lines)
    first = note.span[1] + 1
    notes = section_span(lines, first, NOTES_HEADING)
    ruled = False
    if fork is not None:
        end_at, forks = latest_end_forks(lines, notes) if notes else (None, [])
        if fork not in forks:
            raise Refusal(2, "%s: its latest orient end line names no `fork for Lachy: %s`" % (shown, fork))
        tail = " orient ruling: %s → %s" % (fork, a)
        ruled = any(ln.rstrip("\r\n").endswith(tail) for ln in lines[end_at + 1:notes[1]])
    if owner is not None:  # a call made for Lachy (ADR 0054 d3): its own heading and preamble, never ## Decisions
        bullet = decided_bullet(q, a, by, owner, why)
        heading = DECIDED_HEADING.format(date=today.isoformat())
        opening = heading + "\n\n" + DECIDED_PREAMBLE + "\n\n" + bullet + "\n"
    else:
        bullet = DECISION_BULLET.format(question=q, answer=a, recommended=rec, by=by)
        heading = DECISIONS_HEADING.format(date=today.isoformat())
        opening = heading + "\n\n" + bullet + "\n"
    span = section_span(lines, first, heading)
    has = span is not None and any(lines[i].rstrip("\r\n") == bullet for i in range(span[0] + 1, span[1]))
    if has and (fork is None or ruled):
        return "no-change", "%s: %s → %s [no-change]" % (shown, q, a)
    if fork is not None and not ruled:
        stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        lines = insert_last(lines, notes, RULING_LINE.format(stamp=stamp, fork=fork, answer=a))
    if not has:
        span = section_span(lines, first, heading)
        if span is not None:
            lines = insert_last(lines, span, bullet)
        else:
            text = "".join(lines)
            if text and not text.endswith("\n"):
                text += "\n"
            if text and not text.endswith("\n\n"):
                text += "\n"
            lines = NA.split_lines(text + opening)
    try:
        note.save("".join(lines))
    except OSError as e:
        raise Refusal(2, "cannot write %s: %s" % (shown, e))
    return "recorded", "recorded %s: %s → %s" % (shown, q, a)


def cmd_record(args):
    if args.owner is not None and args.fork is not None:
        fail(2, "--fork is never a call made for Lachy: an open fork stays his (ADR 0054), so --owner takes no --fork")
    if args.owner is not None and args.recommended is not None:
        fail(2, "--recommended goes only with an answer: a call made for Lachy (--owner) is the call itself, "
                "so --owner takes no --recommended")
    if args.owner is None and args.recommended is None:
        fail(2, "--recommended is required for an answer (only a call made for Lachy, --owner, goes without)")
    if args.owner is None and args.by not in RECORD_BY:
        fail(2, "--by %s writes only a call made for Lachy (--owner); an answer is recorded --by %s"
             % (args.by, " or ".join(RECORD_BY)))
    if args.owner is None and args.why is not None:
        fail(2, "--why goes only with --owner")
    for flag, v in (("--question", args.question), ("--answer", args.answer), ("--recommended", args.recommended),
                    ("--fork", args.fork)):
        if v is not None and fold(v) == "":
            fail(2, "%s is empty" % flag)
    M = Mods()
    vroot = os.path.expanduser(args.vault)
    if not os.path.isdir(vroot):
        fail(3, "no vault at %s" % vroot)
    try:
        _, line = record_core(M, M.NA.Vault(vroot), args.task, args.question, args.answer, args.today, args.by,
                              recommended=args.recommended, fork=args.fork, owner=args.owner,
                              why=args.why, superseding=args.superseding)
    except Refusal as e:
        fail(e.code, str(e))
    sys.stdout.write(line + "\n")


# ---- drop (ADR 0077 d4) ------------------------------------------------------------------------------------------

def drop_core(M, vault, task, today, by, what=None, why=None, answer=None, dry_run=False, superseding=None):
    """(status, line): the Drop grade's archive move on one task note (the module docstring's drop paragraph), status
    `dropped`, `no-change` or `would`. `answer` (his answer's why, `--task`) words the Notes line as dropped at his answer;
    else `what` (duplicates [[of]] | stale) and `why` (the grade's) do. Raises Refusal on every refusal, the file
    byte-identical. Mirrors record_core, its `superseding` exception to In flight included."""
    NA, ES = M.NA, M.ES
    try:
        rel = vault.resolve_task(task)
    except NA.Refused as e:
        raise Refusal(2, str(e))
    shown = rel.replace(os.sep, "/")
    note = NA.Note.load(os.path.join(vault.root, rel))
    if note.fm is None:
        raise Refusal(2, "%s: %s" % (shown, note.error))
    if "task" not in NA.tags_of(note):
        raise Refusal(2, "%s is not a task note" % shown)
    dropped = M.ER.DROPPED
    if dropped not in NA.DEAD_STATUSES:  # the grade's word must be a Landed status of the vault grammar to be written
        raise Refusal(2, "%s: %s is not a Landed status (next-action.py DEAD_STATUSES), so nothing is dropped"
                      % (shown, dropped))
    st = NA.status_of(note)
    if st == dropped:
        return "no-change", "%s: already dropped [no-change]" % shown
    if st not in NA.OPEN_STATUSES:
        raise Refusal(2, "%s is at status %s, not Active; only Active work is dropped" % (shown, st or "none"))
    link = ES.first_link(NA, note.get("rollout"))
    if ES.in_flight(st, ES.link_live(NA, vault, link)) and not ES.still_to_start(st, link, superseding):
        raise Refusal(2, "%s is in flight (vault-grammar.md § In flight); its run owns the note, so it is not dropped"
                      % shown)
    got = M.ER.drop_answer(note.text)
    if got is not None and got[0] != M.ER.DROP_OPTIONS[0]:
        raise Refusal(2, "%s: you kept it (%s on %s), so it is not dropped" % (shown, got[0], got[1]))
    if answer is None and M.ER.filed_mark(note.fm):
        raise Refusal(2, "%s: you filed it yourself, so only your own answer drops it" % shown)
    gone = M.ER.dropped_on(note.text)
    if gone is not None and got != (M.ER.DROP_OPTIONS[0], today.isoformat()):
        raise Refusal(2, "%s: you restored it after its drop on %s, so it is not dropped again until you answer %s"
                      % (shown, gone, M.ER.DROP_OPTIONS[0]))
    if answer is not None:
        line = DROP_LINE_ANSWER.format(today=today.isoformat(), by=by, why=fold(answer), undo=DROP_UNDO)
    else:
        line = DROP_LINE.format(today=today.isoformat(), by=by, what=what, why=fold(why) or "no reason given",
                                undo=DROP_UNDO)
    label = "at your answer" if answer is not None else what
    if dry_run:
        return "would", "would drop %s (%s)" % (shown, label)
    try:
        first = note.edited("status", dropped)
        both = NA.Note(note.path, first).edited("completed", today.isoformat())
    except NA.Refused as e:
        raise Refusal(2, str(e))
    want = dict(note.fm)
    want.update({"status": dropped, "completed": today.isoformat()})
    done = NA.Note(note.path, both)
    if done.fm != want:
        raise Refusal(2, "%s: the drop would change other frontmatter; left alone" % shown)
    lines = list(done.lines)
    span = section_span(lines, done.span[1] + 1, NOTES_HEADING)
    if span is not None:
        lines = insert_last(lines, span, line)
    else:
        text = "".join(lines)
        text += "" if not text or text.endswith("\n") else "\n"
        text += "" if not text or text.endswith("\n\n") else "\n"
        lines = NA.split_lines(text + NOTES_HEADING + "\n\n" + line + "\n")
    try:
        note.save("".join(lines))
    except OSError as e:
        raise Refusal(2, "cannot write %s: %s" % (shown, e))
    return dropped, "dropped %s (%s)" % (shown, label)


def cmd_drop(args):
    if (args.rank is None) == (args.task is None):
        fail(2, "give --rank FILE or --task SLUG|PATH, not both")
    if args.task is not None and (args.why is None or fold(args.why) == ""):
        fail(2, "--task needs --why, his answer's why")
    if args.rank is not None and args.why is not None:
        fail(2, "--why goes only with --task")
    rank = read_rank(args.rank) if args.rank is not None else None
    M = Mods()
    v = args.vault or ((rank or {}).get("scan") or {}).get("vault") or VAULT_DEFAULT
    vroot = os.path.expanduser(v) if isinstance(v, str) else os.path.expanduser(VAULT_DEFAULT)
    if not os.path.isdir(vroot):
        fail(3, "no vault at %s" % vroot)
    vault = M.NA.Vault(vroot)
    if args.task is not None:
        try:
            _, line = drop_core(M, vault, args.task, args.today, args.by, answer=args.why, dry_run=args.dry_run,
                                superseding=args.superseding)
        except Refusal as e:
            fail(e.code, str(e))
        sys.stdout.write(line + "\n")
        return 0
    refused = 0
    for d in rank.get("drop") if isinstance(rank.get("drop"), list) else []:
        if not isinstance(d, dict) or not isinstance(d.get("slug"), str):
            continue
        what = "duplicates [[%s]]" % d.get("of") if d.get("reason") == "duplicate" else "stale"
        try:
            _, line = drop_core(M, vault, d.get("note") or d["slug"], args.today, args.by, what=what, why=d.get("why"),
                                dry_run=args.dry_run, superseding=args.superseding)
        except Refusal as e:
            refused += 1
            sys.stderr.write("estate-dispatch: drop refused %s: %s\n" % (d["slug"], e))
            continue
        sys.stdout.write(line + "\n")
    return 1 if refused else 0


# ---- place (p83-1) -----------------------------------------------------------------------------------------------

def cmd_place(args):
    M = Mods()
    NA = M.NA
    vroot = os.path.expanduser(args.vault)
    if not os.path.isdir(vroot):
        fail(3, "no vault at %s" % vroot)
    vault = NA.Vault(vroot)
    try:
        rel = vault.resolve_task(args.task)
    except NA.Refused as e:
        fail(2, str(e))
    shown = rel.replace(os.sep, "/")
    note = NA.Note.load(os.path.join(vault.root, rel))
    if note.fm is None:
        fail(2, "%s: %s" % (shown, note.error))
    if "task" not in NA.tags_of(note):
        fail(2, "%s is not a task note" % shown)
    st = NA.status_of(note)
    if st in NA.DEAD_STATUSES:
        fail(2, "%s is %s; only open work has a place to agree to" % (shown, st))
    if not M.ER.filed_mark(note.fm):
        sys.stdout.write("%s: no %s: %s to remove [no-change]\n" % (shown, M.ER.FILED_BY, M.ER.FILED_BY_HIM))
        return
    try:
        placed = NA.Note(note.path, M.ER.cleared(NA, note, (M.ER.FILED_BY,), "taking %s off" % M.ER.FILED_BY))
    except NA.Refused as e:
        fail(2, str(e))
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    line = PLACE_LINE.format(stamp=stamp, by=args.by)
    lines = list(placed.lines)
    span = section_span(lines, placed.span[1] + 1, NOTES_HEADING)
    if span is not None:
        text = "".join(insert_last(lines, span, line))
    else:
        text = "".join(lines)
        text += "" if text.endswith("\n") else "\n"
        text += "" if text.endswith("\n\n") else "\n"
        text += NOTES_HEADING + "\n\n" + line + "\n"
    try:
        note.save(text)
    except OSError as e:
        fail(2, "cannot write %s: %s" % (shown, e))
    sys.stdout.write("placed %s\n" % shown)


# ---- decided-for-you ---------------------------------------------------------------------------------------------

def cmd_decided(args):
    rank = read_rank(args.rank)
    ER = load("thread_estate_rank", ESTATE_RANK_PY)
    slugs = split_slugs(args.tasks)
    if not slugs:
        fail(2, "--tasks names no task")
    if args.today is None:
        raw = rank.get("today")
        args.today = datetime.date.fromisoformat(raw) if isinstance(raw, str) and ISO_DATE.fullmatch(raw) \
            else datetime.date.today()
    rows = {}
    for t in rank["tasks"]:
        if isinstance(t, dict) and isinstance(t.get("slug"), str):
            rows.setdefault(ER.slug_key(t["slug"]), t)
    items, skipped, seen = [], [], set()
    for raw in slugs:
        k = ER.slug_key(raw)
        if not k or k in seen:
            continue
        seen.add(k)
        row = rows.get(k)
        if row is None:
            skipped.append({"slug": raw, "why": "not in the rank"})
            continue
        for d in row.get("decidedForYou") or []:
            if not isinstance(d, dict):
                continue
            items.append({"slug": row["slug"], "note": row.get("note"), "question": d.get("question"),
                          "answer": d.get("recommendation"), "options": list(d.get("options") or []),
                          "owner": d.get("owner"), "confidence": d.get("confidence"), "why": d.get("why")})
    out = {"schema": SCHEMA, "today": args.today.isoformat(), "items": items, "skipped": skipped, "written": [],
           "unchanged": [], "refused": []}
    if args.write:
        M = Mods()
        vroot = os.path.expanduser(args.vault)
        if not os.path.isdir(vroot):
            fail(3, "no vault at %s" % vroot)
        vault = M.NA.Vault(vroot)
        for it in items:
            try:
                if it["owner"] not in DECIDED_OWNERS:
                    raise Refusal(2, "owner %s is not one a call made for Lachy carries (%s)"
                                  % (json.dumps(it["owner"]), ", ".join(DECIDED_OWNERS)))
                status, _ = record_core(M, vault, it["slug"], it["question"] or "", it["answer"] or "", args.today,
                                        args.by, owner=it["owner"], why=it["why"], superseding=args.superseding)
            except Refusal as e:
                out["refused"].append({"slug": it["slug"], "question": it["question"], "why": str(e)})
                continue
            out["written" if status == "recorded" else "unchanged"].append({"slug": it["slug"], "question": it["question"]})
    emit(out)


# ---- log -------------------------------------------------------------------------------------------------------

def grade_fields(RRec, t, row, pass_id, digest):
    """One rank tasks[] entry as a `grade` line's fields (the docstring's log rule)."""
    decisions = t.get("decisions") if isinstance(t.get("decisions"), list) else []
    gates = []
    for g in t.get("gates") or []:
        if g not in gates:
            gates.append(g)
    f = {"pass": pass_id, "digest": digest, "project": t.get("home"), "grade": t.get("grade"),
         "agentGrade": t.get("agentGrade"), "shape": t.get("shape"), "size": t.get("size"), "decisions": len(decisions),
         "low": sum(1 for d in decisions if isinstance(d, dict) and d.get("confidence") == "low"),
         "held": bool(t.get("blockedBy")), "gates": gates}
    raised = [r.get("why") for r in t.get("raised") or [] if isinstance(r, dict)]
    if raised:
        f["raised"] = raised
    if t.get("rank") is not None:
        f["rank"] = t["rank"]
    link = (row or {}).get("rollout")
    if isinstance(link, str):
        try:
            slug = RRec.normalise_slug(link)
        except RRec.Refused:
            slug = None
        if slug and slug not in RRec.RESERVED:
            f["linked"] = slug
    return f


def grade_key(RRec, name):
    """(task, note): a rank task's Grade-log key. Its slug and no note (run_record's normalise_slug), else, for a titled
    vault note, title_key's key and the exact name kept as the line's note (p34-6). Refused when the name has no key."""
    try:
        return RRec.normalise_slug(name, "task"), None
    except RRec.Refused:
        return RRec.title_key(name), name


def logged(RRec):
    """{digest: {task: (pass, ts)}} of the grade lines already in grades.jsonl; a torn line is skipped, and a log that
    cannot be read (or an events dir that cannot be resolved) reads as empty."""
    out = {}
    try:
        path = os.path.join(RRec.events_dir(), RRec.GRADE_LOG + ".jsonl")
        with open(path, "rb") as fh:
            raw = fh.read().split(b"\n")
    except (OSError, ValueError):
        return out
    for line in raw:
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("kind") == "grade" and isinstance(d.get("digest"), str) \
                and isinstance(d.get("task"), str):
            out.setdefault(d["digest"], {}).setdefault(d["task"], (d.get("pass"), d.get("ts")))
    return out


def cmd_log(args):
    rank = read_rank(args.rank)
    scan = read_scan(args.scan)
    RRec = load("thread_run_record", RUN_RECORD_PY)
    rows = {r["slug"].lower(): r for r in scan["tasks"] if isinstance(r, dict) and isinstance(r.get("slug"), str)}
    tasks = [t for t in rank["tasks"] if isinstance(t, dict)]
    for t in tasks:
        if not isinstance(t.get("slug"), str):
            fail(2, "the rank %s has a task with no slug" % args.rank)
    key = sorted((t["slug"], str(t.get("grade")), str(t.get("agentGrade")), str(t.get("shape")), str(t.get("size")))
                 for t in tasks)
    text = json.dumps([os.path.realpath(args.rank), str(rank.get("today")), key], ensure_ascii=True)
    digest = hashlib.sha1(text.encode("ascii")).hexdigest()[:12]
    have = logged(RRec).get(digest, {})
    now = datetime.datetime.now(datetime.timezone.utc)
    pass_id = "g-%s-%s" % (now.strftime("%Y%m%dT%H%M%SZ"), secrets.token_hex(3))
    ts = now.strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % (now.microsecond // 1000)
    if have:  # complete the pass already begun: its id and ts
        pass_id, ts = sorted(have.values(), key=lambda x: (str(x[1]), str(x[0])))[0]
    keyed = []
    for t in tasks:
        try:
            keyed.append((t,) + grade_key(RRec, t["slug"]) + (None,))
        except RRec.Refused as e:
            keyed.append((t, None, None, str(e)))
    # A slug-named task holds its key first; a titled name whose key is already held is skipped, so two notes never
    # share one task's episodes.
    held = {task for _t, task, note, why in keyed if why is None and note is None}
    lines, skipped, kept = [], [], 0
    for t, task, note, why in keyed:
        if why is None and note is not None:
            if task in held:
                why = "its key %r is another graded task's" % task
            else:
                held.add(task)
        if why is not None:  # a name with no key of its own: skipped and named, never a refusal
            skipped.append(t["slug"])
            sys.stderr.write("estate-dispatch: skipped %s: %s\n" % (t["slug"], why))
            continue
        kept += 1
        fields = grade_fields(RRec, t, rows.get(t["slug"].lower()), pass_id, digest)
        if note is not None:
            fields["note"] = note
        for k in ("model", "effort"):  # what the graders ran on (p46-6); an empty flag records nothing
            if getattr(args, k):
                fields[k] = getattr(args, k)
        try:
            RRec.check(None, "grade", task, fields, ts=ts)
        except RRec.Refused as e:
            fail(2, "the run record refused the grade line for %s: %s; nothing written" % (t["slug"], e))
        if task not in have:
            lines.append((task, fields))
    if have and not lines:
        outcome = "exists %s (%d grade(s))" % (pass_id, kept)
    elif have:
        outcome = "completed %s: %d more" % (pass_id, len(lines))
    else:
        outcome = "logged %d grade(s), pass %s" % (len(lines), pass_id)
    if skipped:
        outcome += "; %d skipped (no key): %s" % (len(skipped), ", ".join(skipped))
    if args.dry_run:
        for task, fields in lines:
            print("would log grade %s: %s" % (task, json.dumps(fields, ensure_ascii=False, sort_keys=True)))
        print("dry run, nothing written: " + outcome)
        return
    for n, (task, fields) in enumerate(lines):
        if not RRec.emit(None, "grade", task, fields, ts=ts):
            fail(1, "wrote %d of %d grade line(s) of pass %s (run_record's warning above): a rerun completes it"
                 % (n, len(lines), pass_id))
    print(outcome)


# ---- preflight ---------------------------------------------------------------------------------------------------

def decision_of(d):
    """A rank decision as the index carries it: question, options (the recommendation first), recommendation, and its
    why and fork when it has them."""
    out = {"question": d.get("question"), "options": list(d.get("options") or []), "recommendation": d.get("recommendation")}
    for k in ("why", "fork"):
        if d.get(k):
            out[k] = d[k]
    return out


def article(kind):
    """`an` before a gate kind that starts with a vowel (irreversible), else `a` (credential)."""
    return "an" if kind[:1] in "aeiou" else "a"


class Preflight:
    """schedule § 1.5's split of its candidates (the module docstring's preflight paragraph). Reads the rank, the scan
    and the note of each decided One call or Grill still in after the first closure step (unrecorded), and then of each
    GATED_WHYS candidate, for the credential gates it declares (gates_step) and, with ask_gates, the kinds its grade
    names (gates_of); ER is loaded for slug_key, a recorded Drop answer and pick_how, GI (gated_inputs.py) for the
    gates. repo is the checkout whose declared classes can record a gate, None for `[defaults]` alone."""

    def __init__(self, ER, rank, scan, tasks, kept, decided, deps, GI, hands=(), ask_gates=False, repo=None):
        self.ER, self.rank, self.scan, self.GI = ER, rank, scan, GI
        self.ask_gates, self.repo, self.classes = ask_gates, repo, None
        key = ER.slug_key
        self.rows = {}  # the rank's graded tasks by key, in rank order
        for t in rank["tasks"]:
            if isinstance(t, dict) and isinstance(t.get("slug"), str):
                self.rows.setdefault(key(t["slug"]), t)
        self.scanned = {}
        for t in scan["tasks"]:
            if isinstance(t, dict) and isinstance(t.get("slug"), str):
                self.scanned.setdefault(key(t["slug"]), t)
        # The scan's unreadTasks[]: task notes whose frontmatter it could not read, by key; a scan task's key wins.
        self.unread = {}
        unread = scan.get("unreadTasks")
        for t in unread if isinstance(unread, list) else []:
            if isinstance(t, dict) and isinstance(t.get("slug"), str) and isinstance(t.get("why"), str):
                k = key(t["slug"])
                if k and k not in self.scanned:
                    self.unread.setdefault(k, t)
        self.listed = {}  # the rank's other lists: the why of a task it could not grade
        for t in rank.get("invalid") or []:
            if isinstance(t, dict) and isinstance(t.get("slug"), str):
                errs = [e for e in t.get("errors") or [] if isinstance(e, str)]
                self.listed.setdefault(key(t["slug"]), "invalid: " + ("; ".join(errs) or "no reason given"))
        for t in rank.get("ungraded") or []:
            if isinstance(t, dict) and isinstance(t.get("slug"), str):
                self.listed.setdefault(key(t["slug"]), t.get("why") or "no grade")
        for t in rank.get("skipped") or []:
            if isinstance(t, dict) and isinstance(t.get("slug"), str):
                self.listed.setdefault(key(t["slug"]), t.get("why") or "skipped")
        self.order, self.shown = [], {}  # the candidates' keys in first-seen order, and each one's slug as shown
        for raw in tasks:
            k = key(raw)
            if k and k not in self.shown:
                self.order.append(k)
                row = self.scanned.get(k) or self.rows.get(k) or self.unread.get(k)
                self.shown[k] = row["slug"] if row else raw
        if not self.order:
            fail(2, "--tasks names no task")

        def inside(flag, raw):
            k = key(raw)
            if k not in self.shown:
                fail(2, "%s %s is not one of --tasks" % (flag, raw))
            return k
        self.kept = {inside("--kept", s) for s in kept}
        self.decided = {inside("--decided", s) for s in decided}
        self.hands = {}  # candidate key -> its hands-on steps, in flag order (p67-2): out as `hands-on`, never asked
        for raw in hands:
            slug, sep, step = raw.partition("=")
            slug, step = slug.strip(), step.strip()
            if not sep or not slug or not step:
                fail(2, "--hands-on %s: give it as <slug>=<the step>" % raw)
            if "|" in step or ";" in step:
                fail(2, "--hands-on %s: a step holds no `|` and no `;`: pass each step as its own --hands-on" % raw)
            k = key(slug)
            if k not in self.shown:
                fail(2, "--hands-on %s: %s is not one of --tasks" % (raw, slug))
            if k in self.kept:
                fail(2, "--hands-on %s: a carried task that has started is never held" % raw)
            if step not in self.hands.setdefault(k, []):
                self.hands[k].append(step)
        self.edges = {k: [] for k in self.order}
        self.waits = {}  # candidate key -> (the dependency as shown, its reason, its project or None): schedule § 3
        for k in self.order:
            row = self.scanned.get(k) or {}
            for link in list(row.get("dependsOn") or []) + list(row.get("bodyDependsOn") or []):
                d = key(link)
                if d in self.shown:
                    if d != k and d not in self.edges[k]:
                        self.edges[k].append(d)
                elif d and k not in self.waits:
                    held = self.unbuilt(d)
                    if held:
                        self.waits[k] = held
        # A cut build's open probe (p68-1), which its `probe first:` line may name outside `depends-on:`: read from its
        # rank row's `probe` hold, so `waits` wins whenever the probe is outside the candidates and nobody builds it.
        for k in self.order:
            probe = self.probe_hold(k)
            d = key(probe) if probe else None
            if d and d not in self.shown and k not in self.waits:
                held = self.unbuilt(d)
                if held:
                    self.waits[k] = held
        for raw in deps:
            a, sep, b = raw.partition("=")
            if not sep or not a.strip() or not b.strip():
                fail(2, "--dep %s: give it as <dependant>=<dependency>" % raw)
            ka, kb = key(a), key(b)
            if ka not in self.shown or kb not in self.shown:
                fail(2, "--dep %s: both tasks must be among --tasks" % raw)
            if ka != kb and kb not in self.edges[ka]:
                self.edges[ka].append(kb)

    def unbuilt(self, d):
        """A dependency outside the candidates that nobody is building, as (shown, reason, project), else None. The
        scan holds every task note not done, merged or dropped, so a key it lacks has landed or is no task: it holds
        nothing. A scan task holds when it is not in flight (its `rollout:` links no live rollout, and its status is
        neither in_progress nor Review), so no rollout lands it first and the dependant would only block mid-run. An
        unread note holds as the ranker holds it: nobody can tell whether it landed. A task he filed says so in the reason
        (FILED_WAITS), since scheduling it is his to say (p83-1)."""
        row = self.scanned.get(d)
        if row is not None:
            if row.get("inFlight"):
                return None
            status = row.get("status") if isinstance(row.get("status"), str) and row.get("status") else "no status"
            projects = [p for p in row.get("projects") or [] if isinstance(p, str)]
            reason = "%s, on no live rollout" % status + (FILED_WAITS if self.ER.filed_mark(row) else "")
            return row["slug"], reason, projects[0] if projects else None
        if d in self.unread:
            return self.unread[d]["slug"], WAITS_UNREAD, None
        return None

    def probe_hold(self, k):
        """The open probe a candidate's rank row waits on (its `blockedBy` row with why `probe`, p68-1), as shown: a
        candidate's slug as --tasks shows it, else the rank's; None when it waits on none."""
        hold = next((h for h in (self.rows.get(k) or {}).get("blockedBy") or []
                     if isinstance(h, dict) and h.get("why") == "probe" and isinstance(h.get("slug"), str)), None)
        return self.shown.get(self.ER.slug_key(hold["slug"]), hold["slug"]) if hold else None

    def note_of(self, k):
        row = self.scanned.get(k) or self.rows.get(k) or self.unread.get(k) or {}
        return row.get("note") if isinstance(row.get("note"), str) else None

    def droppy(self, k):
        """True for a candidate graded Drop, or one the ranker doubted out of Drop (ADR 0077): at the Pre-flight every
        one is asked, never dropped or left out unseen, since he named the task."""
        row = self.rows.get(k) or {}
        return row.get("grade") == "Drop" or doubted(row)

    def drop_answer_of(self, k):
        """The note's recorded `Drop this task?` answer (ER.drop_answer's answer), None when never asked, or False when
        the note cannot be read (read as unrecorded() reads it)."""
        rel, root = self.note_of(k), self.scan.get("vault")
        try:
            with open(os.path.join(os.path.expanduser(root), rel), encoding="utf-8") as f:
                got = self.ER.drop_answer(f.read())
        except (OSError, TypeError, ValueError):
            return False
        return got[0] if got else None

    def unrecorded(self, k):
        """Why a One call or Grill named --decided holds no record of its answers, else None (p51-4). Each of the rank's
        decisions needs its `## Decisions` bullet (record's DECISION_BULLET, under any date's DECISIONS_HEADING), and
        one that carries a fork needs that fork ruled, as orient § 2 Open forks and record_core's `ruled` read it: the
        latest `orient end:` line in `## Notes` (section_span, latest_end_forks) names the fork, and a
        ` orient ruling: <fork> → ` line (RULING_LINE) in `## Notes` comes after it. A ruling before that end line, or
        outside `## Notes`, rules nothing. The note is the scan's `vault` joined to its row's `note`; one that cannot
        be read is unrecorded (UNRECORDED_NOTE), fail closed."""
        rel, root = self.note_of(k), self.scan.get("vault")
        try:
            with open(os.path.join(os.path.expanduser(root), rel), encoding="utf-8") as f:
                lines = f.read().splitlines()
        except (OSError, TypeError, ValueError):  # TypeError: no vault or no note; ValueError: not UTF-8
            return UNRECORDED_NOTE
        body, bullets = decision_bullets(lines)
        notes = section_span(lines, body, NOTES_HEADING)
        end_at, forks = latest_end_forks(lines, notes) if notes else (None, [])
        name = os.path.basename(rel)[:-3]
        for d in (x for x in self.rows[k].get("decisions") or [] if isinstance(x, dict)):
            q = without_self_link(fold(d.get("question") if isinstance(d.get("question"), str) else ""), name,
                                  self.ER.slug_key)
            if not any(b.startswith("- %s → " % q) for b in bullets):
                return UNRECORDED_ANSWER.format(question=q)
            fork = fold(d.get("fork")) if isinstance(d.get("fork"), str) else ""
            if fork and not (fork in forks and any(" orient ruling: %s → " % fork in ln
                                                   for ln in lines[end_at + 1:notes[1]])):
                return UNRECORDED_RULING.format(fork=fork)
        return None

    def body_of(self, k):
        """The body (GI.body_of) of a candidate's note, read as unrecorded() reads it; None when it cannot be read."""
        rel, root = self.note_of(k), self.scan.get("vault")
        try:
            with open(os.path.join(os.path.expanduser(root), rel), encoding="utf-8") as f:
                return self.GI.body_of(f.read())
        except (OSError, TypeError, ValueError):  # TypeError: no vault or no note; ValueError: not UTF-8
            return None

    def declared_classes(self):
        """GI.declared_classes(repo)'s pair, read at most once a run."""
        if self.classes is None:
            self.classes = self.GI.declared_classes(self.repo)
        return self.classes

    def gates_of(self, k, body):
        """(open, swept) for a candidate under `--ask-gates` (p56-2): named is each ASK_GATE_KINDS kind its rank row's
        `gates` holds (no row, or a `gates` that is not a list, names none). The body is read in two parts: its `##
        Approved gates` section (section_span: the first such heading outside a fence, to the next `## `) and the rest.
        swept is each named kind GI.sweep(<the rest>) hits, the one-argument sweep, which reads no settings file, or a
        line of the section signs (GI.gate_kind(<line>) is that kind: its leading `<kind>:`); open the named kinds
        neither holds. A bullet signs its own kind alone: the section's words are swept for no kind, so one kind's
        signed bullet never clears another's gate. A body that could not be read (None) is open on every named kind
        (fail closed)."""
        gates = (self.rows.get(k) or {}).get("gates")
        named = [g for g in ASK_GATE_KINDS if isinstance(gates, list) and g in gates]
        if not named or body is None:
            return named, []
        lines = body.split("\n")
        span, signed = section_span(lines, 0, APPROVED_GATES_SECTION), set()
        if span:
            signed = {self.GI.gate_kind(ln) for ln in lines[span[0] + 1:span[1]]}
            lines = lines[:span[0]] + lines[span[1]:]
        hits = self.GI.sweep("\n".join(lines))
        swept = [g for g in named if hits.get(g) or g in signed]
        return [g for g in named if g not in swept], swept

    def gates_step(self, k, e):
        """Reads one candidate's gates (gates_of with ask_gates, and GI.open_credentials on every call, p79-1) onto its
        entry `e`: `swept`, `recorded`, and, with a gate open, `declared` and `line` for the declared ones and, when it
        is in, out as `unsigned` with its `gates` and reason. Returns ([(kind, act or None, " (k of n)" or "")], one per
        question to put, and GI.open_credentials' why: the settings that could not be read, or None)."""
        body = self.body_of(k)
        opened, swept = self.gates_of(k, body) if self.ask_gates else ([], [])
        creds = self.GI.open_credentials(body or "", self.declared_classes)
        acts, texts = creds["open"], [a["gate"] for a in creds["open"]]
        reasons = []
        if acts:  # the sweep hits a declared line, so it hides nothing: its kind is open, its own reason in the way
            swept, opened = [g for g in swept if g != "credential"], [g for g in opened if g != "credential"]
            e.update({"declared": texts, "line": self.GI.gate_line(self.shown[k], texts)})
        if opened:
            kinds = " and ".join("%s %s" % (article(g), g) for g in opened)
            reasons.append(UNSIGNED_NOTE if body is None else UNSIGNED_GATE.format(kinds=kinds))
        if acts:
            reasons.append(DECLARED_GATE.format(gates=" | ".join(texts)))
        if swept:
            e["swept"] = swept
        if creds["recorded"]:
            e["recorded"] = creds["recorded"]
        if reasons and e["in"]:
            e.update({"in": False, "why": "unsigned", "reason": "; ".join(reasons),
                      "gates": ["credential"] * bool(acts) + opened})
        puts = [("credential", a, " (%d of %d)" % (i, len(acts)) if len(acts) > 1 else "")
                for i, a in enumerate(acts, 1)]
        return puts + [(g, None, "") for g in opened if body is not None], creds["why"]

    def reason(self, k):
        """Why a candidate could not be graded: the rank's why, else `no grade` or `not in the scan`. A task whose own
        status is outside Active (its scan statusClass `hold`) is skipped by the ranker as `hold`, or as `in flight`
        when its `rollout:` is live: a carried task at an empty status, which carry queues but ES.still_to_start does
        not, as it reads `open` alone. Either way the real cause is its status, so it is named STATUS_OUTSIDE. A task the
        scan could not read never comes here: run() puts it out as `unreadable`, its reason the scan's why."""
        row = self.scanned.get(k)
        why = self.listed.get(k) or ("no grade" if row else "not in the scan")
        if why in ("in flight", "hold") and row and row.get("statusClass") == "hold":
            return STATUS_OUTSIDE
        return why

    def closure(self, seed):
        """seed and, to a fixpoint, every candidate not kept with a dependency in it (a kept task never leaves)."""
        out = set(seed)
        while True:
            more = {k for k in self.order if k not in out and k not in self.kept and any(d in out for d in self.edges[k])}
            if not more:
                return out
            out |= more

    def via(self, k, out):
        """The first of k's dependencies in out, as shown."""
        return self.shown[next(d for d in self.edges[k] if d in out)]

    def run(self):
        entry = {}
        for k in self.order:
            row = self.rows.get(k)
            grade = row.get("grade") if row else None
            probe = self.probe_hold(k)
            e = {"slug": self.shown[k], "grade": grade, "decided": k in self.decided}
            if k in self.kept:
                e.update({"in": True, "why": "kept"})
            elif k in self.unread:  # no schedule can stamp a note that does not parse, so it is out, decided or not
                e.update({"in": False, "why": "unreadable", "reason": self.unread[k]["why"]})
            elif k in self.hands:  # p67-2: it waits for a step only his hands can do, decided or not, never asked
                e.update({"in": False, "why": "hands-on", "reason": " | ".join(self.hands[k])})
            elif grade == "Orient":
                e.update({"in": False, "why": "orient", "home": row.get("home")})
                line = row.get("probeLine") if isinstance(row.get("probeLine"), dict) else {}
                if line.get("state") == "lost":  # p68-1: its probe was lost, so orient puts its fork
                    e["reason"] = PROBE_LOST.format(probe=line.get("probe"), why=line.get("why"))
                elif row.get("probeFirst"):  # p68-1: uncut, orient's reshuffle cuts out its probe
                    e["reason"] = PROBE_FIRST
                elif row.get("picks"):  # p79-2: orient's reshuffle draws its choices
                    e["reason"] = pick_first(row["picks"])
            elif k in self.waits:  # schedule § 3: held before the first Slot, decided or not, never asked
                via, reason, project = self.waits[k]
                e.update({"in": False, "why": "waits", "via": via, "reason": reason})
                if project:
                    e["project"] = project
            elif probe:  # p68-1: its probe is a candidate or in flight; its fork waits for the result
                e.update({"in": False, "why": "probe", "via": probe, "reason": PROBE_WAIT.format(probe=probe)})
            elif grade == "Ready":
                e.update({"in": True, "why": "ready"})
            elif grade in ("One call", "Grill", "Drop"):  # a decided one's note is read after the first closure step
                why = "decided" if k in self.decided else "drop" if self.droppy(k) else "undecided"
                e.update({"in": k in self.decided, "why": why})
            else:
                reason = self.reason(k)
                e.update({"in": k in self.decided, "why": "queued as it stands" if k in self.decided else "ungraded",
                          "reason": reason})
            entry[k] = e
        # The Dependent closure, in two steps. First what leaves whatever Lachy answers: the Orient, unreadable,
        # waiting and hands-on candidates (LEAVES) and every task that depends on one, directly or through another,
        # whatever its grade or answer. Those are out as `dependency` before the round is built, so none of them is
        # asked.
        fixed = self.closure(k for k in self.order if entry[k]["why"] in LEAVES)
        for k in self.order:
            if k in fixed and entry[k]["why"] not in LEAVES:
                entry[k].update({"in": False, "why": "dependency", "via": self.via(k, fixed)})
        # A One call or Grill named decided whose note records no answer leaves as `unrecorded` (p51-4): its planner
        # would stop on his question mid-run. Read only once the first step has run, so a task that leaves whatever
        # he answers keeps its `dependency` why, and its note is never read.
        # A decided Drop, or a doubt, is then read for its recorded `Drop this task?` answer (ADR 0077): Keep it stays in,
        # Drop it leaves as `dropped`, and anything else (none, a typed answer) leaves as `unrecorded`. A kept one whose
        # brief hands him a pick goes to orient (p79-2), as the ranker would have raised it under any other grade.
        for k in self.order:
            if entry[k]["why"] == "decided":
                gap = self.unrecorded(k)
                if gap:
                    entry[k].update({"in": False, "why": "unrecorded", "reason": gap})
                elif self.droppy(k):
                    got = self.drop_answer_of(k)
                    if got == self.ER.DROP_OPTIONS[0]:
                        entry[k].update({"in": False, "why": self.ER.DROPPED})
                    elif got != self.ER.DROP_OPTIONS[1]:
                        entry[k].update({"in": False, "why": "unrecorded", "reason": UNRECORDED_NOTE if got is False
                                         else UNRECORDED_ANSWER.format(question=self.ER.DROP_QUESTION)})
                    elif self.rows[k].get("picks"):
                        entry[k].update({"in": False, "why": "orient", "home": self.rows[k].get("home"),
                                         "reason": pick_first(self.rows[k]["picks"])})
        # The gates: the credential gates a note declares (p79-1), and with --ask-gates each credential or irreversible
        # kind the grade names that the note never words (p56-2). Read once the steps above have run, so a task that
        # leaves whatever he answers, or whose answer went unrecorded, is never read or asked. One in leaves as
        # `unsigned`; an undecided or ungraded one keeps its why. Each open gate is a question.
        gate_open, unread = {}, None
        for k in self.order:
            if entry[k]["why"] in GATED_WHYS:
                puts, why = self.gates_step(k, entry[k])
                unread = unread or why
                if puts:
                    gate_open[k] = puts
        # Then the rest: a task that is in leaves when a dependency is out (one undecided or ungraded included).
        out = self.closure(k for k in self.order if not entry[k]["in"])
        for k in self.order:
            if k in out and entry[k]["in"]:
                entry[k].update({"in": False, "why": "dependency", "via": self.via(k, out)})
        warnings = []
        for k in self.order:
            if k in self.kept:
                gone = [self.shown[d] for d in self.edges[k] if d in out]
                if gone:
                    warnings.append("[[%s]] keeps its place (a carried task that has started) but depends on %s, which "
                                    "this rollout leaves out" % (self.shown[k], ", ".join("[[%s]]" % g for g in gone)))
                if k in self.waits:
                    warnings.append("[[%s]] keeps its place (a carried task that has started) but waits on [[%s]] (%s), "
                                    "which nobody is building" % (self.shown[k], self.waits[k][0], self.waits[k][1]))
        if unread:
            warnings.append(CLASSES_UNREAD % unread)
        for k in self.order:
            for p in (self.rows.get(k) or {}).get("picksSettled") or [] if k not in self.kept else []:
                warnings.append(PICK_SETTLED.format(slug=self.shown[k], said=titled(p["said"], SAID_MAX),
                                                    how=self.ER.pick_how(p)))
        questions, index = [], []
        asked = [k for k in self.order if not entry[k]["in"] and entry[k]["why"] == "undecided"]
        pos = {k: i for i, k in enumerate(self.rows)}
        ranked = sorted(asked, key=lambda k: pos[k])
        for k in (x for x in ranked if entry[x]["grade"] == "One call"):
            self.one_call(k, questions, index)
        for k in (x for x in self.order if not entry[x]["in"] and entry[x]["why"] == "drop"):  # ADR 0077: asked
            row = self.rows[k]
            raw = (row.get("decisions") or [{}])[0] if doubted(row) else \
                self.ER.drop_decision(row.get("drop"), None, self.ER.DROP_OPTIONS[0])
            self.one_call(k, questions, index, raw, {"drop": True})
        for k in (x for x in ranked if entry[x]["grade"] == "Grill"):
            self.grill(k, questions, index)
        for k in sorted(gate_open, key=lambda x: pos.get(x, len(pos))):  # an ungraded task has no rank row: last
            for put in gate_open[k]:
                self.gate_q(k, *put, questions, index)
        for k in self.order:
            if not entry[k]["in"] and entry[k]["why"] == "ungraded":
                self.ungraded(k, entry[k]["reason"], questions, index)
        tasks, queue, left = [], [], []
        for k in self.order:
            e = entry[k]
            tasks.append({x: e[x] for x in ("slug", "grade", "decided", "in", "why", "via", "reason", "gates", "swept",
                                          "recorded") if x in e})
            if e["in"]:
                queue.append(e["slug"])
                continue
            o = {x: e[x] for x in ("slug", "grade", "why", "via", "reason", "gates", "declared", "line", "home",
                                   "project") if x in e}
            if self.note_of(k):
                o["note"] = self.note_of(k)
            left.append(o)
        graded = [k for k in self.order if k not in self.kept and entry[k]["grade"]]
        n = lambda g: sum(1 for k in graded if entry[k]["grade"] == g)  # noqa: E731
        counts = {"candidates": len(self.order), "graded": len(graded), "ready": n("Ready"), "oneCall": n("One call"),
                  "grill": n("Grill"), "orient": n("Orient"), "drop": n("Drop"),
                  "ungraded": sum(1 for k in self.order if k not in self.kept and k not in self.hands
                                  and not entry[k]["grade"]),
                  "kept": len(self.kept), "decided": sum(1 for k in self.order if entry[k]["decided"]),
                  "in": len(queue), "out": len(left)}
        return {"schema": SCHEMA, "today": self.rank.get("today") or today_of(self.scan), "counts": counts,
                "tasks": tasks, "queue": queue, "out": left, "asks": [[q] for q in questions], "index": index,
                "warnings": warnings}

    def ask(self, k, kind, text, fulls, descs, decision, questions, index, extra=None):
        opts, labels = Rounds.options(fulls, descs, True)
        questions.append({"question": text, "header": HEADERS[kind], "multiSelect": False, "options": opts})
        e = {"question": text, "kind": kind, "slug": self.shown[k], "note": self.note_of(k), "decision": decision,
             "labels": labels, "texts": list(fulls), "recommended": fulls[0] if fulls else None}
        e.update(extra or {})
        if decision.get("fork"):
            e["fork"] = decision["fork"]
        index.append(e)

    def one_call(self, k, questions, index, raw=None, extra=None):
        raw = raw if raw is not None else (self.rows[k].get("decisions") or [{}])[0]
        d = decision_of(raw)
        suffix, descs = framing(raw)
        self.ask(k, "one-call", "[[%s]] %s%s" % (self.shown[k], d["question"] or "", suffix), d["options"], descs, d,
                 questions, index, extra)

    def grill(self, k, questions, index):
        raws = [d for d in self.rows[k].get("decisions") or [] if isinstance(d, dict)]
        for i, raw in enumerate(raws, 1):
            d = decision_of(raw)
            suffix, descs = framing(raw)
            self.ask(k, "grill", "[[%s]] (%d/%d) %s%s" % (self.shown[k], i, len(raws), d["question"] or "", suffix),
                     d["options"], descs, d, questions, index, {"k": i, "n": len(raws)})

    def ungraded(self, k, why, questions, index):
        q = UNGRADED_QUESTION.format(why=why)
        d = {"question": q, "options": list(UNGRADED_OPTIONS), "recommendation": UNGRADED_OPTIONS[0], "why": UNGRADED_WHY}
        self.ask(k, "ungraded", "[[%s]] %s" % (self.shown[k], q), UNGRADED_OPTIONS, UNGRADED_DESCRIPTIONS, d,
                 questions, index)

    def gate_q(self, k, kind, act, of, questions, index):
        """One open gate's sign-off question, as Rounds.sign_off_q builds one: no pick, the authorisation is his (ADR
        0008). A declared gate's (`act`, p79-1) quotes it, `of` its ` (k of n)`; else it asks for the kind the grade names
        (p56-2). Its index row carries the `gate` kind, a declared one's `act` and `pending`, and no `decision`, since
        nothing goes through `record`: schedule § 1.5 writes a signed gate's `## Approved gates` bullet itself."""
        why = (self.rows.get(k) or {}).get("why")
        says = GATE_SAYS.format(why=fold(why)) if isinstance(why, str) and why.strip() else ""
        asks = (DECLARED_QUESTION.format(of=of, gate=act["gate"]) if act else
                GATE_QUESTION.format(a=article(kind), kind=kind, says=says))
        text = "[[%s]] %s" % (self.shown[k], asks)
        opts, labels = Rounds.options(GATE_OPTIONS, DECLARED_DESCRIPTIONS if act else GATE_DESCRIPTIONS, False)
        questions.append({"question": text, "header": HEADERS["gate"], "multiSelect": False, "options": opts})
        index.append({"question": text, "kind": "gate", "slug": self.shown[k], "note": self.note_of(k), "gate": kind,
                      **({"act": act["gate"], "pending": act["pending"]} if act else {}),
                      "labels": labels, "texts": list(GATE_OPTIONS), "recommended": None})


def cmd_preflight(args):
    if args.repo is not None and not os.path.isdir(os.path.expanduser(args.repo)):
        fail(2, "--repo %s: not a directory" % args.repo)
    rank, scan = read_rank(args.rank), read_scan(args.scan)
    ER = load("thread_estate_rank", ESTATE_RANK_PY)
    GI = load("thread_gated_inputs", GATED_INPUTS_PY)
    emit(Preflight(ER, rank, scan, split_slugs(args.tasks), split_slugs(args.kept), split_slugs(args.decided),
                   [d for d in args.dep or []], GI, args.hands_on, args.ask_gates, args.repo).run())


# ---- main --------------------------------------------------------------------------------------------------------

def parse(argv):
    p = Parser(prog="estate-dispatch", allow_abbrev=False,
               description="The estate pass's decision round and dispatch plan (skills/orient-all/SKILL.md).")
    sub = p.add_subparsers(dest="verb", parser_class=Parser)
    s = sub.add_parser("slices", allow_abbrev=False)
    s.add_argument("--scan", required=True)
    s.add_argument("--dir", required=True)
    s.add_argument("--tasks", action="append", default=[])
    s.add_argument("--superseding")
    s.add_argument("--cap")
    r = sub.add_parser("rounds", allow_abbrev=False)
    r.add_argument("--rank", required=True)
    r.add_argument("--scan", required=True)
    r.add_argument("--budget", required=True)
    r.add_argument("--top", default=str(TOP_DEFAULT))
    r.add_argument("--needs-you", dest="needs_you")
    r.add_argument("--vault")
    pl = sub.add_parser("plan", allow_abbrev=False)
    pl.add_argument("--rank", required=True)
    pl.add_argument("--scan", required=True)
    pl.add_argument("--decided", action="append", default=[])
    pl.add_argument("--unparked", action="append", default=[])
    pl.add_argument("--signed", action="append", default=[])
    pl.add_argument("--rounds")
    pl.add_argument("--assume-answered", action="store_true")
    pl.add_argument("--status", action="append", default=[])
    pl.add_argument("--needs-you", dest="needs_you")
    pl.add_argument("--vault")
    se = sub.add_parser("sessions", allow_abbrev=False)
    se.add_argument("--plan", required=True)
    se.add_argument("--wrote", action="append", default=[])
    se.add_argument("--status", action="append", default=[])
    se.add_argument("--open", action="append", default=[])
    se.add_argument("--typed", action="append", default=[])
    se.add_argument("--launch-folders")
    se.add_argument("--vault")
    rc = sub.add_parser("record", allow_abbrev=False)
    rc.add_argument("--task", required=True)
    rc.add_argument("--question", required=True)
    rc.add_argument("--answer", required=True)
    rc.add_argument("--recommended")
    rc.add_argument("--fork")
    rc.add_argument("--owner", choices=DECIDED_OWNERS)
    rc.add_argument("--why")
    rc.add_argument("--today")
    rc.add_argument("--vault", default=VAULT_DEFAULT)
    rc.add_argument("--by", choices=DECIDED_BY, default=RECORD_BY[0])
    rc.add_argument("--superseding")
    dy = sub.add_parser("decided-for-you", allow_abbrev=False)
    dy.add_argument("--rank", required=True)
    dy.add_argument("--tasks", action="append", required=True)
    dy.add_argument("--by", choices=RECORD_BY, default=RECORD_BY[0])
    dy.add_argument("--superseding")
    dy.add_argument("--write", action="store_true")
    dy.add_argument("--today")
    dy.add_argument("--vault", default=VAULT_DEFAULT)
    lg = sub.add_parser("log", allow_abbrev=False)
    lg.add_argument("--rank", required=True)
    lg.add_argument("--scan", required=True)
    lg.add_argument("--model", default="")
    lg.add_argument("--effort", default="")
    lg.add_argument("--dry-run", action="store_true")
    rs = sub.add_parser("rank-stamp", allow_abbrev=False)
    rs.add_argument("--rank", required=True)
    rs.add_argument("--plan", required=True)
    rs.add_argument("--wrote", action="append", default=[])
    rs.add_argument("--at")
    rs.add_argument("--vault")
    rs.add_argument("--dry-run", action="store_true")
    dr = sub.add_parser("drop", allow_abbrev=False)
    dr.add_argument("--rank")
    dr.add_argument("--task")
    dr.add_argument("--why")
    dr.add_argument("--by", choices=RECORD_BY, default=RECORD_BY[0])
    dr.add_argument("--superseding")
    dr.add_argument("--today")
    dr.add_argument("--vault")
    dr.add_argument("--dry-run", action="store_true")
    pc = sub.add_parser("place", allow_abbrev=False)
    pc.add_argument("--task", required=True)
    pc.add_argument("--by", choices=DECIDED_BY, required=True)
    pc.add_argument("--vault", default=VAULT_DEFAULT)
    pf = sub.add_parser("preflight", allow_abbrev=False)
    pf.add_argument("--rank", required=True)
    pf.add_argument("--scan", required=True)
    pf.add_argument("--tasks", action="append", required=True)
    pf.add_argument("--kept", action="append", default=[])
    pf.add_argument("--decided", action="append", default=[])
    pf.add_argument("--dep", action="append", default=[])
    pf.add_argument("--ask-gates", action="store_true")
    pf.add_argument("--hands-on", action="append", default=[], dest="hands_on")
    pf.add_argument("--repo")
    args = p.parse_args(argv)
    if not args.verb:
        fail(2, "a verb is required: slices | rounds | plan | sessions | record | decided-for-you | log | preflight | "
                "rank-stamp | drop | place")
    if args.verb == "rounds":
        for flag in ("budget", "top"):
            v = getattr(args, flag)
            if not re.fullmatch(r"\d+", v.strip()):
                fail(2, "--%s must be a whole number of %s, 0 or more: %r"
                     % (flag, "minutes" if flag == "budget" else "rows", v))
            setattr(args, flag, int(v.strip()))
    if args.verb in ("record", "drop"):
        args.today = parse_date(args.today, "--today") if args.today else datetime.date.today()
    if args.verb == "decided-for-you" and args.today is not None:
        args.today = parse_date(args.today, "--today")
    return args


VERBS = {"slices": cmd_slices, "rounds": cmd_rounds, "plan": cmd_plan, "sessions": cmd_sessions, "record": cmd_record,
         "decided-for-you": cmd_decided, "log": cmd_log, "preflight": cmd_preflight, "rank-stamp": cmd_rank_stamp,
         "drop": cmd_drop, "place": cmd_place}


def main(argv):
    args = parse(argv)
    return VERBS[args.verb](args) or 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
