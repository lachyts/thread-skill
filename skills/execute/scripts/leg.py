#!/usr/bin/env python3
"""leg.py — a serial rollout's Leg bookkeeping (ADR 0040; skills/execute/legs.md is its one caller's protocol).

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/leg.py <verb> --rollout <note> [common flags] [verb flags]

A serial rollout (`shape: serial`) runs as a chain of Legs: visible sessions that each work tasks themselves, close
and hand the rest to a fresh successor. This helper does every vault and git write a Leg makes but a task's own work
commits, a land conflict's hand resolution (legs.md § The task loop's Land: the merge of the primary's default branch
into `chain/<rollout>` in the copy, and its commit) and legs.md § Complete's own commands (its phase close,
`reconcile-project.py --apply`, its completion verify, `reconcile-rollout.py completion-verify --run`, ADR 0055, and its
release step, `reconcile-rollout.py release --run`, ADR 0089), so a Leg never hand-edits frontmatter. Stdlib only,
python >= 3.9, POSIX (fcntl). It loads reconcile-rollout.py as a module (Note, _scan, _queue_state, _dep_status,
incomplete, _stamp, PHASED_STEM_RE, _norm_gate, _fm_block; _leg_tops, the one parser of `leg_base:` and `leg_head:`;
the completion verify's _completion_config, _completion_state, _completion_summary, _find_note,
COMPLETION_DECIDED, COMPLETION_RED_PREFIX and CompletionValueError; the release step's _release_command, _release_state,
_release_running, _release_summary, _release_carried, _release_rerun_rule, _write_release_red and RELEASE_RED_PREFIX; and
the Security check's _security_check,
SECURITY_CHECKS_KEY and SECURITY_CHECK_PY), as serial-chains.py and unfinished-rollout.py
do, and serial-chains.py for norm_origin, the surface grammar and required_mcp. begin and status run unfinished-rollout.py's
read-only `check --shape serial --resume` (the surface re-check, ADR 0060), and unfinished-rollout.py loads this file
in turn for hold_of, order_key and first_by (no recursion: none of them spawns). estate-dispatch.py's rank-stamp loads it
for order_key and parse_log.

Common flags: --rollout <path, or a slug under --tasks-dir; once that note is gone, its `Archive/Rollouts/` copy
(read as archived by that path too), which every writing verb but file-followup refuses (exit 1)> · --tasks-dir
(default <vault>/Work/Tasks) · --vault (default the tasks dir's grandparent when --tasks-dir is given, else
~/repos/obsidian) · --now <ISO> (stamps; the clock otherwise) · --session <id> (default CLAUDE_CODE_SESSION_ID, then
CODEX_THREAD_ID, else `unknown`) · --harness claude|codex (default: codex under CODEX_THREAD_ID alone, else claude) ·
--dry-run (compute and print, write nothing, take no lock).

Output: one JSON line on stdout for every exit but a usage error and the Engine snapshot guard. Exit codes: 0 ok · 1
refusal (nothing written) · 2 usage (stdout empty, one `leg:` line on stderr), or the Engine snapshot guard (ADR 0043:
every verb but status and wait-on (GUARD_EXEMPT) first asks engine-snapshot.py's guard(), loaded from this tree; a note
stamped with another usable snapshot than this plugin root, or a live note whose snapshot is unusable, prints its
`engine-snapshot: ` line,
stdout empty, nothing written: re-run from the root it names; an archived note whose snapshot is gone passes, so
file-followup after Complete still runs) · 3 a stand (an unclosed Leg of another session, a standing halt,
a surface another rollout holds or a surface re-check that never answers (begin's surface re-check, ADR 0060: a
begin wait, `beginWait`, its status line `waiting`, P41-3), a revert that would conflict or a dirty path to
revert, a claim the Capacity holds (ADR 0067 d8: *The Capacity*, below); nothing written) · 4 wrong launch (nothing
written to the Leg log: begin may first remake a missing copy and stamp a newly needed pair) · 5 the
rollout's lock was held past its timeout (nothing written) · 6 copies left the note without an engine stamp it read
(stamp_guard, p63-6: its copies and `chain_copies:` written). A refusal's JSON carries `exit`, `error` and, from
begin, the `status_line` its turn ends on. Every git call runs with git's repo-local env vars removed (`git rev-parse
--local-env-vars`), so an exported GIT_DIR never redirects it.

The Queue. Each `## Queue` table row is `| <n> | [[<slug>\\|<alias>]] | `<launch alias>` from `<folder>` |
<surfaces> |` (schedule § S5). A row whose task note exists but no longer names this rollout in `rollout:` was
deferred out of the chain: skipped and not counted. A row whose note is missing is held `note not found`. K is the
done rows, fix rows included; N every counted row.

Chain copies (ADR 0067 d2; CONTEXT.md **Chain copy**). A note that carries `chain_copies:` (serial-chains.py's
read_chain_copies: `["<checkout> -> <copy>", …]`) works each git checkout it writes in its own Chain copy: a git worktree
of that primary checkout on `chain/<rollout slug>` at `<copy dir>/<repo name>-<rollout slug>` (`-<k>-` before the slug
for a second checkout of one name), where `<copy dir>` is $THREAD_CHAIN_COPY_DIR, else
${XDG_STATE_HOME:-~/.local/state}/thread/chains, never at or under ~/repos or ~/Projects (exit 1). Queue folders, the Leg
log's folders and every token stay primary paths; each Leg-facing folder (begin's launch check, the hand-over, the
restart, the manual lines) maps into the copy (serial-chains.py's copy_folder), and a Leg's launch line there is
`cd <copy folder> && <the generated alias's command after its own cd>` (the alias's `cd` opens the primary; its whole
command when it has no `cd`; read from $THREAD_LAUNCH_ALIASES, else
~/repos/workspaces/_shared/generated/launch-aliases.zsh), else prose that says never to run the alias itself. A
vault-only chain's key is `[]` (schedule S5 stamps every note it writes). No serial chain works in place (ADR 0075 d4):
a note with no `chain_copies:` key, like a malformed one, is refused exit 1 (`chain_copies: <why>: fix the note; nothing
written`, copies_read's why), and never run some other way. The one copy of the rule, for a note with no key:

  verb                                        no Leg ever begun                    begun, this session's Leg open
  begin (every form), restarted               exit 1, why names `leg.py copies`    exit 1, why says `ran in place`
  copies                                      exit 0, stamps the key               exit 1, `ran in place`
  land                                        exit 1, the missing why              exit 1, `ran in place`
  land --retire (the note not done)           exit 1, `is not done`                exit 1, `is not done`
  next, wait, claim (and --inherit), smoke,   exit 1, `no Leg has begun`           exit 1, `ran in place`
  file-fix, security, done, set-aside,
  close --outcome complete or handoff
  close --outcome halt, stopped, stuck, idle  exit 1, `no Leg has begun`           as before: the open Leg's way out
  status, change, post-items, file-followup,  as before                            as before; status's restart.blockedBy
  clear-halt, handed                                                               and `unlisted` carry the key's line

With every Leg closed, the Leg verbs and every close answer `no Leg has begun (or every Leg is closed)`, while begin,
restarted, copies and land answer `ran in place`. A done or archived note answers as before: `land --retire` is exit 0
with `retired: []` (it has no Chain copy to retire), a plain land is its `is complete` line, begin and copies say `is
done`. begin checks the key last in its note checks (validate_note), so a refusal there (not serial, incomplete,
dropped, done, paused) reads first, and the key before a standing halt; every verb a Leg runs checks it in my_leg, right
after its open-Leg and session refusals. A malformed key is refused by the same verbs.

Verbs (writing verbs: begin, claim, wait, smoke, file-fix, done, security, set-aside, file-followup, wait-on, close,
handed, clear-halt, restarted, copies, land):
  begin [--cwd <dir>] [--take-over | --resume <N>]
      Refuses (exit 1): a note not found, a non-serial note, an incomplete note (`incomplete: true`, or
      reconcile-rollout.py's incomplete), a dropped or superseded note, a done note, a `paused:` or
      `pause_requested:` stamp (`a serial note is never paused: delete its paused: (and pause_requested:) line, then
      /thread:execute [[<slug>]]`), a missing or malformed `chain_copies:` (the Chain copies table: never begun, its
      `error` names `leg.py copies --rollout <note>`; begun, its Legs ran in place, and it is dropped and its unfinished
      tasks scheduled again), and a cwd whose checkout's origin is this plugin's own repo (plugin.json's repository,
      norm_origin). A standing halt (the last `closed: halted:` line has no `halt cleared:` line after
      it) is exit 3. The Security check's preflight (execute § 3 `security_checks`; rr._security_check, at most 30 s)
      runs read-only before the lock; right after the halt check, every begin (fresh, take-over, --resume, a silent
      resume and --dry-run) refuses exit 1, status line `halted reason="security_checks refused on [[<slug>]]"`, on a key
      the lock's re-read finds changed (`security_checks changed while begin ran: run begin again`) or one it refused
      (`security_checks: <why>: fix or remove the key, or install gitleaks, then /thread:execute [[<slug>]] again`: a
      value neither true nor false, no security-check.py, a failed preflight); with the key true, begin prints
      `securityCheck` {script}, else no key. An unclosed Leg K: this session's own (its latest began or resumed session
      id, never `unknown`) resumes silently and writes nothing but the Leg lease (*The Capacity*); `--resume K` logs `resumed` (another K is exit 1); `--take-over` closes K
      `lost` and begins K+1 that inherits K's claim; anything else is exit 3 naming K, `--resume K` and `--take-over`.
      Otherwise Leg N (the last + 1) begins, after the surface re-check and the launch check. The surface re-check (ADR
      0060 d3), on a fresh Leg or a take-over only (never a silent resume or --resume, and --dry-run included): the
      Leg's write set (write_set: the Surfaces cells of its unlanded rows and of its smoke list's rows) goes to one
      read-only `unfinished-rollout.py check --shape serial --resume <slug> --surface <token>…` (sys.executable, stdin
      closed; 60 s, $THREAD_LEG_RECHECK_TIMEOUT, then once more at 180 s, $THREAD_LEG_RECHECK_RETRY, when the first
      run times out), which compares it with the other unfinished serial notes' unlanded rows and the held Project
      roots of the unfinished parallel rollouts. A hit or a check that never answers is a begin wait (ADR 0075 d1 as
      ADR 0076 d2 amends it, P41-3): exit 3 with `beginWait` (`held` or `unanswered`), nothing written, and a
      `waiting` status line, never `halted`: a hit carries `held: [{rollout, token}]` and `waiting reason="begin wait:
      surface held: [[<B>]] holds <token>"` (the chain waits its turn); a check unanswered after both runs `waiting
      reason="begin wait: surface re-check unanswered: no answer in <a>+<b> s"`. A begin wait also carries `listed`
      (waiting_listed over the chain as begin left it: whether unfinished-rollout.py's `waiting` lists the chain once
      the turn ends), and `unlisted`, its why not, when false (no `start: unattended`, a chain state off the list, a
      Leg session still standing: the open Leg a take-over would close (while its Leg lease has not lapsed, or a room
      stop marked it: a lapsed one lists the chain with the take-over prompt, P36-15), a standing restart `pending` or
      `started`, a closing Leg (closed with a handoff, no hand-over line yet), or a last Leg handed off to a `started`
      session, which `waiting` counts against the room and keeps off the list, ADR 0076 d3; or a manual hand-over
      standing, whose paste-ready prompt is its one start path, P44-4); nothing begins an unlisted chain again, so
      legs.md § Begin
      lists it as a needs-you item. A check that
      fails (exit 2, an unreadable answer) stays a halt: exit 3, `halted reason="surface re-check failed: <its line>"`
      (fail closed). An empty write set skips it. The launch check: the cwd's
      realpath, case-folded, must be the
      folder of the first row the Leg must work (an inherited claim, else the first fix task, else the first
      claimable row), read from next's contention-aware plan (*The rank*: a `wait` uses its row, so a first row
      another chain holds, in another launch, is skipped for the row the Leg claims; while a land review is owed and no
      claim is inherited, the plan is `review` and the folder is review_launch's, in the copy that holds the merge,
      p80-2), and a `cx-*` alias needs codex
      (any other, claude); a mismatch is exit 4 with the row's launch line and the Leg prompt, nothing written to the
      Leg log. A resume skips the check. After the re-check and before the launch check, begin runs `copies` (below)
      under its lock, so a
      deleted copy is remade on its branch and a newly needed checkout gets its pair; the launch check then compares the
      cwd with the row's folder inside its copy, exit 4 naming that folder and the copy's launch line; a row-less Leg
      (complete or stuck) logs the primary folder of its cwd (primary_folder), so the Leg log names Queue folders only;
      and on a fresh Leg or a take-over each copy is fast-forwarded (`merge --ff-only`) to its primary's default branch
      when that branch resolves, the chain branch is a strict ancestor of it, the copy is clean and no row is in
      progress (in_mid_task: claimed by an owner; a row handed back or signed, not yet claimed, is none, p71-2),
      whatever the primary has checked out (the merge reads only refs/heads/<d>; a skip but an
      already-current copy, or a failed merge, is a WARN; never the primary). A copy skipped because its chain branch
      has commits <d> lacks (a land that stood at the last close) WARNs `… has commits <d> lacks (run leg.py land before
      the first claim: it merges <d> in)` and sets `landFirst`, false on a resume, on --dry-run and while a row is in
      progress (legs.md § Begin 0). Prints `copies` ({checkout, copy, branch, made, fastForwarded}, [] for a vault-only
      chain), `cwd` (the Leg's launch folder inside its copy, else that folder), `landFirst` and `warns`. Prints the
      Leg, its inherited tasks, its
      smoke list (every done task stamped `leg: K`, K < N, with no `smoke:` line from a Leg after K: the previous
      Leg's, and an earlier Leg's that a lost, stopped or halted Leg never smoke-tested; every done task a not-done
      fix names in `verifies:`; every task whose latest smoke result is `fail` with no fix filed for it since; each
      with its `**Verify:**` line or null), the not-done fix tasks, the required MCP namespaces of this launch's
      unlanded rows (their `## Launch` `**MCP:**` items, as serial-chains.py's `required_mcp` reads them), `next` and
      `progress`.
  next [--waiting <reason>]                  (no lock; writes only this Leg's lease, ADR 0067 d8, never under --dry-run)
      The Leg's next act: `finish` (a task this Leg owns, or an inherited claim of a closed Leg: `inherit: true`),
      else `handoff` at five fresh claims (distinct tasks with a `claimed` line in this Leg, so a task re-claimed
      after a gate or a hand-back counts once; an inherited `took` never counts), else `claim` of the
      first claimable fix task (`verifies:`), else of the first claimable row in Queue order (status open, or
      in_progress with no owner: a hand-back's or a sign-off's re-entry), else `complete` (every counted row done),
      else `idle` (p60-5: a row only its `scheduled:` date holds is left and no row is set aside; `until` the earliest
      such date, `scheduled` those rows' slugs, date order), else `stuck`. A claimable row in another launch than the
      Leg's is a Leg boundary: `handoff`. While a land review is owed (land's 5b: owed_review reads the first pair
      whose newest land line but `land verified:` is `land review owed:`, p80-2), any act but `finish` gives way. A Leg
      that can run it (reviews_here: launched in that copy, or on Codex), and a fresh Leg's view, read `review`
      {merge, checkout, copy, why}, its launch review_launch's; any other running Leg keeps a `claim`, and reads
      `handoff`, its reason `land review: merge <sha12> in <C> is read by a Leg opened there`, in place of the rest.
      `next`'s own `next` {task, alias, folder} then has a null task. A row whose
      dependency (depends-on/blocked-by) is not done is held `depends on [[d]] (<why>)`, and one whose done
      dependency has a not-done fix is held `depends on [[d]] (awaiting fix [[f]])`; one whose `scheduled:` is after
      today in Melbourne (the --now clock) is held `scheduled <YYYY-MM-DD>` after those, as a dependency is: claimable
      from that date on (claim re-runs next), never set aside, never a needs-you item. In a chain with `chain_copies:`
      the rank reads too (*The rank*, below): a row another chain in Chain copies holds or reserves on a code file is
      set aside (a die, held `rank: …`) or waited on (the pick, marked); after the cap and the Leg boundary, a marked
      pick is `wait` of kind wait, (H) `wait` of kind land; with no pick and a die-held row, `wait` of kind retry
      (`stalled: true` on a holder with no open Leg), ahead of `stuck`. `wait` is {task (the row it claims once the wait
      clears: the pick for kinds wait and land, the held row for retry), kind, on, token, why, landFirst, stalled,
      lands (kind land: its own rows waiting to land)}; stalled is also true past RANK_WAIT_MAX_MINUTES (180) since the
      task's earliest standing line. While Capacity is in force (*The Capacity*), a `claim` (a fix task's included) the
      Mac has no room for is `wait` of kind `capacity` (why its `trickle: …`, `away cap: …` or `heat: …` hold line),
      or of kind `quota` (why `quota: <login> is inside its line`), with on and token null, landFirst and lands [],
      stalled false and `capacity` (rr.capacity_gate's block); a stale or unreadable reading's WARN line goes to
      stderr. --waiting adds the turn's `status_line`, `state=waiting reason="<reason>"` (a review in flight, a room
      stop, a completion verify or a release in flight, a Capacity wait: legs.md § Complete and § Report), and writes the Leg lease
      with `waiting: true`, and `room_stop: true` beside it for a reason that opens `room stop:` (P36-15: waiting_listed
      never takes over the Leg it parked; every later lease write carries the mark until a begin drops it). It renews
      the lease only when this session is the open Leg's own (both ids known and equal), so an `unknown` caller never
      renews a dead Leg.
  claim --task <t> [--inherit] [--gate <gate>]...
      Re-runs next under the lock and then the rank lock (*The rank*), its contention read again: <t> must be what it
      proposes (with --inherit, an inherited `finish`), so a holder planted since next makes the claim refuse. Stamps
      `status: in_progress`, `owner: leg-N`, `leg: N`, `started:` (the first wins), consumes `handed_back:` and
      `gates_signed:`, and on a fresh claim `leg_base: ["<toplevel>@<sha40>", …]`: one entry per checkout the row
      works (stamp_bases: the checkout of each `repo:` surface of the row, `repo:<toplevel>//<path>` or bare, that is
      a git toplevel, then its launch folder's toplevel, where its commits land), the vault never, so a file token
      never leaves a code row unstamped (an inherited claim keeps its stamp). A fresh claim also removes `leg_scan:`
      and the `## Security check` section (an inherited claim keeps both, as it keeps leg_base), and `leg_standing:`
      (p71-2: the row is worked again, so the next set-aside says what stands; `leg_kept:` stays). A claim of a row
      the Leg log shows set aside before (not --inherit) prints `reentry: true` and `kept` ([{sha, top}], its
      `leg_kept:`): legs.md § The task loop's re-entry. Each entry is the
      checkout's Chain copy at its HEAD, and `leg_primary_base: ["<checkout>@<sha40>", …]` (the primaries' HEADs)
      follows it, printed too (both `[]` for a vault-only row); a checkout with no pair is exit 1 naming `leg.py copies`,
      and a pair whose copy is missing exit 1 naming begin. A fresh claim there also refuses (exit 1, `unlandedDeps` [{task, dep, rollout, sha,
      copy, why}]) a row with a dependency another rollout's chain finished whose `leg_head` commit in this repository
      the copy's HEAD lacks (unlanded_deps: `done on chain/<X>, not yet on <d>: it lands at [[<X>]]'s next done or
      close`, or `on <d>, not yet in <C>: run leg.py land, which brings <d> in`; legs.md § The task loop). Its error
      names one gap, a set-aside one first, and ends by its cause: `run leg.py land, then claim again` on `on <d>`, else
      `set it aside` with its `leg.py set-aside` line, `until that work is in <C>`. Prints `report`: the text of the
      note's `**Read before deciding:** <decision>` line (report_line: a report task, p70-4), else null. Logs `claimed`
      or `took`.
      Each --gate is compared with the note's `## Approved gates` (reconcile-rollout.py's _norm_gate): the
      unapproved ones are printed for `set-aside --kind gate`. An exact `None` (execute § 3.7's grammar, bullet,
      case and one trailing `.` aside, as the engine's parseGatedInputs reads it) is no gate, never unapproved.
      The Capacity (ADR 0067 d8) is read last, after every refusal above: a fresh claim while it is in force stands
      exit 3 on the quota hold (the heat aside) with `capacity`, `quota` and `status_line` `state=waiting
      reason="quota: …"`, no lock taken and nothing written; else it takes the trickle claim lock inside the rank
      lock (not taken within THREAD_NOTE_LOCK_TIMEOUT: exit 5, nothing written), recounts (rr.capacity_gate), and
      with no room writes the chain's waiting record and stands exit 3 (`capacity`, `status_line` `state=waiting
      reason="<why>"`), no note written; with room it writes the Leg lease, saves the task note, then the claims
      write (its own record and wake dropped, a wake for each rollout it keeps places for). An inherited claim, and
      every claim under the fallback, takes no trickle lock: the lease, then the save, as before.
  wait --task <t> [--for <s>=540]
      The Leg's rank wait on row t (ADR 0067 d9; legs.md § The task loop's `wait`). Exit 1 for a t not in the Queue, or
      no Leg of this session. When next is no `wait` on t, `cleared: true` and nothing logged. Else, unless the hold is
      stalled at this first check (nothing logged), under the rollout's lock and then the rank lock, kind wait or
      retry logs `Leg <N> rank wait: [[t]] on [[X]] (<token>; ranks above it)` or `Leg <N> rank retry: [[t]] on [[X]]
      (<token>; [[X]] ranks above)` whenever t has no standing line yet or its latest standing line is of the other
      kind, so t's latest line always records the kind it waits as (kind land logs nothing). A kind that differs from
      that latest line prints `flipped: true` and the call polls on (the Leg's `next` already read the new kind). It
      polls read-only every RANK_POLL_SECONDS (15), recomputing the contention and the plan, and stops when it clears,
      when the kind flips during the poll (`flipped`), when the hold is stalled, or when --for runs out; --for 0 is one
      check, --dry-run logs nothing. Kinds `capacity` and `quota` (ADR 0067 d8, *The Capacity*) log no rank line: at
      its start (the lease rewritten `waiting: true`, off --dry-run, P41-4) kind capacity records the chain waiting
      (want 1) under the trickle claim lock alone (a lock not taken within 30 s adds one `warns` entry and the poll
      reads on), kind quota drops its earlier record; it polls read-only every RANK_POLL_SECONDS, re-recording and
      renewing the lease, `waiting: true`, every CAPACITY_WAIT_REFRESH (600 s), and ends cleared (room), flipped
      (another kind) or at --for, never stalled. Every wait writes the Leg lease at its start (a rank wait's with no
      `waiting`). Prints {verb, task, kind, cleared, flipped, stalled, why, on,
      token, landFirst, waitedMinutes, lifts, logged, capacity, warns, next}; waitedMinutes is t's standing line's age,
      or the call's own minutes from its start to its return when longer (p41-7: a Capacity wait has no standing line).
  change --task <t> [--top <toplevel>]       (read-only, no lock)
      Per `leg_base` checkout: the commits in `<sha>..HEAD` whose message has a `Task: [[<t>]]` line, their paths
      minus `docs/reviews/`, the `:(top,literal)` pathspecs (top: they resolve from the toplevel whatever the cwd), and
      a WARN per commit on the range's own line (own_line: first parents, a land merge's second) with no `Task:` line
      at all, unless it touches only `docs/reviews/` (what a land merge brought in is never this checkout's own), those
      commits' shas in `bare`. `codeWriting` is any trailered commit. `stray` is one WARN per commit of
      the task's that went into a Chain copy's primary instead (stray_of: per `leg_primary_base` entry, the trailered
      commits in `<primary base>..HEAD --not refs/heads/chain/<rollout>`, so a hand merge of the chain is never stray,
      minus each `🔀 land: merge chain/<X> into <d>` merge's chain side, its `<first parent>..<second parent>`
      (chain_landed), so a retire task's commit in a retired chain's copy that `land --retire` put on d is never stray).
      `report` is claim's (a report task's `**Read before deciding:**` text, else null).
  smoke --task <t> --result pass|fail|not-run [--why <text>]
      Logs `smoke: [[t]] pass|fail|not run[: <why>]` for a chain task (one on begin's smoke list).
  file-fix --target <t> --cause own|chain|outside|drift [--culprit <L>] --evidence <line> [--excerpt <text>]
      A done chain task t whose Verify failed gets a fix task: `verifies: "[[t]]"` always; `fixes:` names the
      culprit only for own (`[[t]]`) and chain (`[[L]]`). The cause is checked against git, else exit 1: chain needs
      L a done chain row other than t with a `Task: [[L]]` commit in t's checkout that touches one of t's paths and
      came after the commit t was done at (its leg_head there, `<last>`; so L is a later chain task); outside
      needs a commit in `<last>..HEAD` that touches t's paths and carries no chain task's
      trailer, or a `🔀 land: merge ` commit on `<last>..HEAD`'s own line (own_line) that brought other work in (ADR
      0067 d3): its `<d>` side not already in the chain (a land merge onto d, land_onto: its first parent no ancestor of
      its second; the old form and a hand resolution, `<d> into chain/…`, always); drift needs t's paths unchanged since
      `<last>` (working tree included). t's own commits and paths end at `<last>` (change_of's `done`), so a commit made
      later under t's trailer, a hand-resolved land's review fix (p36-19), is never t's own work and never moves it; a
      row done before ADR 0055 has no leg_head, and `<last>` is then its last trailered commit. A task
      with no paths (vault-only) passes own or drift only. The note `<project>-followup-fix-<t's descriptive
      tail>[-<k>]` copies t's `projects:` and `**Verify:**` line, takes this Leg's launch alias and `rollout:`; its
      Queue row (this Leg's launch, t's surfaces) goes ahead of the first queued row and every `#` cell is
      renumbered. Idempotent per `verifies:` target while a not-done fix exists, and a fix note left with no row
      (a crash between the two writes) gets its row and no second note.
  done --task <t> [--verify pass|none] [--review <abs doc>]... [--cwd <dir>]
      Refuses (exit 1) unless t is this Leg's in_progress claim; `--verify pass` when the note has a `**Verify:**`
      line; a stray commit (change's) in a Chain copy's primary (`committed in the primary <P>, not its chain copy <C>:
      set it aside with --revert, which reverts it there, and redo it in <C>`); and, for each `leg_base` checkout with
      trailered commits, that checkout is the cwd's (in a copy chain the copy holding the cwd) and a --review doc
      whose front matter has `repo:` that toplevel, `mode: code`, `effort:` xhigh or max, `status: consumed`, and a
      `head:` that descends from the leg_base sha, is an ancestor of HEAD and holds a trailered commit, and no finding
      left `Blocking, open` in its `## Disposition` (`a blocking finding is still open (#<n>)`). A report task (its note
      has a `**Read before deciding:**` line, report_line; p70-4, ADR 0065's 2026-12-17 amendment) is read by
      report_fit instead: its round 1 is the one such doc whose `round:` is absent or 1 and whose `base:` is absent or
      resolves to the leg_base sha, so a fixes check is never read as round 1 and the --review docs' order does not
      matter (two such docs refuse), and it must have a `## Disposition`; each finding it lists under `Blocking, fixed`, `Filed` or `Recurring` (its confirmed ones) needs a
      Task: commit of t's that round 1's head does not hold whose `Fixes-finding:` names it (`confirmed finding(s) #1,
      #2 of <doc> have no fix`), and, when there is one, a second such doc, its fixes check: `round: 2`, a `base:` that
      resolves to round 1's head (`needs its fixes check`), and a head that holds a fix of each (`holds no fix of #<n>`);
      each refusal is exit 1, nothing written. The check's own `Filed`, `Recurring` and `Reversal` ids are its
      `checkFiled`. The rollout note's
      `security_checks:` is read through security_on: a value neither true nor false (nor absent or empty) is exit 1,
      `security_checks: must be true or false, got '<v>': fix the note`, nothing written, whatever scan the note
      records. With it true, each security_tops entry (below) needs `security`'s latest `leg_scan` record to be `clean`
      and still cover it (covering), else exit 1, nothing written: `[[t]]: the Security check (security_checks) has no
      clean scan covering <top> (a Chain copy's must be at its HEAD; latest: <verdict> at <sha12> | none): run `leg.py
      security --task <t>``; done runs no scan. With the key off, or no tops, it is today's path. Stamps
      `status: done`, `completed:`, `leg: N`, `reviewed:` (the docs), keeps `leg_base`, and, when the task has a
      `leg_base` entry, `leg_head: ["<toplevel>@<sha40>", …]` after it (ADR 0055): per checkout, the task's own newest
      `Task:`-trailered commit (change's last commit there, never HEAD, which may be a peer's), a checkout where it
      committed nothing (or whose range could not be listed) left out, so `[]` when it committed nowhere; no key with
      no `leg_base` entry. A serial chain's completion verify anchors its HEAD guard on it. It then stamps
      `leg_claims: ["repo:<primary>//<path>", …]` after it (ADR 0067 d4's actual claims: change's paths on the primary's
      paths, bookkeeping aside, a quoted inline list read_list reads back; a path holding `"` or ` #` claims
      `repo:<primary>`), which land checks and hold_of reads. Logs `done`. Prints {verb, rollout, leg, task, verify,
      reviewed, codeWriting, report, fixesCheck, checkFiled, dryRun}: `report` claim's, `fixesCheck` the check's doc
      (null when none was due) and `checkFiled` its filed ids ([] for a task that is no report).
  set-aside --task <t> (--reason <text> | --scan-ask) [--kind block|gate] [--status blocked|review-blocked|plan-blocked]
            [--revert] [--gate <gate>]... [--waits-on <task>]... [--nothing-stands] [--mid-work]
      --reason and --scan-ask are one required, exclusive choice; --scan-ask without --revert, or with --kind gate, is
      usage (exit 2). The Security check gate (security_gate) runs after the owner checks, before any write, and only
      for this Leg's own claim (in progress, owned leg-<n>), never a gate set-aside. There a `security_checks:` neither
      true nor false is exit 1 (security_on: `security_checks: must be true or false, got '<v>': fix the note`); with it
      true and a non-empty security_tops, a task with `Task:` commits (change_of) or strays and no --revert is exit 1
      (`set it aside with --revert, after `leg.py security --task <t>``), and each top needs a covering record (none:
      `run `leg.py security --task <t>` first`; `unscanned`: `close the Leg --outcome halt instead`, the claim stays;
      `secret` in a Chain copy: `rewrite it out first`, since a revert keeps it in the history the next land puts on
      <d>). --scan-ask needs a
      covering red or secret record and the section's `Ask:` line, and records `security check: <ask>` as the reason
      (the diagnosis, the `Set-aside:` line and the log line), else exit 1 (`--scan-ask quotes the latest Security
      check question, and none covers HEAD: give --reason`). A queued or handed-back row, and every row with the key
      off, take today's path.
      Removes `owner:`. gate: `status: gate-pending` and `## Gated inputs (awaiting sign-off)` (no revert; a `None`
      --gate is no gate, so one with only `None` is a usage error, exit 2). block:
      the status (blocked by default) and a `## Blocker diagnosis` run. --revert reverts each checkout's trailered
      commits, and each stray one in a Chain copy's primary there: exit 3 first when a path to revert has staged or
      unstaged changes; the commits are reverted
      newest-first in a scratch `git worktree add --detach` tree; a conflict removes it and exits 3 with the checkout
      untouched (no REVERT_HEAD, CHERRY_PICK_HEAD or sequencer state); success applies the scratch diff with `git
      apply --index` over those paths and commits them by pathspec with `Task: [[t]]` and `Set-aside: <reason>`
      lines. Every scratch tree is removed before the verb returns. The diagnosis and the log name `reverted <sha>
      in <top>`.
      p71-2 (ADR 0090 § p71-2): what stands. A window is work since the row was last set aside: a `claimed` or `took`
      line since its latest `set aside` line, a person's own claim (owned, no Leg), or a `leg_base:` key on a row never
      set aside. In a window a set-aside without --revert reverts best effort (plan_undo, undo_apply; never exit 3): a
      commit already on <d>, the commits of a checkout with a dirty path among them, a revert that conflicts, a scratch
      worktree that cannot be added, an apply or a revert commit that fails (the checkout left as it was), a gate
      set-aside's commits (it reverts nothing), a top with no `chain_copies:` pair and a stray in a primary are kept,
      each logged `kept <sha> in <top>: <why>` and listed in the diagnosis, and `leg_kept:` from an earlier set-aside is
      carried (a sha now on <d> dropped). Work no `Task:` trailer names stands too, with or without --revert: a commit
      of a checkout's own line with no `Task:` line (change's `bare`, not on <d>) is kept, `no Task: line`, never
      reverted; and uncommitted work is never discarded: each `leg_base` top's dirty paths (`git status --porcelain`,
      tracked and untracked, read after the reverts) stand as they are. Then `leg_standing: [...]` (after leg_base)
      names the kept commits' files that stand and those uncommitted paths (claim_token on the primary, reviews and
      bookkeeping aside), and the row's in-place cell tokens (no `repo:` token under a Chain copy's primary), these
      last left out with --nothing-stands or for a gate at the row's first claim, unless --mid-work (p72-2: a gate
      met after a write, such as a staged Webflow change; with --kind block or with --nothing-stands it is usage, exit
      2);
      `["cell"]` when it cannot say (no or a damaged `leg_base`, a checkout not put back, unlistable paths, a status
      git cannot read, uncommitted paths in a top with no pair); and
      `leg_kept: ["<top>@<sha40>", …]` the kept commits that stand (removed when none). With no window: a row never set
      aside is stamped `leg_standing: []` (nobody began it); one set aside before keeps both keys as they are (the carry
      rule; an older engine's row, with no key, is stamped with its reading), `carried: true` in the JSON, and no
      revert runs. --revert's strict path is unchanged. Prints `kept` ([{sha, top, why}]) and `standing`.
      --waits-on (repeatable; ADR 0090 d1, CONTEXT.md **Named wait**) names the task a block set-aside waits on (a
      follow-up it filed, a task in another project), written as a dependency, never as a set-aside state (write_wait):
      `owner:` removed, `status: open`, each named task appended to `blocked-by:` (block-list form, earlier entries
      kept, none doubled), the diagnosis run's `Waits on [[f]]` line, and the log line's `; waits on [[f]]` tail. next
      then holds the row as it holds any dependency, the chain reads `stuck` with nothing set aside, and `ready` once
      the task lands. check_wait refuses first (exit 1, nothing written, before --revert touches git): a note not in
      the tasks dir, the task itself, one already landed (nothing to wait on), one that never lands (`dropped`, or a
      `merged` tombstone with no way on) and one that depends on t. With --kind gate, --scan-ask or --status it is usage
      (exit 2). The JSON gains `waitsOn` and reads `status: open`.
  security --task <t>                        (scans before its lock; writes only the task note, under the lock)
      The Security check on a serial chain (execute § 3 `security_checks`; legs.md § The task loop's **Security
      check.**): its one scanner, run before the task's review and again before done. Before any scan, read-only:
      t0 is its first line, its deadline t0 + $THREAD_LEG_SECURITY_BUDGET (SECURITY_BUDGET, 420 s); t must be this Leg's
      in_progress claim (`[[t]] is not Leg N's in_progress claim`); the key true (absent, empty or false: `security_checks
      is not true on [[ro]]: nothing to scan`; any other value: `security_checks: must be true or false, got '<v>': fix
      the note`; each exit 1). The tops, security_tops: each `leg_base` Chain copy with a commit in `<base>..HEAD`
      (primary false: every commit in a copy's window is the chain's own, so untrailered ones count), then each primary
      a task's `Task:` commit strayed into or a chain's land merge put there (stray_of keep_landed; base its
      `leg_primary_base` sha, primary true). No tops is exit 0, `tops: []`, `clean:
      true`, no scan; off --dry-run the lock step below still runs (the claim and key re-read, no HEAD to check) and
      removes a stale `leg_scan:` and `## Security check`, an earlier run's (say before repair § 7 (c)'s `reset --hard
      <leg_base sha>`). Per top, in order: its HEAD read (HEAD_READ, 5 s); under $THREAD_LEG_SECURITY_FLOOR (SCAN_FLOOR,
      20 s) left is
      `unscanned`, `not scanned: the Security check's <B> s budget ran out`; a copy is scanned in place, a primary in
      scratch_tree (a detached `worktree add` at its HEAD, so his uncommitted edits and untracked files there are never
      touched; dead runs' `leg-security-<pid>-…` trees swept first; its own torn down with `worktree remove --force
      --force`, unlock, rmtree and prune); `security-check.py scan --tree <tree> --base <base> --accepts-from <task
      note>` (run_scan: stdin closed, the rest of the deadline, then SIGINT, SCAN_GRACE 10 s, a kill): rc 0 clean, rc 1
      secret when it names a secret else red, rc 2, a cut or output that does not parse unscanned (`error` its ERROR
      line after `ERROR: security-check: `, or `timed out: the Security check's <B> s budget ran out in <top>`).
      `secrets` {rule, file, line, commit, pushed, pushedWhy}; a primary's null `pushed` is settled in the primary
      itself (settle_pushed: symbolic-ref, then `ls-remote --exit-code origin refs/heads/<branch>` within the deadline,
      `cat-file -e` and `merge-base --is-ancestor`; never a fetch). `uncommitted`: `git status --porcelain=v1 -z
      --untracked-files=all` in the top, at most 50 paths. `rewrite` (a Chain copy's secret only, null on a primary):
      the scan's `rewriteFrom` when no merge sits at or after a secret, base is it or an ancestor, and every commit in
      `rewriteFrom..HEAD` carries `Task: [[t]]` or touches only docs/reviews/; else null with `rewriteWhy` (`origin
      already holds <sha7>` first, for a secret whose `pushed` is true: a hand push of the chain branch is rotated, never
      rewritten by a Leg; `a merge sits at or after it`, `the scan named no commit to rewrite from`, `<sha12> is below
      the task's leg_base`, `<sha12> above it is not this task's (no Task: [[t]] line)`). `ask`:
      shell_safe(security_ask): a primary secret (`… is in <top>'s history, which a Leg never rewrites`, then by
      `pushed`: `, and origin already holds it: rotate it`; `: rotate it,
      and while origin does not hold it you may rewrite it out of that history yourself before the halt is cleared`; or
      the same after `, and whether origin holds it is unknown (<pushedWhy>)`), a scanner-config change and an advisory
      (each naming its `security-accept <kind>:<key>`), never a copy's secret or an unscanned top; null with none.
      shell_safe leaves no backtick, `$`, `\\` or `"`, so repair's record-answer carries it in double quotes. Then
      under the rollout's lock: the claim and the key read again (a change is exit 1, `run security again`) and each
      top's HEAD (5 s each: a move is exit 1, `HEAD moved in <top> since the scan`), both nothing written; then the task
      note: `leg_scan: ["<top>@<head> <verdict>", …]` (after `leg_primary_base` or `leg_base`, replaced each run, and
      removed with no tops) and `## Security check`, one shell_safe line per top that is not clean (`- <top> at
      <head12>: secret: <rule> in
      <file>, commit <sha7>, line <line>[; …]; rewrite from <sha12>` | `; no rewrite point: <why>` | `; a primary
      checkout's history, which a Leg never rewrites`; `: red`; `: unscanned: <error>`), then `Ask: <ask>`; the section
      removed when every top is clean. It renews the Leg lease and writes no Leg log line. done and set-aside read the
      record through covering: a Chain copy's covers only at that copy's HEAD exactly; a primary's at HEAD or an
      ancestor with no task commit above it (its `Task:` commits, or an untrailered one touching only docs/reviews/),
      a peer's later commit kept out (ADR 0040). Prints {verb, rollout, task, tops [{top, primary, base, head, verdict,
      exit, error, secrets, uncommitted, rewrite, rewriteWhy, scan}], ask, clean, dryRun}; exit 0 for any completed run
      (a red one included), 1 a refusal, 5 the lock; --dry-run scans and writes nothing. The budget: the deadline
      holds every call per top but its HEAD read: each is started only with 1 s or more left, its timeout the rest of
      the deadline at most its cap (within: the sweep's list and its teardowns, each only with TEARDOWN s left; the
      scratch add; the scan; settle_pushed's symbolic-ref, ls-remote, cat-file and merge-base; uncommitted_paths;
      rewrite_point's merge-base and log), and one it cannot start reads its budget ran out (`not scanned: …`, a null
      `pushed` or `rewrite` with `not read: …`, `uncommitted` []). Past it run only a cut scan's 10 s grace, its scratch
      tree's teardown (at most TEARDOWN, 50 s; no later top's tree is added), each top's HEAD read (5 s), then the lock
      wait (at most 30 s), 5 s per top of HEAD re-reads and the note's save: 420 + 10 + 50 + 5·N + 30 + 5·N + 5 < 600
      (the Bash tool's foreground cap, legs.md's `timeout: 600000`) for N ≤ 8 tops. The reads before the first scan
      (change_of, stray_of, the copies' rev-list) take git()'s 120 s per call, outside it. A call the tool cuts wrote
      nothing (its writes are all under the lock, after the scans), and the next call sweeps its scratch tree.
  post-items                                 (read-only, no lock)
      The `## Post-rollout` items (the top-level `- ` and numbered `1. ` lines after `Rollout-specific items go
      here:`), indexed from 1, each with its pointer (`→ [[f]]`) or null.
  file-followup --title <t> --why <w> [--item <k>] [--surface <path or token>]... [--launch-folders <json>]
      A loose open task (follow-on frontmatter: tags, status open, priority, work_depth, projects copied from the
      rollout, contexts, scheduled, due, captured, then launch: and surfaces:; never rollout:, phase: or owner:), named
      `<project>-followup-<title words>[-<k>]`, and a `## Post-rollout` pointer: item k rewritten, or a new item.
      Its `surfaces:` are the files it names (each --surface, as canonical tokens), else the surfaces of the rows this
      Leg claimed or took; its `launch:` is this Leg's alias (none for a bare `claude` or `codex`, so a follow-up from
      a Leg that worked no row and names no file keeps its project's launch), or, when those surfaces' `repo:`
      checkouts are one checkout other than the Leg folder's (any one, under a bare alias), the launcher whose folder
      is in it, else `claude` (followup_where: p62-8, so the next schedule's S2 never opens it from its project's
      launch, ADR 0074 d3). --launch-folders defaults to serial-chains.py's.
      Logs `follow-on [[f]] (close|post-item <k>)` against the latest Leg, closed or not. After Complete (the note
      read from `Archive/Rollouts/`) it files the task alone: no pointer and no log line, since the archived note's
      committed Completion log is the chain's final record (`pointer: false`); --item there is exit 1.
  wait-on --task <t> --why <w> (--waits-on <f>... | --title <x> [--surface <s>]... | --broken | --withdraw |
        --not-taken [--overturn]) [--ran <m>] [--gh-bin gh]
      The Stops pass's no-Leg door (p71-4, ADR 0090 § p71-4; skills/repair/stops.md), the one write_wait's docstring
      names: under the Lock with no Leg open (an open one is exit 1), guard-exempt beside status (GUARD_EXEMPT), refused
      with validate_note's refusals but `chain_copies:` (so a paused note gets begin's own sentence) and on an archived
      note. Every form finds the row's stop through reconcile-rollout.py's _stops_act (the stops list read at --now and
      --gh-bin: a key no listed `system` stop carries, a held one, is exit 1) and writes its Cleared for you pair in the
      same process. --waits-on (act `waits`, a `blocked` row; check_wait's refusals) runs write_wait, then adds a `##
      Blocker diagnosis` run `Named by the Stops pass: <w>` with its `Waits on [[f]]` line; --title (act `waits`, with
      `filed`) first files the follow-up through write_followup in the same locked act (free_name's name, body line
      `Filed by the Stops pass for [[t]] of [[<rollout>]].`, no launch:; a --surface that is no token is exit 1 before
      the `began` line); --broken (act `set-aside`, a queued row with a
      dep_holds entry of kind broken) sets `status: blocked` and a run `Set aside by the Stops pass: waits on [[f]],
      which never lands: <w>`. Each runs the carry stamp (carry_standing, read from _aside_rule before any write) and
      appends one `set aside` line under the highest Leg (closed: an open one is refused), none on a log with no Leg.
      --withdraw is his undo (the undo table's `waits`), never the pass's: the repeat path first (reconcile-rollout.py
      _stops_repeat: `[no-change]`), then refused unless the row is queued and its latest `## Blocker diagnosis` run opens
      `Named by the Stops pass:`; it drops the `blocked-by:` entries that run's `Waits on` line names (_drop_blocked_by),
      sets `status: blocked`, appends a run `Wait withdrawn on his word: <w>` and the Leg-log line, and writes the
      `overturned` and `his` entries, one stamp, one save. A filed follow-up stays in the backlog. The `status:
      blocked` is journaled with its guard (_withdraw_blocked): a task that reads any status but open, as read or as
      the save reads it again under the note's lock (a lead's claim once the awaited work landed), is exit 1 and its
      note unwritten.
      --not-taken (p72-1, ADR 0090 § p72-1; act `taken-back`) is the pass's take-back of a row it handed back after a
      sign-in stop that no session took: refused unless the row is the stops list's handed-back entry (state B), and
      while that entry reads held; it sets the row aside again as it was (`status: blocked`, `handed_back:` removed, a
      `## Blocker diagnosis` run repeating its reason line, so its key is the same), runs the carry stamp (so it holds
      what it held before the hand-back) and appends the `set aside` line and the `taken-back` entry. With --overturn it is his undo of the hand-back (the undo table's `handed-back`),
      never the pass's: on an unclaimed row only (a claimed one is exit 1), the same set-aside, then the `overturned`
      and `his` entries (`sign-in-overturned`).
      On a parallel note (p72-5, ADR 0090 § p72-5; wait_on_parallel, dispatched under the Lock before any chain
      read): --waits-on and --title take a `blocked` task set aside at its run with no valued `pr:` or `integrating:`
      and write the same task-note forms (`owner:` removed, `status: open`, `blocked-by:`, the `Named by the Stops
      pass:` run with its `Waits on` line, the `## Stops pass` entry), with no Leg-log line and nothing in the
      rollout note; a wait that would leave the rollout only waiting (no other needs-you item of a
      PARALLEL_WAIT_KEEPS source on it, no other task of it running, integrating, awaiting Integration or queued with
      every dependency met) is exit 1, nothing written. --withdraw is his undo as above, with no Leg-log line;
      --broken and --not-taken are a chain's forms, exit 1.
  close --outcome handoff|complete|stuck|idle|stopped|halt [--reason <r>] [--cwd <dir>] [--disposition <k>=<text>]...
        [--log-line <text>]... [--also <path>]... [--reflection <text>]
      --reflection (close-score.py's one line, legs.md § Complete step 3) is required with --outcome complete and
      refused with any other outcome (usage, exit 2); it is written as the Completion log's `- Reflection: <text>`
      line, cut to 300 characters.
      Refuses handoff, complete, stuck and idle while this Leg owns an in_progress task (stopped and halt leave it
      claimed for the next Leg), handoff with nothing to hand over, complete unless every counted row is done, and
      idle unless next reads `idle` (p60-5: its line `chain idle until <date>`, its `until` printed, its status line
      `done reason="idle until <date>"`: nothing is his, and the chain reads `idle` until that date). A stuck close
      whose chain only waits (only_waits, ADR 0090 d1) keeps its `chain stuck: <k> set aside` line, and prints
      `waiting_on` (waited_on: what its rows wait on) and a `done reason="waiting on …"` status line. Writes the
      close line and prints `progress`, `commit_only` (the cwd's toplevel and every chain checkout: each `leg_base`
      top), `needs_you`, `handover` {title, prompt, tldr, cwd, harness} (handoff only) and `status_line` (every
      outcome but handoff). In a chain with `chain_copies:` the handover's `cwd` is the next row's folder inside its
      copy and its `launch` the copy's launch line, while the close line keeps the Queue folder. A land review owed
      (next's `review`, p80-2) hands over to its own launch, `task` null and the `tldr` naming the merge. complete refuses first
      an Archive name collision and a Post-rollout item with neither a
      pointer nor a --disposition, then (ADR 0055) a `completion_verifier:`, `env_bootstrap:` or `completion_timeout:`
      the completion verify's reader refuses (`completion verify: <why>: fix the note`) and a declared completion
      verify that is not decided (`the completion verify is not decided (<state>, attempt <n>)`: legs.md § Complete
      runs it first), then (ADR 0089) a declared `release:` whose release is not decided (`the release is not decided
      (<run | in-flight>)`; a decided one passes, a refused value or not). --release-error "<release --run's ERROR
      line>" is the one way past that, for a release whose run could not write the note twice: it goes with complete
      only, and is refused once the release is decided, while it is in flight and with no `release:`; before that, inside the lock, a done row whose `leg_head` entry on a Chain copy is not on its
      primary's local default branch (landed_gate: `[[t]] is not on <d> in <P>: run leg.py land first (legs.md §
      Complete's Land first); nothing written`, or the unresolved branch named); before the lock, after my_leg's
      refusals (no Leg open, another session's, a missing or malformed `chain_copies:`), it reads each chain checkout
      (each `leg_base` top, a Chain copy; one that is no Chain copy in `chain_copies:`, a pair removed by hand, is exit
      1 naming it, nothing written) through its primary's land.sh route (`land.sh --route -- <primary>`, 60 s; the
      copy's own branch reads not landed): its commits needing action are those not on the primary's local default
      branch d plus, when landable or held (`not landed: on <b>, not <d>`, P36-17), those the local
      `refs/remotes/origin/<d>` lacks (no fetch), and on `stuck: <reason>`, a failure or a timeout every chain commit
      there (a hand merge into d included: that route cannot say what origin has). When any needs action it files
      `<project>-followup-land-chain-<YYYY-MM-DD>[-<k>]` (a Leg never pushes a chain's commits, ADR 0028: they wait there
      for Lachy, or for the next rollout they would stop, which lands them by land-chain.py, p80-1): per copy, its act
      first `merge chain/<rollout> into <d> there` (`chain/<rollout> is already on <d>:` when none is off it: by
      Complete land has put them all there, so a copy files only the origin half; land --retire removes the copy and
      its branch after), then `open a PR from them, or push them` (landable; held adds `(<P> is on <b>, not <d>)`; stuck
      prefixes `check the landing route (<reason>), then`), or `it goes no further: not landed: <reason>` on any other
      not landed. Its Chain commits line reads `<copy> (chain/<rollout> of <primary>): <k> not on <d>[; stuck: <reason>]
      → [[f]]`, `all on <d>; stuck: <reason> → [[f]]`, `all on <d>, <k> not on origin/<d>[; not landed: on <b>, not
      <d>] → [[f]]`, `all on <d>; not landed: <reason>, nothing filed` or `all on <d>[ and origin/<d>]`. Then
      `status: done`, `completed:`, a `## Completion log` (a line per Leg: launch, begun–closed,
      done and set aside; the decided completion verify's `Completion verify: …` summary when the note declares
      `completion_verifier:`; the decided release's `Release: …` summary when it declares `release:`, or `Release: not
      recorded: <text>` from --release-error, which files `release-red-<rollout>` too or says why it could not; each
      --log-line; `Post-rollout items:` with each disposition; a `Chain commits:` line per
      checkout or `Chain commits: none`; `Reflection: <--reflection>`), the move to
      `Archive/Rollouts/` (a git move when `git ls-files --error-unmatch` finds the note, else a rename), and one
      vault commit by pathspec (the archived note,
      the follow-ons this Leg filed, a red completion verify's `completion-red-<rollout>.md` when it sits in the tasks
      root, a red release's `release-red-<rollout>.md` the same way, each --also path, the old path when tracked); with
      the key declared it prints `completionVerify` {state, summary, followup}, with `release:` declared `release` {state,
      summary, followup}, and without them the bytes, the pathspec and the JSON are as before. A release held because the
      chain's commits are not on origin puts who releases after them in the land follow-on. A failed commit is
      `committed: false`, exit 0: the daily sweep commits it.
  handed --started <id> | --manual <why> | --listed
      Exactly one form, else usage (exit 2). On this session's Leg closed with a handoff, with no hand-over logged yet,
      it logs `hand-over: started <id>`, `hand-over: manual (<why>)` or (P44-4, ADR 0076 d4: legs.md § Hand over on the
      Chorus Stage) `hand-over: listed`, which in the same save stamps `start: unattended` below `status:` when the
      note lacks it, so the chain waits on the Waiting list and the Stage opens Leg N+1. The first logged hand-over
      wins: once one is logged, a handed of any form writes nothing (no line and no stamp, so a stamp Lachy removed is
      never added back) and prints the logged form's status line, never the passed one's. It prints {verb, rollout,
      leg, handover, status_line, listed, unlisted, stamped, dryRun}: listed and unlisted are begin_wait_listed over
      the chain as it now reads (null under --dry-run, which writes nothing and reads no list), stamped true only when
      this call wrote the stamp. The status line by the logged form (the passed one under --dry-run): started `done
      reason="handed off to Leg <N+1>"`; manual `halted reason="manual handoff: Leg <N+1> in <alias> from <folder>"`
      (the next row's folder inside its Chain copy); listed `done reason="listed Leg <N+1> on the Waiting list"`, or,
      when it is not listed, `halted reason="hand-over not listed: <unlisted>"`.
  clear-halt --reason <r>
      Logs `halt cleared: <r>` when a halt stands (else exit 1); the halted claim is then inherited by the next Leg.
  copies
      Makes the chain's Chain copies and stamps `chain_copies:` (schedule § Serial path S5; repair on a never-begun
      note's missing key; begin runs the same code;
      by hand on status's `chain copy missing` blocker). Refuses (exit 1) a note that is not serial, done, dropped or
      superseded; an incomplete one is allowed (S5 runs it before S6). The checkouts are serial-chains.py's checkouts_of
      over the note's `surfaces:`, every Queue row's cell tokens and launch folder (the vault excluded), each kept when
      it is its own git toplevel (any other gets a WARN and no copy). Per checkout P: its recorded pair, or a new one;
      a missing copy is `git -c core.hooksPath=/dev/null -C P worktree add <C> chain/<rollout>` when that branch exists
      (its commits kept), else `worktree add -b chain/<rollout> <C> refs/heads/<d>`, d P's local default branch
      (origin/HEAD's name, main, master), else from HEAD with a WARN that begin never fast-forwards it, after a
      `worktree prune`; then each `.mcp.json` and `.claude/settings.local.json` P has at its toplevel and in each Queue
      launch folder inside it is symlinked into the copy when the copy lacks it and `git check-ignore` passes in P (the
      launch folders are made in the copy). `chain_copies:` is stamped after `shape:` when the pairs changed, recorded
      pairs kept. A note with no key no Leg has begun is stamped; one whose Legs ran in place is refused (the Chain
      copies table), never converted. Refuses (exit 1, the note unwritten) a malformed key, the copy dir under ~/repos
      or ~/Projects, two entries of one repository (one git common dir), this plugin's own checkout, a copy path held
      by anything but P's worktree on chain/<rollout>, that branch checked out in another worktree, and a git failure.
      Prints {verb,
      rollout, copies [{checkout, copy, branch, base, made, linked}], warns, stamped, dryRun}; --dry-run makes and
      writes nothing. Exit 6 (p63-6), its copies and key written, when the note it leaves, read again under the lock,
      lacks an `engine_snapshot:` or `engine_sha:` it read (stamp_guard): {exit, error, lost}, the error naming the
      `engine-snapshot.py adopt` that re-stamps it from the snapshot the note named.
  land [--verified <sha40>]... [--reviewed <abs doc>]... [--accept <merge40>="<words>"]... [--retire]
       | --red <why> | --review-open <merge40>="<why>"
      ADR 0067 d3, d4: each finished task of a chain with `chain_copies:` onto its primary's local default branch
      (legs.md § The task loop's Land after every `done`, § Complete's Land first, close § Under a Leg's land). The open
      Leg runs it, when it is this session's; with no Leg open, the last Leg, when its session is this one or either is
      `unknown` (handed's rule), so a close runs it after `leg.py close`; anyone else is exit 1, `no Leg of this
      session: run leg.py begin first`. Refuses (exit 1, nothing written), in this order, a note that is not serial, a
      dropped or superseded one, a malformed `chain_copies:`, a done or archived note without --retire, a not-done one
      with it, and a live note with no `chain_copies:` (no chain works in place, ADR 0075 d4: the Chain copies table);
      --red or --review-open with any other of these flags is usage (exit 2). A done or archived note with no
      `chain_copies:` has no Chain copy to retire: `land --retire` is exit 0, `retired: []`, nothing written. A counted
      row in progress (in_mid_task: claimed by an owner; a row handed back or signed, not yet claimed, is none, p71-2)
      stands every copy (`a row is in
      progress: a land never merges mid-task`) with no git and no repo lock. After the stamp, refresh_kept drops each
      `leg_kept:` commit now on <d> and rewrites `leg_standing:` from what is left, the paths still uncommitted in the
      row's `leg_base` tops included (p71-2). Else per pair P -> C, one at a time, d
      P's local default branch (default_branch):
        1. stands with no lock: d unresolved, C missing (`leg.py begin remakes it`), C dirty in tracked files (each
           --reviewed and --accept is matched and logged before this last one, 5b, so no stand loses a review);
        2. P's repo lock (The lock, below): past its timeout the copy stands, `another land held <path> past <t>s`;
        3. unl: the done counted rows with a `leg_head` entry on C that refs/heads/<d> in P does not reach (git is the
           truth: a hand merge counts);
        4. d into C, never a rebase (so `leg_head` stays an ancestor), hooks off and never an autostash: `merge
           --ff-only` when the tip is d or behind it, nothing when the tip is already a merge whose first parent is d,
           else the land merge (p36-18): the chain tip merged onto d with d as its first parent, `🔀 land: merge
           chain/<rollout> into <d>`, made in a scratch tree (`git merge-tree --write-tree`, then `commit-tree`), and C
           fast-forwarded to it, so d's first-parent line never passes through a chain commit (no foxtrot merge); a
           conflict touches nothing and stands, `conflict in <paths>`, and an untracked-file refusal of C's
           fast-forward stands with git's line; dm is the d sha the tip now holds;
        5. on the first try, when unl is not empty, the actual-claim check (ADR 0067 d4): unl's `leg_claims:` (a row
           done before them: change's paths as `repo:<P>//<path>`), bookkeeping aside, against every other live
           root-level serial note with a `chain_copies:` pair on P, read as a Chain, whose rows are unlanded_done and
           whose `leg_head` on its copy git confirms is off d, their `leg_claims:`; an overlap with a chain that sorts
           first (order_key, rank-led) stands, `[[X]] holds <token> unlanded and <first_by>` (`began first`, `ranks
           above (estate rank <n>)`, `was scheduled first`, or a tie in slug order's words), with
           4's merge kept on chain/<rollout> as --red keeps it, so the copy holds the work other chains landed on d and
           the next land asks for its re-verify; a later chain never blocks, and an unreadable note is a WARN (git's
           merge and the re-run Verify lines are the backstop);
        5b. the review of a hand resolution (p36-19): each merge in dm..tip whose tree is not the one git makes by
           itself from its two parents (hand_merges: the paths git conflicts on, and the paths the merge's tree differs
           on, bookkeeping aside) needs one clean-room review before d moves, the oldest first. The oldest with no
           record stops the copy as `review`, with `tasks` (the unlanded rows) and `review` {merge, parents, base, head
           (the tip), paths, fixTask}: the review reads `git diff <base>..<head>`, the base a commit with no parent whose
           tree is the tip's with each resolved path put back to the automatic merge (review_base), so the diff is the
           resolution alone; fixTask (fix_task) is the slug a fix commit's `Task:` line names, or null. `--reviewed
           <doc>` takes a doc that fits (land_review_fits: a consumed xhigh or max code review of C, its head between the
           merge and the tip, its base that merge's at that head, no finding `Blocking, open`) and --accept <merge40>=
           "<words>" Lachy's own word; each logs `land reviewed:` once. One that fits no merge waiting is a WARN, its
           misfit the entry's `why`. While a review is due, --verified is neither taken nor logged (a WARN). With none
           unreviewed left, a merge whose review is open (--review-open, below) stands the copy, `review of
           hand-resolved merge <sha12> did not converge: <why>`, and asks for no round. A merge git cannot re-run (an
           octopus) stands it too, `cannot read the resolution of merge <sha12> in <P>: …`. The round resolves in the
           session's cwd on Claude, so a `review` entry's `reviewFrom` (p80-2) is null when this Leg can run it, else
           {alias, folder, cwd, launch} of the Leg that can (review_launch: the first row not done in C, else a done
           one, else `claude` from P), for a Claude Leg launched outside C and for any closed one. Such a land logs
           `land review owed: <P> at <merge40>`, once while it stands, and next hands over by it. The next `land:`,
           `land stood:`, `land reviewed:` or `land review open:` line about P clears it, and a copy that ends
           `current` under one (its branch merged by hand) logs its `land:` line, `close-outs`, to do so;
        6. the verify list: an unl row needs its Verify line run again unless dm is in its `leg_head`, or a verified
           tip V for P (a logged `land verified: <P> at <V>`, or this call's --verified <V> when V is the tip, then
           logged once) holds its head and dm and the tip holds V; a list stops the copy as `verify` with `head`,
           `merged` and `verify` [{task, line (its **Verify:** line or null), folder (its launch folder in C)}], the
           merge kept on chain/<rollout>. Every unl row is on it when a commit past a hand resolution has had no Verify
           (unproven: a review's fix, say; neither under a verified tip nor a done row's own), `why` naming the commits;
           with no unl row it is then one entry, {task: null, line: null, folder: C};
        7. d moved to the tip, by where it is checked out: in P, after the in-place peer check (below), P's HEAD read
           again (off d, it stands, `<P> left <d> during the land (its HEAD is now <ref>)`), then d and refs/heads/<br>
           read again, and `merge --ff-only --no-autostash` in P only when d is still dm and strictly behind the
           branch (p39-4: git rewrites ORIG_HEAD on a no-op or refused ff-only): d already the branch is landed (the
           tip) or moved, with no merge; d moved since 4 is moved before anything else, so the re-run can ask for a
           re-verify (a d still behind the branch re-runs, never fast-forwards at once); a branch unreadable or not
           holding d stands, naming it; then live-checkout.sh's overlap mode against refs/heads/<br> (a local change
           or an untracked file in the way stands, `the primary's uncommitted edit on <files>`, with no merge run;
           never a stash; a mode that cannot run is a WARN, and git's refusal stays the guard), landed only when
           refs/heads/<d> is then the tip; nowhere, a compare-and-swap `update-ref`; in another worktree, a stand
           (`<d> is checked out in <wt>`). A CAS failure, a d that moved, or an ff that left d short of the tip,
           re-runs from 4, three tries at most, then stands `<d> kept moving`. A tip already d is `current`, P
           untouched;
        8. the repo lock released.
      Then `leg_landed: <stamp>` (after `leg_claims:`, else `leg_head:`) on each done row whose every `leg_head` entry on
      a copy is on its primary's d (git's read), the task notes first, and the Leg log: a `land:` line per copy landed,
      a `land stood:` line per stand (none when the chain's last land line for P is that same stand), `land
      verified:`, and the carry's lines. Every stand exits 0. The carry (p36-13), per copy that ends landed or current
      (or a plan that would land, under --dry-run, which writes nothing), run in land_copy under the repo lock still
      held: a Chain copy is a worktree, so a file the repo ignores (media a Leg renders under ~/Projects, say) lives
      only there and would go with the copy. Each ignored, untracked regular file of C (`git ls-files --others
      --ignored --exclude-standard --directory`, each whole ignored directory walked) under the chain's places in P
      (every `repo:` or `any` token of the note's `surfaces:` and the Queue cells; never a row's launch folder, most
      often the repo's root, so a task names its outputs' folder as a surface) goes to the same relative path in P,
      its mtime kept: never a symlink (the linked config), a dependency or tool cache (CARRY_SKIP: node_modules,
      __pycache__, .venv, …), anything in a Python environment (a site-packages, or a folder holding a pyvenv.cfg: a
      venv by any name), a nested checkout (a WARN), or a path P tracks. Every such file is the chain's (a copy is made
      with only the tracked files), so no mtime bound is read. A file in P of the same size and mtime, or else the same
      bytes, is skipped; a file in P as new as the copy's or newer is never overwritten. The Leg log gets `carried:
      <rel>, … into <P>` on every carry that wrote a file (past CARRY_LOG_PATHS, `carried: <n> files (<the first
      ones>, … and <k> more) into <P>`), and `carry kept: <P>/<rel>: <why>` per file not carried (past CARRY_LOG_KEPT,
      one `carry kept: <k> more files in <P>: <why> (<n>); …`), a `carry kept` line the log holds never twice; the
      entry's `carried` [rel] and `carryKept` [{path, why}] hold the whole lists.
      The in-place peer check, on each try right before the ff in P: every other live
      root-level serial note that works in place (no `chain_copies:`; a malformed key reads as in place, as
      unfinished-rollout.py's copied_of reads it), read as a Chain, with a Leg open or a counted row in progress, whose
      open Leg's write set and launch folders (write_set, write_rows: begin's surface re-check's) or running rows'
      cells, folders and `leg_base` tops name P (or `any`), stands the copy `[[X]] works <P> in place (Leg <n> open |
      [[t]] in progress): a land never moves a checked-out <d> under another chain's live work`; one that cannot be read
      stands it only when its `surfaces:` names P or reads as any, `[[X]] could not be read (<why>) and may work <P> in
      place: fix its note`, else a WARN. No peer check runs for update-ref: no working tree moves. Prints {verb,
      rollout, leg, lands [{checkout, copy, branch, default, state (landed, current, review, verify or stood), head,
      merged, verify, landed (its tasks landed), why, waits, review, reviewFrom, tasks, carried, carryKept}], stamped,
      warns, dryRun}: `waits` is
      true on a stand that clears by itself (an earlier chain's claim, another land's lock, an in-place peer, P off d
      mid-land, d kept moving), false on any other stand, null otherwise. --dry-run prints each copy's `plan` {unl,
      claim, bring, review, verify, ff, peer} as state `plan`, takes no lock, and merges, moves and writes nothing (but
      loose git objects).
      --red <why>: logs `land stood: <P>: Verify red after a land merge: <why>` for each copy whose chain branch holds
      commits its d lacks (every copy when none does), runs no git write and keeps the merge (no verified tip, so the
      next land asks again); a closed Leg may run it, and then writes that one line only.
      --review-open <merge40>="<why>": the one round of that merge's review did not converge (legs.md § The task loop's
      Land). Logs `land review open: <P> at <merge40>: <why>` and the stand of 5b, with no git write; every later land
      stands on it until --accept or a fitting --reviewed. A sha that is no hand resolution waiting to land is exit 1,
      nothing written, and so is a Leg that could not have run the round (reviews_here, p80-2), its error naming the copy.
      --retire, after Complete (the archived note is never written): resolves its paths, primes the git env and moves
      the cwd to the first primary (the copy it removes may be the cwd), then per copy, under its repo lock, lands its
      close-out commits by 4 and 7 (the peer check included; a done row off d, or any stand, keeps the copy and its
      branch; so does a hand resolution by 5b, or a commit past one with no Verify by 6, read before d or the branch
      moves: retire_gate, its why the command that finishes it, `review` as 5b's; with nothing logged, that one call
      carries every --reviewed, --accept and --verified), runs the carry (above, under that lock still: the close-out's outputs too; nothing is logged, the note
      being archived), keeps the copy and its branch when a file cannot be carried for any reason but a newer one in P
      (its why names it, `<rel> cannot be carried into <P> (<why>)`), else removes the copy (`git worktree remove`,
      never --force; a copy already gone gets `worktree prune`, then, when d is an ancestor of the branch, 4's land
      merge moved onto the branch by a compare-and-swap `update-ref`, and 7) and
      deletes the branch (`branch --set-upstream-to=<d>`, then `branch -d`, never -D; a refusal unsets the upstream and
      keeps the branch).
      Prints `retired` [{checkout, copy, branch, landed, removed, branchDeleted, why, review, carried, carryKept}]; any WARN
      files one loose follow-on, `<project>-followup-retire-chain-<date>` (no pointer), naming each kept copy or branch
      and the `leg.py land --retire` command that finishes it (once [[X]]'s Leg closes, for a peer's stand; from a
      session opened in the copy, for one that owes a review, p80-2), printed as
      `followup`.
  status                                     (read-only, no lock, no git; an archived note is read too; the restart's
                                             surface re-check is one read-only unfinished-rollout.py subprocess)
      The whole chain at a glance, for /thread:status § 5, /thread:repair § 7 and reflect's serial-score.py. A note
      not found, or one that is not serial, is exit 1 (`read it with reconcile-rollout.py status`). It prints `note`
      {status, archived, incomplete (its reason, or null), paused (the `paused:` stamp, `pause_requested`, or null),
      supersededBy}, `progress`, `chain` (the chain state, below), `openLeg` (its number, or null), `halt` {reason,
      leg} (the standing halt), `haltCleared` (every `halt cleared:` line: [{at, reason, leg (the halted Leg it
      cleared)}]), `restarted` and `restart` (below), `restarts` (every `restart:` line, as `restarted` reads one),
      `legs` (one per Leg: n, owner, session, alias, folder, began, closed, closedStamp, outcome (handoff, complete,
      stuck, idle, stopped, halted, lost, or null while open), handover, tookOver, lastAt (its own last line's stamp: a
      taker's `closed: lost` line for it is not its own), and its log lines in order, each with its stamp `at`:
      claimed, done, filed and followOns [{task, at}], took [{task, at, from}], setAside [{task, at, status, and on a
      named wait's `(open)` line waitsOn, the slugs its `; waits on` tail names}], smoke
      [{task, at, result}], reverted [{sha, top, at}], kept [{sha, top, why, at}]), `rows` (one per Queue row: n, slug,
      state, status, owner, leg, launch, fix (the task its `verifies:` names, a fix task's target), fixes (its
      `fixes:`), held (why next holds it), deps (each depends-on/blocked-by entry resolved through `merged_into:`
      tombstones, rr._fold_unit), dependants (below) and setAside {status, summary, gates, fingerprint
      (rr._block_fingerprint)} for a set-aside row), `smoke` (the smoke list of the Leg that acts next: the open
      one, else Leg last + 1), `fixes` (the not-done fix rows), `next` (the open Leg's next act, else a fresh
      Leg's, each read with the rank's contention, and the open Leg's gated by the Capacity alone, never a quota:
      status runs in another session), `stall`, `hold` (hold_of, below), `rank` {stamp (the estate rank,
      or null), warn (a malformed stamp), key (order_key, as pos read it: a never-begun chain's as begun now), pos,
      lifts, standing [{task, kind, at}], contention {held, land, warns}} (*The rank*; pos and lifts null for a note with no `chain_copies:`)
      `needsYou` (needs_you's items, plus a halt, a manual hand-over unless a listed restart stands since, a pending
      or manual restart and a stall), and `listed` and `unlisted` (waiting_listed over the chain: whether
      unfinished-rollout.py's `waiting` lists it, and its why not, null when listed; P44-4). A row's `held` carries the
      rank's reason too. In a terminal chain state (complete, dropped, superseded, incomplete:
      begin refuses each, so no Leg acts next) `restart` and `next` are null and `smoke` is empty. Stamps print raw, as
      the log holds them.
  restarted --leg <N> (--pending | --started <id> | --manual <why> | --listed) [--replace]
      Records that /thread:repair is starting Leg N (repair § 7 (e)), so a second repair, or status, sees it:
      `--pending` before its create_thread, then `--started <id>` (the new Session's id) or `--manual <why>` (a
      paste-ready manual handoff); or, on the Chorus Stage, `--listed` (P44-4, ADR 0076 d4, d6: the chain rejoins the
      Waiting list and the Stage opens Leg N), which in the same save stamps `start: unattended` below `status:` when
      the note lacks it. Exactly one form, else usage (exit 2). Its checks, in order, are the complete list: the note
      (begin's refusals, exit 1); the session (`unknown`, no --session and no session env, is exit 1 naming
      `--session`, whatever the form: nothing is written); a standing halt (exit 3); Leg N already has a `began` line
      (exit 0, `recorded: false`, `began: true`, nothing written); N is not the last Leg + 1 (exit 1); for --listed
      only, an open Leg (exit 1, `an open Leg stands (Leg K): a take-over starts through create_thread (repair § 7
      (e)); nothing written`: repair never lists a take-over; the Waiting list lists one by itself only once the open
      Leg's lease lapses, P36-15); a standing restart (below): the same line again is exit 0
      `recorded: false`; a `pending` one whose session is this session's (both real ids: `unknown` never matches), met
      by --started, --manual or --listed, is its update and is written; any other is exit 3 (`a restart of Leg N
      stands (<how>, <at>): check that session; --replace once it is gone`) unless --replace. It checks nothing else:
      never the open Leg but for --listed (a take-over's evidence is the caller's: repair § 7 (d)) and never the
      hand-over. Logs `restart: Leg <N> pending (session <sid>)`, `restart: Leg <N> started <id>`, `restart: Leg <N>
      manual (<why>)` or `restart: Leg <N> listed` and prints {verb, rollout, leg, restarted, recorded: true, listed,
      unlisted} (listed and unlisted are begin_wait_listed over the chain as it now reads, on every exit 0, null under
      --dry-run).

The Leg log (`## Leg log`, at the note's end: below `## Queue` and `## Post-rollout`, so a queue reader never ranks
it). Its line forms are stable (status and reflect's serial-score.py read them); readers key them by Leg number, never
by position:
  - <stamp> Leg <N> began: leg-<N> session <id|unknown> in <alias> from <folder>[; took over from Leg <K>]
  - <stamp> Leg <N> resumed: session <id>
  - <stamp> Leg <N> smoke: [[t]] pass|fail|not run[: <why>]
  - <stamp> Leg <N> filed [[f]] (verifies [[t]]; cause own|chain [[L]]|outside|drift)
  - <stamp> Leg <N> claimed [[t]]
  - <stamp> Leg <N> took [[t]] (inherited from Leg <K>)
  - <stamp> Leg <N> done [[t]] (verify pass|none[; reviewed <doc>[, <doc>]][; fixes check filed #<n>[, #<m>]])
  - <stamp> Leg <N> set aside [[t]] (<status>): <reason>[; waits on [[f]], [[g]]] (the tail only on a named wait's
    `(open)` line: set-aside --waits-on, ADR 0090 d1; wait-on writes the same line under the highest, closed Leg, p71-4,
    and its --not-taken form the take-back's line, p72-1)
  - <stamp> Leg <N> reverted <sha> in <top>
  - <stamp> Leg <N> kept <sha> in <top>: <why> (a commit a set-aside could not or would not revert, p71-2)
  - <stamp> Leg <N> closed: handoff to Leg <N+1> in <alias> from <folder> | chain complete | chain stuck: <k> set
    aside | chain idle until <YYYY-MM-DD> | stopped: <reason> | halted: <reason> | lost (taken over by Leg <M>)
  - <stamp> Leg <N> hand-over: started <id> | manual (<why>) | listed
  - <stamp> Leg <N> follow-on [[f]] (close|post-item <k>|land)
  - <stamp> Leg <N> land: [[t1]], [[t2]] on <d> in <P> (<sha12>) | close-outs on <d> in <P> (<sha12>)
  - <stamp> Leg <N> land stood: <P>: <why>
  - <stamp> Leg <N> land verified: <P> at <sha40>
  - <stamp> Leg <N> land reviewed: <P> at <merge40> head <head40> (<doc>) | … head <tip40> (accepted: <words>)
  - <stamp> Leg <N> land review open: <P> at <merge40>: <why>
  - <stamp> Leg <N> land review owed: <P> at <merge40> (a Leg opened in that copy runs it, p80-2)
  - <stamp> Leg <N> carried: <rel>, <rel> into <P> | <n> files (<rel>, …, … and <k> more) into <P>
  - <stamp> Leg <N> carry kept: <P>/<rel>: <why> | <k> more files in <P>: <why> (<n>); …
  - <stamp> Leg <N> rank wait: [[t]] on [[X]] (<token>; ranks above it)
  - <stamp> Leg <N> rank retry: [[t]] on [[X]] (<token>; [[X]] ranks above)
  - <stamp> halt cleared: <reason>
  - <stamp> restart: Leg <N> pending (session <sid>) | started <id> | manual (<why>) | listed
A `restart:` line carries no Leg number of its own (it names the Leg to come), so no reader counts it as a Leg. A rank
line stands from its write until a `claimed`, `took` or `set aside` line for its task in the same Leg, or that Leg's
`closed:` line (standing_lines); only a standing line reserves its task's cell or ages its chain.
The Completion log's last line is `- Reflection: <close --reflection's text>`.

The chain, as status reads it (repair and serial-score.py read these; this is their one copy):
- The chain state, the first that matches: `complete` (status: done, live or archived); `dropped`; `superseded`
  (a `superseded_by:`); `incomplete` (`incomplete: true`, or reconcile-rollout.py's incomplete); `paused` (a
  `paused:` or `pause_requested:` stamp); `halted` (a standing halt); `restarting` (a standing restart, a listed one
  included); `live` (an
  open Leg); `awaiting-successor` (the last Leg closed `handoff to Leg <N+1>`, and no Leg N+1 began); `completable`
  (every counted row done, no Leg open), unless the chain is `empty` (its Queue has rows and none is counted: each
  deferred out of it, folded or dropped; chain_emptied, ADR 0090 d4: it holds nothing, is off the Waiting list, joins
  neither WAITING_STATES nor the terminal states, and repair drops it); `stopped` (the last Leg closed `stopped:`);
  `stalled` (the stall below);
  `idle` (a fresh Leg's next is `idle`, p60-5: off the Waiting list until its date); `not-started` (no Leg began);
  `stuck` (a fresh Leg's next is `stuck`); else `ready`.
- The stall: {claimed [{task, owner, leg, legOutcome}], why}, the in_progress rows owned `leg-K` by a Leg K that is
  closed or absent (legOutcome `absent`), or null. It is null whenever a Leg is open: a successor between its
  begin and its `claim --inherit`, and a take-over, hold the claim too.
- The restart: what a fresh Leg N (N = the last Leg + 1) would do, from next's plan for it (no cap, no launch
  boundary, an open Leg K read as dead), read with the rank's contention (freshRank, the plan begin's launch check
  reads too, a never-begun chain read as begun now: *The rank*), when that plan is finish, claim, wait (built from its
  row, as a claim), review (p80-2: built from its launch, `task` null, the `tldr` naming the merge) or complete and the chain state is not terminal (complete, dropped, superseded or incomplete); else
  null. The chain state, the stall and the hold read the contention-free plan instead, so a chain whose rows are all
  rank-held reads `ready`, never `stuck`, and its hold stays whole. A paused chain keeps it: what runs once the stamp is
  gone. {leg, title
  (`Leg <N>: <slug>`, at most 60 characters), prompt (the Leg prompt, ` --take-over` on its first line when a Leg
  is open), takeOver, tldr, cwd, harness, launch, task, anyLaunch, blockedBy}. For finish or claim: cwd is the
  row's folder (realpath; inside its Chain copy in a copy chain), harness codex for a `cx-*` alias else claude, launch
  `<alias> from <folder>` (the copy's launch line in a copy chain), task its slug, anyLaunch false. For complete: cwd
  the last Leg's folder (realpath, mapped into its copy; begin accepted it, so it is never this plugin's checkout; the
  vault when no Leg began), harness, launch and task null, anyLaunch true (a Complete Leg works no row, so begin takes
  any cwd but this plugin's checkout). blockedBy, the first that holds, else null:
  `halt`; `restart Leg <N> (<how>)` (a standing restart, but a `listed` one: repair listed the chain, P44-4); `open
  Leg <K> (session <id>)`; then, unless the standing restart is `listed`, `closing Leg <N> (session <id|unknown>)` (the
  last Leg closed with a handoff and logged no hand-over yet: its /thread:close writes it last, P44-4) or `handover
  started <id>` (the last Leg handed off to a started Session that never began); `chain_copies: <why>: fix the note` (a malformed
  or missing key, copies_read's why: a never-begun note's names `leg.py copies`, a begun one's says `ran in place`);
  `chain copy missing: <C> (leg.py copies --rollout <note> remakes it)` (a copy chain whose cwd is gone); then,
  only when none of those holds, begin's
  surface re-check run read-only for Leg N: `surface held by [[<B>]] (<token>)` on a hit (its causes include (O)'s
  holder half, ADR 0067 d9: an earlier copied chain with no open Leg holding a code file; when the check's stderr names
  a hold cycle through this chain, `WARN: hold cycle: …`, the restart also carries `cycle`, the chains it names, ADR
  0090 d3: no wait ends it, so repair breaks it), `surface re-check failed:
  <its line>` when the check fails (ADR 0060), `surface re-check unanswered: <why>` when it times out (status's own
  read runs once, 60 s, with no retry, so it stays inside serial-score's cap; begin retries longer). A manual
  hand-over is null: it waits on Lachy (and, P44-4, keeps the chain off the Waiting list: waiting_listed), as is a
  `listed` one.
- The standing restart (`restarted`): the latest `restart:` line with no `began` line after it, as {leg, how
  (pending, started, manual or listed), started, manual, session (a pending line's), at}, else null. A `listed` one
  (repair's `restarted --listed`, P44-4) holds no session: the chain reads `restarting` and waits on the Waiting list.
- The Leg session (leg_session_of, ADR 0076 d3, the one copy unfinished-rollout.py's room and waiting_listed read), the
  first that holds: `open Leg <K>`; a standing restart `pending` or `started`, `restart Leg <N> (<how>)` (a `listed`
  one: none, the hand-over unread); `closing Leg <N> (session <id|unknown>)` (P44-4: a last Leg closed with a handoff,
  no hand-over line yet; unfinished-rollout.py counts it in the room until LEG_LEASE_LAPSE after its close);
  `handover started <id>`; else none (a manual or listed hand-over, a manual restart).
- The list rule (waiting_listed, ADR 0076 d3, the one copy unfinished-rollout.py's `waiting`, begin's begin wait,
  status and handed read): a chain is listed when it is stamped `start: unattended`, no Leg session stands, its state
  is in WAITING_STATES (or `restarting` on a listed restart), no manual hand-over stands with no restart after it (its
  paste-ready prompt is its one start path: a chain is listed or has a start path off the list, never both, P44-4),
  and its restart has a next Leg with no blockedBy. An open Leg whose Leg lease reads lapsed (open_leg_lapsed, P36-15)
  stands as no Leg session there: its `live` chain is listed with the `--take-over` prompt, unless a room stop marked
  that lease (`room_stop`, which every later write carries until the Stage's re-send's begin drops it: the parked
  Leg's session stands till then).
- The hold (ADR 0060 d1, d2; hold_of, the one copy unfinished-rollout.py loads): what the unfinished chain holds
  against other rollouts, {scope, why, held, released, unlanded, undone, pending, rows, warn, began, open, rank,
  captured, holding, waits, onlyWaits, byCell}. In every
  chain state but `stuck` and `empty`, scope `whole`: `held` is the note's whole `surfaces:` (`any` when it reads as
  any), `released` empty. `empty` (ADR 0090 d4): scope `stuck`, `held`, `unlanded` and `undone` empty, and `released`
  the whole claim: every row has left the chain, so it holds nothing.
  `stuck` (no Leg open, no stall, hand-over, restart or halt standing, not completable, nothing claimable: every
  unlanded row is set aside or held behind one), scope `stuck`: `held` is the Surfaces cells of every counted row not
  done (set-aside rows, rows held behind them, a `missing` row) plus any `surfaces:` token that no row's cell names (a
  hand edit, kept), and `released` is the rest of `surfaces:`, done rows still on the next Leg's smoke list included;
  deferred and folded rows are outside the count, so released. `released` is the claim less `held` by exact token, so
  a narrowed row's folder is listed whole beside the file of it that is held (p71-2): a reader takes `held` first, and
  status § 5 prints it `less the held files`. A set-aside row, and a named wait (queued, held by
  its dependency, stamped `leg_standing:`, no claim since its latest `set aside` line), holds in place of its cell
  only what of its work stands (p71-2, ADR 0090 § p71-2; aside_holds over _aside_rule): its `leg_standing:` tokens
  (the `cell` sentinel or a token parse_token refuses: its cell); with no stamp, nothing when never claimed (no
  `leg_base:`, no `claimed` or `took` line), its cell less its copied `repo:` tokens when an older engine reverted it
  (a `reverted` line directly before its latest `set aside` line), else its cell. A stuck chain fails closed to
  `whole`, with `warn` set, when its Queue has no rows, an unlanded row's cell is empty or holds a token parse_token
  refuses, or a row is in progress under a valued `owner:` (a Leg's, a person's): the owned-row rule (p71-2), so a
  row handed back or signed, not yet claimed, holds its cell as any unlanded row does.
  `undone` is the counted, not-done rows' cell tokens in any state (the note's whole claim on those same failures);
  `pending` the done rows of a chain with `chain_copies:` not yet landed (unlanded_done: `leg_claims:`, a non-empty
  `leg_head` and no `leg_landed:`; ADR 0067 d3), by slug; and `unlanded` undone plus pending's cell tokens: what a
  resuming chain's re-check compares against (a parallel resume reads `undone` only). The stuck scope's `held` and
  `released` read `undone`. `rows` is those rows, {slug, state, surfaces, folder, holds, holdsWhy} (folder the row's
  launch folder, so its checkout; holds what it holds, canonical, and holdsWhy aside_holds' words for a narrowed row,
  null for a row that holds its cell). `byCell` {unlanded, scope} is the reading by the rule before p71-2 (each
  unlanded row its whole cell; `stuck` only with no row in progress at all), which unfinished-rollout.py's legacy
  reader reads for a chain on an engine snapshot from before p71-2. `began` is the Leg log's first `began:` stamp, raw (null before Leg 1),
  and `open` the open Leg as {n, folder}, else null: the order and the interim mutex of unfinished-rollout.py's
  check_resume read them (ADR 0067 d4). `rank` is the estate rank (serial-chains.py's read_estate_rank, {n, at, ts},
  else null; a malformed stamp also sets `warn`) and `captured` the note's `captured:`, the rank-led order's other
  inputs; `holding` is holder_tokens over the counted rows: each row in progress (its cell, else the note's claim,
  else `any`) and each unlanded_done row (its cell plus its `leg_claims:`, bookkeeping aside), canonical, which
  unfinished-rollout.py's (O) holder half reads (ADR 0067 d9). `waits` (ADR 0090 d1, d2; waits_of) is what each
  counted row not done waits on, one {row, on, rollout, why, kind} per dep_holds entry, in Queue order: kind `task` (a
  dependency not done that can land: `on` the unit rr._fold_unit ends on, `rollout` the live rollout its note names,
  else null, nothing building it), `fix` (a done dependency's open fix, linked to this chain: `on` the fix, `rollout`
  this chain, a self edge no walk follows) or `broken` (a note not found, `dropped`, or a `merged` tombstone with no
  way on: it never lands; `rollout` null); `why` is next's words for it. `onlyWaits` (ADR 0090 d3; CONTEXT.md **Only
  waits**) is only_waits over the chain (a counted row not done, and every such row queued or unowned, with a note, and
  held by at least one dependency, every one `kind: task`) while no Leg acts next: the chain state `stuck`,
  `not-started` or `stopped` and a fresh Leg's next `stuck`. unfinished-rollout.py's later-ward yield (leads_back) and
  its hold-cycle reader (cycle_read) read both.
- A row's dependants: the counted, not-done rows D with an entry in D's depends-on or blocked-by that resolves
  (rr._fold_unit, through `merged_into:` tombstones) to the row or to a row already found: transitive,
  cycle-guarded, in Queue order, each {slug, state, owner}. repair § 7 (b) defers a set-aside with them (repair § 5's
  closure, read the way next's holds read a dependency).

The status mapping (legs.md § Report): every Leg turn ends `ROLLOUT-STATUS: <slug> merged=<K>/<N> running=<R>
state=<state>[ reason="…"]`, R 1 while this Leg owns an in_progress task. It is never `running`: next --waiting
<r> `waiting reason="<r>"`; handed --started `done reason="handed off to Leg <N+1>"`; handed --manual `halted
reason="manual handoff: Leg <N+1> in <alias> from <folder>"`; handed --listed `done reason="listed Leg <N+1> on the
Waiting list"`, or `halted reason="hand-over not listed: <unlisted>"` (P44-4); complete `done`; stuck `halted reason="awaiting you:
<k> set aside"`, or `done reason="waiting on [[<f>]][ and <n> more]"` when the chain only waits (only_waits: every row
left held only by dependencies that can land, ADR 0090 d1; never with a set-aside row, a `broken` or `fix` hold, a
missing note, an owned row or one left claimable; the JSON's `waiting_on` lists them, each once, in Queue order);
stopped `halted reason="stopped: <r>"`; halt `halted reason="halt: <r>"`; a refused begin `halted reason="<refusal>"`.

The lock. Every writing verb holds an exclusive fcntl.flock on `<lock dir>/<rollout stem>.lock` for its whole run,
git work included: `<lock dir>` is $THREAD_LEG_LOCK_DIR, else ${XDG_STATE_HOME:-~/.local/state}/thread/legs, outside
the vault (the note cannot be the lock: os.replace swaps its inode). Under it each verb re-reads every note it
changes, validates, and writes each through a temp file in the same directory plus os.replace, task notes first and
the rollout note last. A wait past $THREAD_LEG_LOCK_TIMEOUT seconds (default 30) is exit 5. The read-only verbs take
no lock: os.replace means they never read a torn note, and claim re-validates whatever next proposed. land also takes
each primary checkout's repo lock, an fcntl.flock on `<git rev-parse --path-format=absolute --git-common-dir>/thread/
chain-land.lock` (its directory made when missing), after the rollout's lock, one at a time, each released before the
next and never nested, so two chains in one repo land in turn and no lock cycle forms; a wait past the same timeout
stands that copy (exit 0), never exit 5. claim, and wait's log, also take the machine-wide rank lock (RankLock,
`<lock dir>/rank-claim.lock`), always inside the rollout's lock and never nested with a repo lock, around the
contention read, the plan, the save and the log, so two chains never claim one code file at once; a wait past the same
timeout is exit 5, nothing written. While Capacity is in force a fresh claim also takes the machine-wide trickle claim
lock (reconcile-rollout.py's TRICKLE_LOCK, every lead's `next`'s), inside the rank lock, around only its recount, the
Leg lease, the task note's save and the claims write: never git, gh or a child process (the reads that may run one,
the heat's `notifyutil`, the Mac's boot and wake, the Capacity and Away readings, are taken before it: rr's
capacity_reads), and nothing takes a leg.py lock inside it, so the order is rollout lock, rank lock, trickle lock,
note locks, and no cycle forms with `next` (trickle lock, then note locks). A capacity `wait` takes the trickle lock
alone for its record write, its reads taken first the same way.

The Capacity (ADR 0067 d8; execute away.md § Capacity, its spec). While a fresh capacity.json is in force (rr's
_capacity_state), a Leg's claims count on the Mac behind its Leg lease (at least 1 while it is fresh: an open Leg counts
from its session's start, ADR 0076 d3, read by rr._running_by_rollout), and its fresh claims are gated by the room
(rr.capacity_gate, the one copy of the arithmetic: C, less the count elsewhere, less the places the fair share keeps for
other waiters, less this chain's own places, its claims or 1 for its session, so a session's first claim needs no new
place; waiting Legs with no claim take turns by their waiting records' `since`, p44-2; the Heat hold and the quota hold
too). begin writes the lease before its gate, so its own next reads that place too. leg_gate turns a held `claim` into
the `wait` kinds above, in next, begin's next, wait's poll and status's own next (status: the Capacity alone); begin's
launch check, claim's re-check, close's plans and status's fresh and restart plans are never gated. The Leg lease is
~/.config/thread/leases/<rollout>.json, `{rollout, written_at, by: "leg"}` plus `waiting: true` from `next --waiting`
(with `room_stop: true` for a room stop's, P36-15, carried by every later write until a begin drops it) and a
Capacity wait's start and renewals (`moving` reads an open Leg's waiting lease, P41-4), written off --dry-run on
the open Leg by begin (any begin that runs it), next (its own session only), claim, wait, smoke, done, security,
set-aside and land; close (any outcome) deletes it. It lapses LEG_LEASE_LAPSE (90 min) after its last write, or
LEG_WAIT_LAPSE (180 min) for a waiting one, from the latest boot or wake if later. Under the fallback nothing is gated
and nothing counts; the lease is still written. While the reading also carries a budget (p53-4, ADR 0083 d4; rr's
_budget_on) a fresh claim fits by its Weight too (leg_weight: the row's kind's measured Weight, else the repo's
estimate, computed before the trickle claim lock; claim computes it under the rollout's lock and the rank lock):
rr.capacity_gate reads this chain's own room (its claims times the lease's `weight`, or the built-in for its session
alone), its need beyond that, the weighted share (a waiting Leg is a weight-only contender, held 0) and one task always
fits on a Mac its turn leaves empty; a claim whose need is 0 in both parts is never held by the weight. A claim that
finds room writes its Weight as the lease's `weight`, every renewal carries it forward (leg_lease), a fresh claim with
no Weight (no budget, or the fallback) writes the lease without one (LEASE_DROP_WEIGHT), and an idle session weighs the
built-in in every view, whatever its last claim weighed; a waiting record carries the Weight too.

The rank (ADR 0067 d9; CONTEXT.md **Estate rank**, **Rank wait**): same-file waits go by rank, wait-die, at claim.
order_key (rank-led: a chain that has begun before one that has not, then the estate rank orient-all stamps, a later
pass first and the lower n first, then the first to begin, or never begun the earlier `captured:`, then slug) is the one
static order begin, land and claim read. rank_contention reads it for a chain with `chain_copies:` against every
unfinished peer with a well-formed `chain_copies:` (other_serial, peer_chain; git-free; an unreadable peer is a WARN
that holds nothing), counting only serial-chains.py's rank_tokens (`repo:` and `any`; vault and `ext:` never wait, d6,
so between copied chains they keep their begin waits, and so does `any`). A holder row of peer X is each row in
progress and each unlanded_done row (holder_tokens). It is running when X has an open Leg and, for an unlanded row,
no third chain that sorts before X has unlanded done rows whose `leg_claims:` meet it (claim_stand's test, one hop,
from the notes). A standing line of X's open Leg reserves its task's cell. pos is each chain's place in the order
among {this chain} and every copied peer, this chain read as begun now when it has no `began:` line (a fresh Leg 1:
begin's launch check and status's freshRank read its order as its claims will); lifts = floor(minutes since its open
Leg's earliest standing line / RANK_AGE_MINUTES = 60) (a dead Leg's lines count nothing, so a fresh Leg starts at 0);
eff = (pos − lifts, −lifts, pos), lower first, a strict total order. A running holder row behind this chain (unlanded, X
sorts after this chain, and this chain's own unlanded rows meet it: its land will stand behind this chain) never holds a
fix row and carries `landFirst`, those own rows. For each candidate row r of this chain (its counted cell tokens, else
the claim, else `any`): a holder row not running is a die when X sorts first (dead when X has no open Leg) and nothing
when X sorts after; a running one is a wait when eff(this) < eff(X), else a die; a reservation is a die when eff(X) <
eff(this); a die wins over a wait, and a dead die over a live one, whatever the peers' order. (H): this chain's first
own unlanded row gets a land wait on an earlier peer C whose unlanded rows meet it, whose open Leg owns no row in
progress, and which either has a standing `rank wait:` line on this chain or a `done` line for one of those rows under
RANK_LAND_MINUTES (15) old with no `land stood:` line after it.
The progress argument: eff is one total order over running chains, so two chains never both wait on each other; a
chain at `wait` owns no row in progress (finish comes first), so every wait ends at a land, and a running holder
finishes first, with no preemption; a holder that is not running is never waited on: one that sorts first sets the
row aside, a chain left with only such rows closes stopped (a stalled retry) and its next begin waits on that holder
by (O)'s holder half, so it is never restarted into the same wait, and one that sorts after holds nothing, its land
standing behind this chain (d4); lands follow order_key: land's claim check never stands on a later chain, and a
`land` wait points only to an earlier chain that is between tasks; every chain at `wait` lands before each round
(legs.md), so the first pending land in the order lands, or its chain closes stopped (landFirst, or the 180-minute
bound, RANK_WAIT_MAX_MINUTES); reservations only set rows aside, and lapse at the claim or the close; begin-time waits
stay unfinished-rollout.py's, and serial_waits' argument proves them acyclic: (O), the holder half included, and an
earlier-ward (Y) point down order_key, a later-ward (Y) lands only on a free chain, (M) only on an open Leg. ADR
0060's yield is decided there, at begin, ahead of rank, and rank orders only the claims after begin.
"""
import argparse
import contextlib
import fcntl
import importlib.util
import json
import math
import os
import posixpath
import re
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timedelta
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
PLUGIN = HERE.parent.parent.parent
RR_SRC = HERE / "reconcile-rollout.py"
SC_SRC = PLUGIN / "skills" / "_shared" / "scripts" / "serial-chains.py"
LAND_SH = PLUGIN / "skills" / "_shared" / "scripts" / "land.sh"
LIVE_CHECKOUT_SH = PLUGIN / "skills" / "_shared" / "scripts" / "live-checkout.sh"
UNFINISHED_PY = PLUGIN / "skills" / "_shared" / "scripts" / "unfinished-rollout.py"
PLUGIN_JSON = PLUGIN / ".claude-plugin" / "plugin.json"
DEFAULT_VAULT = "~/repos/obsidian"
# A Chain copy's gitignored config, linked from its primary checkout (ADR 0067 d2), and the generated launch aliases a
# copy's manual launch line reads (each alias `cd`s into the primary, so a copy's line runs the alias's command without it).
CONFIG_LINKS = (".mcp.json", ".claude/settings.local.json")
# What a carry (land's, and --retire's before it removes a copy: p36-13) never takes from a copy into its primary: the
# dependency and tool caches each checkout builds for itself (a copy is made with none: legs.md § Preflight), and git's,
# by name. A Python environment under any other name is found by its own marks (carry_candidates' pyenv).
CARRY_SKIP = frozenset({".git", "node_modules", "__pycache__", ".venv", "venv", ".tox", ".nox", ".pytest_cache",
                        ".mypy_cache", ".ruff_cache", ".cache", ".gradle", ".next", ".turbo", ".parcel-cache"})
CARRY_SKIP_FILES = frozenset({".DS_Store"})
# A carry's Leg log lines name at most this many carried paths, and this many kept files one line each (carry_lines).
CARRY_LOG_PATHS, CARRY_LOG_KEPT = 10, 5
DEFAULT_ALIASES = "~/repos/workspaces/_shared/generated/launch-aliases.zsh"

LEG_LOG = "## Leg log"
COMPLETION_LOG = "## Completion log"
POST_ROLLOUT = "## Post-rollout"
QUEUE = "## Queue"
ITEMS_MARK = "Rollout-specific items go here:"
# A top-level Post-rollout item: a `- ` or `* ` bullet, or an ordered-list line (`1. `, `1) `); an indented line is
# an item's own note, never an item. A numbered line counts only below ITEMS_MARK: above it are the ceremony's own
# numbered steps, which a note without the mark would otherwise read as items.
POST_ITEM = re.compile(r"^(?:[-*]|\d+[.)]) +(.*)$")
BLOCKER = "## Blocker diagnosis"
GATES_PENDING = "## Gated inputs (awaiting sign-off)"
APPROVED_GATES = "## Approved gates"
NONE_GATE_RE = re.compile(r"^none\.?$")  # execute § 3.7's exact `None`, on _norm_gate's text (task.workflow.js's /^none\.?$/i)
# The Security check on a serial chain (execute § 3 `security_checks`; legs.md § The task loop's **Security check.**):
# `security`'s one budget for every scan it runs, the floor a top needs to start, a cut scan's grace after its SIGINT,
# the scratch tree's name prefix (its pid after it, so a dead run's tree is swept), settle_pushed's ls-remote cap, the
# cap of each short git read inside the deadline, and a top's HEAD read, the one read per top that may run past it.
SECURITY_SECTION = "## Security check"
SECURITY_BUDGET = 420
SCAN_FLOOR = 20
SCAN_GRACE = 10
SCRATCH_PREFIX = "leg-security-"
PUSHED_LS_TIMEOUT = 30
SHORT_READ = 5
HEAD_READ = 5
TEARDOWN = 50   # _teardown's 30 + 10 + 10 s
SCAN_VERDICTS = ("clean", "red", "secret", "unscanned")
SCRATCH_RE = re.compile(rf"^{re.escape(SCRATCH_PREFIX)}(\d+)-")
CAP = 5
OUTCOMES = ("handoff", "complete", "stuck", "idle", "stopped", "halt")
TERMINAL = ("complete", "dropped", "superseded", "incomplete")   # the chain states begin refuses for good
REVIEWS = "docs/reviews/"
SET_ASIDE = {"blocked", "review-blocked", "plan-blocked", "gate-pending"}
LAUNCH_RE = re.compile(r"^`([^`]+)`\s+from\s+`([^`]+)`$")
VERIFY_RE = re.compile(r"^\s*\*\*Verify:\*\*.*$", re.M)
# A report task (p70-4, ADR 0065's 2026-12-17 amendment): its note says what Lachy decides after reading it.
REPORT_RE = re.compile(r"^\s*\*\*Read before deciding:\*\*[ \t]*(\S.*)$", re.M)
LOG_RE = re.compile(r"^- (?P<stamp>\S+) Leg (?P<n>\d+) (?P<rest>.*)$")
CLEARED_RE = re.compile(r"^- (?P<stamp>\S+) halt cleared: (?P<reason>.*)$")
RESTART_RE = re.compile(r"^- (\S+) restart: Leg (\d+) (pending \(session (\S+)\)|started (\S+)|manual \((.*)\)|listed)$")
LINK_RE = re.compile(r"\[\[([^\]|#^\\]+)[^\]]*\]\]")
BEGAN_RE = re.compile(r"^began: leg-(\d+) session (\S+) in (\S+) from (.*?)(?:; took over from Leg (\d+))?$")


class Refuse(Exception):
    def __init__(self, code, msg, **extra):
        super().__init__(msg)
        self.code, self.msg, self.extra = code, msg, extra


class Usage(Exception):
    pass


def _load(name, src):
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location(name, src)
    if spec is None or spec.loader is None:
        raise Usage(f"cannot load {src}")
    mod = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(mod)
    except Exception as e:  # noqa: BLE001 — any load failure is the same usage error
        raise Usage(f"cannot load {src}: {e}")
    return mod


rr = None
sc = None


# ---- git, with the repo-local env removed ----------------------------------------------------------------------

_ENV = None


def _env():
    global _ENV
    if _ENV is None:
        env = dict(os.environ)
        try:
            names = subprocess.run(["git", "rev-parse", "--local-env-vars"], capture_output=True, text=True,
                                   timeout=30, env={k: v for k, v in env.items() if not k.startswith("GIT_")}).stdout.split()
        except (OSError, subprocess.SubprocessError):
            names = []
        for name in names:
            env.pop(name, None)
        env.setdefault("GIT_TERMINAL_PROMPT", "0")
        _ENV = env
    return _ENV


def git(top, *args, input=None, timeout=120, env=None):
    """`env`: variables for this one child, merged over _env() (review_base's temp GIT_INDEX_FILE, never a location)."""
    try:
        return subprocess.run(["git", "-C", str(top), *args], env={**_env(), **env} if env else _env(),
                              capture_output=True, text=True, input=input, timeout=timeout)
    except (OSError, subprocess.SubprocessError) as e:
        return subprocess.CompletedProcess(args, 99, "", str(e))


def git_out(top, *args, timeout=120):
    r = git(top, *args, timeout=timeout)
    return r.stdout.strip() if r.returncode == 0 else None


def toplevel(d):
    if not d or not os.path.isdir(d):
        return None
    top = git_out(d, "rev-parse", "--show-toplevel")
    return os.path.realpath(top) if top else None


def is_ancestor(top, a, b):
    return git(top, "merge-base", "--is-ancestor", a, b).returncode == 0


def _fold(p):
    return os.path.realpath(os.path.expanduser(p)).casefold()


def in_archive(path):
    """True when the note sits in an `Archive/Rollouts/` directory (Complete's destination)."""
    p = path.resolve()
    return p.parent.name == "Rollouts" and p.parent.parent.name == "Archive"


# ---- context and output ----------------------------------------------------------------------------------------

class Ctx:
    def __init__(self, args):
        self.args = args
        vault = args.vault
        if vault is None:
            vault = str(Path(os.path.expanduser(args.tasks_dir)).parent.parent) if args.tasks_dir else DEFAULT_VAULT
        self.vault = Path(os.path.expanduser(vault))
        self.tasks = Path(os.path.expanduser(args.tasks_dir)) if args.tasks_dir else self.vault / "Work" / "Tasks"
        raw = args.rollout
        p = Path(os.path.expanduser(raw))
        if not p.exists() and "/" not in raw:
            p = self.tasks / f"{(rr._wikilink_slug(raw) or raw)}.md"
        # Complete moves the note to Archive/Rollouts/ before the last Leg's /thread:close runs, so a gone live note
        # reads its archived copy (file-followup then writes nothing into it; every other writing verb refuses it:
        # begin as done, the rest through ARCHIVE_REFUSED). A note handed over by its own `Archive/Rollouts/` path is
        # the archived copy too, whichever path the caller held.
        self.archived = in_archive(p)
        if not p.exists():
            alt = self.tasks / "Archive" / "Rollouts" / p.name
            if alt.is_file():
                p, self.archived = alt, True
        self.rollout = p
        self.slug = p.stem
        if args.now:
            try:
                now = datetime.fromisoformat(args.now.replace("Z", "+00:00"))
            except ValueError:
                raise Usage(f"--now {args.now!r} is not an ISO time")
            self.now = now if now.tzinfo else now.astimezone()
        else:
            self.now = datetime.now().astimezone()
        self.stamp = rr._stamp(self.now)
        self.date = self.now.astimezone().date().isoformat()
        self.session = (args.session or os.environ.get("CLAUDE_CODE_SESSION_ID") or os.environ.get("CODEX_THREAD_ID")
                        or "unknown").strip() or "unknown"
        if args.harness:
            self.harness = args.harness
        elif os.environ.get("CODEX_THREAD_ID") and not os.environ.get("CLAUDE_CODE_SESSION_ID"):
            self.harness = "codex"
        else:
            self.harness = "claude"
        self.dry = args.dry_run


def emit(obj):
    print(json.dumps(obj, ensure_ascii=False))


def reason_text(s, cap=110):
    s = re.sub(r"\s+", " ", str(s).replace('"', "'")).strip()
    return s if len(s) <= cap else s[:cap - 1].rstrip() + "…"


def status_line(slug, prog, state, reason=None):
    line = f"ROLLOUT-STATUS: {slug} merged={prog['done']}/{prog['total']} running={prog['running']} state={state}"
    return line + (f' reason="{reason_text(reason, 300)}"' if reason else "")


# ---- the lock and atomic writes --------------------------------------------------------------------------------

def lock_timeout():
    """$THREAD_LEG_LOCK_TIMEOUT seconds (default 30), the rollout lock's and each repo land lock's wait."""
    try:
        return float(os.environ.get("THREAD_LEG_LOCK_TIMEOUT") or "30")
    except ValueError:
        return 30.0


def _env_seconds(name, default):
    """A positive, finite float from $<name>, else default (a bad value, `inf` or `nan` included, reads as the default:
    subprocess.run's timeout cannot take an infinite one)."""
    try:
        v = float(os.environ.get(name) or default)
    except ValueError:
        return float(default)
    return v if v > 0 and math.isfinite(v) else float(default)


def recheck_timeout():
    """$THREAD_LEG_RECHECK_TIMEOUT seconds (default 60): the surface re-check's first run."""
    return _env_seconds("THREAD_LEG_RECHECK_TIMEOUT", 60)


def recheck_retry():
    """$THREAD_LEG_RECHECK_RETRY seconds (default 180): begin's one retry of a surface re-check that timed out."""
    return _env_seconds("THREAD_LEG_RECHECK_RETRY", 180)


def security_budget():
    """$THREAD_LEG_SECURITY_BUDGET seconds (default SECURITY_BUDGET, 420): `security`'s one deadline for its scratch
    trees, its scans and settle_pushed's ls-remote."""
    try:
        return float(os.environ.get("THREAD_LEG_SECURITY_BUDGET") or SECURITY_BUDGET)
    except ValueError:
        return float(SECURITY_BUDGET)


def security_floor():
    """$THREAD_LEG_SECURITY_FLOOR seconds (default SCAN_FLOOR, 20): what must be left of the budget for `security` to
    start a top's scan; less is `unscanned`, never a scan cut at once."""
    try:
        return float(os.environ.get("THREAD_LEG_SECURITY_FLOOR") or SCAN_FLOOR)
    except ValueError:
        return float(SCAN_FLOOR)


def within(deadline, cap=None):
    """The timeout of a call `security` holds inside its deadline: deadline - now, at most cap; None when under 1 s is
    left, and the caller then never starts the call, so none of them runs past the deadline."""
    left = deadline - time.monotonic()
    if left < 1:
        return None
    return left if cap is None else min(cap, left)


def ran_out(budget):
    """The words a call `security` could not start inside its deadline reads with (within)."""
    return f"the Security check's {budget:g} s budget ran out"


class Lock:
    def __init__(self, ctx):
        d = os.environ.get("THREAD_LEG_LOCK_DIR") or os.path.join(
            os.environ.get("XDG_STATE_HOME") or os.path.expanduser("~/.local/state"), "thread", "legs")
        self.path = os.path.join(os.path.expanduser(d), f"{ctx.slug}.lock")
        self.fd = None
        self.skip = ctx.dry
        self.what = "rollout note locked: another Leg verb"

    def __enter__(self):
        if self.skip:
            return self
        timeout = lock_timeout()
        os.makedirs(os.path.dirname(self.path), exist_ok=True)
        self.fd = os.open(self.path, os.O_RDWR | os.O_CREAT, 0o644)
        deadline = time.monotonic() + timeout
        while True:
            try:
                fcntl.flock(self.fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return self
            except OSError:
                if time.monotonic() >= deadline:
                    os.close(self.fd)
                    self.fd = None
                    raise Refuse(5, f"{self.what} held {self.path} past {timeout:g}s; "
                                    "nothing written (retry once, then end the turn halted)")
                time.sleep(0.05)

    def __exit__(self, *exc):
        if self.fd is not None:
            os.close(self.fd)  # closing the descriptor is the release (verify-slot.py's rule: never an unlock call)
        return False


def atomic_write(path, text):
    path = Path(path)
    tmp = path.with_name(f".{path.name}.leg-{os.getpid()}.tmp")
    try:
        with open(tmp, "w") as f:
            f.write(text)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    finally:
        if tmp.exists():
            tmp.unlink()


def save(ctx, note):
    if ctx.dry or not note.dirty:
        return
    try:
        note.save()   # under the note's lock, re-applied to a fresh read, renamed into place (Note.save)
    except OSError as e:
        raise Refuse(5, f"cannot write {note.path}: {e}; nothing written: run it again")
    note.dirty = False


# ---- the chain ---------------------------------------------------------------------------------------------------

def split_cells(line):
    cells, cur, i = [], "", 0
    while i < len(line):
        ch = line[i]
        if ch == "\\" and i + 1 < len(line) and line[i + 1] == "|":
            cur += "\\|"
            i += 2
            continue
        if ch == "|":
            cells.append(cur)
            cur = ""
        else:
            cur += ch
        i += 1
    cells.append(cur)
    return [c.strip() for c in cells[1:-1]] if line.strip().startswith("|") else []


def _cells_slug(cells):
    """The task slug a Queue row's cells link, else None."""
    m = LINK_RE.search(cells[1] if len(cells) > 1 else "")
    return rr._wikilink_slug(m.group(1)) if m else None


class Row:
    def __init__(self, i, cells, line_no):
        self.i, self.line_no = i, line_no
        self.cells = cells
        self.slug = _cells_slug(cells)
        lm = LAUNCH_RE.match(cells[2]) if len(cells) > 2 else None
        self.alias, self.folder = (lm.group(1), lm.group(2)) if lm else (None, None)
        self.surfaces_cell = cells[3] if len(cells) > 3 else ""
        self.surfaces = re.findall(r"`([^`]+)`", self.surfaces_cell)
        self.path = self.note = None
        self.state = None  # done | queued | running | set-aside | missing | deferred | other

    @property
    def launch(self):
        return f"{self.alias} from {self.folder}"

    def same_launch(self, alias, folder):
        return self.alias == alias and _fold(self.folder or "") == _fold(folder or "")


def real_gates(gates):
    """The declared gates minus an exact `None`, which declares no gate (the engine's parseGatedInputs reads it so)."""
    return [g for g in gates if not NONE_GATE_RE.match(rr._norm_gate(g))]


def owner_leg(note):
    m = re.fullmatch(r"leg-(\d+)", rr._scalar(note.get("owner")))
    return int(m.group(1)) if m else None


class Chain:
    def __init__(self, ctx):
        self.ctx = ctx
        if not ctx.rollout.is_file():
            raise Refuse(1, f"rollout note not found at {ctx.rollout}")
        try:
            self.note = rr.Note(ctx.rollout)
        except ValueError as e:
            raise Refuse(1, str(e))
        self.linked, self.index = rr._scan(ctx.rollout, ctx.tasks)
        self.linked_keys = {p.stem.lower(): (p, n) for p, n in self.linked}
        self.rows = self._rows()
        self.log = self._log()
        self.legs = self._legs()
        self.contend = {}   # rank_contention's read (ADR 0067 d9); set only by the ctx-level verbs, read by plan_next

    # -- the Queue --
    def _rows(self):
        found = self.note._section_bounds(QUEUE)
        rows = []
        if found is None:
            return rows
        lines, start, end = found
        for k in range(start + 1, end):
            cells = split_cells(lines[k])
            if len(cells) < 3 or not LINK_RE.search(cells[1]):
                continue
            r = Row(len(rows), cells, k)
            if not r.slug:
                continue
            rows.append(r)
            entry = self.linked_keys.get(r.slug.lower())
            if entry is None:
                other = self.index.get(r.slug.lower())
                r.state = "deferred" if other is not None else "missing"
                if other is not None:
                    r.path, r.note = other
                continue
            r.path, r.note = entry
            st = rr._status(r.note)
            if st == "done":
                r.state = "done"
            elif st in ("", "open"):
                r.state = "queued"
            elif st == "in_progress":
                r.state = "running"
            elif st in SET_ASIDE:
                r.state = "set-aside"
            else:
                r.state = "other"
        return rows

    def counted(self):
        """The rows K/N count: every row but one deferred out of the chain, or folded or dropped (status other)."""
        return [r for r in self.rows if r.state not in ("deferred", "other")]

    def row(self, slug):
        for r in self.rows:
            if r.slug.lower() == slug.lower():
                return r
        return None

    # -- the Leg log --
    def _log(self):
        return parse_log(self.note)

    def _legs(self):
        return parse_legs(self.log)

    def open_leg(self):
        return open_leg_of(self.legs)

    def last_n(self):
        return max(self.legs) if self.legs else 0

    def halt(self):
        """The standing halt's reason, or None: the last `closed: halted:` line with no `halt cleared:` after it."""
        last = None
        for e in self.log:
            if e["kind"] == "closed" and e["rest"].split(":", 1)[1].strip().startswith("halted:"):
                last = e
            elif e["kind"] == "halt cleared":
                last = None
        if last is None:
            return None
        return last["rest"].split(":", 1)[1].strip()[len("halted:"):].strip(), last["n"]

    # -- derived --
    def progress(self, leg_n=None):
        rows = self.counted()
        running = 0
        if leg_n is not None:
            running = int(any(r.state == "running" and owner_leg(r.note) == leg_n for r in rows if r.note))
        return {"done": sum(r.state == "done" for r in rows), "total": len(rows), "running": running}

    def fixes(self):
        """(fix row, its verifies: slug) for every row whose note has `verifies:`."""
        out = []
        for r in self.rows:
            if r.note is not None and r.state != "deferred":
                v = rr._wikilink_slug(rr._scalar(r.note.get("verifies")))
                if v:
                    out.append((r, v))
        return out

    def fix_notes(self):
        """(path, note, verifies) for every linked note with `verifies:`, row or not."""
        out = []
        for p, n in self.linked:
            v = rr._wikilink_slug(rr._scalar(n.get("verifies")))
            if v:
                out.append((p, n, v))
        return out

    def open_fix_for(self, slug):
        for p, n, v in self.fix_notes():
            if v.lower() == slug.lower() and rr._status(n) != "done":
                return p.stem
        return None

    def chain_tops(self):
        tops = []
        for r in self.rows:
            if r.note is None or r.state == "deferred":
                continue
            for top, _sha in leg_base(r.note):
                if top not in tops:
                    tops.append(top)
        vault = os.path.realpath(self.ctx.vault)
        return [t for t in tops if t != vault]


KINDS = ("began:", "resumed:", "smoke:", "filed ", "claimed ", "took ", "done ", "set aside ", "reverted ", "kept ",
         "closed:", "hand-over:", "follow-on ", "land:", "land stood:", "land verified:", "land reviewed:",
         "land review open:", "land review owed:", "rank wait:", "rank retry:", "carried:", "carry kept:")


def parse_log(note):
    """The `## Leg log` lines, in write order: {pos, n (None for `halt cleared` and `restart`), stamp, rest, kind,
    slug}; a `restart` line adds {leg, how, session, started, manual}. A line of no known form is skipped."""
    found = note._section_bounds(LEG_LOG)
    out = []
    if found is None:
        return out
    lines, start, end = found
    for pos, line in enumerate(lines[start + 1:end]):
        m = LOG_RE.match(line.rstrip())
        if m:
            rest = m.group("rest")
            kind = next((k.rstrip(": ") for k in KINDS if rest.startswith(k)), None)
            if kind is None:
                continue
            lm = LINK_RE.search(rest)
            out.append({"pos": pos, "n": int(m.group("n")), "stamp": m.group("stamp"), "rest": rest, "kind": kind,
                        "slug": rr._wikilink_slug(lm.group(1)) if lm else None})
            continue
        c = CLEARED_RE.match(line.rstrip())
        if c:
            out.append({"pos": pos, "n": None, "stamp": c.group("stamp"), "rest": c.group("reason"),
                        "kind": "halt cleared", "slug": None})
            continue
        r = RESTART_RE.match(line.rstrip())
        if r:
            how = r.group(3).split(" ", 1)[0]
            out.append({"pos": pos, "n": None, "stamp": r.group(1), "rest": r.group(3), "kind": "restart", "slug": None,
                        "leg": int(r.group(2)), "how": how, "session": r.group(4), "started": r.group(5),
                        "manual": r.group(6)})
    return out


def standing_restart(log):
    """The standing restart (the module docstring's `restarted`): the latest `restart:` line with no `began` line
    after it, as {leg, how, started, manual, session, at}, else None."""
    cur = None
    for e in log:
        if e["kind"] == "restart":
            cur = e
        elif e["kind"] == "began":
            cur = None
    if cur is None:
        return None
    return {"leg": cur["leg"], "how": cur["how"], "started": cur["started"], "manual": cur["manual"],
            "session": cur["session"], "at": cur["stamp"]}


def parse_legs(log):
    """Leg number -> {n, began, session (the latest began or resumed id), alias, folder, closed, closedStamp,
    handover, tookOver}."""
    legs = {}
    for e in log:
        if e["n"] is None:
            continue
        leg = legs.setdefault(e["n"], {"n": e["n"], "began": None, "session": None, "alias": None, "folder": None,
                                      "closed": None, "closedStamp": None, "handover": None, "tookOver": None})
        if e["kind"] == "began":
            m = BEGAN_RE.match(e["rest"])
            if m:
                leg.update(began=e["stamp"], session=m.group(2), alias=m.group(3), folder=m.group(4),
                           tookOver=int(m.group(5)) if m.group(5) else None)
        elif e["kind"] == "resumed":
            leg["session"] = e["rest"].split("session", 1)[-1].strip()
        elif e["kind"] == "closed":
            leg["closed"] = e["rest"].split(":", 1)[1].strip()
            leg["closedStamp"] = e["stamp"]
        elif e["kind"] == "hand-over":
            leg["handover"] = e["rest"].split(":", 1)[1].strip()
    return legs


def open_leg_of(legs):
    """The open Leg of parse_legs' map (the latest begun with no `closed:` line), or None: Chain.open_leg's one copy,
    which reconcile-rollout.py `moving` reads too (P41-4: the Watchdog's reading of a waiting Leg)."""
    live = [n for n, g in legs.items() if g["began"] and g["closed"] is None]
    return legs[max(live)] if live else None


def leg_base(note):
    """[(top, sha)] from the task's `leg_base:` (claim's stamp), through reconcile-rollout.py's one parser of it and of
    done's `leg_head:` (_leg_tops), which a serial chain's completion verify reads (ADR 0055)."""
    return rr._leg_tops(note, "leg_base")


def verify_line(note):
    m = VERIFY_RE.findall(note._body) if note is not None else []
    return m[-1].strip() if m else None


def report_line(note):
    """The text of a report task's last `**Read before deciding:** <decision>` line (p70-4), else None: the task's
    writer marks it (schedule S6, orient's reshuffle R5); a Leg never guesses it from a path or a `scope:`."""
    m = REPORT_RE.findall(note._body) if note is not None else []
    return m[-1].strip() if m else None


# ---- next ---------------------------------------------------------------------------------------------------------

def dep_holds(chain, r):
    """Row r's dependency holds (ADR 0090 d1, d2), one per rr._dep_entries entry that holds, in declared order:
    [{dep, on, why, kind}]. Not satisfied (rr._dep_status): `on` the unit rr._fold_unit ends on, `why` _dep_status's
    text, `kind` `broken` when that unit's note is not found or reads `merged` (a tombstone with no way on) or
    `dropped` (a dependency that never lands), else `task`. Satisfied, with a not-done fix (chain.open_fix_for, the
    linked notes only): `on` the fix, `why` `awaiting fix [[f]]`, `kind` `fix`. holds_of builds its strings from it, and
    hold_of's `waits` and only_waits read it."""
    out = []
    for dep in rr._dep_entries(r.note):
        ok, w = rr._dep_status(dep, chain.index)
        if not ok:
            unit, entry, _folded = rr._fold_unit(dep, chain.index)
            dead = entry is None or rr._status(entry[1]) in ("merged", "dropped")
            out.append({"dep": dep, "on": unit, "why": w, "kind": "broken" if dead else "task"})
        else:
            f = chain.open_fix_for(dep)
            if f:
                out.append({"dep": dep, "on": f, "why": f"awaiting fix [[{f}]]", "kind": "fix"})
    return out


def holds_of(chain, r):
    """Why next holds row r ([] when it is free): a dependency (depends-on/blocked-by) that is not done, or a done one
    with a not-done fix (dep_holds); then its `scheduled:` date while that date is after today in Melbourne (`scheduled
    <YYYY-MM-DD>`, rr._scheduled_hold, p60-5), held as a dependency is: claimable from that date on, never set aside."""
    why = [f"depends on [[{h['dep']}]] ({h['why']})" for h in dep_holds(chain, r)]
    sched = rr._scheduled_hold(r.note, chain_now(chain))
    if sched:
        why.append(sched)
    return why


def only_waits(chain):
    """Whether the chain only waits (ADR 0090 d3; CONTEXT.md **Only waits**): it has a counted row not done, and every
    such row is neither set aside, `missing` nor claimed by an owner, and is held by at least one dependency (dep_holds),
    every one of them `kind: task` (one that can land). A `scheduled:` date beside a dependency frees nothing. The stuck
    close's wording and hold_of's `onlyWaits` read it."""
    rows = [r for r in chain.counted() if r.state != "done"]
    if not rows:
        return False
    for r in rows:
        if r.note is None or r.state not in ("queued", "running"):
            return False
        if r.state == "running" and rr._valued(r.note.get("owner")):
            return False
        holds = dep_holds(chain, r)
        if not holds or any(h["kind"] != "task" for h in holds):
            return False
    return True


def waited_on(chain):
    """The units the chain's counted rows not done wait on (dep_holds' `on`), each once, in Queue order: the stuck
    close's `waiting on` words."""
    out = []
    for r in chain.counted():
        if r.state == "done" or r.note is None:
            continue
        for h in dep_holds(chain, r):
            if h["on"].lower() not in {x.lower() for x in out}:
                out.append(h["on"])
    return out


def chain_now(chain):
    """The chain's clock: its ctx's --now, else the clock (a ctx another script builds may carry none)."""
    return getattr(getattr(chain, "ctx", None), "now", None) or datetime.now().astimezone()


def codex_leg(alias):
    """Whether a Leg logged as `alias` runs on Codex: a `cx-*` launch, or a row-less Leg's bare harness."""
    return alias == "codex" or launch_harness(alias) == "codex"


def reviews_here(pairs, alias, folder, C):
    """Whether a Leg launched as `alias` from `folder` can run the review of a merge in the Chain copy C (p80-2). On Codex
    fresh-review binds its workdir, so any Leg can; on Claude it resolves in the session's cwd, so only one whose folder
    maps into C can."""
    if codex_leg(alias):
        return True
    where, c = sc.copy_folder(folder, pairs), C.rstrip("/").casefold()
    return where is not None and (where.casefold() == c or where.casefold().startswith(c + "/"))


def review_launch(chain, pairs, P, C):
    """(alias, folder) of the Leg that reviews a merge in C (p80-2): the first counted row not done whose folder maps into
    C, else the first done one, else `claude` from P (a copy only the note's `surfaces:` names)."""
    rows = [r for r in chain.counted() if r.alias and r.folder and reviews_here(pairs, "claude", r.folder, C)]
    r = next((x for x in rows if x.state != "done"), rows[0] if rows else None)
    return (r.alias, r.folder) if r is not None else ("claude", P)


def owed_merge(chain, P):
    """The merge whose land review the Leg log leaves owed in P's copy (p80-2), or None: it is owed while the newest
    `land:`, `land stood:`, `land reviewed:`, `land review open:` or `land review owed:` line about P is the owed one."""
    forms = {"land reviewed": REVIEWED_RE, "land review open": REVIEW_OPEN_RE, "land review owed": REVIEW_OWED_RE}
    for e in reversed(chain.log):
        rest = e["rest"]
        if e["kind"] in forms:
            m = forms[e["kind"]].match(rest)
            if m and _fold(m.group(1)) == _fold(P):
                return m.group(2) if e["kind"] == "land review owed" else None
        elif (e["kind"] == "land" and f" in {P} (" in rest) or \
                (e["kind"] == "land stood" and rest.startswith(f"land stood: {P}: ")):
            return None
    return None


def owed_review(chain):
    """The first land review the chain owes (p80-2), in `chain_copies:` order: {checkout, copy, merge, alias, folder} (the
    last two review_launch's), else None. Pure: the Leg log and the note, no git; a missing or malformed
    `chain_copies:` reads None."""
    if not any(e["kind"] == "land review owed" for e in chain.log):
        return None
    pairs = copies_read(chain)[0]
    for P, C in pairs or []:
        merge = owed_merge(chain, P)
        if merge:
            alias, folder = review_launch(chain, pairs, P, C)
            return {"checkout": P, "copy": C, "merge": merge, "alias": alias, "folder": folder}
    return None


def plan_next(chain, leg_n, alias, folder, cap=True, launch=True, dead=()):
    """The Leg's next act (the module docstring's `next`): _plan_rows', but while a land review is owed (owed_review,
    p80-2) and no task is to finish, `review` for a fresh Leg's view and for a Leg that can run it, and for a running Leg
    that cannot, its `claim` as it is and `handoff` in place of anything else. Pure, as _plan_rows is."""
    plan = _plan_rows(chain, leg_n, alias, folder, cap, launch, dead)
    owed = owed_review(chain) if plan["action"] != "finish" else None
    if owed is None:
        return plan
    base = {"row": SimpleNamespace(slug=None, alias=owed["alias"], folder=owed["folder"]),
            **{k: plan[k] for k in ("held", "setAside", "claims")}}
    at = f"merge {owed['merge'][:12]} in {owed['copy']}"
    if launch and alias is not None and not reviews_here(copies_read(chain)[0], alias, folder, owed["copy"]):
        if plan["action"] == "claim":
            return plan
        return {"action": "handoff", "reason": f"land review: {at} is read by a Leg opened there", **base}
    return {"action": "review", "merge": owed["merge"], "checkout": owed["checkout"], "copy": owed["copy"],
            "why": f"{at} was resolved by hand and no round has read it", **base}


def _plan_rows(chain, leg_n, alias, folder, cap=True, launch=True, dead=()):
    """plan_next's act from the Queue alone. `dead`: Legs to read as closed (a take-over's). Pure: the rank (ADR 0067 d9)
    is chain.contend, rank_contention's read, which only the ctx-level verbs set ({} reads none)."""
    contend = getattr(chain, "contend", None) or {}
    rank_held, standing = contend.get("held") or {}, contend.get("standing") or {}
    dies = {"live": None, "dead": None}
    held, aside, inherited = [], [], []
    dated = []   # (date, slug): rows only their `scheduled:` date holds (p60-5), which free themselves on that date
    for r in chain.rows:
        if r.state == "running" and r.note is not None:
            k = owner_leg(r.note)
            if k is not None and leg_n is not None and k == leg_n:
                return {"action": "finish", "task": r.slug, "inherit": False, "row": r}
            g = chain.legs.get(k) if k is not None else None
            if k is not None and (g is None or g["closed"] is not None or k in dead):
                inherited.append(r)
        if r.state == "set-aside":
            aside.append({"slug": r.slug, "status": rr._status(r.note)})
    if inherited:
        r = inherited[0]
        return {"action": "finish", "task": r.slug, "inherit": True, "from": owner_leg(r.note), "row": r,
                "held": held, "setAside": aside}
    # Distinct tasks: a task set aside at a gate or handed back, then re-claimed in this Leg, is one fresh claim.
    claims = len({e["slug"].lower() for e in chain.log
                  if e["n"] == leg_n and e["kind"] == "claimed" and e["slug"]}) if leg_n else 0

    def claimable(r):
        if r.note is None or r.state not in ("queued", "running"):
            return False
        return r.state == "queued" or not rr._valued(r.note.get("owner"))

    def choose(cands):
        for r in cands:
            if r.state == "missing":
                held.append({"slug": r.slug, "why": "note not found"})
                continue
            if not claimable(r):
                if r.state == "running" and r.note is not None and owner_leg(r.note) is None:
                    held.append({"slug": r.slug, "why": f"in progress ({rr._scalar(r.note.get('owner'))})"})
                continue
            why = holds_of(chain, r)
            if why:
                held.append({"slug": r.slug, "why": "; ".join(why)})
                if len(why) == 1 and why[0].startswith(rr.SCHEDULED_PREFIX):
                    dated.append((why[0][len(rr.SCHEDULED_PREFIX):], r.slug))
                continue
            h = rank_held.get(r.slug.lower())
            if h is not None and h["kind"] == "die":
                # A lower-ranked claim sets the row aside to retry later, keeping its rank (ADR 0067 d9).
                held.append({"slug": r.slug, "why": h["why"]})
                k = "dead" if h["dead"] else "live"
                dies[k] = dies[k] or (r, h)
                continue
            if h is not None:
                marked.append(h)   # a higher-ranked claim waits on its row, then goes first
            return r
        return None

    def waiting(kind, r, h, lands=None):
        age = (standing.get(r.slug.lower()) or {}).get("age", 0)
        return {"action": "wait", "task": r.slug, "row": r, "kind": kind, "on": h["on"], "token": h["token"],
                "why": h["why"], "landFirst": list(h.get("landFirst") or []),
                "stalled": bool(h.get("dead")) or age > RANK_WAIT_MAX_MINUTES, "lands": list(lands or []), **base}

    marked = []
    fix_rows = [r for r, _v in chain.fixes()]
    pick = choose(fix_rows)
    is_fix = pick is not None
    if pick is None:
        pick = choose([r for r in chain.rows if r not in fix_rows])
    base = {"held": held, "setAside": aside, "claims": claims}
    if pick is not None:
        if cap and leg_n is not None and claims >= CAP:
            return {"action": "handoff", "reason": f"{CAP} fresh claims", "row": pick, **base}
        if launch and alias is not None and not pick.same_launch(alias, folder):
            return {"action": "handoff", "reason": "Leg boundary: the next row opens in another launch", "row": pick,
                    **base}
        land = contend.get("land")
        if land:
            # (H): an earlier chain is landing work this chain's own unlanded row meets: land after it, then claim.
            why = (f"rank: [[{land['on']}]] ranks above and is landing {', '.join(f'[[{s}]]' for s in land['rows'])} "
                   f"on {land['token']}: this chain lands [[{land['task']}]] after it, then claims")
            return waiting("land", pick, {"on": land["on"], "token": land["token"], "why": why}, land["lands"])
        if marked:
            return dict(waiting("wait", pick, marked[-1]), fix=is_fix)
        return {"action": "claim", "task": pick.slug, "fix": is_fix, "row": pick, **base}
    if dies["live"] is not None:
        return waiting("retry", *dies["live"])
    if dies["dead"] is not None:
        return waiting("retry", *dies["dead"])
    counted = chain.counted()
    if counted and all(r.state == "done" for r in counted):
        return {"action": "complete", **base}
    if dated and not aside:
        # p60-5: nothing to claim today, but a row frees itself on its date: idle until the earliest, never stuck. A
        # set-aside row is his, so beside one the chain is stuck (its demand), and its dated rows still free on their date.
        until = min(d for d, _s in dated)
        return {"action": "idle", "until": until, "scheduled": [s for d, s in sorted(dated)], **base}
    return {"action": "stuck", **base}


def next_json(plan):
    out = {k: v for k, v in plan.items() if k != "row"}
    r = plan.get("row")
    if r is not None:
        out["next"] = {"task": r.slug, "alias": r.alias, "folder": r.folder}
    return out


# ---- the Capacity and the Leg lease (p36-7, ADR 0067 d8; execute away.md § Capacity) --------------------------

CAPACITY_WAIT_REFRESH = 600   # a capacity wait re-records its waiting record and renews its lease this often (s)
LEASE_DROP_WEIGHT = object()  # leg_lease's `weight` for a fresh claim with no Weight: the lease is written without one
ROOM_STOP_REASON = "room stop:"   # legs.md § Room stop's `next --waiting` reason opens so: its lease says `room_stop`


def leg_lease(ctx, leg, waiting=False, strict=False, weight=None, room_stop=None):
    """Write this Leg's lease (the module docstring's *The Leg lease*): rr._lease_write(<rollout>, now, "leg"), with
    `waiting: true` from `next --waiting`, off --dry-run, only for an open Leg (`leg`, my_leg's or the chain's). strict
    (`next`'s rule): only when this session is the Leg's own, both ids known and equal, so an `unknown` caller never
    renews a dead Leg. `room_stop` (P36-15) is the lease's room-stop mark, which keeps waiting_listed from taking the
    Leg over once the lease lapses: True, `next --waiting "room stop: …"`'s (legs.md § Room stop: the Leg is parked,
    never dead, until the Stage's re-send), writes `room_stop: true`; False, begin's (the re-send's silent resume, and
    any begin that runs the Leg), drops it; None, every other write, carries the lease's own mark forward, as `weight`
    is carried, so nothing a parked session still runs before that begin (its background Capacity wait's renewals, a
    `next` a notification's turn runs) takes the mark off. `weight` (p53-4): a fresh claim's Weight under the budget
    (claim_save), written as the lease's `weight`; LEASE_DROP_WEIGHT, a fresh claim with none (no budget, or the
    fallback), writes the lease without one, so no earlier claim's Weight outlives the claim it weighed; with None (a
    renewal, or an inherited claim) the lease's own valid `weight` is carried forward, so a claim in progress keeps its
    Weight across every renewal, and a lease never weighted stays unweighted (a weight left from an ended claim is never
    read: an idle session weighs the built-in, and the next claim, weighted or not, replaces it). Best-effort: a write
    that fails prints rr's one `lease: warning:` line."""
    if ctx.dry or leg is None or leg.get("closed") is not None:
        return
    if strict and (ctx.session == "unknown" or leg.get("session") in (None, "unknown") or leg["session"] != ctx.session):
        return
    cur = rr._lease_read(ctx.slug) if weight is None or room_stop is None else None
    if weight is LEASE_DROP_WEIGHT:
        weight = None
    elif weight is None:
        weight = cur[6]
    if room_stop is None:
        room_stop = cur[7]
    rr._lease_write(ctx.slug, ctx.now, "leg", waiting=waiting, weight=weight, room_stop=room_stop)


def leg_weight(ctx, row, chain=None):
    """A claim's Weight (p53-4, ADR 0083 d4): rr._weight over the past peaks of this rollout's project and the row's
    kind (its `scope:`, else unscoped) and the repo's estimate, as status and mark-started compute it, as a room
    {mem_gb, cores}. The estimate (whose resolve may run land.sh once per root) and the peaks (file reads) are read once
    per ctx and cached on it, so a wait computes it once. Read only while the budget admits, and always before the
    trickle claim lock (claim computes it under the rollout's lock and the rank lock, as it runs the bases' git)."""
    cache = getattr(ctx, "_leg_weights", None)
    if cache is None:
        chain = chain or Chain(ctx)
        cache = ctx._leg_weights = {
            "estimate": rr._weight_estimate(chain.note),
            "peaks": rr._past_peaks(rr._project(chain.note), ctx.rollout, chain.note, rr._note_index(ctx.tasks),
                                    ctx.now)}
    kind = rr._kind(row.note) if row is not None and row.note is not None else rr.UNSCOPED_KIND
    w = rr._weight(cache["peaks"].get(kind, {}), cache["estimate"])
    return rr._weight_room({p: w[p] for p in rr.WEIGHT_PARTS}) or dict(rr.WEIGHT_BUILT_IN)


def leg_mine(chain):
    """This chain's own count on the Mac (rr._leg_tasks' rows): its rows in progress owned `leg-<n>`."""
    return sum(1 for r in chain.rows if r.state == "running" and r.note is not None and owner_leg(r.note) is not None)


def leg_gate(ctx, chain, plan, quota=True):
    """(plan, gate): a `claim` plan (a fix task's included) held by the Capacity becomes a `wait` of kind `capacity` or
    `quota` (rr.capacity_gate, read-only and lock-free): {action: wait, kind, task, row, why (the hold's prefix line),
    on: null, token: null, landFirst: [], stalled: false, lands: [], capacity, fix, held, setAside, claims}. Every other
    plan passes untouched, and so does a claim while Capacity is not in force (gate None for a plan it never reads).
    quota: the caller's own Login is read (next, begin, wait); False reads the Capacity alone (status). The reads
    (rr.capacity_reads) come first, and the claim's Weight (leg_weight) is computed only while the budget admits
    (p53-4), passed with the row's slug for the weight's hold line."""
    if plan.get("action") != "claim":
        return plan, None
    reads = rr.capacity_reads(ctx.now, quota_env=os.environ if quota else None)
    w = leg_weight(ctx, plan["row"], chain) if rr._budget_on(reads["state"]) is not None else None
    g = rr.capacity_gate(ctx.rollout, ctx.tasks, ctx.now, leg_mine(chain), 1, reads=reads, weight=w,
                         task=plan["row"].slug)
    if not g["held"]:
        return plan, g
    r = plan["row"]
    held = {"action": "wait", "task": r.slug, "row": r, "kind": g["kind"], "on": None, "token": None, "why": g["why"],
            "landFirst": [], "stalled": False, "lands": [], "capacity": g["capacity"], "fix": bool(plan.get("fix")),
            **{k: plan[k] for k in ("held", "setAside", "claims") if k in plan}}
    return held, g


# ---- the log writer -----------------------------------------------------------------------------------------------

def log_line(note, line):
    note.apply(_log_line, line)   # journaled, so Note.save re-applies it to a note another writer changed


def _log_line(note, line):
    found = note._section_bounds(LEG_LOG)
    if found is None:
        note.append_section(LEG_LOG, line)
        return
    lines, start, end = found
    filled = [i for i in range(start + 1, end) if lines[i].strip()]
    j = (filled[-1] + 1) if filled else start + 1
    if not filled:
        note._set_body_lines(lines[:start + 1] + ["", line, ""] + lines[end:])
        return
    tail = [""] if j == len(lines) or lines[j].strip() else []
    note._set_body_lines(lines[:j] + [line] + tail + lines[j:])


def leg_line(ctx, n, text):
    return f"- {ctx.stamp} Leg {n} {text}"


# ---- the leg's identity -------------------------------------------------------------------------------------------

def my_leg(ctx, chain, closed_ok=False, keyless_ok=False):
    """This session's open Leg (with closed_ok and none open, the last Leg), the one gate of every verb a Leg runs:
    Refuse(1) with no Leg open, for another session's Leg, then, unless keyless_ok, for a missing or malformed
    `chain_copies:` (chain_pairs: no chain works in place, ADR 0075 d4). keyless_ok is file-followup's and close's halt,
    stopped and stuck: the open Leg's ways out."""
    leg = chain.open_leg()
    if leg is None:
        if closed_ok and chain.legs:
            leg = chain.legs[chain.last_n()]
        else:
            raise Refuse(1, "no Leg has begun (or every Leg is closed): run `leg.py begin` first")
    elif ctx.session != "unknown" and leg["session"] not in (None, "unknown") and leg["session"] != ctx.session:
        raise Refuse(1, f"Leg {leg['n']} belongs to session {leg['session']}, not {ctx.session}: "
                        "begin a Leg of your own (`leg.py begin`)")
    if not keyless_ok:
        chain_pairs(chain)
    return leg


def validate_note(ctx, chain, copies=True):
    """begin's note checks, in order, each Refuse(1): not serial, incomplete, dropped or superseded, done, a pause
    stamp, then (with `copies`) a missing or malformed `chain_copies:`. wait-on runs them all but the last."""
    note = chain.note
    if rr._shape(note) != "serial":
        raise Refuse(1, f"{ctx.slug} is not a serial rollout (shape: {rr._scalar(note.get('shape')) or 'parallel'}): "
                        "run it with /thread:execute's queue", reason="not a serial rollout")
    if rr._truthy_flag(note.get("incomplete")):
        raise Refuse(1, f"{ctx.slug} is incomplete (incomplete: true): /thread:schedule never finished it; stamp it "
                        "`status: dropped` to free its tasks", reason="incomplete rollout note")
    why = rr.incomplete(ctx.rollout, note, chain.linked, chain.index)
    if why:
        raise Refuse(1, f"{ctx.slug} is incomplete: {why}", reason="incomplete rollout note")
    st = rr._status(note)
    if st == "dropped" or rr._valued(note.get("superseded_by")):
        word = "dropped" if st == "dropped" else "superseded"
        raise Refuse(1, f"{ctx.slug} is {word}: nothing runs it", reason=f"rollout {word}")
    if st == "done":
        raise Refuse(1, f"{ctx.slug} is done: its chain is complete", reason="chain already complete")
    if rr._valued(note.get("paused")) or rr._truthy_flag(note.get("pause_requested")):
        raise Refuse(1, f"a serial note is never paused: delete its paused: (and pause_requested:) line, then "
                        f"/thread:execute [[{ctx.slug}]]", reason="a serial note is never paused")
    if copies:
        chain_pairs(chain)   # last: a missing or malformed `chain_copies:` never begins (ADR 0075 d4)


def plugin_origin():
    try:
        data = json.loads(PLUGIN_JSON.read_text())
        repo = data.get("repository") if isinstance(data, dict) else None
        if isinstance(repo, dict):
            repo = repo.get("url")
        return sc.norm_origin(repo.strip()) if isinstance(repo, str) and repo.strip() else None
    except (OSError, ValueError):
        return None


def leg_prompt(ctx, n):
    return (f"/thread:execute [[{ctx.slug}]]\nLeg {n} of the serial chain; the brief is the rollout note's "
            f"## Leg log: {os.path.realpath(ctx.rollout)}")


def leg_title(ctx, n):
    title = f"Leg {n}: {ctx.slug}"
    return title if len(title) <= 60 else title[:59].rstrip("-") + "…"


def launch_harness(alias):
    return "codex" if (alias or "").startswith("cx-") else "claude"


# ---- Chain copies (ADR 0067 d2) -------------------------------------------------------------------------------------

def alias_tail(alias):
    """The command a generated launch alias runs after its own `cd` (`alias <a>='cd <dir> && <tail>'` in
    $THREAD_LAUNCH_ALIASES, else DEFAULT_ALIASES), its whole command when it has no `cd` (`alias <a>='<cmd>'`, as
    `cc-steph`), or None when that file or line cannot be read."""
    path = os.environ.get("THREAD_LAUNCH_ALIASES") or DEFAULT_ALIASES
    try:
        text = Path(os.path.expanduser(path)).read_text()
    except (OSError, UnicodeDecodeError):
        return None
    m = re.search(rf"^alias {re.escape(alias)}='(?:cd \S+ && )?(.*)'$", text, re.M)
    return m.group(1) if m and m.group(1) else None


def launch_line(alias, folder, copy=None):
    """A row's launch line: `<alias> from <folder>` for a row with no Chain copy (a vault-only chain's row, or a folder
    outside every copy). In a Chain copy (copy: the folder inside it) the alias's
    own `cd` opens the primary, so the line is paste-ready `cd <copy> && <the alias's command after its cd>` (its whole
    command when it has no `cd`; `claude` and `codex` themselves), or, when that command cannot be read, prose that says
    never to run the alias itself.
    Uses no serial-chains.py: estate-dispatch.py loads this file without it."""
    if copy is None:
        return f"{alias} from {folder}"
    q = shlex.quote(copy)
    if alias in ("claude", "codex"):
        return f"cd {q} && {alias}"
    tail = alias_tail(alias) if alias else None
    if tail is not None:
        return f"cd {q} && {tail}"
    return (f"{alias} from {copy}: cd there, then run {alias}'s command without its cd (`alias {alias}` prints it); "
            f"never {alias} itself, since {alias} itself opens {folder}")


def chain_launch(pairs, alias, folder):
    """A Queue row's launch line in its chain: launch_line with the row's folder mapped into its Chain copy."""
    copy = sc.copy_folder(folder, pairs) if pairs and folder else None
    return launch_line(alias, folder, copy)


def copies_read(chain):
    """The note's `chain_copies:` as (pairs, None), pairs a list (a vault-only chain's []); or (None, why) when the key
    is malformed or missing. No serial chain works in place (ADR 0075 d4): a missing key's why names `leg.py copies` on
    a note no Leg has begun (which stamps it), and says a begun one's Legs ran in place, which is retired. A tolerant
    reader takes pairs alone, None for both."""
    try:
        pairs = sc.read_chain_copies(chain.note)
    except ValueError as e:
        return None, str(e)
    if pairs is not None:
        return pairs, None
    if not chain.legs:
        return None, (f"missing: no serial chain works in place (ADR 0075 d4): leg.py copies --rollout "
                      f"{os.path.realpath(chain.ctx.rollout)} stamps it")
    return None, (f"missing, and Leg {chain.last_n()} already ran in place, which is retired (ADR 0075 d4): drop this "
                  "note and schedule its unfinished tasks again, or restore the line if it was removed by hand")


def chain_pairs(chain):
    """copies_read's pairs, never None: Refuse(1), nothing written, when `chain_copies:` is malformed or missing."""
    pairs, why = copies_read(chain)
    if why:
        raise Refuse(1, f"chain_copies: {why}: fix the note; nothing written", reason=f"chain_copies: {why}")
    return pairs


def _pair(pairs, path, side=0):
    """The (checkout, copy) pair whose checkout (side 0) or copy (side 1) is path, case-folded, else None."""
    k = os.path.normpath(path).casefold()
    return next(((c, p) for c, p in pairs or [] if (c, p)[side].casefold() == k), None)


def copy_dir(make=True):
    """Where Chain copies live: $THREAD_CHAIN_COPY_DIR (absolute), else ${XDG_STATE_HOME:-~/.local/state}/thread/chains,
    realpath'd, and created when make. Refuse(1) at or under ~/repos or ~/Projects, which every thread walk, rollout-clone
    prefilter, daily-sweep discovery and worktree reaper reads."""
    raw = os.path.expanduser(os.environ.get("THREAD_CHAIN_COPY_DIR") or "")
    if not os.path.isabs(raw):
        raw = os.path.join(os.environ.get("XDG_STATE_HOME") or os.path.expanduser("~/.local/state"), "thread", "chains")
    d = os.path.realpath(raw)
    for walk in ("~/repos", "~/Projects"):
        w = os.path.realpath(os.path.expanduser(walk)).casefold()
        if d.casefold() == w or d.casefold().startswith(w.rstrip("/") + "/"):
            raise Refuse(1, f"the Chain copy dir {d} is at or under {walk}, which every thread walk and worktree reaper "
                            "reads: set THREAD_CHAIN_COPY_DIR outside ~/repos and ~/Projects; nothing written")
    if make:
        os.makedirs(d, exist_ok=True)
    return d


def default_branch(top):
    """A checkout's local default branch, the name d with refs/heads/<d>: origin/HEAD's name first, then main, then
    master, else None (structure-audit's default_base rule, local refs only)."""
    cands = []
    head = git_out(top, "symbolic-ref", "-q", "refs/remotes/origin/HEAD")
    if head and head.startswith("refs/remotes/origin/"):
        cands.append(head[len("refs/remotes/origin/"):])
    for d in cands + ["main", "master"]:
        if git(top, "show-ref", "--verify", "-q", f"refs/heads/{d}").returncode == 0:
            return d
    return None


def _common(top):
    c = git_out(top, "rev-parse", "--path-format=absolute", "--git-common-dir")
    return os.path.realpath(c) if c else None


def wanted_checkouts(ctx, chain, warns):
    """The checkouts a chain copies: serial-chains.py's checkouts_of over the note's `surfaces:`, every Queue row's
    cell tokens and every row's launch folder (the vault excluded), each kept when it is its own git toplevel; any other
    entry is no checkout's index, so it gets no copy, with a WARN."""
    toks = list(sc.read_surfaces(chain.note))
    for r in chain.rows:
        toks += r.surfaces
    out = []
    for e in sc.checkouts_of(toks, [r.folder for r in chain.rows if r.folder], toplevel, os.path.realpath(ctx.vault)):
        p = os.path.realpath(os.path.expanduser(e))
        top = toplevel(p)
        if top == p:
            if p not in out:
                out.append(p)
            continue
        w = (f"WARN: {e} is in no git checkout: no Chain copy (it is no checkout's index)" if top is None else
             f"WARN: {e} is inside {top}, not its toplevel: no Chain copy of its own (it is no checkout's index)")
        if w not in warns:
            warns.append(w)
    return out


def _worktree_branches(top):
    """[(path, branch ref or None)] of a checkout's worktrees (`git worktree list --porcelain`)."""
    out, cur = [], None
    for line in (git_out(top, "worktree", "list", "--porcelain") or "").split("\n") + [""]:
        if line.startswith("worktree "):
            cur = [line[len("worktree "):], None]
        elif line.startswith("branch ") and cur is not None:
            cur[1] = line[len("branch "):]
        elif not line and cur is not None:
            out.append(tuple(cur))
            cur = None
    return out


def _copy_state(P, C, branch):
    """'ok' when C is a worktree of P on branch, 'missing' when there is nothing at C; Refuse(1) otherwise, or when the
    branch is checked out in another worktree."""
    ref = f"refs/heads/{branch}"
    if os.path.lexists(C):
        top = toplevel(C)
        if top != os.path.realpath(C) or _common(C) != _common(P) or git_out(C, "symbolic-ref", "-q", "HEAD") != ref:
            raise Refuse(1, f"{C} exists and is not {P}'s Chain copy on {branch}: move it aside (the next begin remakes "
                            "the copy there), then run again; nothing written")
        return "ok"
    for wt, br in _worktree_branches(P):
        if br == ref and os.path.isdir(wt) and os.path.realpath(wt) != os.path.realpath(C):
            raise Refuse(1, f"{branch} is checked out in {wt}, not in its Chain copy {C}: check it out elsewhere there, "
                            "then run again; nothing written")
    return "missing"


def _make_copy(P, C, branch, warns):
    """git worktree add of C on branch: the existing branch (a remake keeps its commits), else a new one cut from the
    primary's default branch, else from its HEAD with a WARN. Returns the base it was cut from (None for a remake)."""
    git(P, "worktree", "prune")   # a stale admin entry for C (its directory deleted) would refuse the add
    if git(P, "show-ref", "--verify", "-q", f"refs/heads/{branch}").returncode == 0:
        r, base = git(P, "-c", "core.hooksPath=/dev/null", "worktree", "add", "-q", C, branch), None
    else:
        d = default_branch(P)
        if d:
            start, base = f"refs/heads/{d}", d
        else:
            cur = git_out(P, "symbolic-ref", "-q", "--short", "HEAD") or "detached"
            warns.append(f"WARN: {P}: no default branch resolved: its Chain copy is cut from HEAD ({cur}) and begin "
                         "never fast-forwards it")
            start, base = "HEAD", "HEAD"
        r = git(P, "-c", "core.hooksPath=/dev/null", "worktree", "add", "-q", "-b", branch, C, start)
    if r.returncode != 0:
        raise Refuse(1, f"git worktree add {C} failed in {P}: {(r.stderr or r.stdout).strip()[:200]}; the note is "
                        "unwritten: fix it, then run again")
    return base


def link_configs(P, C, rels, make=True):
    """Symlink each CONFIG_LINKS file at each rel (the copy's toplevel, "", and each Queue launch folder inside it) from
    the primary into the copy, when the primary has it, the copy lacks it and git ignores it there (a tracked or
    un-ignored file is the copy's own); each launch folder is made in the copy. The rels linked, in order."""
    linked = []
    for rel in rels:
        if make and rel:
            try:
                os.makedirs(os.path.join(C, rel), exist_ok=True)
            except OSError:
                pass
        for f in CONFIG_LINKS:
            rf = posixpath.join(rel, f) if rel else f
            src, dst = os.path.join(P, rf), os.path.join(C, rf)
            if not os.path.isfile(src) or os.path.lexists(dst):
                continue
            if git(P, "check-ignore", "-q", "--", rf).returncode != 0:
                continue
            if make:
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                os.symlink(src, dst)
            linked.append(rf)
    return linked


def ensure_copies(ctx, chain):
    """The chain's Chain copies (the caller holds the rollout lock): each wanted checkout's recorded pair, or a new one
    (copy_name), made when missing (a remake keeps its branch's commits), its config linked, and the note's
    `chain_copies:` stamped after `shape:` when its pairs changed, recorded pairs kept. --dry-run makes and writes
    nothing. Returns (copies, pairs, stamped, warns), copies one {checkout, copy, branch, base, made, linked} per wanted
    checkout. It reads the key itself, so a never-begun note with none is stamped (cmd_copies refuses a begun one).
    Refuse(1), the note unwritten: a malformed `chain_copies:`, the copy dir under ~/repos or ~/Projects, two
    entries of one repository, this plugin's own checkout (ruling (c)), a copy path held by something else, the branch
    checked out in another worktree, a git failure."""
    make = not ctx.dry
    warns = []
    try:
        recorded = sc.read_chain_copies(chain.note)
    except ValueError as e:
        raise Refuse(1, f"chain_copies: {e}: fix the note; nothing written", reason=f"chain_copies: {e}")
    pairs = list(recorded or [])
    wanted = wanted_checkouts(ctx, chain, warns)
    branch = f"chain/{ctx.slug}"
    commons, own = {}, plugin_origin()
    for P in wanted:
        cd = _common(P) or P
        if cd in commons:
            raise Refuse(1, f"{commons[cd]} and {P} are one repository (git common dir {cd}): a chain copies a "
                            "repository once, from its primary checkout; nothing written")
        commons[cd] = P
        url = git_out(P, "remote", "get-url", "origin")
        if own and url and sc.norm_origin(url) == own:
            raise Refuse(1, f"{P} is this plugin's own checkout: there are no serial self-rollouts (ADR 0040); "
                            "nothing written")
    root, plan = None, []
    for P in wanted:
        hit = _pair(pairs, P)
        if hit is None:
            root = root or copy_dir(make)
            hit = (P, os.path.join(root, sc.copy_name(P, ctx.slug, pairs)))
            pairs.append(hit)
        plan.append((P, hit[1], _copy_state(P, hit[1], branch)))
    copies = []
    for P, C, state in plan:
        base = _make_copy(P, C, branch, warns) if state == "missing" and make else None
        rels = [""]
        for r in chain.rows:
            m = sc.copy_folder(r.folder, pairs) if r.folder else None
            if m and (m == C or m.startswith(C.rstrip("/") + "/")):
                rel = m[len(C.rstrip("/")):].lstrip("/")
                if rel not in rels:
                    rels.append(rel)
        linked = link_configs(P, C, rels, make) if (make or state == "ok") else []
        copies.append({"checkout": P, "copy": C, "branch": branch, "base": base, "made": state == "missing",
                       "linked": linked})
    stamped = recorded is None or pairs != list(recorded)
    if stamped and make:
        chain.note.set("chain_copies", sc.fmt_chain_copies(pairs), after=("shape",))
        save(ctx, chain.note)
    return copies, pairs, stamped, warns


def fast_forward(ctx, chain, copies, warns):
    """A fresh Leg's (or a take-over's) copies moved up to their primary's default branch d (`merge --ff-only`), so a
    Leg begun days after its schedule starts from today's base, whatever the primary has checked out (the copy's merge
    reads only refs/heads/<d>; leg.py land keeps that branch current): only when d resolves, the chain branch is a
    strict ancestor of d, the copy is clean (tracked files) and no counted row is in progress (in_mid_task: claimed by
    an owner; a row handed back or signed, not yet claimed, is no work in progress, p71-2). Never the primary.
    ({copy: fast-forwarded}, land_first); each skip but an already-current copy, and a failed merge, is a WARN.
    land_first is True, with a WARN, when a copy's chain branch holds commits d lacks (a land that stood at the last
    close: a diverged branch, or one that already holds d through a kept land merge) and no row is in progress: legs.md
    § Begin 0 then runs leg.py land before the first claim, which merges d in and lands them, so a row that re-enters
    claims on today's files."""
    out, land_first = {}, False
    running = any(in_mid_task(r) for r in chain.counted())
    for c in copies:
        P, C, br = c["checkout"], c["copy"], c["branch"]
        out[C] = False
        d = default_branch(P)
        if d is None:
            warns.append(f"WARN: {C}: not fast-forwarded: {P} has no default branch resolved")
            continue
        tip = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{br}^{{commit}}")
        dsha = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{d}^{{commit}}")
        if not tip or not dsha or tip == dsha:
            continue   # already current, or nothing to read
        if is_ancestor(P, dsha, tip):
            # It holds d, and commits d lacks: a land that stood at the last close (its merge kept), never a skip.
            if not running:
                warns.append(f"WARN: {C}: {br} has commits {d} lacks, not yet landed (run leg.py land before the first "
                             "claim)")
                land_first = True
            continue
        why = None
        if running:
            why = "a row is in progress"
        elif not is_ancestor(P, tip, dsha):
            why = f"{br} has commits {d} lacks (run leg.py land before the first claim: it merges {d} in)"
            land_first = True
        else:
            st = git(C, "status", "--porcelain", "--untracked-files=no")
            if st.returncode != 0 or st.stdout.strip():
                why = "the copy has uncommitted changes" if st.returncode == 0 else "its status cannot be read"
        if why is None:
            r = git(C, "merge", "--ff-only", "--no-autostash", "-q", f"refs/heads/{d}")
            if r.returncode == 0:
                out[C] = True
                continue
            why = f"git merge --ff-only failed: {(r.stderr or r.stdout).strip()[:160]}"
        warns.append(f"WARN: {C}: not fast-forwarded to {d}: {why}")
    return out, land_first


# ---- smoke list ---------------------------------------------------------------------------------------------------

def smoke_list(chain, n):
    out, seen = [], set()

    def add(slug, why):
        r = chain.row(slug)
        key = slug.lower()
        if key in seen:
            for e in out:
                if e["task"].lower() == key and why not in e["why"]:
                    e["why"].append(why)
            return
        seen.add(key)
        note = r.note if r is not None else (chain.index.get(key) or (None, None))[1]
        out.append({"task": r.slug if r else slug, "verify": verify_line(note), "why": [why]})

    # Every done task that no Leg after its finisher has smoke-tested: the previous Leg's, and an earlier Leg's
    # whose successor died, stopped or halted before (or part-way through) its smoke test.
    smoked = {}
    for e in chain.log:
        if e["kind"] == "smoke" and e["slug"]:
            smoked.setdefault(e["slug"].lower(), set()).add(e["n"])
    for r in chain.rows:
        k = rr._scalar(r.note.get("leg")) if r.state == "done" and r.note is not None else ""
        if not k.isdigit() or int(k) >= n:
            continue
        k = int(k)
        if not any(m > k for m in smoked.get(r.slug.lower(), ())):
            add(r.slug, f"done by Leg {k}" + ("" if k == n - 1 else ", never smoke-tested since"))
    for _p, fnote, v in chain.fix_notes():
        r = chain.row(v)
        if rr._status(fnote) != "done" and r is not None and r.state == "done":
            add(r.slug, "a not-done fix verifies it")
    latest = {}
    for e in chain.log:
        if e["kind"] == "smoke" and e["slug"]:
            res = e["rest"].split("]]", 1)[-1].strip()
            latest[e["slug"].lower()] = (e["n"], e["pos"], res)
    for key, (ln, _pos, res) in latest.items():
        if not res.startswith("fail"):
            continue
        # The closed link: a fix filed for t10 (or foo-bar) is never one for t1 (or foo).
        filed = any(e["kind"] == "filed" and e["n"] >= ln and f"(verifies [[{key}]]" in e["rest"].lower() for e in chain.log)
        if not filed:
            r = chain.row(key)
            add(r.slug if r else key, f"failed at Leg {ln}'s smoke test, no fix filed")
    order = {r.slug.lower(): r.i for r in chain.rows}
    return sorted(out, key=lambda e: order.get(e["task"].lower(), len(order)))


def launch_mcp(chain, alias, folder):
    req = []
    for r in chain.rows:
        if r.note is None or r.state == "done" or not r.same_launch(alias, folder):
            continue
        for item in sc.required_mcp(r.note.section_text("## Launch")):
            if item not in req:
                req.append(item)
    return req


# ---- verbs ----------------------------------------------------------------------------------------------------------

def cmd_begin(ctx, a):
    cwd = os.path.realpath(os.path.expanduser(a.cwd or os.getcwd()))
    chain = None
    try:
        chain = Chain(ctx)
        validate_note(ctx, chain)
        top = toplevel(cwd)
        own = plugin_origin()
        if top and own:
            url = git_out(top, "remote", "get-url", "origin")
            if url and sc.norm_origin(url) == own:
                raise Refuse(1, f"{top} is this plugin's own checkout: there are no serial self-rollouts (ADR 0040)",
                             reason="the plugin's own checkout")
        # The Security check's preflight (execute § 3 `security_checks`, rr._security_check, at most 30 s) runs here,
        # read-only and before the lock, so it never holds the rollout lock against another verb's wait; its refusal is
        # raised inside the lock after the halt check, so a standing halt still reads exit 3 first.
        raw = rr._scalar(chain.note.get(rr.SECURITY_CHECKS_KEY))
        sec = rr._security_check(chain.note)
        with Lock(ctx):
            chain = Chain(ctx)
            validate_note(ctx, chain)
            return _begin_locked(ctx, a, chain, cwd, raw, sec)
    except Refuse as e:
        if e.code in (1, 3, 4):
            prog = chain.progress() if chain is not None else {"done": 0, "total": 0, "running": 0}
            # A begin wait (a surface hold or an unanswered re-check, P41-3) ends `waiting`; every other refusal halts.
            state = e.extra.pop("state", "halted")
            e.extra.setdefault("status_line", status_line(ctx.slug, prog, state, e.extra.get("reason") or e.msg))
        raise


def _begin_locked(ctx, a, chain, cwd, raw=None, sec=(None, None)):
    halt = chain.halt()
    if halt is not None:
        raise Refuse(3, f"halted at Leg {halt[1]}: {halt[0]}; nothing begins until `leg.py clear-halt --reason <why>`",
                     reason=f"halt: {halt[0]}")
    # The Security check's preflight, read before the lock (cmd_begin): a key changed meanwhile, or one it refused,
    # stops every begin (fresh, take-over, --resume, a silent resume and --dry-run) with nothing written.
    refused = f"security_checks refused on [[{ctx.slug}]]"
    if rr._scalar(chain.note.get(rr.SECURITY_CHECKS_KEY)) != (raw or ""):
        raise Refuse(1, "security_checks changed while begin ran: run begin again; nothing written", reason=refused)
    if sec[1]:
        raise Refuse(1, f"security_checks: {sec[1]}: fix or remove the key, or install gitleaks, then /thread:execute "
                        f"[[{ctx.slug}]] again; nothing written", reason=refused)
    security = sec[0]
    open_leg = chain.open_leg()
    took_over = None
    if open_leg is not None:
        k = open_leg["n"]
        if a.resume is not None:
            if a.resume != k:
                raise Refuse(1, f"--resume {a.resume} names the wrong Leg: Leg {k} is the unclosed one")
            if not ctx.dry:
                log_line(chain.note, leg_line(ctx, k, f"resumed: session {ctx.session}"))
                save(ctx, chain.note)
            return begin_out(ctx, Chain(ctx), k, resumed="logged", security=security)
        if ctx.session != "unknown" and open_leg["session"] == ctx.session:
            return begin_out(ctx, chain, k, resumed="silent", security=security)
        if not a.take_over:
            raise Refuse(3, f"Leg {k} (session {open_leg['session']}) is unclosed: if this conversation ran its "
                            f"begin, `leg.py begin --resume {k}`; if that Leg is dead, `leg.py begin --take-over`",
                         reason=f"Leg {k} unclosed: --resume {k} or --take-over")
        took_over = k
    elif a.resume is not None:
        raise Refuse(1, f"--resume {a.resume}: no Leg is unclosed")
    n = (took_over + 1) if took_over is not None else chain.last_n() + 1
    # The surface re-check (ADR 0060 d3): what this Leg writes, against the places other rollouts hold now. A hold or
    # a check that never answers is a begin wait (P41-3: `waiting`, nothing written); a check that fails halts.
    held, failed, unanswered = surface_recheck(ctx, chain, n)
    if failed:
        raise Refuse(3, f"surface re-check failed: {failed}; nothing written: fix what it names, then begin again",
                     reason=f"surface re-check failed: {failed}")
    if unanswered:
        raise Refuse(3, f"surface re-check unanswered: {unanswered}; nothing written: this chain waits; begin again "
                        f"once the Mac answers", beginWait="unanswered", state="waiting",
                     reason=f"begin wait: surface re-check unanswered: {unanswered}", **begin_wait_listed(ctx, chain))
    if held:
        b, tok = held[0]["rollout"], held[0]["token"]
        raise Refuse(3, f"surface held: [[{b}]] holds {tok}, which Leg {n} writes; nothing written: this chain waits "
                        f"its turn: begin again once [[{b}]] lands its rows there (/thread:status [[{b}]])",
                     held=held, beginWait="held", state="waiting",
                     reason=f"begin wait: surface held: [[{b}]] holds {tok}", **begin_wait_listed(ctx, chain))
    # Chain copies (ADR 0067 d2): a missing copy remade and a newly needed one added before the launch check, so an
    # exit 4's line names a folder that exists. validate_note refused a note with no `chain_copies:` (ADR 0075 d4).
    made, pairs, _stamped, warns = ensure_copies(ctx, chain)
    copies = [{"checkout": c["checkout"], "copy": c["copy"], "branch": c["branch"], "made": c["made"],
               "fastForwarded": False} for c in made]
    # The launch check: the first row this Leg must work, in its Chain copy when it has one. It reads the rank's
    # contention-aware plan (ADR 0067 d9), as status's restart does: a `wait` uses its row, so a first row another chain
    # holds, in another launch, is skipped for the row this Leg claims.
    dead = () if took_over is None else (took_over,)
    chain.contend = rank_contention(ctx, chain, n, dead=dead)
    plan = plan_next(chain, n, None, None, cap=False, launch=False, dead=dead)
    row = plan.get("row") if plan["action"] in ("finish", "claim", "wait", "review") else None
    if row is not None:
        need = launch_harness(row.alias)
        where = (sc.copy_folder(row.folder, pairs) if pairs and row.folder else None) or row.folder
        if _fold(where or "") != cwd.casefold() or need != ctx.harness:
            what = f"[[{row.slug}]]" if row.slug else f"the land review of merge {plan['merge'][:12]}"   # p80-2
            why = (f"wrong launch: {what} runs as `{row.alias}` from `{where}` ({need}); this session is "
                   f"{ctx.harness} in {cwd}; nothing written to the Leg log, so start Leg {n} there with the prompt "
                   "below")
            raise Refuse(4, why, launch=chain_launch(pairs, row.alias, row.folder), prompt=leg_prompt(ctx, n),
                         reason=f"wrong launch: run Leg {n} as {row.alias} from {where}")
        alias, folder = row.alias, row.folder
    else:
        # A row-less Leg (complete or stuck) logs its primary folder: the Leg log names Queue folders only.
        alias, folder = ctx.harness, (sc.primary_folder(cwd, pairs) if pairs else None) or cwd
    land_first = False
    if copies and not ctx.dry:
        moved, land_first = fast_forward(ctx, chain, made, warns)
        for c in copies:
            c["fastForwarded"] = moved.get(c["copy"], False)
    if not ctx.dry:
        if took_over is not None:
            log_line(chain.note, leg_line(ctx, took_over, f"closed: lost (taken over by Leg {n})"))
        tail = f"; took over from Leg {took_over}" if took_over is not None else ""
        log_line(chain.note, leg_line(ctx, n, f"began: leg-{n} session {ctx.session} in {alias} from {folder}{tail}"))
        save(ctx, chain.note)
        chain = Chain(ctx)
    return begin_out(ctx, chain, n, resumed=False, took_over=took_over, alias=alias, folder=folder, copies=copies,
                     warns=warns, pairs=pairs, land_first=land_first, security=security)


def begin_out(ctx, chain, n, resumed, took_over=None, alias=None, folder=None, copies=None, warns=None, pairs=None,
              land_first=False, security=None):
    g = chain.legs.get(n) or {}
    alias = g.get("alias") or alias
    folder = g.get("folder") or folder
    chain.contend = rank_contention(ctx, chain, n)
    # Every begin that runs the Leg writes its lease (fresh, take-over, --resume, silent resume), before the gate, so the
    # gate reads this session's own place as every other caller does from here on (ADR 0076 d3, p44-2). It alone drops
    # a room stop's mark (P36-15): the re-send's silent resume ends the park.
    leg_lease(ctx, chain.legs.get(n), room_stop=False)
    plan, _g = leg_gate(ctx, chain, plan_next(chain, n, alias, folder))   # the Capacity (p36-7)
    inherited = [r.slug for r in chain.rows if r.state == "running" and r.note is not None
                 and owner_leg(r.note) not in (None, n)
                 and (chain.legs.get(owner_leg(r.note)) is None or chain.legs[owner_leg(r.note)]["closed"] is not None)]
    fixes = [r.slug for r, _v in chain.fixes() if r.state != "done"]
    if copies is None:   # a resume: the recorded copies, as they are
        pairs = copies_read(chain)[0]
        copies = [{"checkout": c, "copy": p, "branch": f"chain/{ctx.slug}", "made": False, "fastForwarded": False}
                  for c, p in pairs or []]
    cwd = (sc.copy_folder(folder, pairs) if pairs and folder else None) or folder
    out = {"verb": "begin", "rollout": ctx.slug, "leg": n, "owner": f"leg-{n}", "session": ctx.session,
           "harness": ctx.harness, "resumed": resumed, "tookOver": took_over,
           "launch": {"alias": alias, "folder": folder}, "cwd": cwd, "copies": copies, "landFirst": bool(land_first),
           "inherited": inherited,
           "smoke": smoke_list(chain, n), "fixes": fixes, "mcp": launch_mcp(chain, alias, folder),
           "next": next_json(plan), "progress": chain.progress(n), "warns": list(warns or []), "dryRun": ctx.dry}
    if security:
        out["securityCheck"] = security   # only when the note sets `security_checks: true` and its preflight passed
    return out


def cmd_copies(ctx, a):
    """`copies`: make the chain's Chain copies and stamp `chain_copies:` (schedule S5; by hand on status's `chain copy
    missing` blocker, or a never-begun note's missing `chain_copies:`). Refuses a note that is not serial, done, dropped
    or superseded, and one with no `chain_copies:` whose Legs ran in place (chain_pairs: never converted, ADR 0075 d4);
    an incomplete one is allowed."""
    with Lock(ctx):
        chain = Chain(ctx)
        note = chain.note
        if rr._shape(note) != "serial":
            raise Refuse(1, f"{ctx.slug} is not a serial rollout (shape: {rr._scalar(note.get('shape')) or 'parallel'}): "
                            "only a serial chain works in Chain copies")
        st = rr._status(note)
        if st == "done":
            raise Refuse(1, f"{ctx.slug} is done: its chain is complete")
        if st == "dropped" or rr._valued(note.get("superseded_by")):
            raise Refuse(1, f"{ctx.slug} is {'dropped' if st == 'dropped' else 'superseded'}: nothing runs it")
        if chain.legs:
            chain_pairs(chain)
        had = {k: rr._scalar(note.get(k)) for k in ENGINE_STAMPS}
        copies, _pairs, stamped, warns = ensure_copies(ctx, chain)
        if not ctx.dry:
            stamp_guard(ctx, had)
        return {"verb": "copies", "rollout": ctx.slug, "copies": copies, "warns": warns, "stamped": stamped,
                "dryRun": ctx.dry}


ENGINE_STAMPS = ("engine_snapshot", "engine_sha")   # engine-snapshot.py adopt's two stamps (ADR 0043)


def stamp_guard(ctx, had):
    """copies' check (p63-6) on the note it leaves, read again from disk under the Leg lock: Refuse(6) naming each
    ENGINE_STAMPS key `had` (copies' own read) holds a value for that the note now lacks, and the adopt that re-stamps
    it from the snapshot the note named; its Chain copies and `chain_copies:` stand. A note that cannot be read lost
    them all. No cause of a lost stamp is known: every write on S5's path goes through Note.save's lock and journal."""
    try:
        now = rr.Note(ctx.rollout)
        lost = [k for k in ENGINE_STAMPS if had.get(k) and not rr._scalar(now.get(k))]
    except (OSError, ValueError):
        lost = [k for k in ENGINE_STAMPS if had.get(k)]
    if not lost:
        return
    snap = had.get("engine_snapshot") or "<snapshot>"
    raise Refuse(6, f"{ctx.rollout} lost its engine stamp ({', '.join(lost)}) while copies ran; its Chain copies and "
                    f"chain_copies: stand: re-stamp it with `python3 {snap}/skills/_shared/scripts/engine-snapshot.py "
                    f"adopt --rollout {ctx.rollout}`", lost=lost)


def cmd_next(ctx, a):
    if a.waiting is not None and not a.waiting.strip():
        raise Usage("--waiting needs a reason (`review in flight: [[<t>]]`, `room stop: <text>`)")
    chain = Chain(ctx)
    leg = my_leg(ctx, chain)
    chain.contend = rank_contention(ctx, chain, leg["n"])
    plan, g = leg_gate(ctx, chain, plan_next(chain, leg["n"], leg["alias"], leg["folder"]))
    for w in (g or {}).get("warns") or []:
        print(w, file=sys.stderr)
    # The Leg lease (p36-7): only this session's own Leg renews it, never under --dry-run; --waiting holds it 180 min,
    # and a room stop's marks it, so the Waiting list never takes over the Leg it parked (P36-15); any other next
    # carries the lease's mark, which only begin drops.
    parked = a.waiting is not None and a.waiting.strip().startswith(ROOM_STOP_REASON)
    leg_lease(ctx, leg, waiting=a.waiting is not None, strict=True, room_stop=True if parked else None)
    prog = chain.progress(leg["n"])
    out = {"verb": "next", "rollout": ctx.slug, "leg": leg["n"], **next_json(plan), "progress": prog}
    if a.waiting is not None:
        out["status_line"] = status_line(ctx.slug, prog, "waiting", a.waiting)
    return out


def cmd_wait(ctx, a):
    """`wait --task <t> [--for <s>]` (ADR 0067 d9; legs.md § The task loop's `wait`): the Leg's rank wait on row t. Exit
    1 for a t not in the Queue, or no Leg of this session. When next is no `wait` on t, `cleared: true`, nothing
    logged. Else, unless the hold is stalled at this first check (nothing logged), under the rollout's lock and then the
    rank lock, kind wait or retry logs its `rank wait:` or `rank retry:` line whenever t has no standing line yet or its
    latest standing line is of the other kind, so t's latest line always records the kind it waits as (kind land logs
    nothing). A kind that differs from that latest line is `flipped` (the line it logs is the new kind's), and the call
    polls on: the Leg's `next` already read the new kind, so only a flip during the poll ends the call, and a kind that
    keeps changing between calls never returns at once. It polls read-only every RANK_POLL_SECONDS, recomputing the
    contention and the plan, until it clears, the kind flips from the one this call logged or read, the hold is
    stalled, or --for runs out (--for 0: one check). A Capacity wait (kinds `capacity` and `quota`, p36-7) is
    capacity_wait's: no rank line, its own waiting record and a `waiting: true` Leg lease instead (a rank wait's lease
    has no `waiting`). waitedMinutes is t's standing line's age, or this call's own minutes from its start to its return
    when that is longer (p41-7)."""
    if a.for_ < 0:
        raise Usage("--for takes seconds, 0 or more")
    chain = Chain(ctx)
    leg = my_leg(ctx, chain)
    r = chain.row(a.task)
    if r is None or r.state == "deferred":
        raise Refuse(1, f"[[{a.task}]] is not a task of this chain's Queue")
    leg_lease(ctx, leg)   # p36-7: every wait renews the Leg lease at its start, off --dry-run; capacity_wait: waiting
    base_now, t0 = ctx.now, time.monotonic()

    def check():
        ch = Chain(ctx)
        lg = my_leg(ctx, ch)
        ch.contend = rank_contention(ctx, ch, lg["n"])
        return (ch, lg) + (leg_gate(ctx, ch, plan_next(ch, lg["n"], lg["alias"], lg["folder"]))[0],)

    def on_t(p):
        return p["action"] == "wait" and p["task"].lower() == r.slug.lower()

    ch, lg, plan = check()
    out = {"verb": "wait", "rollout": ctx.slug, "leg": lg["n"], "task": r.slug, "kind": None, "cleared": False,
           "flipped": False, "stalled": False, "why": None, "on": None, "token": None, "landFirst": [],
           "waitedMinutes": 0, "lifts": ch.contend.get("lifts", 0), "logged": False, "capacity": None, "warns": [],
           "dryRun": ctx.dry}

    def done(ch, plan, **kw):
        # waitedMinutes (p41-7): t's standing line's age, or this call's own start-to-return minutes when longer; a
        # Capacity wait has no standing line, and a rank wait's line is gone once it clears.
        st = (ch.contend.get("standing") or {}).get(r.slug.lower()) or {}
        own = int((time.monotonic() - t0) // 60)
        out.update(kw, lifts=ch.contend.get("lifts", 0), waitedMinutes=max(int(st.get("age", 0)), own),
                   next=next_json(plan))
        if on_t(plan):
            out.update(kind=plan["kind"], stalled=plan["stalled"], why=plan["why"], on=plan["on"], token=plan["token"],
                       landFirst=plan["landFirst"], capacity=plan.get("capacity"))
        return out

    if not on_t(plan):
        return done(ch, plan, cleared=True)
    kind = plan["kind"]
    if kind in ("capacity", "quota"):
        return capacity_wait(ctx, a, r, kind, check, on_t, done, out, base_now, t0, lg)
    if plan["stalled"]:
        return done(ch, plan)

    def latest(c):
        """The kind of t's latest standing line in c's open Leg, else None."""
        mine = [x for x in standing_lines(c) if x["task"].lower() == r.slug.lower()]
        return mine[-1]["kind"] if mine else None

    prev = latest(ch)
    out["flipped"] = prev is not None and prev != kind and kind in ("wait", "retry")
    if kind in ("wait", "retry") and prev != kind and not ctx.dry:
        with Lock(ctx), RankLock(ctx):
            ch, lg, plan = check()
            if on_t(plan) and plan["kind"] == kind and not plan["stalled"] and latest(ch) != kind:
                text = (f"rank wait: [[{r.slug}]] on [[{plan['on']}]] ({plan['token']}; ranks above it)" if kind == "wait"
                        else f"rank retry: [[{r.slug}]] on [[{plan['on']}]] ({plan['token']}; [[{plan['on']}]] ranks above)")
                log_line(ch.note, leg_line(ctx, lg["n"], text))
                save(ctx, ch.note)
                out["logged"] = True
                ch, lg, plan = check()
    if not on_t(plan):
        return done(ch, plan, cleared=True)
    if plan["kind"] != kind or plan["stalled"]:
        return done(ch, plan, flipped=out["flipped"] or plan["kind"] != kind)
    while True:
        left = a.for_ - (time.monotonic() - t0)
        if left <= 0:
            return done(ch, plan)
        time.sleep(min(RANK_POLL_SECONDS, left))
        ctx.now = base_now + timedelta(seconds=time.monotonic() - t0)
        ch, lg, plan = check()
        if not on_t(plan):
            return done(ch, plan, cleared=True)
        if plan["kind"] != kind or plan["stalled"]:
            return done(ch, plan, flipped=out["flipped"] or plan["kind"] != kind)


def capacity_record(ctx, kind, warns, row=None):
    """A Capacity wait's waiting record (p36-7): under the trickle claim lock alone (never with the rollout's lock or
    the rank lock), one fresh rr.capacity_gate read and its claims write: kind `capacity` records this chain waiting
    (want 1) while the gate still holds it, anything else drops its record. Its child-process reads (rr.capacity_reads)
    and this chain's count are taken before the lock, and so is the claim's Weight (leg_weight, `row`'s, only while
    the budget admits, p53-4), which the record carries. A lock not taken within THREAD_NOTE_LOCK_TIMEOUT (30 s) adds
    one `warns` entry and the wait reads on, read-only. Never under --dry-run."""
    if ctx.dry:
        return
    reads = rr.capacity_reads(ctx.now, quota_env=os.environ)
    chain = Chain(ctx)
    mine = leg_mine(chain)
    w = leg_weight(ctx, row, chain) if row is not None and rr._budget_on(reads["state"]) is not None else None
    lock = rr._note_lock(lock_path=rr._trickle_paths()[0], label="trickle claim lock")
    try:
        lock.__enter__()
    except OSError as e:
        warns.append(f"{rr.TRICKLE_WARN} {e} — this Leg's waiting record is not written; the wait reads on")
        return
    try:
        g = rr.capacity_gate(ctx.rollout, ctx.tasks, ctx.now, mine, 1, reads=reads, weight=w,
                             task=row.slug if row is not None else None)
        line = g["write"]("waiting" if kind == "capacity" and g["held"] and g["kind"] == "capacity" else "drop")
        if line:
            warns.append(line)
    finally:
        lock.__exit__(None, None, None)


def capacity_wait(ctx, a, r, kind, check, on_t, done, out, base_now, t0, lg):
    """`wait`'s Capacity branch (kinds `capacity` and `quota`, p36-7; legs.md § The task loop's `wait`): it logs no rank
    line. At its start it rewrites the Leg lease (`lg`, wait's Leg) `waiting: true` over wait's own start write, which
    has none (P41-4: the wait the turn end's `next --waiting` named still stands, so `moving` reads it `waiting`, even
    when this background call writes after that turn end does), and records its waiting record (kind capacity) or drops
    it (kind quota: capacity_record). Then it polls read-only every RANK_POLL_SECONDS, the plan and the gate recomputed,
    re-recording and renewing the Leg lease, `waiting: true` again, every CAPACITY_WAIT_REFRESH seconds (under
    TRICKLE_WAIT_TTL, so a lead on an older snapshot that dropped the record loses it for at most that long). Each of
    those writes carries the lease's room-stop mark (leg_lease, P36-15), so a wait still running in the background
    after a room stop's turn end keeps its parked Leg off the Waiting list's take-over. It ends `cleared: true` once
    next is no `wait` on t (room), `flipped` when the kind changes, or when --for runs out; never `stalled`. The claim's
    Weight (p53-4, leg_weight on `r`) is computed once per wait, cached on ctx."""
    warns = out["warns"]
    leg_lease(ctx, lg, waiting=True)   # P41-4: a Capacity wait from its start, so `moving` reads it `waiting`
    capacity_record(ctx, kind, warns, r)
    refreshed = time.monotonic()
    ch, lg, plan = check()
    while True:
        if not on_t(plan):
            return done(ch, plan, cleared=True)
        if plan["kind"] != kind:
            return done(ch, plan, flipped=True)
        left = a.for_ - (time.monotonic() - t0)
        if left <= 0:
            return done(ch, plan)
        time.sleep(min(RANK_POLL_SECONDS, left))
        ctx.now = base_now + timedelta(seconds=time.monotonic() - t0)
        ch, lg, plan = check()
        if on_t(plan) and plan["kind"] == kind and time.monotonic() - refreshed >= CAPACITY_WAIT_REFRESH:
            leg_lease(ctx, lg, waiting=True)   # P41-4: still a Capacity wait, so `moving` reads it `waiting`
            capacity_record(ctx, kind, warns, r)
            refreshed = time.monotonic()


def stamp_bases(ctx, chain, row):
    """(bases, primary bases). bases: one `<toplevel>@<sha40>` per checkout the row works (ADR 0067 d2): checkout_of
    each of its `repo:` tokens that is a git toplevel, then the toplevel of its launch folder, where its commits land;
    the vault never. A file token, or a row whose cell names only `ext:` or vault places, so never leaves a code row
    unstamped and unreviewed. Each top is stamped as its Chain copy, `<copy>@<copy HEAD>`, and the primary bases are
    `<checkout>@<checkout HEAD>` beside them (done's stray scan reads them); a vault-only row's are both []. Refuse(1),
    nothing written: a missing or malformed `chain_copies:` (chain_pairs), a top with no pair (`leg.py copies` adds
    it), or a pair whose copy is missing."""
    tops = row_tops(ctx, row)
    pairs = chain_pairs(chain)
    copies = []
    for top in tops:
        hit = _pair(pairs, top)
        if hit is None:
            raise Refuse(1, f"{top} has no Chain copy in chain_copies: run leg.py copies --rollout {ctx.rollout}, then "
                            "claim again; nothing written")
        if toplevel(hit[1]) != os.path.realpath(hit[1]):
            raise Refuse(1, f"{top}'s Chain copy {hit[1]} is missing: leg.py begin remakes it (or leg.py copies "
                            f"--rollout {ctx.rollout}), then claim again; nothing written")
        copies.append(os.path.realpath(hit[1]))
    return tops_at(copies), tops_at(tops)


def unlanded_deps(ctx, chain, row, pairs, bases):
    """A Chain copy's claim (ADR 0067 d2, d3): each dependency of row (depends-on/blocked-by, through `merged_into:`
    tombstones) that another rollout's chain finished, with a `leg_head` commit in this repository (its object is in the
    copy's) that the copy's HEAD lacks. `done` frees the dependant at once, while the work reaches the primary's default
    branch only at its chain's next land (that chain's next `done` or close), and this copy only at a land or a
    fast-forward of its own. [{task, dep, rollout, sha, copy, why}], why the cause: `done on chain/<X>, not yet on <d>:
    it lands at [[<X>]]'s next done or close` (the commit is on that branch here); `on <d>, not yet in <copy>: run
    leg.py land, which brings <d> in`; else `done in <its top> (<sha12>), not in <copy>`."""
    copies = [b.rpartition("@")[0] for b in bases]
    out = []
    for dep in rr._dep_entries(row.note):
        _unit, entry, _folded = rr._fold_unit(dep, chain.index)
        if entry is None or rr._status(entry[1]) != "done":
            continue
        other = rr._wikilink_slug(rr._scalar(entry[1].get("rollout"))) or ""
        if not other or other.lower() == ctx.slug.lower():
            continue
        for top, sha in rr._leg_tops(entry[1], "leg_head"):
            for C in copies:
                if git(C, "cat-file", "-e", f"{sha}^{{commit}}").returncode != 0 or is_ancestor(C, sha, "HEAD"):
                    continue   # another repository's commit, or one this copy holds
                hit = _pair(pairs, C, side=1)
                P = hit[0] if hit else C
                d = default_branch(P)
                dn = d or "its default branch"
                theirs = f"refs/heads/chain/{other}"
                if d and is_ancestor(P, sha, f"refs/heads/{d}"):
                    why = f"on {dn}, not yet in {C}: run leg.py land, which brings {dn} in"
                elif git(P, "rev-parse", "-q", "--verify", theirs).returncode == 0 and is_ancestor(P, sha, theirs):
                    why = f"done on chain/{other}, not yet on {dn}: it lands at [[{other}]]'s next done or close"
                else:
                    why = f"done in {top} ({sha[:12]}), not in {C}"
                out.append({"task": row.slug, "dep": dep, "rollout": other, "sha": sha, "copy": C, "why": why})
    return out


def tops_at(tops):
    """`<top>@<HEAD sha40>` for each top whose HEAD resolves, in order, each once."""
    out = []
    for top in tops:
        sha = git_out(top, "rev-parse", "--verify", "HEAD^{commit}")
        if sha and f"{top}@{sha}" not in out:
            out.append(f"{top}@{sha}")
    return out


def row_tops(ctx, row):
    """The primary checkouts a row works (stamp_bases maps each into its Chain copy): each `repo:` token's checkout
    that is a git toplevel, then its launch folder's toplevel; the vault and a path in no checkout never."""
    vault = os.path.realpath(ctx.vault)
    tops = []
    for tok in row.surfaces:
        try:
            c = sc.checkout_of(tok)
        except ValueError:
            continue
        if c is None:
            continue
        p = os.path.realpath(os.path.expanduser(c[1]))
        if toplevel(p) == p:
            tops.append(p)
    if row.folder:
        tops.append(toplevel(os.path.realpath(os.path.expanduser(row.folder))))
    out = []
    for top in tops:
        if top is not None and top != vault and top not in out:
            out.append(top)
    return out


def cmd_claim(ctx, a):
    # The rank lock inside the rollout's (ADR 0067 d9): the contention read, the plan, the save and the log run under it,
    # so two chains never both claim one file. The Capacity (p36-7) is read last: everything slow or refusing (the
    # re-check, the bases' git, the dependency gaps, the gates) runs first, and a fresh claim in force takes the trickle
    # claim lock inside the rank lock around only its recount, the Leg lease, the task note's save and the claims write.
    with Lock(ctx), RankLock(ctx):
        chain = Chain(ctx)
        leg = my_leg(ctx, chain)
        n = leg["n"]
        chain.contend = rank_contention(ctx, chain, n)
        plan = plan_next(chain, n, leg["alias"], leg["folder"])
        want = "finish" if a.inherit else "claim"
        if plan["action"] != want or plan.get("task", "").lower() != a.task.lower() or \
                (a.inherit and not plan.get("inherit")):
            got = f"{plan['action']} {plan.get('task') or ''}".strip()
            raise Refuse(1, f"next is `{got}`, not {'an inherited ' if a.inherit else ''}claim of [[{a.task}]]: "
                            "nothing written")
        row = plan["row"]
        note = rr.Note(row.path)
        note.set("status", "in_progress")
        note.set("owner", f"leg-{n}")
        note.set("leg", str(n), after=("owner",))
        if not rr._valued(note.get("started")):
            note.set("started", ctx.stamp, after=("leg", "owner"))
        for key in ("handed_back", "gates_signed"):
            note.remove(key)
        bases = pbases = None
        if not a.inherit:
            bases, pbases = stamp_bases(ctx, chain, row)
            gaps = unlanded_deps(ctx, chain, row, chain_pairs(chain), bases)
            if gaps:
                # The tail by cause (legs.md § The task loop): a gap on <d> (unlanded_deps' `on <d>, …` why) is this
                # chain's own land away, so land and claim again; any other waits set aside, so it is named first.
                g = next((x for x in gaps if not x["why"].startswith("on ")), gaps[0])
                tail = ("run leg.py land, then claim again" if g["why"].startswith("on ") else
                        f"set it aside (`leg.py set-aside --task {row.slug} --reason \"<this error>\"`) until that work "
                        f"is in {g['copy']}")
                raise Refuse(1, f"[[{row.slug}]] depends on [[{g['dep']}]] ({g['why']}): {tail}; nothing written",
                             unlandedDeps=gaps)
            note.set("leg_base", "[" + ", ".join(f'"{b}"' for b in bases) + "]", after=("started", "leg"))
            # The primaries' HEADs too, so done finds a commit that went there instead of its Chain copy.
            note.set("leg_primary_base", "[" + ", ".join(f'"{b}"' for b in pbases) + "]", after=("leg_base",))
            # A fresh window holds no scan yet: an earlier claim's Security check records go (an inherited claim keeps
            # them, as it keeps leg_base).
            note.remove("leg_scan")
            note.remove_section(SECURITY_SECTION)
            # p71-2: a claimed row is work in progress, so its set-aside stamp goes; the commits an earlier set-aside
            # could not revert stay named (`leg_kept`) until they land or the next set-aside carries them.
            note.remove(STANDING_KEY)
        approved = [rr._norm_gate(l) for l in note.section_text(APPROVED_GATES).split("\n") if l.strip()]
        unapproved = [g for g in real_gates(a.gate) if rr._norm_gate(g) not in approved]
        claim_save(ctx, chain, leg, row, note, fresh=not a.inherit)
        text = (f"took [[{row.slug}]] (inherited from Leg {plan['from']})" if a.inherit else f"claimed [[{row.slug}]]")
        if not ctx.dry:
            log_line(chain.note, leg_line(ctx, n, text))
            save(ctx, chain.note)
        out = {"verb": "claim", "rollout": ctx.slug, "leg": n, "task": row.slug, "inherit": bool(a.inherit),
               "fix": bool(plan.get("fix")), "leg_base": [f"{t}@{s}" for t, s in leg_base(note)] if bases is None else bases,
               "verify": verify_line(note), "report": report_line(note), "unapproved": unapproved, "dryRun": ctx.dry}
        primary = pbases if bases is not None else (
            [f"{t}@{s}" for t, s in rr._leg_tops(note, "leg_primary_base")] if note.get("leg_primary_base") is not None
            else None)
        if primary is not None:
            out["leg_primary_base"] = primary
        if not a.inherit and aside_log(chain, row)["prev"]:
            # p71-2: a re-entry. Other chains ran on its files meanwhile: the Leg re-reads them and re-plans (legs.md).
            out["reentry"] = True
            out["kept"] = [{"sha": sha, "top": top} for top, sha in rr._leg_tops(note, KEPT_KEY)]
        return out


def capacity_stand(ctx, chain, n, row, why, capacity, quota=None):
    """claim's Capacity stand (p36-7): exit 3, nothing written to the notes, its turn ends `waiting` on the hold."""
    extra = {"capacity": capacity, "status_line": status_line(ctx.slug, chain.progress(n), "waiting", why)}
    if quota is not None:
        extra["quota"] = quota
    raise Refuse(3, f"{why}: [[{row.slug}]] waits for room on the Mac; nothing written to the notes: run `leg.py next`, "
                    f"then `leg.py wait --task {row.slug}` (legs.md § The task loop's `wait`)", **extra)


def claim_save(ctx, chain, leg, row, note, fresh):
    """claim's write of the task note (p36-7, ADR 0067 d8; the module docstring's claim). A fresh claim reads the
    Capacity, the Away state, the heat and the Mac's boot and wake first (rr.capacity_reads, every read that may run a
    child process), before the trickle claim lock (cmd_claim already holds the rollout's lock and the rank lock).
    While Capacity is in force: the quota hold (the heat aside) stands at once, no trickle claim lock and nothing
    written; else under the trickle claim lock (a lock not taken within THREAD_NOTE_LOCK_TIMEOUT is exit 5, nothing
    written: a Leg's stamp counts at once, so it never claims unlocked) the recount (rr.capacity_gate, from those
    reads: under the lock only the notes, the leases and the claims file are read): no room writes this chain's
    waiting record and stands (exit 3); room writes the Leg lease, saves the note, then the claims write (its own
    record and wake dropped, a wake for each rollout it keeps places for). --dry-run reads the gate and writes
    nothing. Otherwise (the fallback, or an inherited claim, which is never gated) the lease best-effort, then the
    save, as before. While the budget admits (p53-4) the claim's Weight (leg_weight) is computed before the trickle
    claim lock, beside the reads: the gate fits it, a waiting record carries it and a claim that finds room writes it
    as the lease's `weight`. A fresh claim with no Weight (no budget, or the fallback) writes the lease without one
    (LEASE_DROP_WEIGHT), so a Weight an earlier claim left is never read as this claim's once a budget appears. An
    inherited claim computes none (its lease carries the prior claim's valid `weight`, else none)."""
    n = leg["n"]
    reads = rr.capacity_reads(ctx.now, quota_env=os.environ) if fresh else None
    state = reads["state"] if reads else None
    if state is None or not state["inForce"]:
        leg_lease(ctx, leg, weight=LEASE_DROP_WEIGHT if fresh else None)
        save(ctx, note)
        return
    if rr._quota_held(state) and not reads["heat"]["held"]:
        capacity_stand(ctx, chain, n, row, rr._quota_why(state), None, quota=state["quota"])
    mine = leg_mine(chain)
    w = leg_weight(ctx, row, chain) if rr._budget_on(state) is not None else None
    if ctx.dry:
        g = rr.capacity_gate(ctx.rollout, ctx.tasks, ctx.now, mine, 1, reads=reads, weight=w, task=row.slug)
        if g["held"]:
            capacity_stand(ctx, chain, n, row, g["why"], g["capacity"], quota=state["quota"] if g["kind"] == "quota" else None)
        return
    lock = rr._note_lock(lock_path=rr._trickle_paths()[0], label="trickle claim lock")
    try:
        lock.__enter__()
    except OSError as e:
        raise Refuse(5, f"{e}: a claim under the Capacity never claims unlocked; nothing written (retry once, then end "
                        "the turn halted)")
    try:
        g = rr.capacity_gate(ctx.rollout, ctx.tasks, ctx.now, mine, 1, reads=reads, weight=w, task=row.slug)
        if g["held"]:
            line = g["write"]("waiting" if g["kind"] == "capacity" else "drop")
            if line:
                print(line, file=sys.stderr)
            capacity_stand(ctx, chain, n, row, g["why"], g["capacity"], quota=state["quota"] if g["kind"] == "quota" else None)
        leg_lease(ctx, leg, weight=LEASE_DROP_WEIGHT if w is None else w)
        save(ctx, note)
        line = g["write"]("served")
        if line:
            print(line, file=sys.stderr)
    finally:
        lock.__exit__(None, None, None)


def commits_for(top, base, slug, exclude=(), tip="HEAD"):
    """[(sha, subject, paths)] in base..tip (minus what each `exclude` ref reaches) carrying `Task: [[slug]]`, oldest
    first; and the untrailered ones."""
    r = git(top, "log", "--reverse", "--format=%H%x1f%s%x1f%B%x1e", f"{base}..{tip}", *(["--not", *exclude] if exclude else []))
    if r.returncode != 0:
        return None, None
    mine, bare = [], []
    pat = re.compile(rf"^\s*Task:\s*\[\[{re.escape(slug)}(?:[|#][^\]]*)?\]\]\s*$", re.M | re.I)
    any_task = re.compile(r"^\s*Task:\s*\[\[", re.M | re.I)
    for rec in r.stdout.split("\x1e"):
        rec = rec.strip("\n")
        if not rec:
            continue
        sha, subj, body = (rec.split("\x1f") + ["", ""])[:3]
        paths = [p for p in (git_out(top, "diff-tree", "--no-commit-id", "--name-only", "-r", "--root", sha) or "").split("\n") if p]
        if pat.search(body):
            mine.append((sha, subj, paths))
        elif not any_task.search(body):
            bare.append((sha, subj, paths))
    return mine, bare


def land_onto(subj, parents):
    """Whether a commit is a land merge onto d (`🔀 land: merge chain/<rollout> into <d>`, p36-18): d its first parent,
    the chain's side its second. The old form and a hand resolution, `🔀 land: merge <d> into chain/<rollout>`, are not."""
    return subj.startswith(f"{LAND_MERGE}chain/") and len(parents) > 1


def own_line(top, base):
    """[(sha, subject, parents)] of the checkout's own line in base..HEAD, newest first: first parents, except that a land
    merge onto d (land_onto) has d as its first parent and the chain's side as its second, so the walk takes its second.
    None when the range cannot be read."""
    r = git(top, "log", "--format=%H%x1f%P%x1f%s", f"{base}..HEAD")
    if r.returncode != 0:
        return None
    rows = {}
    for ln in r.stdout.split("\n"):
        if ln:
            sha, parents, subj = (ln.split("\x1f") + ["", ""])[:3]
            rows[sha] = (parents.split(), subj)
    out, c = [], git_out(top, "rev-parse", "--verify", "HEAD^{commit}")
    while c in rows:
        parents, subj = rows[c]
        out.append((c, subj, parents))
        c = parents[1] if land_onto(subj, parents) else (parents[0] if parents else None)
    return out


def trailered_by_any(top, sha, slugs):
    body = git_out(top, "log", "-1", "--format=%B", sha) or ""
    for s in slugs:
        if re.search(rf"^\s*Task:\s*\[\[{re.escape(s)}(?:[|#][^\]]*)?\]\]\s*$", body, re.M | re.I):
            return True
    return False


def change_of(note, slug, only_top=None, done=False):
    """Per `leg_base` checkout, the task's change (the module docstring's `change`). `done` (check_cause's) reads it as
    of the task's done: each range ends at the task's `leg_head` there, so a commit made later under its trailer (a
    hand-resolved land's review fix) is not its own work; at HEAD when HEAD does not hold that commit, or there is none
    (a task done before ADR 0055)."""
    tops = []
    heads = {_fold(top): sha for top, sha in rr._leg_tops(note, "leg_head")} if done else {}
    for top, base in leg_base(note):
        if only_top and os.path.realpath(only_top) != top:
            continue
        head = git_out(top, "rev-parse", "--verify", "HEAD^{commit}")
        end = heads.get(_fold(top))
        mine, bare = commits_for(top, base, slug, tip=end if end and is_ancestor(top, end, "HEAD") else "HEAD")
        if mine is None:
            tops.append({"top": top, "base": base, "head": head, "error": f"cannot list {base}..HEAD in {top}",
                         "commits": [], "paths": [], "spec": [], "warns": [], "bare": []})
            continue
        paths = []
        for _sha, _subj, ps in mine:
            for p in ps:
                if not p.startswith(REVIEWS) and p not in paths:
                    paths.append(p)
        # Only the checkout's own line warns: what a land merge brought in (d's side) is another chain's or a peer's,
        # already on the primary's default branch (ADR 0067 d3).
        own = {sha for sha, _subj, _ps in own_line(top, base) or []}
        bare = [(sha, subj) for sha, subj, ps in bare if sha in own and any(not p.startswith(REVIEWS) for p in ps)]
        warns = [f"WARN: {sha[:12]} {subj!r} in {top} carries no Task: line" for sha, subj in bare]
        tops.append({"top": top, "base": base, "head": head,
                     "commits": [{"sha": s, "subject": subj} for s, subj, _ in mine], "paths": paths,
                     "spec": [f":(top,literal){p}" for p in paths], "warns": warns, "bare": [sha for sha, _subj in bare]})
    return tops


def chain_landed(top, base):
    """The shas a chain's land merge onto d (land_onto, `🔀 land: merge chain/<X> into <d>`) in base..HEAD brought in
    from its chain's side, `<first parent>..<second parent>` per merge: commits made in a Chain copy, of this chain or
    another, that its land put on d, so never the primary checkout's own (p67-3: a retire task resolves a retired
    chain's land conflict in that chain's copy, and `land --retire` lands it, then deletes the branch). A commit made
    in the primary before the merge is on its first parent and stays out of the set. Empty when the range cannot be
    read."""
    r = git(top, "log", "--merges", "--format=%H%x1f%P%x1f%s", f"{base}..HEAD")
    out = set()
    if r.returncode != 0:
        return out
    for ln in r.stdout.split("\n"):
        if not ln:
            continue
        _sha, parents, subj = (ln.split("\x1f") + ["", ""])[:3]
        parents = parents.split()
        if land_onto(subj, parents):
            out.update((git_out(top, "rev-list", parents[1], "--not", parents[0]) or "").split())
    return out


def stray_of(ctx, note, slug, pairs, keep_landed=False):
    """[(primary, copy, [(sha, subject, paths)])]: per `leg_primary_base` entry (a Chain copy's claim), the task's
    `Task:`-trailered commits in `<primary base>..HEAD` that refs/heads/chain/<rollout> does not reach and no chain's
    land merge brought in (chain_landed): work that went into the primary checkout instead of its Chain copy (a hand
    merge of the chain branch is never stray, nor a retire task's commit its retired chain's land put on d). [] for a
    task with no `leg_primary_base`. keep_landed keeps the chain_landed ones (security_tops: no Chain copy of this
    chain holds a retire task's commit, so the Security check scans it in the primary)."""
    out, ref = [], f"refs/heads/chain/{ctx.slug}"
    for top, pbase in rr._leg_tops(note, "leg_primary_base"):
        excl = [ref] if git(top, "show-ref", "--verify", "-q", ref).returncode == 0 else []
        mine, _bare = commits_for(top, pbase, slug, exclude=excl)
        if mine and not keep_landed:
            landed = chain_landed(top, pbase)
            mine = [m for m in mine if m[0] not in landed]
        if mine:
            hit = _pair(pairs, top)
            out.append((top, hit[1] if hit else "its Chain copy", mine))
    return out


def task_note(chain, slug):
    r = chain.row(slug)
    if r is None or r.note is None or r.state == "deferred":
        raise Refuse(1, f"[[{slug}]] is not a task of this chain's Queue")
    return r


def cmd_change(ctx, a):
    chain = Chain(ctx)
    r = task_note(chain, a.task)
    tops = change_of(r.note, r.slug, a.top)
    stray = [f"WARN: {sha[:12]} {subj!r} in {top} carries Task: [[{r.slug}]] but is in the primary, not its Chain copy "
             f"{copy}: done refuses it; set-aside --revert reverts it there"
             for top, copy, mine in stray_of(ctx, r.note, r.slug, copies_read(chain)[0]) for sha, subj, _p in mine]
    return {"verb": "change", "rollout": ctx.slug, "task": r.slug, "tops": tops,
            "codeWriting": any(t["commits"] for t in tops), "report": report_line(r.note), "stray": stray}


def cmd_smoke(ctx, a):
    with Lock(ctx):
        chain = Chain(ctx)
        leg = my_leg(ctx, chain)
        r = task_note(chain, a.task)
        res = a.result.replace("-", " ")
        text = f"smoke: [[{r.slug}]] {res}" + (f": {reason_text(a.why, 200)}" if a.why else "")
        if not ctx.dry:
            log_line(chain.note, leg_line(ctx, leg["n"], text))
            save(ctx, chain.note)
        leg_lease(ctx, leg)
        return {"verb": "smoke", "rollout": ctx.slug, "leg": leg["n"], "task": r.slug, "result": res, "dryRun": ctx.dry}


# ---- names --------------------------------------------------------------------------------------------------------

def kebab(s, words=6):
    w = re.findall(r"[a-z0-9]+", s.lower())
    return "-".join(w[:words]) or "item"


def project_of(ctx, slug=None):
    if slug:
        m = rr.PHASED_STEM_RE.match(slug)
        if m:
            return m.group("slug")
    stem = ctx.slug
    return stem.split("-rollout-", 1)[0] if "-rollout-" in stem else stem


def safe_name(name):
    for _ in range(5):
        new = re.sub(r"-p(?=\d)", "-p-", name).replace("-rollout-", "-roll-out-")
        if new == name:
            break
        name = new
    if rr.PHASED_STEM_RE.match(name) or "-rollout-" in name:
        raise Refuse(1, f"cannot form a safe follow-on name from {name}")
    return name


def free_name(chain, base):
    base = safe_name(base)
    taken = set(chain.index) | {p.stem.lower() for p in chain.ctx.tasks.glob("*.md")}
    name, k = base, 2
    while name.lower() in taken:
        name, k = f"{base}-{k}", k + 1
    return name


def new_task_text(ctx, projects_lines, extra_fm, body):
    fm = ["tags: [task]", "status: open", "priority: normal", "work_depth: shallow", *projects_lines,
          "contexts: []", "scheduled:", "due:", f"captured: {ctx.date}", *extra_fm]
    return "---\n" + "\n".join(fm) + "\n---\n" + body.rstrip("\n") + "\n"


# ---- file-fix -----------------------------------------------------------------------------------------------------

def check_cause(chain, target, a):
    """Validate the cause against git; returns the culprit row (chain) or None. Refuse(1) on a misfit. Every cause is
    anchored on the commit t was done at in each checkout (change_of's `done`), so a commit made later under t's trailer
    never moves the anchor."""
    tops = change_of(target.note, target.slug, done=True)
    has_paths = any(t["paths"] for t in tops)
    if a.cause in ("chain", "outside") and not has_paths:
        raise Refuse(1, f"[[{target.slug}]] has no code paths (vault-only work): only own or drift fit")
    if a.cause == "chain":
        if not a.culprit:
            raise Refuse(2, "--cause chain needs --culprit <L>")
        cul = chain.row(a.culprit)
        if cul is None or cul.note is None or cul.state != "done" or cul.slug.lower() == target.slug.lower():
            raise Refuse(1, f"--culprit [[{a.culprit}]] is not a done task of this chain other than [[{target.slug}]]")
        touched = False
        for t in tops:
            if not t["commits"] or not t["paths"]:
                continue
            last = t["commits"][-1]["sha"]  # the commit t was done at in this checkout
            mine = []
            for top, base in leg_base(cul.note):
                if top == t["top"]:
                    got, _ = commits_for(top, base, cul.slug)
                    mine.extend(got or [])
            hits = [s for s, _j, ps in mine if any(p in t["paths"] for p in ps)]
            touched = touched or bool(hits)
            # A later chain task: one of its commits on t's paths is in <last>..HEAD, never an ancestor of t's own.
            if any(not is_ancestor(t["top"], s, last) for s in hits):
                return cul
        if touched:
            raise Refuse(1, f"[[{cul.slug}]]'s Task: commits on [[{target.slug}]]'s paths all came before "
                            f"[[{target.slug}]]'s last Task: commit: it landed before [[{target.slug}]] passed its own "
                            "Verify, so it is no later chain task that broke it")
        raise Refuse(1, f"[[{cul.slug}]]'s Task: commits touch none of [[{target.slug}]]'s paths: not its culprit")
    if a.culprit:
        raise Refuse(2, "--culprit goes with --cause chain only")
    if a.cause == "outside":
        slugs = [r.slug for r in chain.rows]
        for t in tops:
            if not t["commits"] or not t["paths"]:
                continue
            last = t["commits"][-1]["sha"]
            for sha in (git_out(t["top"], "rev-list", f"{last}..HEAD", "--", *t["spec"]) or "").split():
                if not trailered_by_any(t["top"], sha, slugs):
                    return None
            # A land merge on the copy's own line that brought other chains' landed work in (ADR 0067 d3): a red after
            # it is outside even when that work touched none of t's paths (the cross-file clash d4's backstop exists
            # for). A land merge onto d (land_onto, p36-18) is made at every land of new chain commits, so it counts
            # only when its d side was not already in the chain (its first parent no ancestor of its second); the
            # old form and a hand resolution (`<d> into chain/…`) are made only when d moved, and always count.
            for _sha, subj, ps in own_line(t["top"], last) or []:
                if subj.startswith(LAND_MERGE) and not (land_onto(subj, ps) and is_ancestor(t["top"], ps[0], ps[1])):
                    return None
        raise Refuse(1, f"no commit after [[{target.slug}]]'s last Task: commit touches its paths without a chain "
                        "task's trailer, and no land merge came after it: not an outside cause")
    if a.cause == "drift":
        for t in tops:
            if t["paths"] and git(t["top"], "diff", "--quiet", t["commits"][-1]["sha"], "--", *t["spec"]).returncode != 0:
                raise Refuse(1, f"[[{target.slug}]]'s paths changed in {t['top']} since its last Task: commit: not "
                                "drift; use own, chain or outside")
    return None


def insert_row(chain, row_text):
    if chain.note._section_bounds(QUEUE) is None:
        raise Refuse(1, f"{chain.ctx.slug} has no {QUEUE} table")
    before = next((r.slug for r in chain.rows if r.state == "queued"), None)
    chain.note.apply(_insert_row, row_text, before)   # journaled: re-applied to a note another writer changed


def _insert_row(note, row_text, before):
    """The row before the Queue row linking `before` (the first queued task), else after the table's last row, read
    from the note itself so Note.apply can re-apply it; the rows renumbered."""
    found = note._section_bounds(QUEUE)
    if found is None:
        return
    lines, start, end = found
    table = [k for k in range(start + 1, end) if lines[k].lstrip().startswith("|")]
    at = next((k for k in table if before is not None
               and (_cells_slug(split_cells(lines[k])) or "").lower() == before.lower()), None)
    if at is None:
        at = (table[-1] + 1) if table else end
    lines = lines[:at] + [row_text] + lines[at:]
    n = 0
    for k in range(start + 1, end + 1):
        cells = split_cells(lines[k]) if k < len(lines) else []
        if len(cells) >= 3 and LINK_RE.search(cells[1]):
            n += 1
            lines[k] = re.sub(r"^(\s*\|\s*)[^|]*?(\s*\|)", lambda m: f"{m.group(1)}{n}{m.group(2)}", lines[k], count=1)
    note._set_body_lines(lines)


def cmd_file_fix(ctx, a):
    with Lock(ctx):
        chain = Chain(ctx)
        leg = my_leg(ctx, chain)
        n = leg["n"]
        target = task_note(chain, a.target)
        if target.state != "done":
            raise Refuse(1, f"[[{target.slug}]] is not done: a failing Verify on unfinished work files no fix")
        culprit = check_cause(chain, target, a)
        cause_txt = {"own": "own", "chain": f"chain [[{culprit.slug if culprit else ''}]]", "outside": "outside",
                     "drift": "drift"}[a.cause]
        existing = None
        for p, fnote, v in chain.fix_notes():
            if v.lower() == target.slug.lower() and rr._status(fnote) != "done":
                existing = (p, fnote)
                break
        if existing is not None and chain.row(existing[0].stem) is not None:
            return {"verb": "file-fix", "rollout": ctx.slug, "leg": n, "fix": existing[0].stem, "target": target.slug,
                    "existing": True, "wrote": False, "dryRun": ctx.dry}
        if existing is not None:
            name, path = existing[0].stem, existing[0]
            wrote_note = False
        else:
            desc = target.slug
            m = rr.PHASED_STEM_RE.match(target.slug)
            if m:
                desc = re.sub(r"^\d+-", "", target.slug[m.end():]) or target.slug
            name = free_name(chain, f"{project_of(ctx, target.slug)}-followup-fix-{desc}")
            path = ctx.tasks / f"{name}.md"
            fixes = target.slug if a.cause == "own" else (culprit.slug if a.cause == "chain" else None)
            extra = [f'rollout: "[[{ctx.slug}]]"', f'verifies: "[[{target.slug}]]"']
            if fixes:
                extra.append(f'fixes: "[[{fixes}]]"')
            if leg["alias"] and leg["alias"] not in ("claude", "codex"):
                extra.append(f"launch: {leg['alias']}")
            vl = verify_line(target.note) or "**Verify:** re-run [[%s]]'s Acceptance criteria." % target.slug
            body = (f"\n## Notes\n\nFiled by Leg {n}'s smoke test (execute legs.md § Fix tasks): [[{target.slug}]]'s "
                    f"Verify failed. Cause: {cause_txt}. Evidence: {a.evidence.strip()}\n")
            if a.excerpt:
                body += "\n```\n" + a.excerpt.rstrip("\n")[-2000:] + "\n```\n"
            body += (f"\n## Acceptance criteria\n\n- [[{target.slug}]]'s Verify passes again; [[{target.slug}]] "
                     f"stays done.\n\n{vl}\n")
            text = new_task_text(ctx, rr._fm_block(target.note, "projects"), extra, body)
            if not ctx.dry:
                atomic_write(path, text)
            wrote_note = True
        am = re.search(r"\\?\|([^\]]+)\]\]", target.cells[1])
        short = f"fix {am.group(1).strip() if am else target.slug}"
        row_text = (f"| 0 | [[{name}\\|{short}]] | `{leg['alias']}` from `{leg['folder']}` | {target.surfaces_cell} |")
        insert_row(chain, row_text)
        log_line(chain.note, leg_line(ctx, n, f"filed [[{name}]] (verifies [[{target.slug}]]; cause {cause_txt})"))
        save(ctx, chain.note)
        return {"verb": "file-fix", "rollout": ctx.slug, "leg": n, "fix": name, "target": target.slug,
                "cause": a.cause, "fixes": (target.slug if a.cause == "own" else culprit.slug if culprit else None),
                "existing": existing is not None, "wroteNote": wrote_note, "path": str(path), "dryRun": ctx.dry}


# ---- the Security check (execute § 3 `security_checks`; legs.md § The task loop's **Security check.**) -----------------

def security_on(note):
    """Whether the rollout note's `security_checks:` is on, through rr._scalar, case-folded: True for true, False for
    absent, empty or false. Any other value (a `yes`) is exit 1, `security_checks: must be true or false, got '<v>':
    fix the note`, so `security`, done and set-aside refuse it with that one line (legs.md's **A refused key**), done
    whatever scan the note records."""
    raw = rr._scalar(note.get(rr.SECURITY_CHECKS_KEY))
    if raw.lower() in ("", "false"):
        return False
    if raw.lower() == "true":
        return True
    raise Refuse(1, f"security_checks: must be true or false, got {raw!r}: fix the note")


def scan_records(note):
    """{top: (sha40, verdict)} from the task note's `leg_scan:` items, `"<top>@<sha40> <verdict>"` (`security`'s stamp;
    verdict clean, red, secret or unscanned). Its own parser (rr._leg_tops never reads the key): a malformed item is
    skipped."""
    out = {}
    for item in note.get_list("leg_scan"):
        m = re.fullmatch(r"(.+)@([0-9a-f]{40}) (\S+)", item.strip())
        if m and m.group(3) in SCAN_VERDICTS:
            out[m.group(1)] = (m.group(2), m.group(3))
    return out


def security_tops(ctx, chain, note, slug):
    """The checkouts the task's Security check covers, in order, each {top, primary, base[, error]}: the one list
    `security`, done and set-aside read (a missing or malformed `chain_copies:` is chain_pairs' exit 1): each `leg_base`
    Chain copy holding a commit since its base (`rev-list --count <base>..HEAD` above 0: every commit in a copy's
    window is the chain's own, so an untrailered one counts too; a rev-list that fails is an `error` entry), primary
    false; then each primary a `Task:` commit of the task strayed into, or a chain's land merge put there (stray_of
    keep_landed: a retire task's, which no Chain copy of this chain holds), primary true, base its `leg_primary_base`
    sha. [] when the task committed nowhere."""
    pairs = chain_pairs(chain)
    out = []
    for top, base in leg_base(note):
        r = git(top, "rev-list", "--count", f"{base}..HEAD")
        if r.returncode != 0:
            out.append({"top": top, "primary": False, "base": base,
                        "error": f"cannot list {base[:12]}..HEAD in {top}"})
        elif (r.stdout.strip() or "0") != "0":
            out.append({"top": top, "primary": False, "base": base})
    pbases = dict(rr._leg_tops(note, "leg_primary_base"))
    for top, _copy, _mine in stray_of(ctx, note, slug, pairs, keep_landed=True):
        out.append({"top": top, "primary": True, "base": pbases.get(top)})
    return out


def _chain_excl(ctx, top):
    """refs/heads/chain/<rollout> when top holds it (stray_of's exclusion: a hand merge of the chain is never stray)."""
    ref = f"refs/heads/chain/{ctx.slug}"
    return [ref] if git(top, "show-ref", "--verify", "-q", ref).returncode == 0 else []


def scan_covers(top, sha, slug, primary, exclude=()):
    """Whether a scan recorded at sha still covers the task's commits in top. A Chain copy's (primary false) must be at
    its HEAD exactly: every commit in its window is the chain's own, so any later one is unscanned. A primary's (a
    copy's stray) sha is HEAD or an ancestor of it, and commits_for finds above it no commit of the task's
    own: no `Task: [[slug]]` commit and no untrailered one touching only docs/reviews/ (its review doc). A peer's later
    commit is not the task's change (ADR 0040). exclude: refs whose commits never count (_chain_excl)."""
    head = git_out(top, "rev-parse", "--verify", "HEAD^{commit}")
    if not head or not sha:
        return False
    if not primary:
        return sha == head
    if sha != head and not is_ancestor(top, sha, "HEAD"):
        return False
    mine, bare = commits_for(top, sha, slug, exclude=exclude)
    if mine is None or mine:
        return False
    return not any(ps and all(p.startswith(REVIEWS) for p in ps) for _sha, _subj, ps in bare)


def covering(ctx, note, entry, slug):
    """The verdict of the task's `leg_scan` record for entry's top (a security_tops entry) when that scan still covers
    the top (scan_covers), else None."""
    rec = scan_records(note).get(entry["top"])
    if rec is None:
        return None
    excl = _chain_excl(ctx, entry["top"]) if entry["primary"] else ()
    return rec[1] if scan_covers(entry["top"], rec[0], slug, entry["primary"], excl) else None


def scan_ask(note):
    """The `Ask: ` line of the task note's `## Security check`, as `security` wrote it, else None."""
    for line in note.section_text(SECURITY_SECTION).split("\n"):
        if line.startswith("Ask: "):
            return line[len("Ask: "):].strip() or None
    return None


def _default_sigint():
    """run_scan's child: SIGINT back to its default before exec. A shell that starts a job in the background starts it
    with SIGINT ignored, and python keeps an inherited ignore, so the cut's SIGINT would never reach the scanner's
    cleanup."""
    signal.signal(signal.SIGINT, signal.SIG_DFL)


def run_scan(argv, timeout):
    """(rc, stdout, stderr, cut): argv run with stdin closed under _env(), for at most timeout seconds, its SIGINT at
    the default (_default_sigint). Past it the scanner gets SIGINT (its subprocess.run kills gitleaks, and its
    `finally` removes its thread-security-* dir), then SCAN_GRACE seconds, then a kill; cut is True then."""
    try:
        p = subprocess.Popen(argv, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                             text=True, env=_env(), preexec_fn=_default_sigint)
    except OSError as e:
        return 99, "", str(e), False
    try:
        out, err = p.communicate(timeout=timeout)
        return p.returncode, out, err, False
    except subprocess.TimeoutExpired:
        pass
    try:
        p.send_signal(signal.SIGINT)
    except OSError:
        pass
    try:
        out, err = p.communicate(timeout=SCAN_GRACE)
    except subprocess.TimeoutExpired:
        p.kill()
        out, err = p.communicate()
    return p.returncode, out or "", err or "", True


def _teardown(top, wt):
    """Remove a scratch worktree of top: `worktree remove --force --force` (git locks an entry `initializing` while add
    runs), `worktree unlock` when that fails, the directory removed, then `worktree prune`: at most TEARDOWN s."""
    if git(top, "worktree", "remove", "--force", "--force", wt, timeout=30).returncode != 0:
        git(top, "worktree", "unlock", wt, timeout=10)
    shutil.rmtree(wt, ignore_errors=True)
    git(top, "worktree", "prune", timeout=10)


def _pid_alive(pid):
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except OSError:   # another user's process: alive
        return True
    return True


def sweep_scratch(top, deadline):
    """Tear down each of top's registered `leg-security-<pid>-…` worktrees whose pid is dead: a `security` the tool cut
    or killed before its own teardown ran. Inside the deadline: `worktree list` within it (30 s at most), and each
    teardown only while TEARDOWN s are left; the trees it leaves wait for the next run's sweep."""
    t = within(deadline, 30)
    r = git(top, "worktree", "list", "--porcelain", timeout=t) if t else None
    if r is None or r.returncode != 0:
        return
    for line in r.stdout.split("\n"):
        if not line.startswith("worktree "):
            continue
        wt = line[len("worktree "):]
        m = SCRATCH_RE.match(os.path.basename(wt))
        if m and int(m.group(1)) != os.getpid() and not _pid_alive(int(m.group(1))):
            if deadline - time.monotonic() < TEARDOWN:
                return
            _teardown(top, wt)


@contextlib.contextmanager
def scratch_tree(top, deadline, budget):
    """A detached worktree of top at its HEAD, where `security` scans a primary checkout (his uncommitted edits and
    untracked files there are never touched): yields (path, None), or (None, why) when `worktree add` fails (its
    timeout within the deadline) or cannot start (`not scanned: the Security check's <B> s budget ran out`, and no
    tree is made). Dead runs' trees are swept first (sweep_scratch); its own, once its add started, is always torn
    down (_teardown). scratch_diff, set-aside's revert tree, is another."""
    sweep_scratch(top, deadline)
    t = within(deadline)
    if t is None:
        yield None, f"not scanned: {ran_out(budget)}"
        return
    wt = tempfile.mkdtemp(prefix=f"{SCRATCH_PREFIX}{os.getpid()}-")
    os.rmdir(wt)
    try:
        added = git(top, "-c", "core.hooksPath=/dev/null", "worktree", "add", "-q", "--detach", wt, "HEAD", timeout=t)
        if added.returncode != 0:
            last = (added.stderr.strip().splitlines() or [f"exit {added.returncode}"])[-1]
            yield None, f"cannot add a scratch worktree in {top}: {last[:200]}"
        else:
            yield os.path.realpath(wt), None
    finally:
        _teardown(top, wt)


def _origin_head(top, deadline, budget):
    """settle_pushed's one origin read for top: (origin's live head for top's branch, None), ("", None) when origin has
    no such branch, or (None, why). Each of its reads is held inside the deadline (within)."""
    t = within(deadline, SHORT_READ)
    if t is None:
        return None, f"not read: {ran_out(budget)}"
    r = git(top, "symbolic-ref", "-q", "--short", "HEAD", timeout=t)
    branch = r.stdout.strip()
    if r.returncode != 0 or not branch:
        return None, f"{top}'s HEAD is detached"
    t = within(deadline, PUSHED_LS_TIMEOUT)
    if t is None:
        return None, f"not read: {ran_out(budget)}"
    r = git(top, "ls-remote", "--exit-code", "origin", f"refs/heads/{branch}", timeout=t)
    if r.returncode == 2:
        return "", None
    if r.returncode != 0 or not r.stdout.strip():
        return None, f"git ls-remote origin exited {r.returncode}"
    live = r.stdout.split()[0]
    t = within(deadline, SHORT_READ)
    if t is None:
        return None, f"not read: {ran_out(budget)}"
    if git(top, "cat-file", "-e", f"{live}^{{commit}}", timeout=t).returncode != 0:
        return None, f"origin's head {live[:7]} is not held here: fetch it, then run security again"
    return live, None


def settle_pushed(top, secrets, deadline, budget=None):
    """Fill each null `pushed` of a primary checkout's secrets, in the primary itself (the scan ran in a detached
    scratch tree, whose second read gives `HEAD is detached`; a true the scanner read from the remote-tracking refs is
    kept, with no call). Every read is held inside the deadline (within): one it cannot start leaves that `pushed`
    null, `not read: the Security check's <B> s budget ran out`. One origin read for top (_origin_head): `symbolic-ref
    -q --short HEAD` (SHORT_READ, 5 s) failing is null, `<top>'s HEAD is detached`; else `ls-remote --exit-code origin
    refs/heads/<branch>` (PUSHED_LS_TIMEOUT, 30 s): rc 2 is false (origin has no such branch); rc 0 with `<live>` held
    here (`cat-file -e`, 5 s) is `merge-base --is-ancestor <commit> <live>` (5 s): rc 0 true, rc 1 false, else null
    `git merge-base exited <rc>`; rc 0 with `<live>` not held is null `origin's head <sha7> is not held here: fetch
    it, then run security again`; any other rc null `git ls-remote origin exited <rc>`. Writes nothing and fetches
    nothing. Returns secrets."""
    budget = security_budget() if budget is None else budget
    read = None
    for s in secrets:
        if s.get("pushed") is not None:
            continue
        if read is None:
            read = _origin_head(top, deadline, budget)
        live, why = read
        if live is None:
            s["pushed"], s["pushedWhy"] = None, why
            continue
        if live == "":
            s["pushed"], s["pushedWhy"] = False, None
            continue
        t = within(deadline, SHORT_READ)
        if t is None:
            s["pushed"], s["pushedWhy"] = None, f"not read: {ran_out(budget)}"
            continue
        rc = git(top, "merge-base", "--is-ancestor", str(s["commit"]), live, timeout=t).returncode
        if rc in (0, 1):
            s["pushed"], s["pushedWhy"] = rc == 0, None
        else:
            s["pushed"], s["pushedWhy"] = None, f"git merge-base exited {rc}"
    return secrets


def shell_safe(text):
    """text with nothing a double-quoted shell argument expands, so repair's record-answer carries it verbatim: each
    backtick dropped, `"` as `'`, `$` as `?`, `\\` as `/`, and each whitespace run that holds a line break folded to
    one space. Idempotent, and a `security-accept <kind>:<12 hex>` token passes intact. None stays None."""
    if text is None:
        return None
    s = str(text).replace("`", "").replace('"', "'").replace("$", "?").replace("\\", "/")
    return re.sub(r"\s+", lambda m: " " if ("\n" in m.group(0) or "\r" in m.group(0)) else m.group(0), s)


def security_ask(entries):
    """The one question a serial chain's Security check leaves Lachy (`security`'s entries, each with its settled
    secrets and its scan), or None when it has no item: a primary secret (a Leg never rewrites a primary's history,
    so his answer is its rotation, and while origin does not hold it his own rewrite, before the halt is cleared), a
    scanner-config change, an advisory with no fixed release and one the Leg did not move past. A Chain copy's secret
    is never asked (the Leg rewrites it, or halts with its `## Security check` line), nor is an unscanned entry. With
    several entries each item opens `in <top>: `; one item is `<item>?`, several `The Security check found <N> things
    only you can settle: (1) …; (2) …?`. The caller passes it through shell_safe."""
    items = []
    many = len(entries) > 1
    for e in entries:
        pre = f"in {e['top']}: " if many else ""
        scan = e.get("scan") or {}
        if e["primary"]:
            for s in e.get("secrets") or []:
                said = (f"A secret ({s['rule']}) in {s['file']}, commit {str(s['commit'])[:7]}, line {s['line']}, is in "
                        f"{e['top']}'s history, which a Leg never rewrites")
                rewrite = ("rotate it, and while origin does not hold it you may rewrite it out of that history yourself "
                           "before the halt is cleared")
                if s.get("pushed") is True:
                    said += ", and origin already holds it: rotate it"
                elif s.get("pushed") is False:
                    said += f": {rewrite}"
                else:
                    said += f", and whether origin holds it is unknown ({s.get('pushedWhy') or 'not read'}): {rewrite}"
                items.append(pre + said)
        for c in scan.get("configTouched") or []:
            how = "creates or edits" if c.get("cause") == "committed" else "leaves an uncommitted"
            items.append(pre + f"This change {how} {c.get('path')}, the secret scanner's own config: keep it (answer "
                               f"security-accept {c.get('accept')}), or drop the change")
        for adv in scan.get("advisories") or []:
            said = f"{adv.get('ecosystem')} {adv.get('name')} {adv.get('version')} has advisory {adv.get('id')}"
            if adv.get("fixed"):
                items.append(pre + f"{said}, fixed in {', '.join(map(str, adv['fixed']))}, that the Leg did not move "
                                   f"past: keep it (answer security-accept {adv.get('accept')}), or move it to a fixed "
                                   "release")
            else:
                items.append(pre + f"{said} with no fixed release: keep it (answer security-accept {adv.get('accept')}), "
                                   "name another package, or drop the need")
    if not items:
        return None
    if len(items) == 1:
        return items[0] + "?"
    return (f"The Security check found {len(items)} things only you can settle: "
            + "; ".join(f"({i}) {x}" for i, x in enumerate(items, 1)) + "?")


def uncommitted_paths(top, deadline):
    """The paths `git status --porcelain=v1 -z --untracked-files=all` lists in top itself (tracked edits and untracked
    files: a primary's may be his own), at most 50; [] when it cannot run, or cannot start inside the deadline
    (within)."""
    t = within(deadline)
    r = git(top, "status", "--porcelain=v1", "-z", "--untracked-files=all", timeout=t) if t else None
    if r is None or r.returncode != 0:
        return []
    parts, out, i = r.stdout.split("\0"), [], 0
    while i < len(parts) and len(out) < 50:
        rec = parts[i]
        i += 1
        if len(rec) < 4:
            continue
        if rec[0] in "RC":
            i += 1   # a rename's or copy's source path follows it
        if rec[3:] not in out:
            out.append(rec[3:])
    return out


def rewrite_point(top, base, slug, scan, deadline, budget):
    """(rewrite, why) for a Chain copy's secret: the scan's `rewriteFrom` (the first secret commit's parent) when no
    secret's `pushed` is true (the scanner's read: a remote-tracking ref, or origin's live head, holds it), no merge
    sits at or after a secret (`mergeBehind` false), base is that commit or an ancestor of it, and every commit in
    `rewriteFrom..HEAD` carries `Task: [[slug]]` or touches only docs/reviews/; else (None, why): `origin already
    holds <sha7>` (rotated first, never rewritten by a Leg: legs.md § The task loop's **Security check.**), `a merge
    sits at or after it`, `the scan named no commit to rewrite from`, `<sha12> is below the task's leg_base`, `<sha12>
    above it is not this task's (no Task: [[slug]] line)`, or a read that failed or could not start inside the deadline
    (within: `not read: the Security check's <B> s budget ran out`)."""
    for s in scan.get("secrets") or []:
        if isinstance(s, dict) and s.get("pushed") is True:
            return None, f"origin already holds {str(s.get('commit'))[:7]}"
    if scan.get("mergeBehind"):
        return None, "a merge sits at or after it"
    frm = scan.get("rewriteFrom")
    if not frm:
        return None, "the scan named no commit to rewrite from"
    t = within(deadline, SHORT_READ)
    if t is None:
        return None, f"not read: {ran_out(budget)}"
    rc = git(top, "merge-base", "--is-ancestor", base, frm, timeout=t).returncode
    if rc == 1:
        return None, f"{frm[:12]} is below the task's leg_base"
    if rc != 0:
        return None, f"git merge-base exited {rc}"
    t = within(deadline)
    if t is None:
        return None, f"not read: {ran_out(budget)}"
    # One read for the window: each commit's sha, body and paths (renames as both paths, as diff-tree lists them).
    r = git(top, "log", "--no-renames", "--name-only", "--format=%x1e%H%x1f%B%x1f", f"{frm}..HEAD", timeout=t)
    if r.returncode != 0:
        return None, f"cannot list {frm[:12]}..HEAD in {top}"
    pat = re.compile(rf"^\s*Task:\s*\[\[{re.escape(slug)}(?:[|#][^\]]*)?\]\]\s*$", re.M | re.I)
    for rec in r.stdout.split("\x1e"):
        if not rec.strip():
            continue
        sha, body, names = (rec.split("\x1f", 2) + ["", ""])[:3]
        if pat.search(body):
            continue
        paths = [p for p in names.split("\n") if p]
        if paths and all(p.startswith(REVIEWS) for p in paths):
            continue
        return None, f"{sha.strip()[:12]} above it is not this task's (no Task: [[{slug}]] line)"
    return frm, None


def _scan_into(ent, r, tree, deadline, budget):
    """Run security-check.py scan over tree from ent's base (run_scan, the rest of the deadline) and fill ent's
    verdict, exit, error, secrets and scan: rc 0 clean; rc 1 secret when the scan names a secret, else red; rc 2, a cut
    or output that does not parse unscanned, its error the ERROR line after `ERROR: security-check: `, or `timed out:
    the Security check's <B> s budget ran out in <top>`; under 1 s left (within) it never starts, `not scanned: the
    Security check's <B> s budget ran out`."""
    t = within(deadline)
    if t is None:
        ent["error"] = f"not scanned: {ran_out(budget)}"
        return
    argv = [sys.executable, str(rr.SECURITY_CHECK_PY), "scan", "--tree", tree, "--base", ent["base"],
            "--accepts-from", str(r.path)]
    rc, so, se, cut = run_scan(argv, t)
    ent["exit"] = rc
    if cut:
        ent["error"] = f"timed out: {ran_out(budget)} in {ent['top']}"
        return
    scan = None
    if rc in (0, 1) and so.strip():
        try:
            scan = json.loads(so.strip().splitlines()[-1])
        except ValueError:
            scan = None
    if not isinstance(scan, dict):
        pre = "ERROR: security-check: "
        said = [ln.strip() for ln in (se or "").splitlines() if ln.strip().startswith(pre)]
        ent["error"] = (said[-1][len(pre):] if said else
                        f"security-check.py scan exited {rc}" + (" with no result it could read" if rc in (0, 1) else ""))
        return
    ent["scan"] = scan
    ent["secrets"] = [{k: s.get(k) for k in ("rule", "file", "line", "commit", "pushed", "pushedWhy")}
                      for s in scan.get("secrets") or [] if isinstance(s, dict)]
    ent["verdict"] = "clean" if rc == 0 else ("secret" if ent["secrets"] else "red")


def scan_top(r, e, deadline, budget, floor):
    """One security_tops entry scanned: `security`'s per-top step (its docstring is the rule). Its HEAD read (HEAD_READ,
    5 s) is the one call that may run past the deadline; every other is held inside it (within)."""
    top = e["top"]
    ent = {"top": top, "primary": e["primary"], "base": e.get("base"), "head": None, "verdict": "unscanned",
           "exit": None, "error": None, "secrets": [], "uncommitted": [], "rewrite": None, "rewriteWhy": None,
           "scan": None}
    ent["head"] = git_out(top, "rev-parse", "--verify", "HEAD^{commit}", timeout=HEAD_READ)
    if e.get("error"):
        ent["error"] = e["error"]
    elif not ent["base"]:
        ent["error"] = f"no base sha recorded for {top}"
    elif deadline - time.monotonic() < floor:
        ent["error"] = f"not scanned: {ran_out(budget)}"
    elif e["primary"]:
        with scratch_tree(top, deadline, budget) as (wt, why):
            if wt is None:
                ent["error"] = why
            else:
                t = within(deadline, SHORT_READ)
                ent["head"] = (git_out(wt, "rev-parse", "--verify", "HEAD^{commit}", timeout=t) if t else None) \
                    or ent["head"]
                _scan_into(ent, r, wt, deadline, budget)
    else:
        _scan_into(ent, r, top, deadline, budget)
    if ent["primary"] and ent["secrets"]:
        settle_pushed(top, ent["secrets"], deadline, budget)
    ent["uncommitted"] = uncommitted_paths(top, deadline)
    if ent["verdict"] == "secret" and not ent["primary"]:
        ent["rewrite"], ent["rewriteWhy"] = rewrite_point(top, ent["base"], r.slug, ent["scan"], deadline, budget)
    return ent


def security_lines(entries, ask):
    """The `## Security check` section's lines (shell_safe): one per entry that is not clean, then `Ask: <ask>`."""
    lines = []
    for x in entries:
        at = f"- {x['top']} at {(x['head'] or 'no HEAD')[:12]}"
        if x["verdict"] == "clean":
            continue
        if x["verdict"] == "secret":
            found = "; ".join(f"{s['rule']} in {s['file']}, commit {str(s['commit'])[:7]}, line {s['line']}"
                              for s in x["secrets"])
            tail = ("a primary checkout's history, which a Leg never rewrites" if x["primary"] else
                    f"rewrite from {x['rewrite'][:12]}" if x["rewrite"] else f"no rewrite point: {x['rewriteWhy']}")
            lines.append(shell_safe(f"{at}: secret: {found}; {tail}"))
        elif x["verdict"] == "red":
            lines.append(shell_safe(f"{at}: red"))
        else:
            lines.append(shell_safe(f"{at}: unscanned: {x['error']}"))
    if ask:
        lines.append(f"Ask: {ask}")
    return lines


def cmd_security(ctx, a):
    t0 = time.monotonic()
    budget = security_budget()
    deadline = t0 + budget
    chain = Chain(ctx)
    leg = my_leg(ctx, chain)
    n = leg["n"]
    r = task_note(chain, a.task)
    if r.state != "running" or owner_leg(r.note) != n:
        raise Refuse(1, f"[[{r.slug}]] is not Leg {n}'s in_progress claim")
    if not security_on(chain.note):
        raise Refuse(1, f"security_checks is not true on [[{ctx.slug}]]: nothing to scan")
    raw = rr._scalar(chain.note.get(rr.SECURITY_CHECKS_KEY))
    tops = security_tops(ctx, chain, r.note, r.slug)
    out = {"verb": "security", "rollout": ctx.slug, "task": r.slug, "tops": [], "ask": None, "clean": True,
           "dryRun": ctx.dry}
    floor = security_floor()
    entries = [scan_top(r, e, deadline, budget, floor) for e in tops]
    ask = shell_safe(security_ask(entries))
    clean = all(x["verdict"] == "clean" for x in entries)
    if not ctx.dry:
        with Lock(ctx):
            chain = Chain(ctx)
            leg2 = my_leg(ctx, chain)
            r2 = task_note(chain, a.task)
            if leg2["n"] != n or r2.state != "running" or owner_leg(r2.note) != n or \
                    rr._scalar(chain.note.get(rr.SECURITY_CHECKS_KEY)) != raw:
                raise Refuse(1, f"[[{r.slug}]]'s claim or the note's security_checks changed during the scan: run "
                                "security again; nothing written")
            for x in entries:
                if x["head"] is None:
                    continue
                now = git(x["top"], "rev-parse", "--verify", "HEAD^{commit}", timeout=HEAD_READ)
                if now.returncode != 0 or now.stdout.strip() != x["head"]:
                    raise Refuse(1, f"HEAD moved in {x['top']} since the scan: run security again; nothing written")
            note = rr.Note(r2.path)
            if not entries:
                # No tops (no commit since leg_base, say after repair § 7 (c)'s `reset --hard <leg_base sha>`): an
                # earlier run's record and its section are stale, so they go, and done reads no scan.
                note.remove("leg_scan")
            else:
                recs = [f'"{x["top"]}@{x["head"]} {x["verdict"]}"' for x in entries if x["head"]]
                note.set("leg_scan", "[" + ", ".join(recs) + "]", after=("leg_primary_base", "leg_base"))
            if clean:
                note.remove_section(SECURITY_SECTION)
            else:
                note.upsert_section(SECURITY_SECTION, "\n".join(security_lines(entries, ask)))
            save(ctx, note)
            leg_lease(ctx, leg2)
    out.update(tops=entries, ask=ask, clean=clean)
    return out


# ---- done -----------------------------------------------------------------------------------------------------------

def front_matter(path):
    try:
        text = Path(path).read_text()
    except OSError:
        return None
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m:
        return None
    out = {}
    for line in m.group(1).split("\n"):
        mm = re.match(r"^([A-Za-z_]+):\s*(.*?)\s*(?:#.*)?$", line)
        if mm and mm.group(1) not in out:
            out[mm.group(1)] = mm.group(2).strip().strip('"').strip("'")
    return out


def review_doc(doc, top):
    """(front matter, None) for a consumed xhigh or max code review of the checkout `top`, else (None, why): done's
    --review and land's --reviewed both start here."""
    fm = front_matter(doc)
    if fm is None:
        return None, f"{doc}: no front matter"
    if os.path.realpath(os.path.expanduser(fm.get("repo", ""))) != top:
        return None, f"{doc}: repo: {fm.get('repo')!r} is not {top}"
    if fm.get("mode") != "code":
        return None, f"{doc}: mode: {fm.get('mode')!r}, not code"
    if fm.get("effort") not in ("xhigh", "max"):
        return None, f"{doc}: effort: {fm.get('effort')!r}, not xhigh or max"
    if fm.get("status") != "consumed":
        return None, f"{doc}: status: {fm.get('status')!r}, not consumed"
    return fm, None


def review_fits(doc, t):
    """None when the doc reviews task t's commits in its checkout, else why not: review_doc's front matter, a `head:`
    between leg_base and HEAD that holds a trailered commit, and, as land_review_fits asks, no finding left `Blocking,
    open` in its `## Disposition` (p70-1)."""
    fm, why = review_doc(doc, t["top"])
    if fm is None:
        return why
    head = git_out(t["top"], "rev-parse", "--verify", f"{fm.get('head', '')}^{{commit}}") if fm.get("head") else None
    if not head:
        return f"{doc}: head: {fm.get('head')!r} is no commit in {t['top']}"
    if not is_ancestor(t["top"], t["base"], head):
        return f"{doc}: head {head[:12]} does not descend from leg_base {t['base'][:12]}"
    if not is_ancestor(t["top"], head, "HEAD"):
        return f"{doc}: head {head[:12]} is not an ancestor of HEAD"
    if not any(is_ancestor(t["top"], c["sha"], head) for c in t["commits"]):
        return f"{doc}: head {head[:12]} holds none of the task's Task: commits"
    opened = open_blockers(doc)
    if opened:
        return f"{doc}: a blocking finding is still open ({', '.join(opened)})"
    return None


# A report task's confirmed findings (p70-4): the Disposition labels of the findings its round 1 confirmed and its Leg
# fixes. `Blocking, open` is refused by review_fits; `Unconfirmed` and `Rejected` are not confirmed; `Reversal` would
# undo an earlier fix that stands, so it is filed as before.
REPORT_CONFIRMED = ("blocking, fixed", "filed", "recurring")
# What a report's fixes check confirmed and the Leg files, named in done's line.
CHECK_FILED = ("filed", "recurring", "reversal")


def fixes_named(top, sha):
    """The `#<id>`s a commit's `Fixes-finding:` lines name (any case), as land.sh's budget_fixed reads that trailer."""
    body = git_out(top, "log", "-1", "--format=%B", sha) or ""
    return [i for line in re.findall(r"^fixes-finding:[ \t]*(.*)$", body, re.M | re.I)
            for i in re.findall(r"#[A-Za-z0-9]+", line)]


def _dedup(ids):
    out = []
    for i in ids:
        if i not in out:
            out.append(i)
    return out


def report_fit(docs, t, slug):
    """A report task's review (p70-4, legs.md § Review): its round 1 and, when that confirmed a finding, its fixes check.
    (None, whys) when no doc is its round 1 (done's usual refusal); else ([round 1, check?], the check's filed ids), or
    Refuse (exit 1):
      round 1 is the one doc review_fits takes whose `round:` is absent or 1 and whose `base:` is absent or resolves to
      t's leg_base (round 1's ask is `from base <leg_base sha40>`), so a fixes check, whose base is round 1's head, is
      never read as round 1 whatever its `round:` says, and the docs' order does not matter (two such docs refuse);
      it must have a `## Disposition`;
      its confirmed findings are the ids under REPORT_CONFIRMED's labels; with none, round 1 alone is the review;
      each needs a fix: a Task: commit of t's (change's commits) that round 1's head does not hold, whose
      `Fixes-finding:` names it;
      the check is the first other doc review_fits takes with `round: 2` and a `base:` that resolves to round 1's head;
      each confirmed finding needs a fix commit the check's head holds, so only fixes in (round 1's head, the check's
      head] count."""
    top, whys, r1s = t["top"], [], []
    lbase = git_out(top, "rev-parse", "--verify", f"{t['base']}^{{commit}}")
    for doc in docs:
        why = review_fits(doc, t)
        if why is None:
            fm = front_matter(doc) or {}
            if fm.get("round", "") not in ("", "1"):
                why = f"{doc}: round: {fm.get('round')!r}, not 1"
            elif fm.get("base") and git_out(top, "rev-parse", "--verify", f"{fm['base']}^{{commit}}") != lbase:
                why = f"{doc}: base: {fm.get('base')!r} is not leg_base {lbase[:12]}, so it is no round 1"
        if why is not None:
            whys.append(why)
        elif doc not in r1s:
            r1s.append(doc)
    if not r1s:
        return None, whys
    tell = f"[[{slug}]] is a report (Read before deciding)"
    if len(r1s) > 1:
        raise Refuse(1, f"{tell}: {', '.join(r1s)} are each its round 1 (round: absent or 1, base: leg_base or absent): "
                        "pass its one round 1 (legs.md § Review)")
    r1 = r1s[0]
    if not has_disposition(r1):
        raise Refuse(1, f"{tell}: its round-1 review {r1} has no ## Disposition, so its confirmed findings cannot be "
                        "read (legs.md § Review)")
    disp = disposition_ids(r1)
    confirmed = _dedup([i for label, ids in disp.items() if label in REPORT_CONFIRMED for i in ids])
    if not confirmed:
        return [r1], []
    r1head = git_out(top, "rev-parse", "--verify", f"{front_matter(r1).get('head', '')}^{{commit}}")
    fixes = {}
    for c in t["commits"]:
        if not is_ancestor(top, c["sha"], r1head):
            for i in fixes_named(top, c["sha"]):
                fixes.setdefault(i, []).append(c["sha"])
    missing = [i for i in confirmed if i not in fixes]
    if missing:
        raise Refuse(1, f"{tell}: confirmed finding(s) {', '.join(missing)} of {r1} have no fix (a Task: commit after "
                        f"{r1head[:12]} with Fixes-finding: #<n>; legs.md § Review)")
    whys, check = [], None
    for doc in docs:
        if doc == r1:
            continue
        why = review_fits(doc, t)
        if why is None:
            fm = front_matter(doc)
            base = git_out(top, "rev-parse", "--verify", f"{fm.get('base', '')}^{{commit}}") if fm.get("base") else None
            if fm.get("round") != "2":
                why = f"{doc}: round: {fm.get('round')!r}, not 2"
            elif base != r1head:
                why = f"{doc}: base: {fm.get('base')!r} is not round 1's head {r1head[:12]}"
        if why is None:
            check = doc
            break
        whys.append(why)
    if check is None:
        raise Refuse(1, f"{tell} needs its fixes check: a consumed xhigh code review, round: 2, base: {r1head}, whose "
                        "head holds the fixes (legs.md § Review)" + (": " + "; ".join(whys) if whys else ""))
    chead = git_out(top, "rev-parse", "--verify", f"{front_matter(check).get('head', '')}^{{commit}}")
    unheld = [i for i in confirmed if not any(is_ancestor(top, sha, chead) for sha in fixes[i])]
    if unheld:
        raise Refuse(1, f"{tell}: its fixes check {check}'s head {chead[:12]} holds no fix of {', '.join(unheld)} "
                        f"(legs.md § Review)")
    cdisp = disposition_ids(check)
    return [r1, check], _dedup([i for label, ids in cdisp.items() if label in CHECK_FILED for i in ids])


def cmd_done(ctx, a):
    with Lock(ctx):
        chain = Chain(ctx)
        leg = my_leg(ctx, chain)
        n = leg["n"]
        r = task_note(chain, a.task)
        if r.state != "running" or owner_leg(r.note) != n:
            raise Refuse(1, f"[[{r.slug}]] is not Leg {n}'s in_progress claim")
        vl = verify_line(r.note)
        verify = a.verify or "none"
        if vl and verify != "pass":
            raise Refuse(1, f"[[{r.slug}]] has a Verify line: run it green, then `done --verify pass` ({vl})")
        for top, copy, _mine in stray_of(ctx, r.note, r.slug, copies_read(chain)[0]):
            raise Refuse(1, f"[[{r.slug}]] committed in the primary {top}, not its chain copy {copy}: set it aside with "
                            f"--revert, which reverts it there, and redo it in {copy}")
        tops = change_of(r.note, r.slug)
        code = [t for t in tops if t["commits"]]
        cwd_top = toplevel(os.path.realpath(os.path.expanduser(a.cwd or os.getcwd())))
        reviewed = []
        report = report_line(r.note)
        fixes_check, check_filed = None, []
        for t in code:
            if t["top"] != cwd_top:
                raise Refuse(1, f"[[{r.slug}]] changed {t['top']}, not this Leg's checkout {cwd_top}: set it aside "
                                f"with --revert (work it from a Leg launched in {t['top']})")
            if report:
                # p70-4: a report task's round 1 and, when it confirmed a finding, its fixes check (report_fit).
                docs, more = report_fit([os.path.realpath(os.path.expanduser(d)) for d in a.review], t, r.slug)
                if docs is None:
                    raise Refuse(1, f"[[{r.slug}]] wrote code in {t['top']}: it needs a consumed xhigh code review of "
                                    "its change (legs.md § Review) before done" + (": " + "; ".join(more) if more else ""))
                reviewed += [d for d in docs if d not in reviewed]
                fixes_check = docs[1] if len(docs) > 1 else fixes_check
                check_filed += [i for i in more if i not in check_filed]
                continue
            whys = []
            for doc in a.review:
                why = review_fits(os.path.realpath(os.path.expanduser(doc)), t)
                if why is None:
                    reviewed.append(os.path.realpath(os.path.expanduser(doc)))
                    break
                whys.append(why)
            else:
                raise Refuse(1, f"[[{r.slug}]] wrote code in {t['top']}: it needs a consumed xhigh code review of its "
                                "change (legs.md § Review) before done" + (": " + "; ".join(whys) if whys else ""))
        if security_on(chain.note):
            # The Security check (execute § 3 `security_checks`): done runs no scan; it reads `security`'s latest
            # record, which must be clean and still cover each checkout's commits (a Chain copy's at its HEAD).
            for e in security_tops(ctx, chain, r.note, r.slug):
                if covering(ctx, r.note, e, r.slug) == "clean":
                    continue
                rec = scan_records(r.note).get(e["top"])
                latest = f"{rec[1]} at {rec[0][:12]}" if rec else "none"
                raise Refuse(1, f"[[{r.slug}]]: the Security check (security_checks) has no clean scan covering "
                                f"{e['top']} (a Chain copy's must be at its HEAD; latest: {latest}): run `leg.py security "
                                f"--task {r.slug}` (legs.md § The task loop's Security check)")
        note = rr.Note(r.path)
        note.set("status", "done")
        note.set("completed", ctx.date)
        note.set("leg", str(n), after=("owner",))
        if reviewed:
            note.set("reviewed", "[" + ", ".join(f'"{d}"' for d in reviewed) + "]", after=("leg",))
        if leg_base(note):
            # ADR 0055: per checkout, the task's own newest trailered commit (commits_for lists base..HEAD oldest
            # first), never HEAD, which may be a peer's commit; [] when it committed nowhere. The completion verify's
            # HEAD guard anchors on it.
            heads = [f"{t['top']}@{t['commits'][-1]['sha']}" for t in tops if t["commits"] and not t.get("error")]
            note.set("leg_head", "[" + ", ".join(f'"{h}"' for h in heads) + "]", after=("leg_base",))
            pairs = chain_pairs(chain)
            # ADR 0067 d4's actual claims: the files its Task: commits touched, on the primary's paths, that
            # leg.py land checks against other live chains' unlanded files before it lands (bookkeeping aside).
            claims = []
            for t in tops:
                hit = _pair(pairs, t["top"], side=1)
                for p in t["paths"]:
                    tok = claim_token(hit[0] if hit else t["top"], p)
                    if not sc.bookkeeping(tok) and sc.fmt_token(tok) not in claims:
                        claims.append(sc.fmt_token(tok))
            note.set("leg_claims", "[" + ", ".join(f'"{c}"' for c in claims) + "]", after=("leg_head",))
        save(ctx, note)
        tail = f"; reviewed {', '.join(reviewed)}" if reviewed else ""
        tail += f"; fixes check filed {', '.join(check_filed)}" if check_filed else ""
        if not ctx.dry:
            log_line(chain.note, leg_line(ctx, n, f"done [[{r.slug}]] (verify {verify}{tail})"))
            save(ctx, chain.note)
        leg_lease(ctx, leg)
        return {"verb": "done", "rollout": ctx.slug, "leg": n, "task": r.slug, "verify": verify, "reviewed": reviewed,
                "codeWriting": bool(code), "report": report, "fixesCheck": fixes_check, "checkFiled": check_filed,
                "dryRun": ctx.dry}


# ---- set-aside ------------------------------------------------------------------------------------------------------

def plan_revert(ctx, chain, r):
    """Per checkout (top, commits newest-first, paths): the task's trailered commits in each leg_base checkout, then
    those that went into a Chain copy's primary instead (stray_of). Exit 3 when a path to revert is dirty."""
    todo = []
    for t in change_of(r.note, r.slug):
        if t["commits"]:
            todo.append((t["top"], [(c["sha"], None) for c in t["commits"]]))
    for top, _copy, mine in stray_of(ctx, r.note, r.slug, copies_read(chain)[0]):
        todo.append((top, [(sha, ps) for sha, _subj, ps in mine]))
    out = []
    for top, commits in todo:
        paths = []
        for sha, ps in commits:
            if ps is None:
                ps = (git_out(top, "diff-tree", "--no-commit-id", "--name-only", "-r", "--root", sha) or "").split("\n")
            for p in ps:
                if p and p not in paths:
                    paths.append(p)
        spec = [f":(literal){p}" for p in paths]
        dirty = git_out(top, "status", "--porcelain", "--", *spec)
        if dirty:
            raise Refuse(3, f"a path to revert has uncommitted or staged changes in {top}: "
                            f"{dirty.splitlines()[0].strip()} (commit, stash or discard it first); nothing reverted")
        out.append((top, [sha for sha, _ps in reversed(commits)], spec))
    return out


def scratch_diff(top, shas, spec):
    """Revert shas (newest first) in a detached scratch worktree; the diff, or None on a conflict. Always removed."""
    wt = tempfile.mkdtemp(prefix="leg-revert-")
    os.rmdir(wt)
    added = git(top, "-c", "core.hooksPath=/dev/null", "worktree", "add", "-q", "--detach", wt, "HEAD")
    try:
        if added.returncode != 0:
            return None, f"cannot add a scratch worktree: {added.stderr.strip()[:200]}"
        rv = git(wt, "-c", "core.hooksPath=/dev/null", "revert", "--no-commit", "--no-edit", *shas)
        if rv.returncode != 0:
            return None, f"reverting {', '.join(x[:12] for x in shas)} conflicts"
        d = git(wt, "diff", "--cached", "--binary", "HEAD", "--", *spec)
        if d.returncode != 0:
            return None, f"cannot diff the scratch tree: {d.stderr.strip()[:200]}"
        return d.stdout, None
    finally:
        git(top, "worktree", "remove", "--force", wt)
        shutil.rmtree(wt, ignore_errors=True)
        git(top, "worktree", "prune")


def _primary_of(pairs, top):
    """The primary checkout a `leg_base`/`leg_kept` top belongs to: its pair's checkout when top is a Chain copy, top
    itself when it is a primary (a stray's), else None (no pair)."""
    hit = _pair(pairs, top, side=1)
    if hit is not None:
        return hit[0]
    hit = _pair(pairs, top)
    return hit[0] if hit is not None else None


def commit_paths(top, sha):
    """A commit's paths (diff-tree, --root), or None when git cannot list them."""
    r = git(top, "diff-tree", "--no-commit-id", "--name-only", "-r", "--root", sha)
    return None if r.returncode != 0 else [p for p in r.stdout.split("\n") if p]


def bare_kept(tops, pairs):
    """A window's commits no trailer names (p71-2), with or without --revert: per `leg_base` top (tops: change_of's),
    each commit of the checkout's own line with no `Task:` line (its `bare`, the ones `change` WARNs about). Never
    reverted, since no trailer says it is the task's: kept, `no Task: line`, standing; one already on its primary's
    local default branch <d> has landed and is left out. (kept, whole): whole on a range git cannot list, or such a
    commit in a top with no `chain_copies:` pair."""
    kept, whole = [], False
    for t in tops:
        if t.get("error"):
            whole = True
            continue
        hit = _pair(pairs, t["top"], side=1)
        d = default_branch(hit[0]) if hit is not None and t["bare"] else None
        for s in t["bare"]:
            if hit is None:
                whole = True
            elif d and is_ancestor(hit[0], s, f"refs/heads/{d}"):
                continue
            kept.append({"sha": s, "top": t["top"], "why": "no Task: line", "standing": True,
                         "primary": hit[0] if hit is not None else t["top"]})
    return kept, whole


def plan_undo(ctx, chain, r, pairs, tops, gate=False):
    """set-aside's best-effort revert plan (p71-2; plan_revert is --revert's strict one) over tops, change_of's reading
    of the row. Never raises, and reads only.
    (plans, kept, whole): plans [(top, shas newest first, pathspec, primary)] to revert in each checkout, and kept
    [{sha, top, why, standing, primary}] for each commit it will not revert:
      a `leg_base` range git cannot list: nothing planned there, `whole`;
      a `leg_base` top with no `chain_copies:` pair: every commit kept, `no Chain copy pair`, `whole`;
      a commit already on its primary's local default branch <d> (`on <d>`, never standing: work that landed is not
      undone); with no <d> resolved, none reads as landed;
      every commit of a checkout with a dirty path among them (`a path is uncommitted`, standing);
      with `gate`, every other commit (`a gate set-aside reverts nothing`, standing);
      a stray commit in a primary (stray_of): never reverted here, `on <d>`, else `in the primary`, standing."""
    plans, kept, whole = [], [], False

    def keep(sha, top, why, standing, P):
        kept.append({"sha": sha, "top": top, "why": why, "standing": standing, "primary": P})

    for t in tops:
        top = t["top"]
        if t.get("error"):
            whole = True
            continue
        if not t["commits"]:
            continue
        shas = [c["sha"] for c in t["commits"]]
        hit = _pair(pairs, top, side=1)
        if hit is None:
            whole = True
            for s in shas:
                keep(s, top, "no Chain copy pair", True, top)
            continue
        P = hit[0]
        d = default_branch(P)
        todo = []
        for s in shas:
            if d and is_ancestor(P, s, f"refs/heads/{d}"):
                keep(s, top, f"on {d}", False, P)
            else:
                todo.append(s)
        if not todo:
            continue
        if gate:
            for s in todo:
                keep(s, top, "a gate set-aside reverts nothing", True, P)
            continue
        paths, listed = [], True
        for s in todo:
            ps = commit_paths(top, s)
            if ps is None:
                listed = False
                break
            paths += [p for p in ps if p not in paths]
        spec = [f":(literal){p}" for p in paths]
        st = git(top, "status", "--porcelain", "--", *spec) if listed else None
        if st is None or st.returncode != 0 or st.stdout.strip():
            for s in todo:
                keep(s, top, "a path is uncommitted" if st is not None and st.returncode == 0 else
                     "its paths cannot be read", True, P)
            continue
        plans.append((top, list(reversed(todo)), spec, P))
    for top, _copy, mine in stray_of(ctx, r.note, r.slug, pairs):
        d = default_branch(top)
        for sha, _subj, _ps in mine:
            on = bool(d) and is_ancestor(top, sha, f"refs/heads/{d}")
            keep(sha, top, f"on {d}" if on else "in the primary", not on, top)
    return plans, kept, whole


def _checkout_state(top):
    """(HEAD, `status --porcelain`) of a checkout: what a failed revert must leave as it found it."""
    st = git(top, "status", "--porcelain")
    return git_out(top, "rev-parse", "-q", "--verify", "HEAD"), (st.stdout if st.returncode == 0 else None)


def undo_apply(r, reason, plans):
    """Run plan_undo's plans (best effort, p71-2): per checkout the scratch revert (scratch_diff), `git apply --index`
    and today's revert commit. A checkout whose scratch worktree cannot be added, whose revert conflicts or whose apply
    fails is left as it was (its HEAD and status read again): its commits are kept, standing. A revert commit that fails
    after a clean apply is undone (`git apply --index -R`, then its paths must read clean). (reverted [(sha, top)], kept,
    whole): whole when a checkout could not be put back as it was."""
    reverted, kept, whole = [], [], False
    for top, shas, spec, P in plans:
        before = _checkout_state(top)
        diff, why = scratch_diff(top, shas, spec)
        if diff is None:
            why = ("its revert conflicts" if why.endswith("conflicts") else
                   "a scratch worktree cannot be added" if why.startswith("cannot add") else
                   "the scratch diff cannot be read")
        elif not diff.strip():
            continue   # the reverted commits' changes are already gone: nothing to commit, nothing standing
        else:
            ap = git(top, "apply", "--index", "-", input=diff)
            if ap.returncode == 0:
                msg = (f"🔧 chore(leg): revert {r.slug}, set aside\n\nTask: [[{r.slug}]]\n"
                       f"Set-aside: {reason_text(reason, 300)}\n")
                cm = git(top, "-c", "core.hooksPath=/dev/null", "commit", "-q", "-m", msg, "--", *spec)
                if cm.returncode == 0:
                    reverted.append((git_out(top, "rev-parse", "HEAD"), top))
                    continue
                why = "its revert commit failed"
                un = git(top, "apply", "--index", "-R", "-", input=diff)
                clean = git(top, "status", "--porcelain", "--", *spec)
                if un.returncode != 0 or clean.returncode != 0 or clean.stdout.strip():
                    whole = True
            else:
                why = "its revert does not apply"
        if _checkout_state(top) != before:
            whole = True
        kept += [{"sha": s, "top": top, "why": why, "standing": True, "primary": P} for s in shas]
    return reverted, kept, whole


def carry_kept(note, pairs):
    """A window's carry (p71-2): each `leg_kept:` commit an earlier set-aside could not revert, still not on its
    primary's default branch, kept again (`kept at an earlier set-aside`, standing); one now on it has landed and is
    dropped. (kept, whole): whole on a raw item rr._leg_tops skips, a top with no pair, or a sha that no longer
    resolves."""
    tops, ok = whole_tops(note, KEPT_KEY)
    kept, whole = [], not ok
    for top, sha in tops:
        P = _primary_of(pairs, top)
        if P is None or git(top, "cat-file", "-e", f"{sha}^{{commit}}").returncode != 0:
            whole = True
            continue
        d = default_branch(P)
        if d and is_ancestor(P, sha, f"refs/heads/{d}"):
            continue
        kept.append({"sha": sha, "top": top, "why": "kept at an earlier set-aside", "standing": True, "primary": P})
    return kept, whole


def dirty_paths(top):
    """A checkout's uncommitted paths, tracked and untracked (`status --porcelain -z`: a rename's two sides, an
    untracked folder as git lists it, `<dir>/`; ignored files never), or None when git cannot read them."""
    st = git(top, "status", "--porcelain", "-z")
    if st.returncode != 0:
        return None
    out, parts, i = [], st.stdout.split("\0"), 0
    while i < len(parts):
        e, i = parts[i], i + 1
        if len(e) < 4:
            continue
        out.append(e[3:])
        if "R" in e[:2] or "C" in e[:2]:   # a rename or a copy: its source is the next field
            if i < len(parts) and parts[i]:
                out.append(parts[i])
            i += 1
    return out


def dirty_work(note, pairs):
    """The uncommitted work a set-aside leaves standing (p71-2): per `leg_base` top, its dirty paths (dirty_paths),
    `docs/reviews/` aside, as [(primary, path)]. A Chain copy holds only its chain's work and no row is mid-task
    beside this one, so every dirty path in it is read as the row's: none is discarded, and each stands. (those
    pairs, whole): whole when a top's status cannot be read, or a dirty top is no Chain copy (no `chain_copies:` pair
    says whose primary its paths are)."""
    out, whole = [], False
    for top, _base in leg_base(note):
        paths = dirty_paths(top)
        if paths is None:
            whole = True
            continue
        paths = [p for p in paths if not p.startswith(REVIEWS)]
        if not paths:
            continue
        hit = _pair(pairs, top, side=1)
        if hit is None:
            whole = True
            continue
        out += [(hit[0], p) for p in paths if (hit[0], p) not in out]
    return out, whole


def _inline(toks):
    """An inline one-line list of quoted items, as read_list reads it back."""
    return "[" + ", ".join(f'"{t}"' for t in toks) + "]"


def standing_stamp(chain, r, kept, whole, in_place, dirty=()):
    """A window's `leg_standing:` (p71-2): claim_token(<primary>, path) of each path of the kept commits that stand
    (`docs/reviews/` and bookkeeping aside) and of each uncommitted path (dirty: dirty_work's [(primary, path)]),
    then, when in_place, the row's in-place cell tokens (every non-`repo:`
    token, and a `repo:` token whose checkout is no Chain copy's primary), canonical text; ["cell"] when it cannot say
    (whole, no `leg_base:` key, a damaged `leg_base` item, a kept commit whose paths cannot be listed, an in-place cell
    that is empty or malformed, or a token holding `"` or ` #`, which no quoted list reads back)."""
    _tops, ok = whole_tops(r.note, "leg_base")
    if whole or r.note.get("leg_base") is None or not ok:
        return [STANDING_CELL]
    toks = []
    for k in kept:
        if not k["standing"]:
            continue
        paths = commit_paths(k["top"], k["sha"])
        if paths is None:
            return [STANDING_CELL]
        for p in paths:
            if p.startswith(REVIEWS):
                continue
            t = claim_token(k["primary"], p)
            if not sc.bookkeeping(t) and t not in toks:
                toks.append(t)
    for P, p in dirty:
        t = claim_token(P, p)
        if not sc.bookkeeping(t) and t not in toks:
            toks.append(t)
    if in_place:
        cell = _cell_tokens(r)
        if cell is None:
            return [STANDING_CELL]
        prims = chain_primaries(chain)
        toks += [t for t in cell if not copied_token(t, prims) and not sc.bookkeeping(t) and t not in toks]
    out = [sc.fmt_token(t) for t in toks]
    return [STANDING_CELL] if any('"' in x or re.search(r"\s#", x) for x in out) else out


def security_gate(ctx, chain, n, r, a):
    """set-aside's Security check gate (execute § 3 `security_checks`; legs.md § The task loop's **Security check.**),
    run after the owner checks and before any write; returns the reason the set-aside records. It reads only this Leg's
    own claim (in progress, owned `leg-<n>`), never a gate set-aside: there a key neither true nor false is security_on's
    exit 1 (`security_checks: must be true or false, got '<v>': fix the note`), and the gate below runs with the key
    true and a non-empty security_tops. A queued or handed-back row, and every row with the key off, keep today's
    path. Refused (exit 1, nothing written): a set-aside without --revert while the task has `Task:` commits
    (change_of) or strays; a top whose latest `leg_scan` record does not cover it (covering: `run leg.py security
    first`), or covers it `unscanned` (close the Leg halt instead: the claim stays), or `secret` in a Chain copy (a
    revert keeps it in the history the next land puts on <d>: rewrite it out first). --scan-ask needs a covering red or
    secret record and the `## Security check`'s `Ask:` line, and records `security check: <that ask>` as the reason,
    so the diagnosis, the `Set-aside:` line and the log line carry it; else exit 1."""
    own = r.state == "running" and owner_leg(r.note) == n
    tops = security_tops(ctx, chain, r.note, r.slug) if own and a.kind != "gate" and security_on(chain.note) else []
    verdicts = []
    if tops:
        pairs = copies_read(chain)[0]
        commits = any(t["commits"] for t in change_of(r.note, r.slug)) or bool(stray_of(ctx, r.note, r.slug, pairs))
        if commits and not a.revert:
            raise Refuse(1, f"[[{r.slug}]] has Task: commits and security_checks is on: set it aside with --revert, after "
                            f"`leg.py security --task {r.slug}`; nothing written")
        for e in tops:
            v = covering(ctx, r.note, e, r.slug)
            if v is None:
                raise Refuse(1, f"run `leg.py security --task {r.slug}` first: {e['top']} has no scan covering its "
                                "commits; nothing written")
            if v == "unscanned":
                raise Refuse(1, f"{e['top']} could not be scanned: close the Leg --outcome halt instead (the claim stays, "
                                "and the next Leg scans again); nothing written")
            if v == "secret" and not e["primary"]:
                hit = _pair(pairs, e["top"], side=1)
                d = (default_branch(hit[0]) if hit else None) or "its primary's default branch"
                raise Refuse(1, f"a secret is in chain/{ctx.slug} in {e['top']}: rewrite it out first (`security` prints "
                                f"`rewrite`): a revert keeps it in the history the next land puts on {d}; nothing "
                                "written")
            verdicts.append(v)
    if not a.scan_ask:
        return a.reason
    ask = scan_ask(r.note) if any(v in ("red", "secret") for v in verdicts) else None
    if not ask:
        raise Refuse(1, "--scan-ask quotes the latest Security check question, and none covers HEAD: give --reason; "
                        "nothing written")
    return f"security check: {ask}"


WAITS_ON_LINE = "Waits on "   # a named wait's line in its `## Blocker diagnosis` run (write_wait)
WAITS_ON_RE = re.compile(r"; waits on ((?:\[\[[^\]]+\]\](?:, )?)+)$")   # a named wait's Leg log tail (legs_json)


def check_wait(chain, r, waits):
    """A named wait's refusal (ADR 0090 d1), before anything is written: each named task's note is in the tasks dir's
    index, is not row r's own, is not landed (rr._dep_status: nothing to wait on), is no dependency that never lands
    (rr._fold_unit's unit `dropped`, or a `merged` tombstone with no way on), and does not depend on r (rr._upstream:
    the wait would close a dependency cycle). Refuse(1), nothing written; returns the slugs as their notes spell them."""
    out = []
    for w in waits:
        f = rr._wikilink_slug(w) or w.strip()
        entry = chain.index.get(f.lower())
        if not f or entry is None:
            raise Refuse(1, f"--waits-on {w}: no task note [[{f}]] in the tasks dir; nothing written")
        f = entry[0].stem
        if f.lower() == r.slug.lower():
            raise Refuse(1, f"--waits-on {f}: a task never waits on itself; nothing written")
        ok, why = rr._dep_status(f, chain.index)
        if ok:
            raise Refuse(1, f"--waits-on {f}: it is already landed ({why}): nothing to wait on; claim [[{r.slug}]] "
                            "again instead; nothing written")
        unit, uentry, _folded = rr._fold_unit(f, chain.index)
        st = rr._status(uentry[1]) if uentry is not None else ""
        if uentry is None or st in ("merged", "dropped"):
            raise Refuse(1, f"--waits-on {f}: it never lands ({why}): set [[{r.slug}]] aside without --waits-on, or "
                            "name the task that lands it; nothing written")
        if r.slug.lower() in rr._upstream(f, chain.index):
            raise Refuse(1, f"--waits-on {f}: it depends on [[{r.slug}]], so the wait would never end; nothing written")
        if f.lower() not in {x.lower() for x in out}:
            out.append(f)
    return out


def _add_blocked_by(note, slugs):
    """Append each slug as `- "[[f]]"` to the note's top-level `blocked-by:` (an inline list or scalar becomes a block
    list, its items kept; the key inserted after `status:` when absent), one already named skipped, so none is doubled:
    rr._speed_dep_edit's form, on `blocked-by:`. Note.apply journals it."""
    have = {(rr._wikilink_slug(x) or "").lower() for x in note.get_list("blocked-by")}
    add = [s for s in slugs if s.lower() not in have]
    if not add:
        return
    entries = [f'"[[{s}]]"' for s in add]
    i = next((k for k, line in enumerate(note._fm) if re.match(r"^blocked-by:", line)), None)
    if i is None:
        at = next((k + 1 for k, line in enumerate(note._fm) if re.match(r"^status:", line)), len(note._fm))
        note._fm[at:at] = ["blocked-by:", *[f"  - {e}" for e in entries]]
    else:
        value = rr._drop_comment(note._fm[i].split(":", 1)[1]).strip()
        if value:
            raws, _listed = rr._speed_inline_raw(value)
            note._fm[i:i + 1] = ["blocked-by:", *[f"  - {rr._speed_quote(x)}" for x in raws], *[f"  - {e}" for e in entries]]
        else:
            k, last = i + 1, i
            while k < len(note._fm):
                if re.match(r"^\s*-\s*", note._fm[k]):
                    last = k
                elif note._fm[k].strip():
                    break
                k += 1
            prefix = re.match(r"^(\s*-\s*)", note._fm[last]).group(1) if last > i else "  - "
            note._fm[last + 1:last + 1] = [f"{prefix}{e}" for e in entries]
    note.dirty = True


def write_wait(chain, r, note, waits):
    """A named wait (ADR 0090 d1; CONTEXT.md **Named wait**): row r waits on the tasks `waits` names, written as a
    dependency, never as a set-aside state. check_wait first (Refuse(1), nothing written); then on `note` (r's, read
    afresh by the caller): `owner:` removed, `status: open` and each named task appended to `blocked-by:`
    (_add_blocked_by). The chain then holds the row as next holds any dependency (`depends on [[f]] (<status>)`), reads
    `stuck` with nothing set aside while that task is open, and `ready` once it lands, so the Waiting list lists it
    again by itself. Returns the slugs. set-aside --waits-on is its one caller; a no-Leg door for a row already
    `blocked` (p71-4) is its expected second."""
    slugs = check_wait(chain, r, waits)
    note.remove("owner")
    note.set("status", "open")
    note.apply(_add_blocked_by, slugs)
    return slugs


def cmd_set_aside(ctx, a):
    if a.scan_ask and (not a.revert or a.kind == "gate"):
        raise Usage("--scan-ask takes --revert and a block set-aside: it sets aside a task the Security check found "
                    "red, reverting its commits")
    if a.waits_on and (a.kind == "gate" or a.scan_ask or a.status):
        raise Usage("--waits-on names the task a block set-aside waits on: it takes neither --kind gate, --scan-ask nor "
                    "--status (the row goes back to open, held by that task)")
    with Lock(ctx):
        chain = Chain(ctx)
        leg = my_leg(ctx, chain)
        n = leg["n"]
        r = task_note(chain, a.task)
        if r.state not in ("running", "queued"):
            raise Refuse(1, f"[[{r.slug}]] is {rr._status(r.note) or 'open'}: only a claimed or queued task is set aside")
        if r.state == "running" and owner_leg(r.note) not in (None, n):
            raise Refuse(1, f"[[{r.slug}]] is Leg {owner_leg(r.note)}'s claim, not Leg {n}'s")
        kind = a.kind
        gates = real_gates(a.gate)
        if kind == "gate" and not gates:
            raise Refuse(2, "--kind gate needs one --gate per pending gate (`None` is no gate)")
        if kind == "gate" and a.revert:
            raise Refuse(2, "a gate set-aside reverts nothing: gates come before any write")
        if a.mid_work and kind != "gate":
            raise Refuse(2, "--mid-work keeps a gate set-aside's places: a block set-aside keeps them already")
        if a.mid_work and a.nothing_stands:
            raise Refuse(2, "--mid-work and --nothing-stands say opposite things")
        waits = check_wait(chain, r, a.waits_on) if a.waits_on else []   # before any write, and before --revert's git
        reason = security_gate(ctx, chain, n, r, a)
        # p71-2 (ADR 0090 § p71-2): what of the row's work stands once it is set aside. Read before any write, from the
        # note and the Leg log alone. A window is work done since the row was last set aside: a claim since then, a
        # person's own claim (`foreign`), or a `leg_base:` stamp on a row never set aside.
        lg = aside_log(chain, r)
        foreign = r.state == "running" and rr._valued(r.note.get("owner")) and owner_leg(r.note) is None
        window = foreign or lg["since"] or (not lg["prev"] and r.note.get("leg_base") is not None)
        prior = _aside_rule(chain, r)
        pairs = copies_read(chain)[0] or []
        reverted, kept, whole = [], [], False
        tops = change_of(r.note, r.slug) if window else []
        if window and not a.revert:
            # The best-effort revert (never exit 3): what it cannot undo is kept, and stands.
            plans, kept, whole = plan_undo(ctx, chain, r, pairs, tops, gate=kind == "gate")
            if not ctx.dry and kind != "gate":
                reverted, more, w = undo_apply(r, reason, plans)
                kept, whole = kept + more, whole or w
        if window:
            # A commit no trailer names is never reverted, by either form: it is kept, and stands.
            bare, w = bare_kept(tops, pairs)
            kept, whole = kept + bare, whole or w
            carried, w = carry_kept(r.note, pairs)
            kept += [k for k in carried if k["sha"] not in {x["sha"] for x in kept}]
            whole = whole or w
        if a.revert:
            plans = plan_revert(ctx, chain, r)
            diffs = []
            for top, shas, spec in ([] if ctx.dry else plans):
                diff, why = scratch_diff(top, shas, spec)
                if diff is None:
                    raise Refuse(3, f"{why} in {top}: the checkout is untouched; close the Leg `--outcome halt` and "
                                    "resolve it by hand")
                diffs.append((top, shas, spec, diff))
            if not ctx.dry:
                for top, shas, spec, diff in diffs:
                    if not diff.strip():
                        continue  # the reverted commits' changes are already gone: nothing to commit
                    ap = git(top, "apply", "--index", "-", input=diff)
                    if ap.returncode != 0:
                        raise Refuse(3, f"git apply --index failed in {top}: {ap.stderr.strip()[:200]}")
                    msg = (f"🔧 chore(leg): revert {r.slug}, set aside\n\nTask: [[{r.slug}]]\n"
                           f"Set-aside: {reason_text(reason, 300)}\n")
                    cm = git(top, "-c", "core.hooksPath=/dev/null", "commit", "-q", "-m", msg, "--", *spec)
                    if cm.returncode != 0:
                        raise Refuse(3, f"the revert commit failed in {top}: {cm.stderr.strip()[:200]}")
                    reverted.append((git_out(top, "rev-parse", "HEAD"), top))
        # Uncommitted work in a Chain copy is never discarded: read after the reverts, it stands (p71-2).
        dirty, w = dirty_work(r.note, pairs) if window else ([], False)
        whole = whole or w
        note = rr.Note(r.path)
        note.remove("owner")
        if kind == "gate":
            note.set("status", "gate-pending")
            note.upsert_section(GATES_PENDING, "\n".join(f"- {g.strip()}" for g in gates))
            status = "gate-pending"
        else:
            status = "open" if waits else (a.status or "blocked")
            if waits:
                waits = write_wait(chain, r, note, waits)   # ADR 0090 d1: a dependency, never a set-aside state
            else:
                note.set("status", status)
            diag = f"Set aside by Leg {n} of [[{ctx.slug}]]: {reason.strip()}"
            if waits:
                diag += "\n\n" + WAITS_ON_LINE + ", ".join(f"[[{f}]]" for f in waits)
            if reverted:
                diag += "\n\n" + "\n".join(f"- reverted {sha} in {top}" for sha, top in reverted)
                diag += "\n\nA re-entry restores the work with `git revert <sha>` in that checkout, or starts fresh."
        # The stamps (p71-2): what the row holds while it is set aside (_aside_rule reads them back).
        carried = not window and lg["prev"]
        if window:
            # A gate at the row's first claim comes before any write, so nothing of it stands in place; one met mid-work
            # (p72-2: a staged Webflow change at the publish step) passes --mid-work, and its places stand.
            in_place = not (a.nothing_stands or
                            (kind == "gate" and lg["claims"] == 1 and not foreign and not a.mid_work))
            standing = standing_stamp(chain, r, kept, whole, in_place, dirty)
            stand = [f"{k['top']}@{k['sha']}" for k in kept if k["standing"]]
            note.set(STANDING_KEY, _inline(standing), after=("leg_primary_base", "leg_base"))
            if stand:
                note.set(KEPT_KEY, _inline(stand), after=(STANDING_KEY,))
            else:
                note.remove(KEPT_KEY)
        elif not carried:
            standing = []   # set aside before anyone began it: nothing of it stands
            note.set(STANDING_KEY, "[]", after=("leg_primary_base", "leg_base"))
        else:
            # The carry rule: nobody worked the row since it was last set aside, so what it held, it holds.
            standing = carry_standing(note, prior)
        kept_lines = [f"kept {k['sha']} in {k['top']}: {k['why']}" for k in kept]
        if kind != "gate":
            if kept_lines:
                diag += "\n\n" + "\n".join(f"- {x}" for x in kept_lines)
            if window and standing == [STANDING_CELL]:
                diag += "\n\nNo record of what stands: the row holds its whole cell while it is set aside."
            elif window and standing:
                diag += "\n\n" + "\n".join(f"- stands: {x}" for x in standing)
            note.append_run(rr.BLOCKED_SECTIONS.get(status, BLOCKER), diag, ctx.now)
        save(ctx, note)
        if not ctx.dry:
            for sha, top in reverted:
                log_line(chain.note, leg_line(ctx, n, f"reverted {sha} in {top}"))
            for x in kept_lines:
                log_line(chain.note, leg_line(ctx, n, x))
            tail = ("; waits on " + ", ".join(f"[[{f}]]" for f in waits)) if waits else ""
            log_line(chain.note, leg_line(ctx, n, f"set aside [[{r.slug}]] ({status}): {reason_text(reason, 200)}{tail}"))
            save(ctx, chain.note)
        leg_lease(ctx, leg)
        out = {"verb": "set-aside", "rollout": ctx.slug, "leg": n, "task": r.slug, "status": status,
               "reverted": [{"sha": s, "top": t} for s, t in reverted],
               "kept": [{"sha": k["sha"], "top": k["top"], "why": k["why"]} for k in kept],
               "standing": standing, "dryRun": ctx.dry}
        if carried:
            out["carried"] = True
        if waits:
            out["waitsOn"] = waits
        return out


# ---- post-items and file-followup ---------------------------------------------------------------------------------------

def post_items(note):
    found = note._section_bounds(POST_ROLLOUT)
    if found is None:
        return []
    lines, start, end = found
    mark = next((k for k in range(start + 1, end) if lines[k].strip() == ITEMS_MARK), None)
    lo = (mark + 1) if mark is not None else start + 1
    items = []
    for k in range(lo, end):
        m = POST_ITEM.match(lines[k])
        if m and (mark is not None or lines[k][0] in "-*"):
            text = m.group(1).strip()
            pm = re.search(r"→ \[\[([^\]|]+)", text)
            items.append({"k": len(items) + 1, "line": k, "text": text, "pointer": pm.group(1) if pm else None})
    return items


def cmd_post_items(ctx, a):
    chain = Chain(ctx)
    return {"verb": "post-items", "rollout": ctx.slug,
            "items": [{k: v for k, v in i.items() if k != "line"} for i in post_items(chain.note)]}


def set_pointer(note, item_k, name, title):
    note.apply(_set_pointer, item_k, name, title)   # journaled, as log_line


def _set_pointer(note, item_k, name, title):
    found = note._section_bounds(POST_ROLLOUT)
    if found is None:
        note.append_section(POST_ROLLOUT, f"{ITEMS_MARK}\n\n- → [[{name}]]: {title}")
        return
    lines, start, end = found
    items = post_items(note)
    new = f"- → [[{name}]]: {title}"
    if item_k is not None:
        it = next((i for i in items if i["k"] == item_k), None)
        if it is None:
            raise Refuse(1, f"no Post-rollout item {item_k} (there are {len(items)})")
        lines[it["line"]] = new
        note._set_body_lines(lines)
        return
    if items:
        at = items[-1]["line"] + 1
    else:
        mark = next((k for k in range(start + 1, end) if lines[k].strip() == ITEMS_MARK), None)
        if mark is None:
            j = end
            while j > start + 1 and not lines[j - 1].strip():
                j -= 1
            note._set_body_lines(lines[:j] + ["", ITEMS_MARK, "", new] + lines[j:])
            return
        at = mark + 1
        while at < end and not lines[at].strip():
            at += 1
    note._set_body_lines(lines[:at] + [new] + lines[at:])


def write_followup(ctx, chain, name_base, title, body_lines, extra_fm=()):
    name = free_name(chain, name_base)
    path = ctx.tasks / f"{name}.md"
    body = "\n## Notes\n\n" + "\n".join(body_lines).rstrip() + "\n"
    text = new_task_text(ctx, rr._fm_block(chain.note, "projects"), list(extra_fm), body)
    if not ctx.dry:
        atomic_write(path, text)
    return name, path


def followup_where(ctx, chain, leg, raws, lf_path):
    """(alias or None, surfaces) a follow-up filed by `leg` carries as `launch:` and `surfaces:` (p62-8), so the next
    schedule's S2 never reads its project's launch for it (ADR 0074 d3). The surfaces: each --surface (a path, located
    by serial-chains.py's claim steps, or a token), else every surface of the rows this Leg claimed or took, as
    canonical tokens. The launch: the Leg's own alias (its `began:` line), but a bare harness alias (`claude` or
    `codex`, as a Leg that worked no row logs) is none, as file-fix writes, so a follow-up from a Leg that worked no
    row and names no file keeps its project's launch. When the `repo:` surfaces sit in one checkout that is not its
    folder's, or in any one checkout under a bare alias, it is the launcher whose folder is in that checkout
    (launcher_for, from the launch-folders file), else `claude` (which opens there); for two or more, the Leg's alias
    (none when bare), which S2 refuses with its split."""
    git, vault_real = sc.Git(), os.path.realpath(ctx.vault)
    toks = []
    if raws:
        for raw in raws:
            try:
                t = sc.added_token(raw)
                toks.append(sc.locate(t[1], "--surface", vault_real, git)[0] if t[0] == "path" else t)
            except ValueError as e:
                raise Usage(f"--surface {raw}: {e}")
    else:
        for e in chain.log:
            row = chain.row(e["slug"]) if e["n"] == leg["n"] and e["kind"] in ("claimed", "took") and e["slug"] else None
            for s in (row.surfaces if row is not None else []):
                try:
                    toks.append(sc.parse_token(s))
                except ValueError:
                    continue
    surfaces = sorted({sc.fmt_token(t) for t in toks})
    alias, folder = leg["alias"], leg["folder"]
    bare = not alias or alias in ("claude", "codex")
    commits = sc.works_of([sc.parse_token(s) for s in surfaces], [], git)
    home = sc.launch_checkout(folder, git) if folder and not bare else None
    if len(commits) == 1 and not (home and commits[0].casefold() == home.casefold()):
        hit = sc.launcher_for(commits[0], sc.load_launch_folders(lf_path)[0], git)
        alias = hit[0] if hit else "claude"
    elif bare:
        alias = None
    return alias, surfaces


def cmd_file_followup(ctx, a):
    with Lock(ctx):
        chain = Chain(ctx)
        leg = my_leg(ctx, chain, closed_ok=True, keyless_ok=True)
        if ctx.archived and a.item is not None:
            raise Refuse(1, f"{ctx.slug} is complete and archived: its Post-rollout items were settled at Complete; "
                            "file the task without --item")
        items = post_items(chain.note)
        if a.item is not None and not any(i["k"] == a.item for i in items):
            raise Refuse(1, f"no Post-rollout item {a.item} (there are {len(items)})")
        item_text = next((i["text"] for i in items if i["k"] == a.item), None)
        where = (f" from its Post-rollout item {a.item}: {item_text}" if a.item is not None
                 else " after its Complete (the archived note holds no pointer to it)" if ctx.archived
                 else " at its close")
        body = [f"# {a.title.strip()}", "", a.why.strip(), "", f"Filed by Leg {leg['n']} of [[{ctx.slug}]]{where}."]
        alias, surfaces = followup_where(ctx, chain, leg, a.surface,
                                           os.path.expanduser(a.launch_folders or sc.DEFAULT_LAUNCH_FOLDERS))
        extra = ([f"launch: {alias}"] if alias else []) + (
            ["surfaces:"] + [f"  - {json.dumps(s, ensure_ascii=False)}" for s in surfaces] if surfaces else [])
        name, path = write_followup(ctx, chain, f"{project_of(ctx)}-followup-{kebab(a.title)}", a.title, body, extra)
        if not ctx.archived:
            # The archived note is never written: its committed Completion log is the chain's final record.
            set_pointer(chain.note, a.item, name, reason_text(a.title, 120))
            tag = f"post-item {a.item}" if a.item is not None else "close"
            log_line(chain.note, leg_line(ctx, leg["n"], f"follow-on [[{name}]] ({tag})"))
            save(ctx, chain.note)
        return {"verb": "file-followup", "rollout": ctx.slug, "leg": leg["n"], "followup": name, "path": str(path),
                "launch": alias, "surfaces": surfaces, "item": a.item, "pointer": not ctx.archived,
                "archived": str(ctx.rollout) if ctx.archived else None, "dryRun": ctx.dry}


# ---- wait-on: the Stops pass's no-Leg door (p71-4, ADR 0090 § p71-4) -------------------------------------------------

def carry_standing(note, prior):
    """The carry rule's stamp (p71-2): an existing `leg_standing:` is kept; an absent one is stamped from `prior`
    (_aside_rule's reading, read before any write): its exact tokens, else the `cell` sentinel. set-aside's carried
    branch and wait-on run it. Returns the standing tokens."""
    standing = sc.read_list(note, STANDING_KEY)
    if standing is None:   # set aside by an older engine (or never stamped): its reading, stamped
        toks, _why, exact = prior
        standing = [sc.fmt_token(t) for t in toks] if exact and toks is not None else [STANDING_CELL]
        if any('"' in x or re.search(r"\s#", x) for x in standing):
            standing = [STANDING_CELL]
        note.set(STANDING_KEY, _inline(standing), after=("leg_primary_base", "leg_base"))
    return standing


def _drop_blocked_by(note, slugs):
    """Remove each slug's `[[f]]` entry from the note's top-level `blocked-by:`, rr._speed_strip_edit's form on
    `blocked-by:`: an inline list keeps its other items, in its own form; a block list loses only those item lines; and
    the key goes once its list empties. Note.apply journals it (wait-on --withdraw). True when it removed one."""
    rl = {s.lower() for s in slugs}
    i = next((k for k, line in enumerate(note._fm) if re.match(r"^blocked-by:", line)), None)
    if i is None:
        return False
    value = rr._drop_comment(note._fm[i].split(":", 1)[1]).strip()
    if value:
        raws, listed = rr._speed_inline_raw(value)
        keep = [x for x in raws if (rr._wikilink_slug(x.strip("\"'")) or "").lower() not in rl]
        if len(keep) == len(raws):
            return False
        if keep:
            note._fm[i] = f"blocked-by: [{', '.join(keep)}]" if listed or len(keep) > 1 else f"blocked-by: {keep[0]}"
        else:
            del note._fm[i]
        note.dirty = True
        return True
    items, k = [], i + 1
    while k < len(note._fm):
        if re.match(r"^\s*-\s*", note._fm[k]):
            raw = re.sub(r"^\s*-\s*", "", note._fm[k]).strip().strip("\"'")
            items.append((k, (rr._wikilink_slug(raw) or raw).lower()))
        elif note._fm[k].strip():
            break
        k += 1
    gone = [n for n, s in items if s in rl]
    if not gone:
        return False
    drop = set(gone) | ({i} if len(gone) == len(items) else set())
    note._fm = [line for n, line in enumerate(note._fm) if n not in drop]
    note.dirty = True
    return True


def wait_named(note):
    """The slugs the latest `## Blocker diagnosis` run's `Waits on` line names, when that run opens NAMED_BY_PASS
    (a wait the Stops pass named); else None."""
    text = note.latest_run_text(BLOCKER).strip()
    if not text.startswith(rr.NAMED_BY_PASS):
        return None
    for line in text.split("\n"):
        if line.startswith(WAITS_ON_LINE):
            return [m.group(1) for m in LINK_RE.finditer(line)]
    return []


def cmd_wait_on(ctx, a):
    """`wait-on` (p71-4): the no-Leg door write_wait's docstring names, the Stops pass's writer of a chain row's wait,
    run under the Leg lock with no Leg open, guard-exempt beside `status`. Every form finds the row's stop through
    reconcile-rollout.py's _stops_act and writes its Cleared for you pair in the same process; each appends one line in
    set-aside's grammar under the highest Leg (none on a log with no Leg) and runs the carry stamp. --waits-on names
    the task a blocked row waits on (act `waits`), --title files that task first, --broken sets aside a queued row whose
    dependency never lands (act `set-aside`), and --withdraw is his undo of a wait the pass named. --not-taken (p72-1,
    act `taken-back`) sets aside again a row the pass handed back that no session took (wait_not_taken), and with
    --overturn is his undo of that hand-back."""
    forms = [x for x in (bool(a.waits_on), a.title is not None, a.broken, a.withdraw, a.not_taken) if x]
    if len(forms) != 1:
        raise Usage("wait-on takes one of --waits-on, --title, --broken, --withdraw or --not-taken")
    if not (a.why or "").strip():
        raise Usage("wait-on needs --why")
    if a.surface and a.title is None:
        raise Usage("--surface goes with --title")
    if a.overturn and not a.not_taken:
        raise Usage("--overturn goes with --not-taken")
    with Lock(ctx):
        if ctx.rollout.is_file():   # p72-5: a parallel note's wait (wait_on_parallel); a missing one is Chain's refusal
            try:
                parallel = rr._shape(rr.Note(ctx.rollout)) != "serial"
            except (OSError, ValueError):
                parallel = False   # a note that will not read: Chain refuses it with its own line
            if parallel:
                return wait_on_parallel(ctx, a)
        chain = Chain(ctx)
        validate_note(ctx, chain, copies=False)
        ol = chain.open_leg()
        if ol is not None:
            raise Refuse(1, f"Leg {ol['n']} is open: a row's wait is written by its Leg (set-aside --waits-on), never "
                            "beside it; nothing written")
        r = task_note(chain, a.task)
        if a.withdraw:
            return wait_withdraw(ctx, chain, r, a)
        if a.not_taken:
            return wait_not_taken(ctx, chain, r, a)
        prior = _aside_rule(chain, r)   # before any write
        st = rr._status(r.note)
        filed, title_base, surfaces = None, None, []
        if a.broken:
            holds = [h for h in dep_holds(chain, r) if h["kind"] == "broken"] if r.note is not None else []
            if r.state != "queued" or not holds:
                raise Refuse(1, f"[[{r.slug}]] holds no dependency that never lands (status {st or 'open'}): nothing to "
                                "set aside; nothing written")
            act, on, waits = "set-aside", holds[0]["on"], [holds[0]["on"]]
            key = rr._pass_mark_key("broken-wait", f"{r.slug}\n{on}")
            keys = [(key, r.slug)]
        else:
            if st != "blocked":
                raise Refuse(1, f"[[{r.slug}]] is {st or 'open'}: wait-on names what a blocked row waits on; nothing "
                                "written")
            act = "waits"
            if a.title is not None:
                title_base = f"{project_of(ctx)}-followup-{kebab(a.title)}"
                filed = free_name(chain, title_base)
                waits = [filed]
                for raw in a.surface or ():   # before the `began` line: a bad token writes nothing
                    try:
                        surfaces.append(sc.fmt_token(sc.added_token(raw)))
                    except ValueError as e:
                        raise Refuse(1, f"--surface {raw}: {e}; nothing written")
            else:
                waits = check_wait(chain, r, a.waits_on)

            def keys(R):
                return [(s["key"], s["home"]) for s in R.out["stops"]
                        if s["source"] == "set-aside" and (s.get("task") or "").lower() == r.slug.lower()]
        reason = a.why.strip()
        if a.broken:
            diag = f"Set aside by the Stops pass: waits on [[{on}]], which never lands: {reason}"
            status, tail = "blocked", ""
        else:
            diag = f"{rr.NAMED_BY_PASS} {reason}\n\n{WAITS_ON_LINE}" + ", ".join(f"[[{f}]]" for f in waits)
            status, tail = "open", "; waits on " + ", ".join(f"[[{f}]]" for f in waits)

        def extra(R, stop):
            f = {"waitsOn": list(waits)}
            if filed:
                f["filed"] = filed
            if a.ran:
                f["ran"] = rr._stops_fold(a.ran, 80)
            return f

        def write(R, stops, acts):
            if filed:
                body = [f"# {a.title.strip()}", "", reason, "", f"Filed by the Stops pass for [[{r.slug}]] of "
                                                                f"[[{ctx.slug}]]."]
                fm = (["surfaces:"] + [f"  - {json.dumps(s, ensure_ascii=False)}" for s in surfaces]) if surfaces else []
                write_followup(ctx, chain, title_base, a.title, body, fm)
            note = rr.Note(r.path)
            carry_standing(note, prior)
            if a.broken:
                note.remove("owner")
                note.set("status", "blocked")
            elif filed:
                note.remove("owner")
                note.set("status", "open")
                note.apply(_add_blocked_by, waits)
            else:
                write_wait(chain, r, note, waits)
            note.append_run(BLOCKER, diag, ctx.now)
            for x in acts:
                note.append_line(rr.STOPS_PASS_SECTION, rr._stops_entry(ctx.stamp, act, x["source"], x["key"], x["why"]))
            save(ctx, note)
            if chain.last_n():
                log_line(chain.note, leg_line(ctx, chain.last_n(),
                                              f"set aside [[{r.slug}]] ({status}): {reason_text(reason, 200)}{tail}"))
                save(ctx, chain.note)

        if ctx.dry:
            return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": act, "status": status,
                    "waitsOn": waits, "filed": filed, "dryRun": True}
        try:
            out = rr._stops_act(ctx.tasks, ctx.now, a.gh_bin, act, keys, reason, extra=extra, write=write)
        except rr._StopsRefused as e:
            raise Refuse(1, f"wait-on: {e}; nothing written")
        return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": act, "status": status,
                "waitsOn": waits, "filed": filed, "noChange": out is None, "dryRun": False}


# ---- wait-on on a parallel rollout (p72-5, ADR 0090 § p72-5) ---------------------------------------------------------

# rr._queue_state's words as a Row's state (leg's words): what wait_withdraw and the shim read
PARALLEL_ROW_STATES = {"merged": "done", "queued": "queued", "running": "running", "set-aside": "set-aside"}


class _ParallelRow:
    """A parallel rollout's linked task as the reused chain functions read a Row (p72-5): `slug` (the note's stem as
    spelt), `path`, `note`, `state` in leg's words (PARALLEL_ROW_STATES over rr._queue_state; integrating, awaiting
    Integration, folded and any other read `other`) and `stage` (a set-aside's setAsideAt: run, gate or integration;
    else None)."""

    def __init__(self, path, note):
        self.slug, self.path, self.note = path.stem, path, note
        state, at = rr._queue_state(note)
        self.state = PARALLEL_ROW_STATES.get(state, "other")
        self.stage = at if state == "set-aside" else None


class _ParallelView:
    """The shim a parallel wait passes where the chain functions take a Chain (p72-5), with exactly what they read:
    `ctx` (free_name reads ctx.tasks), `note` (the rollout's, write_followup's `projects:`), `index` (_scan's:
    check_wait's rr._dep_status, rr._fold_unit and rr._upstream, and free_name's taken names), `last_n()` 0 (so
    wait_withdraw writes no Leg-log line and reads no chain note) and `row(slug)` (a _ParallelRow for a note of _scan's
    `linked`, else None). It has no rows, log, legs, linked, open_leg, counted or contend: a chain read raises
    AttributeError."""

    def __init__(self, ctx, note, linked, index):
        self.ctx, self.note, self.index = ctx, note, index
        self._by = {p.stem.lower(): (p, n) for p, n in linked}

    def last_n(self):
        return 0

    def row(self, slug):
        entry = self._by.get(str(slug).lower())
        return _ParallelRow(*entry) if entry is not None else None


def wait_on_parallel(ctx, a):
    """`wait-on` on a parallel rollout (p72-5, ADR 0090 § p72-5; cmd_wait_on dispatches here under the Lock): the Stops
    pass's rule 2 for a parallel task. --waits-on and --title name what a `blocked` task set aside at its run, with no
    valued `pr:` or `integrating:`, waits on, as a chain's row's (write_wait, write_followup, through _ParallelView),
    and --withdraw is his undo (wait_withdraw). It refuses, nothing written (exit 1): --broken and --not-taken (a
    chain's forms), a task not linked to the rollout, any other state, check_wait's refusals, through _stops_act a stop
    not listed or held, and (its precheck) a wait that would leave the rollout only waiting (reconcile-rollout.py's
    _parallel_kept, with t out of the count): no needs-you item of a PARALLEL_WAIT_KEEPS source on it but t's, of any
    owner, and no other unlanded linked task that is running, integrating, awaiting Integration, or queued with every
    dependency met. A parallel lead never comes back by itself when f lands, so that stop stays his (rule 5); a later
    parallel defer that would leave this wait as all its rollout holds is refused too (_stops_refuse). In one save of
    the task note (Note.save's lock and journal) it writes the chain's task-note forms (`owner:` removed, `status:
    open`, `blocked-by:`), a `## Blocker diagnosis` run `Named by the Stops pass: <w>` with its `Waits on [[f]]` line,
    the `## Stops pass` entry and the Cleared for you pair. It writes no Leg-log line and never the rollout note, and
    keeps the task's tree, branch and retry counters."""
    if a.broken or a.not_taken:
        raise Refuse(1, f"{ctx.slug} is a parallel rollout: --broken and --not-taken are a chain's forms; nothing "
                        "written")
    try:
        note = rr.Note(ctx.rollout)
        linked, index = rr._scan(ctx.rollout, ctx.tasks)
    except (OSError, ValueError) as e:
        raise Refuse(1, f"{ctx.slug} cannot be read ({e}); nothing written")
    view = _ParallelView(ctx, note, linked, index)
    r = view.row(a.task)
    if r is None:
        raise Refuse(1, f"[[{a.task}]] is not a task linked to [[{ctx.slug}]]; nothing written")
    if a.withdraw:
        return wait_withdraw(ctx, view, r, a)
    st = rr._status(r.note)
    if st != "blocked" or r.stage != "run" or rr._valued(r.note.get("pr")) or rr._valued(r.note.get("integrating")):
        why = "its PR stands" if rr._valued(r.note.get("pr")) else \
            "it is at Integration" if r.stage == "integration" or rr._valued(r.note.get("integrating")) else \
            f"it is {st or 'open'}"
        raise Refuse(1, f"[[{r.slug}]]: {why}: a parallel wait takes a `blocked` task set aside at its run, with no "
                        "PR; nothing written")
    filed, title_base, surfaces = None, None, []
    if a.title is not None:
        title_base = f"{project_of(ctx)}-followup-{kebab(a.title)}"
        filed = free_name(view, title_base)
        waits = [filed]
        for raw in a.surface or ():   # before the `began` line: a bad token writes nothing
            try:
                surfaces.append(sc.fmt_token(sc.added_token(raw)))
            except ValueError as e:
                raise Refuse(1, f"--surface {raw}: {e}; nothing written")
    else:
        waits = check_wait(view, r, a.waits_on)
    reason = a.why.strip()
    named = ", ".join(f"[[{f}]]" for f in waits)
    diag = f"{rr.NAMED_BY_PASS} {reason}\n\n{WAITS_ON_LINE}{named}"

    def keys(R):
        return [(s["key"], s["home"]) for s in R.out["stops"]
                if s["source"] == "set-aside" and (s.get("task") or "").lower() == r.slug.lower()]

    def extra(R, stop):
        f = {"waitsOn": list(waits)}
        if filed:
            f["filed"] = filed
        if a.ran:
            f["ran"] = rr._stops_fold(a.ran, 80)
        return f

    def precheck(R, stops):
        if rr._parallel_kept(R.items, ctx.slug.lower(), linked, index, {r.slug.lower()}):
            return
        raise rr._StopsRefused(f"[[{r.slug}]]: a wait would leave [[{ctx.slug}]] only waiting (nothing else of it on "
                               f"needs-you or able to run), and a parallel lead never comes back by itself when "
                               f"{named} lands: mark it his")

    def write(R, stops, acts):
        if filed:
            body = [f"# {a.title.strip()}", "", reason, "", f"Filed by the Stops pass for [[{r.slug}]] of "
                                                            f"[[{ctx.slug}]]."]
            fm = (["surfaces:"] + [f"  - {json.dumps(s, ensure_ascii=False)}" for s in surfaces]) if surfaces else []
            write_followup(ctx, view, title_base, a.title, body, fm)
        tnote = rr.Note(r.path)
        if filed:
            tnote.remove("owner")
            tnote.set("status", "open")
            tnote.apply(_add_blocked_by, waits)
        else:
            write_wait(view, r, tnote, waits)
        tnote.append_run(BLOCKER, diag, ctx.now)
        for x in acts:
            tnote.append_line(rr.STOPS_PASS_SECTION,
                              rr._stops_entry(ctx.stamp, "waits", x["source"], x["key"], x["why"]))
        save(ctx, tnote)

    if ctx.dry:
        return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": "waits", "status": "open",
                "waitsOn": waits, "filed": filed, "dryRun": True}
    try:
        out = rr._stops_act(ctx.tasks, ctx.now, a.gh_bin, "waits", keys, reason, extra=extra, precheck=precheck,
                            write=write)
    except rr._StopsRefused as e:
        raise Refuse(1, f"wait-on: {e}; nothing written")
    return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": "waits", "status": "open",
            "waitsOn": waits, "filed": filed, "noChange": out is None, "dryRun": False}


class _NoteMoved(Exception):
    """A journaled guard's refusal (_withdraw_blocked): the note moved since it was read, so its save writes nothing."""


def _withdraw_blocked(note, slug):
    """wait_withdraw's `status: blocked`, journaled with its guard (p72-5): _NoteMoved unless the note reads status open
    (or none), both as it is read and as Note.save reads it again under the note's lock, so a lead that claimed the task
    in between (the work it waited on landed) keeps its `in_progress`. On a parallel note nothing else stops that claim:
    no Leg lock is held there, as a chain's open Leg is (cmd_wait_on refuses one)."""
    st = rr._status(note)
    if st not in ("", "open"):
        raise _NoteMoved(f"[[{slug}]] reads status {st} now, no longer the queued wait it was read as (a lead claimed "
                         "it once what it waited on landed)")
    note.set("status", "blocked")


def wait_withdraw(ctx, chain, r, a):
    """wait-on --withdraw (the undo table's `waits`): his undo of a wait the Stops pass named. The repeat path first,
    then: the row queued, no Leg open (the caller's check) and its latest `## Blocker diagnosis` run opening
    NAMED_BY_PASS. It removes the `blocked-by:` entries that run's `Waits on` line names, sets `status: blocked`
    (through _withdraw_blocked, refused when the task moved since it was read), appends a run `Wait withdrawn on his
    word: <words>` and the Leg-log line, and writes the `overturned` entry and the `his` entry for the set-aside it puts
    back, one stamp, in one save. A filed follow-up stays in the backlog."""
    words = a.why.strip()
    try:
        lines = rr._stops_ledger()
    except rr._StopsRefused as e:
        raise Refuse(1, f"wait-on --withdraw: {e}; nothing written")
    waits_line = next((d for d in reversed(lines) if d.get("act") == "waits"
                       and str(d.get("home") or "").casefold() == r.slug.casefold()), None)
    if waits_line is not None:
        try:
            if rr._stops_repeat(ctx.tasks, ctx.now, waits_line["key"], waits_line["home"], "waits"):
                return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": "overturned",
                        "noChange": True, "dryRun": ctx.dry}
        except rr._StopsRefused as e:
            raise Refuse(1, f"wait-on --withdraw: {e}; nothing written")
    named = wait_named(r.note) if r.note is not None else None
    if waits_line is None or r.state != "queued" or named is None:
        raise Refuse(1, f"[[{r.slug}]] holds no wait the Stops pass named (queued, its latest run opening "
                        f"`{rr.NAMED_BY_PASS}`): nothing to withdraw; nothing written")
    key, home, source = waits_line["key"], waits_line["home"], waits_line["source"]
    note = rr.Note(r.path)
    try:
        note.apply(_withdraw_blocked, r.slug)   # first, so its replay under the save's lock refuses before any other
    except _NoteMoved as e:
        raise Refuse(1, f"wait-on --withdraw: {e}; nothing written")
    note.apply(_drop_blocked_by, named)
    note.append_run(BLOCKER, f"{rr.WAIT_WITHDRAWN} {words}", ctx.now)
    try:
        marked = rr._stops_marked_key(ctx.tasks, "set-aside", r.path, note)
        f = rr._stops_overturn_fields(source, key, home, words, "waits", marked, waits_line)
        if ctx.dry:
            return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": "overturned", "dryRun": True}

        def write():
            rr._stops_overturn_entries(note, ctx.stamp, source, key, words, "waits", marked, waits_line)
            save(ctx, note)
            if chain.last_n():
                log_line(chain.note, leg_line(ctx, chain.last_n(), f"set aside [[{r.slug}]] (blocked): "
                                                                   f"{reason_text(rr.WAIT_WITHDRAWN + ' ' + words, 200)}"))
                save(ctx, chain.note)

        rr._stops_pair([f], ctx.now, ctx.tasks, write)
    except rr._StopsRefused as e:
        raise Refuse(1, f"wait-on --withdraw: {e}; nothing written")
    except _NoteMoved as e:   # its save's replay, after the `began`: left open, as a writer that never ran leaves one
        raise Refuse(1, f"wait-on --withdraw: {e}; its note is unwritten, and its `began` line is left open, as a "
                        "writer that never ran leaves one (stops' unrecorded[] reads it standing)")
    return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": "overturned", "status": "blocked",
            "dropped": named, "noChange": False, "dryRun": False}


TAKEN_BACK = "Taken back by the Stops pass:"   # a --not-taken run's second line (its first repeats the reason)
HANDED_UNDONE = "Hand-back undone on his word:"  # a --not-taken --overturn run's second line


def wait_not_taken(ctx, chain, r, a):
    """wait-on --not-taken (p72-1, ADR 0090 § p72-1): a row the Stops pass handed back after a sign-in stop and no Leg
    claimed (state B: unfinished-rollout.py's handed_key) is set aside again as it stood. The caller holds the Leg lock
    and has refused an open Leg. It sets `status: blocked`, removes `handed_back:`, appends a `## Blocker diagnosis` run
    whose first line repeats the reason line verbatim (so its key is the same) and runs the carry stamp (carry_standing,
    `prior` read before any write: an existing `leg_standing:` kept, an absent one stamped from _aside_rule's reading,
    `[]` for a never-begun row), then one `set aside` line under the highest Leg. Without --overturn it is the pass's
    act `taken-back`, recorded through reconcile-rollout.py's _stops_act (refused while the row's entry reads held);
    with --overturn it is his undo of the hand-back (the undo table's `handed-back`, never the pass's): the repeat path
    first, then the `overturned` pair through _stops_overturn_entries, `undoes: handed-back` and the key marked his
    (its proposal OVERTURN_OPEN + `handed-back of <date>: <his words>`), one stamp, one save."""
    try:
        U = rr._stops_module()
        key = U.handed_key(rr._stops_self(), r.note) if r.note is not None else None
    except Exception as e:  # noqa: BLE001 — a reading that will not load refuses the act
        raise Refuse(1, f"wait-on --not-taken: the stops reading will not load ({type(e).__name__}: {e}); nothing "
                        "written")
    words = a.why.strip()
    if a.overturn:
        try:
            lines = rr._stops_ledger()
        except rr._StopsRefused as e:
            raise Refuse(1, f"wait-on --not-taken --overturn: {e}; nothing written")
        handed = next((d for d in reversed(lines) if d.get("act") == "handed-back"
                       and str(d.get("home") or "").casefold() == r.slug.casefold()), None)
        if handed is not None:
            try:
                if rr._stops_repeat(ctx.tasks, ctx.now, handed["key"], handed["home"], "handed-back"):
                    return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": "overturned",
                            "noChange": True, "dryRun": ctx.dry}
            except rr._StopsRefused as e:
                raise Refuse(1, f"wait-on --not-taken --overturn: {e}; nothing written")
        if handed is None or key is None or key != handed["key"]:
            raise Refuse(1, f"[[{r.slug}]] holds no hand-back of the Stops pass that no Leg has claimed: nothing to "
                            "undo; nothing written")
    elif key is None:
        raise Refuse(1, f"[[{r.slug}]] is no row the Stops pass handed back and no Leg claimed (status "
                        f"{rr._status(r.note) if r.note is not None else 'none'}): nothing to take back; nothing written")
    prior = _aside_rule(chain, r)   # before any write
    reason = U.set_aside_reason(rr._stops_self(), r.note)
    tail = f"{HANDED_UNDONE if a.overturn else TAKEN_BACK} {words}"

    def put_back(note):
        note.set("status", "blocked")
        note.remove(rr.HANDED_BACK_KEY)
        carry_standing(note, prior)
        note.append_run(BLOCKER, f"{reason}\n\n{tail}", ctx.now)

    def log_it():
        if chain.last_n():
            log_line(chain.note, leg_line(ctx, chain.last_n(), f"set aside [[{r.slug}]] (blocked): "
                                                               f"{reason_text(reason, 200)}"))
            save(ctx, chain.note)

    if ctx.dry:
        return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug,
                "act": "overturned" if a.overturn else "taken-back", "dryRun": True}
    if a.overturn:
        try:
            f = rr._stops_overturn_fields(handed["source"], key, r.slug, words, "handed-back", key, handed)

            def write():
                note = rr.Note(r.path)
                put_back(note)
                rr._stops_overturn_entries(note, ctx.stamp, handed["source"], key, words, "handed-back", key, handed)
                save(ctx, note)
                log_it()

            rr._stops_pair([f], ctx.now, ctx.tasks, write)
        except rr._StopsRefused as e:
            raise Refuse(1, f"wait-on --not-taken --overturn: {e}; nothing written")
        return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": "overturned", "status": "blocked",
                "noChange": False, "dryRun": False}

    def extra(R, stop):
        return {"ran": rr._stops_fold(a.ran, 80)} if a.ran else {}

    def write(R, stops, acts):
        note = rr.Note(r.path)
        put_back(note)
        for x in acts:
            note.append_line(rr.STOPS_PASS_SECTION, rr._stops_entry(ctx.stamp, "taken-back", x["source"], x["key"],
                                                                    x["why"]))
        save(ctx, note)
        log_it()

    try:
        out = rr._stops_act(ctx.tasks, ctx.now, a.gh_bin, "taken-back", [(key, r.slug)], words, extra=extra,
                            write=write)
    except rr._StopsRefused as e:
        raise Refuse(1, f"wait-on --not-taken: {e}; nothing written")
    return {"verb": "wait-on", "rollout": ctx.slug, "task": r.slug, "act": "taken-back", "status": "blocked",
            "noChange": out is None, "dryRun": False}


# ---- land (ADR 0067 d3, d4) -------------------------------------------------------------------------------------------

LAND_MERGE = "🔀 land: merge "   # the land merge's subject: `🔀 land: merge chain/<rollout> into <d>` (check_cause reads it)
LAND_TRIES = 3
ROW_IN_PROGRESS = "a row is in progress: a land never merges mid-task"
VERIFIED_RE = re.compile(r"^land verified: (.+) at ([0-9a-f]{40})$")
REVIEWED_RE = re.compile(r"^land reviewed: (.+) at ([0-9a-f]{40}) head [0-9a-f]{40} \(.*\)$")
REVIEW_OPEN_RE = re.compile(r"^land review open: (.+) at ([0-9a-f]{40}): (.*)$")
REVIEW_OWED_RE = re.compile(r"^land review owed: (.+) at ([0-9a-f]{40})$")   # p80-2: a Leg opened in that copy runs it
# review_base's commit: a fixed author and date, so one tip always gives one sha.
BASE_BY = "leg.py <leg.py@localhost> 0 +0000"


class RepoLock:
    """A primary checkout's land lock (ADR 0067 d3): an exclusive fcntl.flock on `<git common dir>/thread/chain-land.lock`,
    taken after the rollout's lock, one at a time, each released (its descriptor closed) before the next and never
    nested, so two chains in one repo land in turn and no lock cycle forms. `held` is False past lock_timeout() (that
    copy then stands, exit 0, never 5) or when the common dir cannot be read. --dry-run takes none."""

    def __init__(self, ctx, P):
        common = _common(P)
        self.path = os.path.join(common, "thread", "chain-land.lock") if common else None
        self.skip, self.fd, self.held, self.timeout = ctx.dry, None, False, lock_timeout()

    def __enter__(self):
        if self.skip:
            self.held = True
            return self
        if self.path is None:
            return self
        try:
            os.makedirs(os.path.dirname(self.path), exist_ok=True)
            self.fd = os.open(self.path, os.O_RDWR | os.O_CREAT, 0o644)
        except OSError:
            self.fd = None
            return self
        deadline = time.monotonic() + self.timeout
        while True:
            try:
                fcntl.flock(self.fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                self.held = True
                return self
            except OSError:
                if time.monotonic() >= deadline:
                    os.close(self.fd)
                    self.fd = None
                    return self
                time.sleep(0.05)

    def __exit__(self, *exc):
        if self.fd is not None:
            os.close(self.fd)   # the release, as Lock's
            self.fd = None
        return False


def land_leg(ctx, chain):
    """The Leg a land runs as: the open Leg, when it is this session's (my_leg's rule); with no Leg open, the last one,
    when its session is this one or either is `unknown` (handed's rule), so close § Under a Leg runs it after
    `leg.py close`. Refuse(1) otherwise."""
    leg = chain.open_leg()
    if leg is None and chain.legs:
        leg = chain.legs[chain.last_n()]
    if leg is not None and (ctx.session == "unknown" or leg["session"] in (None, "unknown", ctx.session)):
        return leg
    raise Refuse(1, "no Leg of this session: run leg.py begin first")


def claim_token(P, path):
    """A committed path's actual claim (ADR 0067 d4): `repo:<P>//<path>`, P the primary checkout, so the token reads the
    same from any copy; a path read_list could not read back from a quoted list (a `"`, or a ` #` comment mark) claims
    the whole checkout, `repo:<P>`."""
    if '"' in path or re.search(r"\s#", path):
        return sc.parse_token(f"repo:{P}")
    try:
        return sc.parse_token(f"repo:{P}//{path}")
    except ValueError:
        return sc.parse_token(f"repo:{P}")


def heads_on(note, C):
    """A task's `leg_head` shas whose top is the Chain copy C (case-folded realpaths)."""
    k = _fold(C)
    return [sha for top, sha in rr._leg_tops(note, "leg_head") if _fold(top) == k]


def off_default(chain, P, C, d):
    """unl: the done counted rows with a `leg_head` entry on C that refs/heads/<d> in P does not reach (git is the truth,
    so a hand merge counts as landed)."""
    out = []
    for r in chain.counted():
        if r.state == "done" and r.note is not None and \
                any(not is_ancestor(P, s, f"refs/heads/{d}") for s in heads_on(r.note, C)):
            out.append(r)
    return out


def row_claims(r, pairs):
    """A done row's actual claims: its `leg_claims:` tokens, else (a row done before done stamped them) change's paths
    as `repo:<primary>//<path>`; bookkeeping is never a claim (ADR 0067 d5)."""
    raw = sc.read_list(r.note, "leg_claims")
    toks = []
    if raw is not None:
        for x in raw:
            try:
                toks.append(sc.parse_token(x))
            except ValueError:
                continue
    else:
        for t in change_of(r.note, r.slug):
            hit = _pair(pairs, t["top"], side=1)
            toks += [claim_token(hit[0] if hit else t["top"], p) for p in t["paths"]]
    out = []
    for t in toks:
        if not sc.bookkeeping(t) and t not in out:
            out.append(t)
    return out


def other_serial(ctx):
    """[(path, note)]: every other root-level note in the tasks dir that is `shape: serial`, neither done nor dropped,
    with no `superseded_by:`: the chains land's claim check and in-place peer check read. An unreadable note is
    skipped (no Note), and a frontmatter that never says `serial` is never parsed."""
    out = []
    for path in sorted(ctx.tasks.glob("*.md")):
        if path.stem.lower() == ctx.slug.lower():
            continue
        try:
            text = path.read_text()
        except (OSError, UnicodeDecodeError):
            continue
        m = re.match(r"^---\n(.*?\n)---\n", text, re.S)
        if not m or not re.search(r"^shape:.*serial", m.group(1), re.M | re.I):
            continue
        try:
            note = rr.Note(path, text)
        except ValueError:
            continue
        if rr._shape(note) != "serial" or rr._status(note) in ("done", "dropped") or \
                rr._valued(note.get("superseded_by")):
            continue
        out.append((path, note))
    return out


def peer_chain(ctx, path):
    """Another serial note read as a Chain (unfinished-rollout.py's chain_hold pattern)."""
    return Chain(SimpleNamespace(rollout=path, tasks=ctx.tasks, vault=ctx.vault, slug=path.stem, archived=False))


def claim_stand(ctx, chain, P, d, ours, notes, warns):
    """Step 5, ADR 0067 d4's actual claims: ours (this copy's unlanded rows' claims) against every other live chain with
    a Chain copy of P whose done rows are unlanded (unlanded_done, and git confirms: its `leg_head` on its copy is not on
    refs/heads/<d>), their `leg_claims:`. The why of a stand for the first overlap with a chain that sorts before this
    one (order_key, rank-led: chain_key reads both sides' estate rank and `captured:`), else None: a later chain never
    blocks, and an unreadable note is a WARN (git's merge and the re-run Verify lines stay the backstop)."""
    if not ours:
        return None
    me, best = chain_key(chain), None
    for path, note in notes:
        try:
            pairs = sc.read_chain_copies(note)
        except ValueError:
            continue
        hit = next(((c, p) for c, p in pairs or [] if _fold(c) == _fold(P)), None)
        if hit is None:
            continue
        try:
            X = peer_chain(ctx, path)
        except Exception as e:  # noqa: BLE001 — chain_hold's catch: an unreadable chain is skipped, with a WARN
            why = e.msg if isinstance(e, Refuse) else f"{type(e).__name__}: {e}"
            warns.append(f"WARN: [[{path.stem}]] could not be read ({reason_text(why, 120)}): its unlanded files are not "
                         f"checked against this land in {P}; git's merge is the backstop")
            continue
        key = chain_key(X)
        if not key < me:
            continue
        theirs = []
        for r in X.counted():
            if not unlanded_done(X, r):
                continue
            shas = heads_on(r.note, hit[1])
            if not shas or all(is_ancestor(P, s, f"refs/heads/{d}") for s in shas):
                continue
            for x in sc.read_list(r.note, "leg_claims") or []:
                try:
                    tok = sc.parse_token(x)
                except ValueError:
                    continue
                if not sc.bookkeeping(tok) and tok not in theirs:
                    theirs.append(tok)
        m = sc.overlap_pairs(ours, theirs)
        if m and (best is None or key < best[0]):
            best = (key, path.stem, m[0][1])
    if best is None:
        return None
    return f"[[{best[1]}]] holds {sc.fmt_token(best[2])} unlanded and {first_by(best[0], me)}"


def peer_works(X):
    """What a live in-place chain works (begin's surface re-check reads the same sets): its open Leg's write set and
    launch folders, plus each running row's cell tokens (else the note's claim), folder and a `repo:<top>` per
    `leg_base` top. (tokens, folders)."""
    toks, folders = [], []
    ol = X.open_leg()
    if ol is not None:
        toks += write_set(X, ol["n"])
        folders += [ol["folder"]] + [r.folder for r in write_rows(X, ol["n"])]
    for r in X.counted():
        if r.state != "running":
            continue
        toks += [sc.fmt_token(t) for t in (_cell_tokens(r) or _note_claim(X) or [("any", "")])]
        folders.append(r.folder)
        toks += [f"repo:{top}" for top, _sha in leg_base(r.note)] if r.note is not None else []
    return toks, [f for f in folders if f]


def _is_any(tok):
    try:
        return sc.parse_token(tok)[0] == "any" if isinstance(tok, str) else tok[0] == "any"
    except ValueError:
        return False


def surfaces_may_work(note, P):
    """Whether an unreadable chain's frontmatter `surfaces:` names P, or reads as any (empty, unparseable or `any`)."""
    raw = sc.read_surfaces(note)
    if not raw:
        return True
    try:
        toks = [sc.parse_token(x) for x in raw]
    except ValueError:
        return True
    return any(t[0] == "any" or sc.overlaps(t, ("repo", P)) for t in toks)


def peer_stand(ctx, P, d, notes, warns):
    """Step 7a, the in-place peer check, run right before the fast-forward in P: (why, waits, peer slug) for the first
    live serial chain that works P in place (no `chain_copies:`, or a malformed one, read as in place as
    unfinished-rollout.py's copied_of reads it), else None. Live: a Leg open, or a counted row in progress. A chain that
    cannot be read stands the copy only when its `surfaces:` names P or reads as any (fix its note), else a WARN."""
    vault = os.path.realpath(os.path.expanduser(str(ctx.vault)))
    for path, note in notes:
        try:
            if sc.read_chain_copies(note) is not None:
                continue   # a copy chain is no peer: it meets this one file to file, in claim_stand
        except ValueError:
            pass
        try:
            X = peer_chain(ctx, path)
            ol = X.open_leg()
            run = next((r for r in X.counted() if r.state == "running"), None)
            if ol is None and run is None:
                continue
            toks, folders = peer_works(X)
        except Exception as e:  # noqa: BLE001 — chain_hold's catch
            why = reason_text(e.msg if isinstance(e, Refuse) else f"{type(e).__name__}: {e}", 120)
            if surfaces_may_work(note, P):
                return (f"[[{path.stem}]] could not be read ({why}) and may work {P} in place: fix its note", False,
                        path.stem)
            warns.append(f"WARN: [[{path.stem}]] could not be read ({why}); its surfaces: name no {P}, so this land "
                         "goes on")
            continue
        works = any(_fold(c) == _fold(P) for c in sc.checkouts_of(toks, folders, toplevel, vault)) or \
            any(_is_any(t) for t in toks)
        if works:
            label = f"Leg {ol['n']} open" if ol is not None else f"[[{run.slug}]] in progress"
            return (f"[[{path.stem}]] works {P} in place ({label}): a land never moves a checked-out {d} under another "
                    "chain's live work", True, path.stem)
    return None


def _git_files(stderr):
    """The tab-indented paths of git's `would be overwritten` refusal."""
    return [ln.strip() for ln in (stderr or "").split("\n") if ln.startswith("\t") and ln.strip()]


def on_d(P, tip, dm):
    """Whether tip is already a land merge onto dm: a merge whose first parent is dm, so a fast-forward of d to it keeps
    d's first-parent line off the chain (p36-18)."""
    shas = (git_out(P, "rev-list", "--parents", "-n", "1", tip) or "").split()
    return len(shas) >= 3 and shas[1] == dm


def land_merge(P, dm, tip, d, br):
    """The land merge (p36-18): a `--no-ff` merge of the chain tip onto dm with dm as its first parent, made in a scratch
    tree (`git merge-tree --write-tree`, no worktree and no index touched) and written by `commit-tree` (no hooks), so
    d's first-parent line never passes through a chain commit (no foxtrot merge: Integration's `--first-parent` reads
    and attention.py's landing read d by it) and every `leg_head` stays an ancestor, through the second parent. (sha,
    None), or (None, stand): `conflict in <paths>` on a conflict, else git's words."""
    r = git(P, "merge-tree", "--write-tree", "--no-messages", "--name-only", dm, tip)
    lines = [ln.strip() for ln in (r.stdout or "").split("\n") if ln.strip()]
    if r.returncode == 1 and len(lines) > 1:
        paths = list(dict.fromkeys(lines[1:]))
        return None, (f"conflict in {', '.join(paths)}", False)
    if r.returncode != 0 or not lines:
        line = next((ln.strip() for ln in (r.stderr or r.stdout or "").split("\n") if ln.strip()),
                    f"exit {r.returncode}")
        return None, (f"git merge-tree failed in {P}: {reason_text(line, 200)}", False)
    c = git(P, "commit-tree", lines[0], "-p", dm, "-p", tip, "-m", f"{LAND_MERGE}{br} into {d}")
    sha = c.stdout.strip() if c.returncode == 0 else ""
    if not sha:
        line = next((ln.strip() for ln in (c.stderr or "").split("\n") if ln.strip()), f"exit {c.returncode}")
        return None, (f"git commit-tree failed in {P}: {reason_text(line, 200)}", False)
    return sha, None


def bring_in(ctx, P, C, d, br):
    """Step 4: d brought into C, never by rebase, so every `leg_head` stays an ancestor: `merge --ff-only` when the tip is
    d or behind it, nothing when it is already a land merge onto d (on_d), else a land merge (land_merge: the chain
    merged onto d, d its first parent, made in a scratch tree) that C then fast-forwards to. Hooks off, never an
    autostash. (tip, dm, how, stand): dm the d sha the tip now holds, how none|ff|merge, stand (why, waits) or None.
    --dry-run merges nothing and gives the tip it would start from."""
    tip = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{br}^{{commit}}")
    dm = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{d}^{{commit}}")
    if not tip or not dm:
        return None, dm, None, (f"cannot read refs/heads/{br} or refs/heads/{d} in {P}", False)
    if tip == dm or on_d(P, tip, dm):
        return tip, dm, "none", None
    how = "ff" if is_ancestor(P, tip, dm) else "merge"
    if ctx.dry:
        return tip, dm, how, None
    to = f"refs/heads/{d}"
    if how == "merge":
        to, s = land_merge(P, dm, tip, d, br)
        if s is not None:
            return None, dm, how, s
    r = git(C, "-c", "core.hooksPath=/dev/null", "merge", "--ff-only", "--no-autostash", "-q", to)
    if r.returncode != 0:
        lines = [ln.strip() for ln in (r.stderr or r.stdout).split("\n") if ln.strip()]
        files = _git_files(r.stderr)
        line = (lines[0] if lines else f"exit {r.returncode}") + (f" {', '.join(files)}" if files else "")
        return None, dm, how, (f"git merge refused in {C}: {reason_text(line, 200)}", False)
    return git_out(C, "rev-parse", "--verify", "HEAD^{commit}"), dm, how, None


def overlap_paths(P, ref):
    """live-checkout.sh's overlap mode in P against the full ref <ref> (the paths a fast-forward to it would overwrite):
    ("overlap", paths), ("clear", None), or ("broken", why) on a non-zero exit, a run past 60 s, an OSError or any
    other output."""
    try:
        r = subprocess.run(["bash", str(LIVE_CHECKOUT_SH), "overlap", str(P), ref], env=_env(), capture_output=True,
                           text=True, stdin=subprocess.DEVNULL, timeout=60)
    except subprocess.TimeoutExpired:
        return "broken", "ran past 60 s"
    except OSError as e:
        return "broken", f"failed: {e}"
    if r.returncode != 0:
        return "broken", f"exit {r.returncode}"
    out = r.stdout.rstrip("\n")
    if out == "clear":
        return "clear", None
    if out.startswith("overlap ") and "\n" not in out and out[len("overlap "):].strip():
        return "overlap", out[len("overlap "):]
    return "broken", f'unrecognised output "{reason_text(out, 80)}"'


def ff_primary(ctx, P, d, br, tip, dm, notes, warns):
    """Step 7: d moved to the tip, by where d is checked out: nowhere, a compare-and-swap `update-ref`; in another
    worktree, a stand; in P, after the in-place peer check and a re-read of P's HEAD (P off d stands), d and the branch
    read again, and a merge only when d is still dm and strictly behind the branch, its overlap clear:
      1. d unreadable: moved;
      2. d already the branch: no merge (a no-op ff-only rewrites ORIG_HEAD), landed when it is the tip, else moved;
      3. d moved since step 4 (d != dm): moved, before any overlap is read, so the re-run from step 4 can ask for a
         re-verify against the new d (a d that moved but is still behind the branch re-runs too, never fast-forwards
         at once);
      4. the branch unreadable, or not holding d: a stand naming it (`cannot read refs/heads/<br> in <P>`,
         `refs/heads/<br> does not hold <d> in <P>: no fast-forward`), no merge;
      5. live-checkout.sh's overlap mode against refs/heads/<br>: a dirty or untracked path the ff would overwrite
         stands, `the primary's uncommitted edit on <paths>`, with no merge run, so ORIG_HEAD is untouched (never a
         stash); a mode that cannot run is a WARN and the merge goes on, git's own refusal its only guard;
      6. `merge --ff-only --no-autostash`, hooks off: landed only when d is then the tip. A refusal the overlap cannot
         see (an index.lock, a case-only collision) still stands with git's words, and rewrites ORIG_HEAD.
    The target is the local refs/heads/<br>, not origin, so lc_ff (which merges refs/remotes/origin/<d>) is not used.
    (result, stand): result landed|moved (d moved, or the ff moved d short of the tip: re-run from step 4)|stood|plan,
    stand (why, waits, peer slug or None), or for --dry-run the path it would take."""
    where = next((wt for wt, b in _worktree_branches(P) if b == f"refs/heads/{d}"), None)
    if where is None:
        if ctx.dry:
            return "plan", "update-ref (no worktree has it checked out)"
        r = git(P, "update-ref", "-m", f"land: {br}", f"refs/heads/{d}", tip, dm)
        return ("landed", None) if r.returncode == 0 else ("moved", None)
    if _fold(where) != _fold(P):
        return "stood", (f"{d} is checked out in {where}", False, None)
    peer = peer_stand(ctx, P, d, notes, warns)
    if peer is not None:
        return "stood", peer
    if ctx.dry:
        return "plan", f"merge --ff-only in {P}"
    # The peer check read every serial note: re-read P's branch, so the merge moves d and no branch P switched to.
    head = git_out(P, "symbolic-ref", "-q", "HEAD")
    if head != f"refs/heads/{d}":
        return "stood", (f"{P} left {d} during the land (its HEAD is now {head or 'detached'})", True, None)
    # No merge unless d is strictly behind the branch: git writes ORIG_HEAD on a no-op or refused ff-only.
    cur = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{d}^{{commit}}")
    if not cur:
        return "moved", None
    want = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{br}^{{commit}}")
    if want and cur == want:
        return ("landed", None) if cur == tip else ("moved", None)
    if cur != dm:
        return "moved", None
    if not want:
        return "stood", (f"cannot read refs/heads/{br} in {P}", False, None)
    if not is_ancestor(P, cur, want):
        return "stood", (f"refs/heads/{br} does not hold {d} in {P}: no fast-forward", False, None)
    kind, said = overlap_paths(P, f"refs/heads/{br}")
    if kind == "overlap":
        return "stood", (f"the primary's uncommitted edit on {said}", False, None)
    if kind == "broken":
        warns.append(f"WARN: {P}: live-checkout.sh overlap {said}: the fast-forward ran with git's own refusal as its "
                     "only guard")
    r = git(P, "-c", "core.hooksPath=/dev/null", "-c", "merge.autoStash=false", "merge", "--ff-only", "--no-autostash",
            "-q", f"refs/heads/{br}")
    now = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{d}^{{commit}}")
    if r.returncode == 0:
        return ("landed", None) if now == tip else ("moved", None)   # moved: P switched after the re-read
    if now != dm:
        return "moved", None
    files = _git_files(r.stderr)
    if files:
        return "stood", (f"the primary's uncommitted edit on {', '.join(files)}", False, None)
    line = next((ln.strip() for ln in (r.stderr or r.stdout).split("\n") if ln.strip()), f"exit {r.returncode}")
    return "stood", (f"git merge --ff-only refused in {P}: {reason_text(line, 200)}", False, None)


def verified_tips(chain, P):
    """The verified tips V the Leg log records for P (`land verified: <P> at <V>`, any Leg)."""
    out = []
    for e in chain.log:
        m = VERIFIED_RE.match(e["rest"]) if e["kind"] == "land verified" else None
        if m and _fold(m.group(1)) == _fold(P) and m.group(2) not in out:
            out.append(m.group(2))
    return out


def needs_verify(P, C, r, dm, tip, tips):
    """Step 6: whether an unl row's Verify line runs again: unless dm is already in its `leg_head` (it passed on top of
    that d), or a verified tip V holds its head and dm and the tip holds V."""
    for h in heads_on(r.note, C):
        if is_ancestor(P, dm, h):
            continue
        if any(is_ancestor(P, h, V) and is_ancestor(P, dm, V) and is_ancestor(P, V, tip) for V in tips):
            continue
        return True
    return False


# ---- the review of a hand-resolved merge (p36-19) ----

class Unread(Exception):
    """A merge whose resolution git cannot re-run (an octopus, a merge-tree that fails): its sha and why."""

    def __init__(self, merge, why):
        super().__init__(why)
        self.merge, self.why = merge, why


def _read(merge, top, *args, ok=(0,), **kw):
    """A git read (or an object write) about `merge` in top: its stdout, else Unread with git's first line."""
    r = git(top, *args, **kw)
    if r.returncode not in ok:
        line = next((ln.strip() for ln in (r.stderr or r.stdout or "").split("\n") if ln.strip()), f"exit {r.returncode}")
        raise Unread(merge, f"git {args[0]}: {reason_text(line, 200)}")
    return r.stdout


def tree_diff(merge, top, a, b):
    """{path: (mode, oid) in b, or None when b lacks it} for every path the trees of a and b differ on (no renames)."""
    f = _read(merge, top, "diff-tree", "-r", "-z", "--raw", "--no-renames", "--no-abbrev", a, b).split("\0")
    out = {}
    for meta, path in zip(f[0::2], f[1::2]):
        _was, mode, _oid, oid, _st = meta.split()
        out[path] = (mode, oid) if mode.strip("0") else None
    return out


def hand_merges(top, dm, tip):
    """[{merge, parents, paths, auto}], oldest first: each merge in dm..tip whose tree is not the one git makes by
    itself from its two parents. `auto` is that automatic merge's tree (`git merge-tree`, conflict markers included,
    with --allow-unrelated-histories so a merge made that way re-runs as it was made), and `paths` the union of the
    paths it conflicts on (so a binary kept as ours, or a modify/delete left in the tree, counts: `--remerge-diff` shows
    neither) and the paths the merge's tree differs on (an evil edit), bookkeeping (sc.ledger_rel) left out; a merge
    with none left is clean and is not listed. It never asks which parent is on <d>: a side branch's merge counts as a
    land's does. Run in the Chain copy, so its merge attributes apply (in the primary once the copy is gone). Raises
    Unread for a merge it cannot re-run."""
    out = []
    for sha in _read(tip, top, "rev-list", "--merges", "--topo-order", "--reverse", f"{dm}..{tip}").split():
        parents = _read(sha, top, "rev-list", "--parents", "-n", "1", sha).split()[1:]
        if len(parents) != 2:
            raise Unread(sha, f"it has {len(parents)} parents")
        auto, *hit = _read(sha, top, "merge-tree", "--write-tree", "--allow-unrelated-histories", "--no-messages",
                           "--name-only", "-z", *parents, ok=(0, 1)).split("\0")
        paths = {x for x in [*hit, *tree_diff(sha, top, auto, sha)] if x and not sc.ledger_rel(x)}
        if paths:
            out.append({"merge": sha, "parents": parents, "paths": sorted(paths), "auto": auto})
    return out


def review_base(top, m, tip):
    """(base sha, shown paths) for a hand_merges entry: what its review reads, `git diff <base> <tip>`. The base is a
    commit with no parent whose tree is the tip's, each of m's paths put back to the first of the automatic merge,
    parent 1 and parent 2 that differs from the tip there, so the diff names every resolved path and nothing else. A
    path where none differs holds no trace of the resolution any more; with none shown the base is None and nothing is
    due. The same tip gives the same sha. It has no merge-base with anything, so a reader compares the two trees: never
    three dots, never a commit list. Written through a temp index: no ref, index or file of the checkout moves."""
    diffs = [tree_diff(m["merge"], top, tip, src) for src in (m["auto"], *m["parents"])]
    back = {}
    for path in m["paths"]:
        src = next((d for d in diffs if path in d), None)
        if src is not None:
            back[path] = src[path]
    if not back:
        return None, []
    info = "".join(f"{e[0]} {e[1]}\t{path}\0" if e else f"0 {'0' * 40}\t{path}\0" for path, e in back.items())
    with tempfile.TemporaryDirectory(prefix="leg-base-") as tmp:
        env = {"GIT_INDEX_FILE": os.path.join(tmp, "index")}
        _read(m["merge"], top, "read-tree", tip, env=env)
        _read(m["merge"], top, "update-index", "-z", "--index-info", env=env, input=info)
        tree = _read(m["merge"], top, "write-tree", env=env).strip()
    body = f"tree {tree}\nauthor {BASE_BY}\ncommitter {BASE_BY}\n\nleg.py land: review base of merge {m['merge']}\n"
    base = _read(m["merge"], top, "hash-object", "-t", "commit", "-w", "--stdin", input=body).strip()
    return base, sorted(tree_diff(m["merge"], top, tip, base))


def _disposition(path):
    """(found, bullets): whether a review doc has a `## Disposition` heading outside a fence, and that section's
    bullets, read as fresh-review's review-round.py reads it: fenced lines and indented sub-bullets skipped, a wrapped
    bullet joined."""
    fence, on, found, bullets, cur = None, False, False, [], None
    for ln in Path(path).read_text().split("\n"):
        m = re.match(r" {0,3}(`{3,}|~{3,})", ln)
        if m and (fence is None or ln.strip().startswith(fence)):
            fence = m.group(1) if fence is None else None
            cur = None
        elif fence is None and ln.startswith("## "):
            if on:
                break
            on = ln.startswith("## Disposition")
            found = found or on
        elif fence is None and on and ln.startswith("- "):
            cur = [ln[2:]]
            bullets.append(cur)
        elif fence is None and cur is not None and re.match(r"[ \t]+\S", ln) and not re.match(r"[ \t]+([-*+]|\d+[.)])\s", ln):
            cur.append(ln.strip())
        else:
            cur = None
    return found, bullets


def has_disposition(path):
    """Whether a review doc has a `## Disposition` heading outside a fence."""
    return _disposition(path)[0]


def disposition_ids(path):
    """{label: [finding numbers]} of a review doc's `## Disposition` (_disposition's bullets), in the order each label
    first appears: the label lower-cased, its `*`/`_` dropped and its spaces folded (`blocking, open`, `filed`), text
    in parentheses never counted, a label listed twice holding both bullets' numbers."""
    out = {}
    for b in _disposition(path)[1]:
        text, was = " ".join(b), None
        while text != was:   # nested spans, innermost first
            was, text = text, re.sub(r"\([^()]*\)", " ", text)
        label, _sep, rest = text.partition(":")
        out.setdefault(" ".join(re.sub(r"[*_]", "", label).split()).lower(), []).extend(
            re.findall(r"(?<![\w/.-])#[A-Z]?\d+(?!\w)", rest))
    return out


def open_blockers(path):
    """The finding numbers a review doc's `## Disposition` lists under `Blocking, open:` (disposition_ids)."""
    return disposition_ids(path).get("blocking, open", [])


def land_review_fits(doc, C, m, tip):
    """(head sha, None) when the doc is the review of m's resolution, else (None, why): review_doc's front matter
    against the copy C; a `head:` that holds the merge and that the tip holds; a `base:` that is review_base recomputed
    at that head (or differs from it only under the ledgers, so a docs/reviews/ commit after the ask never breaks it),
    which ties the doc to this merge, these paths and this head; and no finding left `Blocking, open`."""
    fm, why = review_doc(doc, os.path.realpath(C))
    if fm is None:
        return None, why
    m12 = m["merge"][:12]
    head = git_out(C, "rev-parse", "--verify", f"{fm.get('head', '')}^{{commit}}") if fm.get("head") else None
    if not head:
        return None, f"{doc}: head: {fm.get('head')!r} is no commit in {C}"
    if not is_ancestor(C, m["merge"], head):
        return None, f"{doc}: head {head[:12]} does not hold merge {m12}"
    if not is_ancestor(C, head, tip):
        return None, f"{doc}: head {head[:12]} is not an ancestor of {tip[:12]}"
    want, shown = review_base(C, m, head)
    if not shown:
        return None, f"{doc}: head {head[:12]} shows nothing of merge {m12}"
    base = git_out(C, "rev-parse", "--verify", f"{fm.get('base', '')}^{{commit}}") if fm.get("base") else None
    if not base or (base != want and any(not sc.ledger_rel(x) for x in tree_diff(m["merge"], C, want, base))):
        return None, f"{doc}: base: {fm.get('base')!r} is not merge {m12}'s review base at head {head[:12]} ({want})"
    opened = open_blockers(doc)
    if opened:
        return None, f"{doc}: a blocking finding is still open ({', '.join(opened)})"
    return head, None


def merge_records(chain, P):
    """What the Leg log records of P's hand-resolved merges, the newest line for a merge winning: {merge: None when it
    was reviewed (`land reviewed:`, an accepted one included), its why when its review is open (`land review open:`)}."""
    out = {}
    for e in chain.log:
        done, opened = REVIEWED_RE.match(e["rest"]), REVIEW_OPEN_RE.match(e["rest"])
        m = done or opened
        if m and _fold(m.group(1)) == _fold(P):
            out[m.group(2)] = None if done else opened.group(3)
    return out


def take_reviews(chain, P, top, d, br, asks):
    """This call's --reviewed docs and --accept words matched against the hand-resolved merges of refs/heads/<d>..
    refs/heads/<br> with no review recorded (none, or one left open). (took, misfits, records): took the Leg log text
    of each match, misfits why each doc fits none here, records merge_records with the matches in. Run as soon as <d>
    and the copy resolve, so a match is logged whatever stands the land after. asks keeps each doc's misfits and what
    was used, for take_warns."""
    rec, took, misfits = merge_records(chain, P), [], []
    dm = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{d}^{{commit}}")
    tip = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{br}^{{commit}}")
    if not (asks.reviewed or asks.accept) or not dm or not tip:
        return took, misfits, rec
    try:
        due = [m for m in hand_merges(top, dm, tip) if rec.get(m["merge"], "") is not None]
    except Unread:
        due = []   # land_gate names it
    for doc in asks.reviewed:
        bad = []
        for m in due:
            try:
                head, why = land_review_fits(doc, top, m, tip)
            except Unread as x:
                head, why = None, f"{doc}: {x.why}"
            if head is None:
                bad.append(why)
                continue
            asks.used.add(doc)
            rec[m["merge"]] = None
            took.append(f"land reviewed: {P} at {m['merge']} head {head} ({doc})")
        if doc not in asks.used:
            asks.whys.setdefault(doc, []).extend(bad)
            misfits += bad
    for sha, words in asks.accept:
        if any(m["merge"] == sha for m in due):
            asks.used.add(sha)
            if rec.get(sha, "") is not None:
                rec[sha] = None
                took.append(f"land reviewed: {P} at {sha} head {tip} (accepted: {reason_text(words, 300)})")
    return took, list(dict.fromkeys(misfits)), rec


def take_warns(asks):
    """A WARN per --reviewed doc and --accept sha that no copy's due merge took."""
    out = []
    for doc in asks.reviewed:
        if doc not in asks.used:
            whys = "; ".join(dict.fromkeys(asks.whys.get(doc, [])))
            out.append(f"WARN: --reviewed {doc} fits no merge that waits for a review" + (f": {whys}" if whys else ""))
    return out + [f"WARN: --accept {sha[:12]} is no merge that waits for a review" for sha, _w in asks.accept
                  if sha not in asks.used]


def land_gate(P, top, dm, tip, d, br, rec):
    """What the hand-resolved merges of dm..tip still owe before <d> moves, read before every fast-forward of it:
    {merges (hand_merges), ask (the oldest one with no record, with its `base` and `shown`), more (how many wait after
    it), open (the oldest one whose review is open, its `why` too), bad (the stand for a merge that cannot be read, or
    None)}. A merge with nothing shown at the tip owes nothing."""
    g = SimpleNamespace(merges=[], ask=None, more=0, open=None, bad=None)
    try:
        g.merges = hand_merges(top, dm, tip)
        for m in g.merges:
            why = rec.get(m["merge"], "")
            if why is None:
                continue
            base, shown = review_base(top, m, tip)
            if not shown:
                continue
            m = {**m, "base": base, "shown": shown, "why": why}
            if why:
                g.open = g.open or m
            elif g.ask is None:
                g.ask = m
            else:
                g.more += 1
    except Unread as x:
        g.bad = (f"cannot read the resolution of merge {x.merge[:12]} in {P}: {x.why}; merge {br} into {d} by hand")
    return g


def fix_task(chain, top, C, unl, merge):
    """The slug a review fix's `Task:` line names: the first unlanded row whose `leg_head` on C does not hold the
    merge, else the newest done one (by the Leg log) with work on C that does not, else None. So the merge always comes
    after that task's own done, and file-fix's `outside` stays provable for it."""
    done = [r for e in reversed(chain.log) if e["kind"] == "done" and e["slug"]
            for r in [chain.row(e["slug"])] if r is not None and r.state == "done" and r.note is not None]
    for r in [*unl, *done]:
        heads = heads_on(r.note, C)
        if heads and not any(is_ancestor(top, merge, h) for h in heads):
            return r.slug
    return None


def review_ask(chain, top, C, unl, m, tip):
    """The `review` an entry carries for a land_gate merge: what one clean-room round reads, and whom a fix names."""
    return {"merge": m["merge"], "parents": m["parents"], "base": m["base"], "head": tip, "paths": m["shown"],
            "fixTask": fix_task(chain, top, C, unl, m["merge"])}


def review_from(chain, pairs, leg, P, C):
    """The `reviewFrom` of a `review` entry (p80-2): None when this Leg runs the round itself, else {alias, folder, cwd,
    launch} of the Leg that does. A Claude Leg launched outside C cannot, nor can any closed one (it holds no review)."""
    if reviews_here(pairs, leg["alias"], leg["folder"], C) and \
            (leg["closed"] is None or codex_leg(leg["alias"])):
        return None
    alias, folder = review_launch(chain, pairs, P, C)
    return {"alias": alias, "folder": folder, "cwd": sc.copy_folder(folder, pairs) or C,
            "launch": chain_launch(pairs, alias, folder)}


def verified_waits(warns, P, tip, due):
    """The WARN of a --verified tip met while a review is due: a Verify counts only on reviewed code, so it is neither
    taken nor logged, and the next land asks for it again."""
    w = f"WARN: --verified {tip[:12]} not recorded in {P}: merge {due['merge'][:12]} waits for its review first"
    if w not in warns:
        warns.append(w)


def unproven(chain, top, C, merges, dm, tip, tips):
    """(merge, [sha]): the commits made past a hand-resolved merge that no Verify has run on, oldest first, with the
    merge they sit on: the non-merge commits of <merge>..tip that <d> lacks and that touch more than bookkeeping, but
    for one a verified tip the tip holds reaches, and a done row's own commit that its `leg_head` holds (its own Verify
    ran on it). Read from the merge, never from a review's head, so a fix made between two rounds counts too. A git
    failure counts as unproven; a verified tip clears it."""
    if not merges or tip in tips:
        return None, []
    good = [V for V in tips if is_ancestor(top, V, tip)]
    rows = [(r.slug, heads_on(r.note, C)) for r in chain.counted() if r.state == "done" and r.note is not None]
    at, out = None, []
    for m in merges:
        r = git(top, "rev-list", "--no-merges", "--reverse", tip, f"^{m['merge']}", f"^{dm}")
        if r.returncode != 0:
            return at or m["merge"], [*out, tip]
        for sha in r.stdout.split():
            if sha in out:
                continue
            p = git(top, "diff-tree", "--no-commit-id", "--name-only", "-r", "--root", "-z", sha)
            if p.returncode == 0 and all(sc.ledger_rel(x) for x in p.stdout.split("\0") if x):
                continue
            if any(is_ancestor(top, sha, V) for V in good) or \
                    any(trailered_by_any(top, sha, [slug]) and any(is_ancestor(top, sha, h) for h in heads)
                        for slug, heads in rows):
                continue
            at = at or m["merge"]
            out.append(sha)
    return at, out


def unproven_why(at, shas):
    """`commits past merge <sha12> have no Verify (<sha12>, …)`, the first five named."""
    return (f"commits past merge {at[:12]} have no Verify ({', '.join(s[:12] for s in shas[:5])}"
            f"{', …' if len(shas) > 5 else ''})")


def open_why(merge, why):
    """The stand of a hand-resolved merge whose review is open, as --review-open logs it and every later land says it."""
    return f"review of hand-resolved merge {merge[:12]} did not converge: {why}"


def land_entry(P, C, br):
    return {"checkout": P, "copy": C, "branch": br, "default": None, "state": None, "head": None, "merged": None,
            "verify": None, "landed": [], "why": None, "waits": None, "review": None, "reviewFrom": None, "tasks": None,
            "carried": [], "carryKept": []}


# ---- the carry: a copy's ignored outputs into its primary (p36-13) ----

def carry_scope(chain):
    """The places a carry reads, as tokens: every `repo:` or `any` token of the note's `surfaces:` and of each Queue
    row's cell, and nothing else. A row's launch folder is no place of its own (it is most often the repo's root, whose
    ignored files are the dependencies § Preflight sets up in the copy): a task that renders outputs names their folder
    as a surface. An unparseable token is skipped."""
    toks = []
    for raw in list(sc.read_surfaces(chain.note)) + [t for r in chain.rows for t in r.surfaces]:
        try:
            tok = sc.parse_token(raw)
        except ValueError:
            continue
        if tok[0] in ("repo", "any") and tok not in toks:
            toks.append(tok)
    return toks


def carry_candidates(P, C, scope, warns):
    """The copy's ignored, untracked regular files under scope, as sorted paths relative to C: `git ls-files --others
    --ignored --exclude-standard --directory` in C, each whole ignored directory walked. Never a symlink (the linked
    config among them), a CARRY_SKIP directory, a CARRY_SKIP_FILES name, anything in a Python environment (a folder
    named site-packages, or one that holds a pyvenv.cfg: a venv by any name, giflab's `.gate/gifprep` say, whose
    scripts and .pth files point into the copy), or a nested checkout (a WARN names it: it is no file of this repo's).
    Every file there is the chain's: a copy is made with only the tracked files."""
    if not scope:
        return []
    r = git(C, "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory")
    if r.returncode != 0:
        warns.append(f"WARN: {C}: its ignored files cannot be listed, so none is carried into {P}: "
                     f"{reason_text((r.stderr or '').strip(), 160)}")
        return []
    pf = P.rstrip("/")
    pyenvs = {}

    def within(rel, folder=False):
        tok = ("repo", f"{pf}//{rel}" + ("/" if folder else ""))
        return any(sc.overlaps(tok, s) for s in scope)

    def nested(rel):
        if os.path.lexists(os.path.join(C, rel, ".git")):
            warns.append(f"WARN: {C}/{rel} is a nested checkout: it is not carried into {P}")
            return True
        return False

    def pyenv(drel):   # a Python environment's folder, whatever its name
        if drel not in pyenvs:
            pyenvs[drel] = (drel.rsplit("/", 1)[-1] == "site-packages"
                            or os.path.isfile(os.path.join(C, drel, "pyvenv.cfg")))
        return pyenvs[drel]

    out = []
    for ent in (r.stdout or "").split("\0"):
        if not ent:
            continue
        rel = ent.rstrip("/")
        parts = rel.split("/")
        if any(p in CARRY_SKIP for p in parts) or parts[-1] in CARRY_SKIP_FILES:
            continue
        src = os.path.join(C, rel)
        if os.path.islink(src):
            continue
        folder = os.path.isdir(src)
        # git lists a file inside an environment one by one when the folder itself is not ignored whole
        if any(pyenv("/".join(parts[:i])) for i in range(1, len(parts) + (1 if folder else 0))):
            continue
        if not folder:
            if os.path.isfile(src) and within(rel):
                out.append(rel)
            continue
        if not within(rel, folder=True) or nested(rel):
            continue
        for d, dirs, files in os.walk(src):
            drel = os.path.relpath(d, C)
            keep = []
            for x in sorted(dirs):
                xr = f"{drel}/{x}"
                if (x in CARRY_SKIP or os.path.islink(os.path.join(d, x)) or not within(xr, folder=True) or pyenv(xr)
                        or nested(xr)):
                    continue
                keep.append(x)
            dirs[:] = keep
            for x in files:
                xr = f"{drel}/{x}"
                fp = os.path.join(d, x)
                if x in CARRY_SKIP_FILES or os.path.islink(fp) or not os.path.isfile(fp) or not within(xr):
                    continue
                out.append(xr)
    return sorted(set(out))


def _same_file(a, b):
    """Whether a and b hold the same bytes. Same size and same st_mtime_ns read as the same file with nothing read
    (shutil.copy2 keeps the mtime to the nanosecond, so every file a carry wrote reads so on each later land: a GB-sized
    render is never re-read). Only a pair of one size whose mtimes differ is compared byte by byte."""
    try:
        sa, sb = os.stat(a), os.stat(b)
        if sa.st_size != sb.st_size:
            return False
        if sa.st_mtime_ns == sb.st_mtime_ns:
            return True
        with open(a, "rb") as fa, open(b, "rb") as fb:
            while True:
                x, y = fa.read(1 << 20), fb.read(1 << 20)
                if x != y:
                    return False
                if not x:
                    return True
    except OSError:
        return False


def carry_copy(ctx, chain, P, C, warns):
    """Each carry_candidates file of C into the same relative path in P, its mtime kept (shutil.copy2 through a temp
    file in the target folder, then os.replace). A file already there with the same bytes is skipped, unlisted; one
    that is as new as the copy's or newer is never overwritten. (carried [rel], kept [{path, why, blocks}]): kept is
    each file not carried, blocks True when the copy's file would be lost with the copy (anything but a newer primary
    file), which keeps the copy at --retire. A file P tracks is never written (that would be an edit of the primary).
    It runs under P's repo lock (land_copy's, --retire's), so no other chain's land moves P's tracked files between
    the `git ls-files` read and the write. --dry-run writes nothing and reports what it would carry."""
    carried, kept = [], []
    rels = carry_candidates(P, C, carry_scope(chain), warns)
    if not rels:
        return carried, kept
    ls = git(P, "ls-files", "-z")
    tracked = {x.casefold() for x in (ls.stdout or "").split("\0") if x} if ls.returncode == 0 else None
    for rel in rels:
        src, dst = os.path.join(C, rel), os.path.join(P, rel)
        why = None
        if tracked is None:
            why = "the primary's tracked files cannot be read"
        elif rel.casefold() in tracked:
            why = "the primary tracks it"
        elif os.path.lexists(dst) and (os.path.islink(dst) or not os.path.isfile(dst)):
            why = "the primary holds something other than a file there"
        elif os.path.lexists(dst):
            if _same_file(src, dst):
                continue
            if os.stat(dst).st_mtime_ns >= os.stat(src).st_mtime_ns:
                kept.append({"path": rel, "why": "the primary's file is newer", "blocks": False})
                continue
        if why is None and not ctx.dry:
            tmp = None
            try:
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                fd, tmp = tempfile.mkstemp(prefix=".carry-", suffix=".tmp", dir=os.path.dirname(dst))
                os.close(fd)
                shutil.copy2(src, tmp)
                os.replace(tmp, dst)
                tmp = None
            except OSError as e:
                why = f"cannot copy it: {e.strerror or e}"
            finally:
                if tmp is not None:
                    with contextlib.suppress(OSError):
                        os.unlink(tmp)
        if why is not None:
            kept.append({"path": rel, "why": why, "blocks": True})
            continue
        carried.append(rel)
    return carried, kept


def carry_lines(chain, P, carried, kept):
    """The Leg log lines of one copy's carry, each bounded (the whole lists are the entry's `carried` and `carryKept`):
    `carried: <rel>, … into <P>`, or past CARRY_LOG_PATHS files `carried: <n> files (<the first CARRY_LOG_PATHS>, … and
    <k> more) into <P>`, on every carry that wrote a file (a file a later Leg renders again is carried, and logged,
    again); then `carry kept: <P>/<rel>: <why>` for each of the first CARRY_LOG_KEPT files not carried, and past them one
    `carry kept: <k> more files in <P>: <why> (<n>); …`. Only the `carry kept` lines the log already holds are dropped
    (so a newer primary file is logged once, and a kept set that stands unchanged logs nothing again)."""
    lines = []
    if carried:
        head = ", ".join(carried[:CARRY_LOG_PATHS])
        more = len(carried) - CARRY_LOG_PATHS
        lines.append(f"carried: {head} into {P}" if more <= 0 else
                     f"carried: {len(carried)} files ({head}, … and {more} more) into {P}")
    have = {e["rest"] for e in chain.log if e["kind"] == "carry kept"}
    keeps = [f"carry kept: {P}/{k['path']}: {k['why']}" for k in kept[:CARRY_LOG_KEPT]]
    rest = kept[CARRY_LOG_KEPT:]
    if rest:
        whys = {}
        for k in rest:
            whys[k["why"]] = whys.get(k["why"], 0) + 1
        keeps.append(f"carry kept: {len(rest)} more file{'s' if len(rest) > 1 else ''} in {P}: "
                     + "; ".join(f"{w} ({n})" for w, n in whys.items()))
    return lines + [x for x in keeps if x not in have]


def land_copy(ctx, chain, leg, P, C, pairs, asks, notes, warns):
    """Steps 1-8 for one pair P -> C (the module docstring's land). (entry, the Leg log texts of what it accepted: each
    review taken, then the verified tip), logged whatever its state."""
    br = f"chain/{ctx.slug}"
    e = land_entry(P, C, br)
    acc = []   # a review taken, or a --verified tip accepted on an earlier try, is logged even when a later try stands

    def stand(why, waits):
        e.update(state="stood", why=why, waits=waits)
        return e, acc

    def carry():   # the primary holds the copy's work: its outputs join it, under the repo lock still held
        e["carried"], ck = carry_copy(ctx, chain, P, C, warns)
        e["carryKept"] = [{"path": k["path"], "why": k["why"]} for k in ck]

    d = default_branch(P)
    e["default"] = d
    if d is None:
        return stand(f"{P} has no default branch resolved (origin/HEAD, main or master)", False)
    if toplevel(C) != os.path.realpath(C):
        return stand(f"its Chain copy {C} is missing: leg.py begin remakes it", False)
    took, misfits, rec = take_reviews(chain, P, C, d, br, asks)
    acc += took
    st = git(C, "status", "--porcelain", "--untracked-files=no")
    if st.returncode != 0 or st.stdout.strip():
        return stand(f"its Chain copy {C} has uncommitted changes" if st.returncode == 0
                     else f"its Chain copy {C}'s status cannot be read", False)
    with RepoLock(ctx, P) as lk:
        if not lk.held:
            return stand(f"another land held {lk.path} past {lk.timeout:g}s" if lk.path
                         else f"cannot read {P}'s git common dir", lk.path is not None)
        unl = off_default(chain, P, C, d)
        ours = []
        for r in unl:
            ours += [t for t in row_claims(r, pairs) if t not in ours]
        tips = verified_tips(chain, P)
        for _try in range(LAND_TRIES):
            tip, dm, how, s = bring_in(ctx, P, C, d, br)
            if s is not None:
                return stand(*s)
            e.update(head=tip, merged=dm)
            if tip == dm:
                e["state"] = "current"
                carry()
                return e, acc
            gate = land_gate(P, C, dm, tip, d, br, rec)
            if gate.bad:
                return stand(gate.bad, False)
            due = gate.ask or gate.open
            if tip in asks.verified and tip not in tips:
                if due:
                    verified_waits(warns, P, tip, due)
                else:
                    tips.append(tip)
                    acc.append(f"land verified: {P} at {tip}")
            # Step 5, after step 4's merge: a claim stand keeps that merge on chain/<rollout> (as --red does), so the
            # copy holds the work other chains landed on d and the next land asks for its re-verify.
            why = claim_stand(ctx, chain, P, d, ours, notes, warns) if _try == 0 else None
            if why:
                if ctx.dry:
                    e.update(state="plan", plan={"unl": [r.slug for r in unl], "claim": why, "bring": how,
                                                 "review": None, "verify": [], "ff": None, "peer": None})
                    return e, acc
                return stand(why, True)
            ask = review_ask(chain, C, C, unl, due, tip) if due else None
            if ask and not ctx.dry:   # before the verify list and the fast-forward: no hand resolution lands unread
                e.update(tasks=[r.slug for r in unl], review=ask)
                if not gate.ask:
                    return stand(open_why(due["merge"], due["why"]), False)
                e.update(state="review", why="; ".join(misfits) or None, reviewFrom=review_from(chain, pairs, leg, P, C))
                return e, acc
            at, bare = unproven(chain, C, C, gate.merges, dm, tip, tips)
            need = unl if bare else [r for r in unl if needs_verify(P, C, r, dm, tip, tips)]
            if ctx.dry:   # the plan: nothing merged, moved or written, no lock taken
                res, got = ff_primary(ctx, P, d, br, tip, dm, notes, warns)
                e.update(state="plan", plan={"unl": [r.slug for r in unl], "claim": None, "bring": how, "review": ask,
                                             "verify": [r.slug for r in need] or ([None] if bare else []),
                                             "ff": got if res == "plan" else None,
                                             "peer": got[0] if res == "stood" else None})
                if res == "plan" and not ask and not e["plan"]["verify"]:   # a plan that lands: what it would carry
                    carry()
                return e, acc
            if need or bare:
                e.update(state="verify", why=unproven_why(at, bare) if bare else None,
                         verify=[{"task": r.slug, "line": verify_line(r.note),
                                  "folder": sc.copy_folder(r.folder, pairs) if r.folder else None} for r in need]
                         or [{"task": None, "line": None, "folder": C}])
                return e, acc
            res, s = ff_primary(ctx, P, d, br, tip, dm, notes, warns)
            if res == "landed":
                e.update(state="landed", landed=[r.slug for r in unl])
                carry()
                return e, acc
            if res == "stood":
                return stand(s[0], s[1])
        return stand(f"{d} kept moving", True)


def stamp_landed(ctx, chain, pairs):
    """`leg_landed: <stamp>` on each done row, not yet stamped, whose every `leg_head` entry on a Chain copy is on its
    primary's default branch (git's read). The slugs stamped."""
    out = []
    for r in chain.counted():
        if r.state != "done" or r.note is None or rr._valued(r.note.get("leg_landed")):
            continue
        entries = [(hit[0], sha) for top, sha in rr._leg_tops(r.note, "leg_head")
                   for hit in [_pair(pairs, top, side=1)] if hit is not None]
        if not entries:
            continue
        ok = True
        for P, sha in entries:
            d = default_branch(P)
            if not d or not is_ancestor(P, sha, f"refs/heads/{d}"):
                ok = False
                break
        if ok:
            note = rr.Note(r.path)
            note.set("leg_landed", ctx.stamp, after=("leg_claims", "leg_head"))
            save(ctx, note)
            out.append(r.slug)
    return out


def in_mid_task(r):
    """Whether a row is mid-task for a land and for begin's fast-forward (p71-2): in progress and claimed by an owner (a
    Leg's, a take-over's inherited row, a person's). A row handed back, or signed by approve-gates, and not yet claimed
    reads in_progress with no owner: it is no work in progress, so it never stops a land."""
    return r.state == "running" and r.note is not None and rr._valued(r.note.get("owner"))


def refresh_kept(ctx, chain, pairs):
    """After a land's stamp (p71-2): a `leg_kept:` commit now on its primary's local default branch has landed, so it
    no longer stands. Per counted row whose note carries the key (a raw item rr._leg_tops skips, or a top with no
    pair, skips the row): each landed sha is dropped (the key removed when empty), and a `leg_standing:` whose every
    item parses is rewritten as its in-place tokens (those that are no `repo:` token under a Chain copy's primary)
    plus claim_token(<primary>, path) for each path of the commits left and each path still uncommitted in its
    `leg_base` tops (dirty_work, read now: a land moves no uncommitted file). A sentinel stamp, a commit whose paths
    cannot be listed, or a top whose uncommitted paths cannot be said leaves both keys as they are. It narrows a
    stamp to what git reads as landed, and never drops a path still uncommitted."""
    prims = {os.path.normpath(c).casefold() for c, _p in pairs}
    for r in chain.counted():
        if r.note is None or sc.read_list(r.note, KEPT_KEY) is None:
            continue
        tops, ok = whole_tops(r.note, KEPT_KEY)
        ents = [(top, sha, _primary_of(pairs, top)) for top, sha in tops]
        if not ok or any(P is None for _t, _s, P in ents):
            continue
        left = []
        for top, sha, P in ents:
            d = default_branch(P)
            if not (d and is_ancestor(P, sha, f"refs/heads/{d}")):
                left.append((top, sha, P))
        if len(left) == len(ents):
            continue
        note = rr.Note(r.path)
        raw = sc.read_list(note, STANDING_KEY)
        if raw is not None:
            try:
                have = [sc.parse_token(x) for x in raw]
            except ValueError:
                continue   # the sentinel: no record to narrow
            toks = [t for t in have if not copied_token(t, prims)]
            for top, sha, P in left:
                paths = commit_paths(top, sha)
                if paths is None:
                    toks = None
                    break
                for p in paths:
                    t = claim_token(P, p)
                    if not p.startswith(REVIEWS) and not sc.bookkeeping(t) and t not in toks:
                        toks.append(t)
            dirty, unsaid = dirty_work(r.note, pairs)
            if toks is None or unsaid:
                continue
            for P, p in dirty:
                t = claim_token(P, p)
                if not sc.bookkeeping(t) and t not in toks:
                    toks.append(t)
            note.set(STANDING_KEY, _inline([sc.fmt_token(t) for t in toks]))
        if left:
            note.set(KEPT_KEY, _inline([f"{top}@{sha}" for top, sha, _P in left]))
        else:
            note.remove(KEPT_KEY)
        save(ctx, note)


def _last_land_line(chain, P):
    """The chain's last `land:`, `land stood:` or `land review owed:` line for P (its rest), or None. The owed line counts
    so that a stand after it is logged, and clears it (owed_merge)."""
    for e in reversed(chain.log):
        if e["kind"] == "land stood" and e["rest"].startswith(f"land stood: {P}: "):
            return e["rest"]
        if e["kind"] == "land" and f" in {P} (" in e["rest"]:
            return e["rest"]
        if e["kind"] == "land review owed" and e["rest"].startswith(f"land review owed: {P} at "):
            return e["rest"]
    return None


def stood_line(chain, P, why):
    """`land stood: <P>: <why>`, or None when the chain's last land line for P is that same stand."""
    text = f"land stood: {P}: {reason_text(why, 400)}"
    return None if _last_land_line(chain, P) == text else text


def _merge_words(flag, text):
    """(merge sha, words) of a land flag's `<merge40>=<words>`."""
    m = re.fullmatch(r"([0-9a-f]{40})=(.*\S.*)", text, re.S)
    if not m:
        raise Usage(f"{flag} takes <the merge's full sha>=<words>, got {text!r}")
    return m.group(1), m.group(2).strip()


def cmd_land(ctx, a):
    for flag, given in (("--red", a.red), ("--review-open", a.review_open)):
        if given is not None and (a.verified or a.reviewed or a.accept or a.retire or
                                  (a.red is not None and a.review_open is not None)):
            raise Usage(f"{flag} goes alone: never with another land flag")
    if a.red is not None and not a.red.strip():
        raise Usage("--red needs its why")
    for v in a.verified:
        if not re.fullmatch(r"[0-9a-f]{40}", v):
            raise Usage(f"--verified {v!r} is not a full commit sha (40 hex)")
    opened = _merge_words("--review-open", a.review_open) if a.review_open is not None else None
    asks = SimpleNamespace(verified=a.verified, reviewed=[os.path.realpath(os.path.expanduser(x)) for x in a.reviewed],
                           accept=[_merge_words("--accept", x) for x in a.accept], used=set(), whys={})
    if a.retire:
        # The copy removed may be this process's cwd: resolve every path, prime git's env, and leave the cwd first.
        ctx.rollout = Path(os.path.realpath(ctx.rollout))
        ctx.tasks = Path(os.path.realpath(ctx.tasks))
        ctx.vault = Path(os.path.realpath(ctx.vault))
        _env()
    with Lock(ctx):
        chain = Chain(ctx)
        note = chain.note
        if rr._shape(note) != "serial":
            raise Refuse(1, f"{ctx.slug} is not a serial rollout (shape: {rr._scalar(note.get('shape')) or 'parallel'}): "
                            "only a serial chain lands")
        st = rr._status(note)
        if st == "dropped" or rr._valued(note.get("superseded_by")):
            raise Refuse(1, f"{ctx.slug} is {'dropped' if st == 'dropped' else 'superseded'}: nothing lands it")
        try:   # read raw: a missing key waits for the done checks below
            pairs = sc.read_chain_copies(note)
        except ValueError as e:
            raise Refuse(1, f"chain_copies: {e}: fix the note; nothing written", reason=f"chain_copies: {e}")
        done = st == "done" or ctx.archived
        if done and not a.retire:
            raise Refuse(1, f"{ctx.slug} is complete: only `leg.py land --retire` runs after its Complete")
        if a.retire and not done:
            raise Refuse(1, f"{ctx.slug} is not done: `leg.py land --retire` runs only after its Complete")
        if pairs is None and not done:
            chain_pairs(chain)   # a live note with no `chain_copies:` lands nothing (ADR 0075 d4)
        leg = land_leg(ctx, chain)
        out = {"verb": "land", "rollout": ctx.slug, "leg": leg["n"], "lands": [], "stamped": [], "warns": [],
               "dryRun": ctx.dry}
        if pairs is None:   # a done note with no `chain_copies:` has no Chain copy to retire
            out["retired"] = []
            return out
        if a.retire:
            return land_retire(ctx, chain, leg, pairs, asks, out)
        leg_lease(ctx, leg)   # p36-7: an open Leg's land renews its lease (a closed one's never does)
        if a.red is not None:
            return land_red(ctx, chain, leg, pairs, a.red, out)
        if opened is not None:
            return land_review_open(ctx, chain, leg, pairs, *opened, out)
        return land_all(ctx, chain, leg, pairs, asks, out)


def land_all(ctx, chain, leg, pairs, asks, out):
    """Every copy, one at a time, then the stamp, the kept commits' refresh and the Leg log (the module docstring's
    land). A row in progress (in_mid_task: claimed by an owner) stands every copy."""
    running = next((r for r in chain.counted() if in_mid_task(r)), None)
    notes = other_serial(ctx) if running is None else []
    lines = []
    for P, C in pairs:
        if running is not None:   # no git and no repo lock
            e, accepted = land_entry(P, C, f"chain/{ctx.slug}"), []
            e.update(state="stood", why=ROW_IN_PROGRESS, waits=False)
        else:
            e, accepted = land_copy(ctx, chain, leg, P, C, pairs, asks, notes, out["warns"])
        out["lands"].append(e)
        lines += accepted
        owed = owed_merge(chain, P)   # p80-2: the review a Leg opened in C runs, as the log leaves it before this call
        if e["reviewFrom"]:
            # Logged once a merge; a review this call took is a newer line about P, so the owed one is logged after it.
            if owed != e["review"]["merge"] or any(x.startswith("land reviewed:") for x in accepted):
                lines.append(f"land review owed: {P} at {e['review']['merge']}")
        elif e["state"] == "landed" or (e["state"] == "current" and owed):   # current: <br> was merged by hand
            what = ", ".join(f"[[{s}]]" for s in e["landed"]) or "close-outs"
            lines.append(f"land: {what} on {e['default']} in {P} ({(e['head'] or '')[:12]})")
        elif e["state"] == "stood":
            text = stood_line(chain, P, e["why"])
            if text:
                lines.append(text)
        lines += carry_lines(chain, P, e["carried"], e["carryKept"])   # land_copy's carry, run under its repo lock
    out["warns"] += take_warns(asks)
    if ctx.dry:
        return out
    out["stamped"] = stamp_landed(ctx, chain, pairs)   # the task notes first, the rollout note last
    refresh_kept(ctx, chain, pairs)
    for text in lines:
        log_line(chain.note, leg_line(ctx, leg["n"], text))
    save(ctx, chain.note)
    return out


def land_red(ctx, chain, leg, pairs, why, out):
    """--red: a land's re-verify went red. `land stood: <P>: Verify red after a land merge: <why>` per copy whose chain
    branch holds commits its default branch lacks (every copy when none does); no git write: the merge stays on
    chain/<rollout> with no verified tip, so the next land asks again."""
    br = f"chain/{ctx.slug}"
    hit = []
    for P, _C in pairs:
        d = default_branch(P)
        tip = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{br}^{{commit}}")
        if d and tip and not is_ancestor(P, tip, f"refs/heads/{d}"):
            hit.append(P)
    reason = f"Verify red after a land merge: {why.strip()}"
    for P in hit or [P for P, _C in pairs]:
        e = land_entry(P, dict(pairs).get(P), br)
        e.update(state="stood", why=reason, waits=False)
        out["lands"].append(e)
        text = stood_line(chain, P, reason)
        if text and not ctx.dry:
            log_line(chain.note, leg_line(ctx, leg["n"], text))
    save(ctx, chain.note)
    out["red"] = why.strip()
    return out


def land_review_open(ctx, chain, leg, pairs, merge, why, out):
    """--review-open <merge40>="<why>": the one round of a hand-resolved merge's review did not converge (legs.md § The
    task loop's Land). Two Leg log lines and no git write: `land review open: <P> at <merge40>: <why>`, which every
    later land reads as a stand that asks for no review until --accept or a fitting --reviewed clears it, and that
    stand itself. Refuse(1) when no copy's unlanded commits hold such a merge, or when this Leg could not have run its
    round (reviews_here, p80-2)."""
    br = f"chain/{ctx.slug}"
    why = reason_text(why, 300)
    for P, C in pairs:
        d = default_branch(P)
        top = C if toplevel(C) == os.path.realpath(C) else P
        try:
            found = d and any(m["merge"] == merge for m in hand_merges(top, f"refs/heads/{d}", f"refs/heads/{br}"))
        except Unread:
            found = False
        if not found:
            continue
        if not reviews_here(pairs, leg["alias"], leg["folder"], C):   # p80-2: no round ran, so none failed to converge
            raise Refuse(1, f"merge {merge[:12]}: its review runs in a Leg opened in {C}: run leg.py land, then next; "
                            "nothing written")
        e = land_entry(P, C, br)
        e.update(default=d, state="stood", why=open_why(merge, why), waits=False)
        out["lands"].append(e)
        if not ctx.dry:
            for text in (f"land review open: {P} at {merge}: {why}", stood_line(chain, P, e["why"])):
                if text:
                    log_line(chain.note, leg_line(ctx, leg["n"], text))
            save(ctx, chain.note)
        return out
    raise Refuse(1, f"merge {merge[:12]} is no hand-resolved merge of {br} that waits to land: nothing written")


def retire_gate(ctx, chain, P, C, d, br, exists, asks, rec, warns, ent):
    """--retire's side of land_gate and unproven, read before <d> or the branch moves: None, or why the copy is kept,
    with the command that finishes it (`ent["review"]` as a land's entry carries it). The archived note records nothing
    between calls, so every doc, word and tip goes in the one call that finishes."""
    top = C if exists else P
    first = "" if exists else f"run git -C {P} worktree add {C} {br} first: "
    dm = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{d}^{{commit}}")
    tip = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{br}^{{commit}}")
    if not dm or not tip:
        return f"cannot read refs/heads/{br} or refs/heads/{d} in {P}"
    gate = land_gate(P, top, dm, tip, d, br, rec)
    if gate.bad:
        return gate.bad
    due = gate.ask or gate.open
    if due:
        ent["review"] = review_ask(chain, top, C, [], due, tip)
        if tip in asks.verified:
            verified_waits(warns, P, tip, due)
    if gate.ask:
        more = f"; {gate.more} more after it: pass every doc in one call" if gate.more else ""
        return (f"{first}merge {due['merge'][:12]} resolves {', '.join(due['shown'])} by hand with no review: review it from "
                f"base {due['base']} (legs.md § The task loop's Land), then add --reviewed <doc>{more}")
    if gate.open:
        return (f"{open_why(due['merge'], due['why'])}; once Lachy answers, add --accept {due['merge']}=\"<his words>\"")
    at, bare = unproven(chain, top, C, gate.merges, dm, tip, verified_tips(chain, P) + asks.verified)
    if bare:
        return f"{first}{unproven_why(at, bare)}: run the review's reproductions in {C}, then add --verified {tip}"
    return None


def land_retire(ctx, chain, leg, pairs, asks, out):
    """--retire, after Complete (the archived note is never written): per copy, under its repo lock, land its close-out
    commits (steps 4 and 7, the peer check included) and carry its ignored outputs (carry_copy), then remove the copy
    (`git worktree remove`, never --force) and delete its branch (`--set-upstream-to=<d>`, then `branch -d`, never -D).
    A done row off d, a hand resolution that still owes its review or its fix's Verify (retire_gate), any stand, or a
    file the carry would lose keeps both, with a WARN; any WARN files one loose follow-on that names the command that
    finishes it."""
    first = os.path.realpath(pairs[0][0]) if pairs else None
    if first and os.path.isdir(first):
        os.chdir(first)
    br = f"chain/{ctx.slug}"
    notes = other_serial(ctx)
    retired, kept = [], []
    for P0, C0 in pairs:
        P, C = os.path.realpath(P0), os.path.realpath(C0)
        ent = {"checkout": P, "copy": C, "branch": br, "landed": False, "removed": False, "branchDeleted": False,
               "why": None, "review": None, "carried": [], "carryKept": []}
        retired.append(ent)
        d = default_branch(P)
        has_branch = git(P, "show-ref", "--verify", "-q", f"refs/heads/{br}").returncode == 0
        exists = os.path.lexists(C0) and toplevel(C) == C
        peer = None
        if d is None:
            ent["why"] = f"{P} has no default branch resolved (origin/HEAD, main or master)"
        else:
            rec = take_reviews(chain, P, C if exists else P, d, br, asks)[2]
            with RepoLock(ctx, P) as lk:
                if not lk.held:
                    ent["why"] = (f"another land held {lk.path} past {lk.timeout:g}s" if lk.path
                                  else f"cannot read {P}'s git common dir")
                elif exists:
                    off = off_default(chain, P, C, d)
                    st = git(C, "status", "--porcelain", "--untracked-files=no")
                    if off:
                        ent["why"] = f"[[{off[0].slug}]] is not on {d} in {P}"
                    elif st.returncode != 0 or st.stdout.strip():
                        ent["why"] = f"its Chain copy {C} has uncommitted changes"
                    else:
                        ent["why"], peer = _retire_land(ctx, chain, P, C, d, br, asks, rec, notes, out["warns"], ent)
                else:
                    git(P, "worktree", "prune")
                    if has_branch:
                        tip = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{br}^{{commit}}")
                        dm = git_out(P, "rev-parse", "-q", "--verify", f"refs/heads/{d}^{{commit}}")
                        if tip and dm and (tip == dm or is_ancestor(P, tip, dm)):
                            ent["landed"] = True
                        elif tip and dm and is_ancestor(P, dm, tip):
                            s = retire_gate(ctx, chain, P, C, d, br, False, asks, rec, out["warns"], ent)
                            s = (s, False) if s else None
                            if s is None and not ctx.dry and not on_d(P, tip, dm):   # step 4's land merge, with no copy to move
                                m, s = land_merge(P, dm, tip, d, br)
                                if s is None and git(P, "update-ref", "-m", f"land: {br}", f"refs/heads/{br}", m,
                                                     tip).returncode == 0:
                                    tip = m
                                elif s is None:
                                    s = (f"refs/heads/{br} moved during the land in {P}", False)
                            res, s = ("stood", (*s, None)) if s else \
                                ff_primary(ctx, P, d, br, tip, dm, notes, out["warns"])
                            if res in ("landed", "plan"):
                                ent["landed"] = res == "landed"
                            else:
                                ent["why"] = s[0] if s else f"{d} moved"
                                peer = s[2] if s else None
                        else:
                            ent["why"] = f"{br} has commits {d} lacks, and its Chain copy is gone"
                    else:
                        ent["landed"] = True
                if ent["why"] is None and exists:   # the carry, under the lock, before the copy goes
                    ent["carried"], ck = carry_copy(ctx, chain, P, C, out["warns"])
                    ent["carryKept"] = [{"path": k["path"], "why": k["why"]} for k in ck]
                    lost = [k for k in ck if k["blocks"]]   # a file it cannot carry keeps the copy
                    if lost:
                        ent["why"] = "; ".join(f"{k['path']} cannot be carried into {P} ({k['why']})" for k in lost[:3])
                        if len(lost) > 3:
                            ent["why"] += f"; and {len(lost) - 3} more"
        if ent["why"] is None and not ctx.dry:
            if exists:
                r = git(P, "worktree", "remove", C)
                if r.returncode != 0:
                    ent["why"] = f"git worktree remove refused: {reason_text((r.stderr or r.stdout).strip(), 200)}"
                else:
                    ent["removed"] = True
            if ent["why"] is None and has_branch:
                git(P, "branch", f"--set-upstream-to={d}", br)
                r = git(P, "branch", "-d", br)
                if r.returncode != 0:
                    git(P, "branch", "--unset-upstream", br)
                    ent["why"] = f"git branch -d refused: {reason_text((r.stderr or r.stdout).strip(), 200)}"
                else:
                    ent["branchDeleted"] = True
        if ent["why"] is not None:
            out["warns"].append(f"WARN: {C} (chain/{ctx.slug} of {P}) kept: {ent['why']}")
            kept.append((ent, peer))
    out["warns"] += take_warns(asks)
    out["retired"] = retired
    out["followup"] = None
    if kept:
        cmd = (f"`python3 {HERE / 'leg.py'} land --retire --rollout {ctx.rollout} --session {ctx.session}` (from "
               "this engine root)")
        body = ["# Retire the serial chain's Chain copies", "",
                f"[[{ctx.slug}]] completed, but `leg.py land --retire` kept these (never `-D`, never `--force`):", ""]
        for ent, peer in kept:
            when = f"once [[{peer}]]'s Leg closes" if peer else "once that is fixed"
            if ent["review"]:   # p80-2: its round resolves in the session's cwd
                when += f", from a session opened in `{ent['copy']}`"
            body.append(f"- `{ent['copy']}` (`{br}` of `{ent['checkout']}`): {ent['why']}; {when}, run {cmd}")
        name, _path = write_followup(ctx, chain, f"{project_of(ctx)}-followup-retire-chain-{ctx.date}",
                                     "Retire the serial chain's Chain copies", body)
        out["followup"] = name
    return out


def _retire_land(ctx, chain, P, C, d, br, asks, rec, notes, warns, ent):
    """--retire's land of the close-out commits: retire_gate, then steps 4 and 7 (the peer check included), up to three
    tries. (why or None, the peer slug when a peer stood it)."""
    for _try in range(LAND_TRIES):
        why = retire_gate(ctx, chain, P, C, d, br, True, asks, rec, warns, ent)
        if why is not None:
            return why, None
        tip, dm, _how, s = bring_in(ctx, P, C, d, br)
        if s is not None:
            return s[0], None
        if tip == dm:
            ent["landed"] = True
            return None, None
        res, s = ff_primary(ctx, P, d, br, tip, dm, notes, warns)
        if res == "landed":
            ent["landed"] = True
            return None, None
        if res == "plan":
            return None, None
        if res == "stood":
            return s[0], s[2]
    return f"{d} kept moving", None


# ---- close ----------------------------------------------------------------------------------------------------------

def needs_you(ctx, chain, outcome, reason):
    out = []
    for r in chain.rows:
        if r.state != "set-aside":
            continue
        st = rr._status(r.note)
        if st == "gate-pending":
            for g in r.note.section_text(GATES_PENDING).split("\n"):
                g = re.sub(r"^[-*]\s+", "", g.strip())
                if g:
                    out.append(f"[[{r.slug}]] sign off gated input: {g}")
        else:
            diag = r.note.latest_run_text(rr.BLOCKED_SECTIONS.get(st, BLOCKER)).split("\n")[0]
            out.append(f"[[{r.slug}]] set aside ({st}): {reason_text(diag, 140)}: hand it back with "
                       f"reconcile-rollout.py hand-back --tasks {r.slug}, or defer it")
    if outcome in ("stopped", "halt"):
        word = "stopped" if outcome == "stopped" else "halted"
        out.append(f"[[{ctx.slug}]] {word} ({ctx.date}): {reason_text(reason or '', 140)}: see /thread:status "
                   f"[[{ctx.slug}]], fix it and re-invoke")
    return out


def route(top):
    try:
        r = subprocess.run(["bash", str(LAND_SH), "--route", "--", top], env=_env(), capture_output=True, text=True,
                           timeout=60)
        line = (r.stdout.strip().split("\n") or [""])[-1]
    except subprocess.TimeoutExpired:
        return "stuck", "land.sh --route timed out"
    except OSError as e:
        return "stuck", f"land.sh --route failed: {e}"
    if line.startswith("landable "):
        return "landable", line[len("landable "):].strip()
    if line.startswith("not landed: "):
        detail = line[len("not landed: "):]
        return ("held" if held_branch(detail) else "deferred"), detail
    if line.startswith("stuck: "):
        return "stuck", line[len("stuck: "):]
    return "stuck", f"land.sh --route gave no route (rc {r.returncode})"


def held_branch(detail):
    """(b, d) for land.sh --route's `not landed: on <b>, not <d>` (its S3: a landable repo whose checkout is on a branch
    other than its default, P36-17), else None. Every other `not landed:` reason (swept, register-listed, no GitHub
    origin) is a route that never lands, so Complete files nothing for it; a held branch's commits wait for a person."""
    m = re.fullmatch(r"on (.+), not (\S+)", detail or "")
    return (m.group(1), m.group(2)) if m else None


def land_target(kind, detail):
    """(b, d) of a route whose chain commits must reach origin/<d>: a held branch's (<b>, <d>) (P36-17), landable's
    (None, <d>), and (None, None) for every other route. Parsed once per plan row."""
    if kind == "held":
        return held_branch(detail)
    return (None, detail) if kind == "landable" else (None, None)


def chain_commits(chain, top):
    """[(sha, subject, task)] of every chain task's Task: commits in top, deduped, oldest first."""
    seen, out = set(), []
    for r in chain.rows:
        if r.note is None or r.state == "deferred":
            continue
        for t, base in leg_base(r.note):
            if t != top:
                continue
            mine, _ = commits_for(top, base, r.slug)
            for sha, subj, _p in mine or []:
                if sha not in seen:
                    seen.add(sha)
                    out.append((sha, subj, r.slug))
    return out


def land_plan(chain):
    """Per chain checkout: (top, kind, detail, commits needing action, copy). Read-only. Each top is a Chain copy and
    reads its primary's route (the copy's own reads `not landed: on chain/<slug>`): its commits are those not on the
    primary's default branch d, plus, when landable or held (`not landed: on <b>, not <d>`), those origin/<d> lacks,
    and every one on a stuck route (which cannot say what origin has); copy is {checkout, branch, default, offDefault}.
    Refuse(1), nothing written: a missing or malformed `chain_copies:` (chain_pairs), or a `leg_base` top that is no
    Chain copy in it (a pair removed by hand)."""
    plans = []
    pairs = chain_pairs(chain)
    for top in chain.chain_tops():
        hit = _pair(pairs, top, side=1)
        if hit is None:
            raise Refuse(1, f"a row's leg_base names {top}, which is no Chain copy in chain_copies: fix the note; "
                            "nothing written")
        commits = chain_commits(chain, top)
        P = hit[0]
        kind, detail = route(P)
        d = default_branch(P)
        off = [c for c in commits if not (d and is_ancestor(P, c[0], f"refs/heads/{d}"))]
        gone = []
        if kind in ("landable", "held"):
            ref = f"refs/remotes/origin/{land_target(kind, detail)[1]}"
            has_ref = git(P, "rev-parse", "-q", "--verify", ref).returncode == 0
            gone = [c for c in commits if not (has_ref and is_ancestor(P, c[0], ref))]
        # A stuck route cannot say whether origin has them, so every chain commit needs action.
        need = list(commits) if kind == "stuck" else [c for c in commits if c in off or c in gone]
        plans.append((top, kind, detail, need, {"checkout": P, "branch": f"chain/{chain.ctx.slug}", "default": d,
                                                "offDefault": off}))
    return plans


def leg_summary(log, n_now, ctx):
    """The Completion log's line per Leg: its launch, begun–closed, the tasks it finished and set aside."""
    lines, legs = [], parse_legs(log)
    for n in sorted(legs):
        g = legs[n]
        done = [e["slug"] for e in log if e["n"] == n and e["kind"] == "done" and e["slug"]]
        aside = [e["slug"] for e in log if e["n"] == n and e["kind"] == "set aside" and e["slug"]]
        closed = g["closedStamp"] or (ctx.stamp if n == n_now else "?")
        lines.append(f"- Leg {n}: `{g['alias']}` from `{g['folder']}`, {g['began']}–{closed}; done "
                     f"{', '.join(f'[[{s}]]' for s in done) or 'none'}; set aside "
                     f"{', '.join(f'[[{s}]]' for s in aside) or 'none'}")
    return lines


def cmd_close(ctx, a):
    outcome = a.outcome
    if outcome in ("stopped", "halt") and not (a.reason or "").strip():
        raise Usage(f"--outcome {outcome} needs --reason")
    if outcome == "complete" and not (a.reflection or "").strip():
        raise Usage("--outcome complete needs --reflection <close-score.py's line> (legs.md § Complete step 3)")
    if outcome != "complete" and a.reflection is not None:
        raise Usage("--reflection goes with --outcome complete only")
    if a.release_error is not None and (outcome != "complete" or not a.release_error.strip()):
        raise Usage("--release-error <release --run's ERROR line> goes with --outcome complete only")
    dispositions = {}
    for d in a.disposition:
        k, sep, text = d.partition("=")
        if not sep or not k.strip().isdigit():
            raise Usage(f"--disposition {d!r}: write <k>=<text>")
        dispositions[int(k)] = text.strip().strip('"')
    plans = None
    keyless_ok = outcome in ("halt", "stopped", "stuck", "idle")   # an open Leg's ways out (my_leg)
    if outcome == "complete":
        pre = Chain(ctx)
        my_leg(ctx, pre)   # its refusals first (no Leg open, another session's, the key), before land_plan's git reads
        plans = land_plan(pre)
    with Lock(ctx):
        chain = Chain(ctx)
        leg = my_leg(ctx, chain, keyless_ok=keyless_ok)
        n = leg["n"]
        owned = [r.slug for r in chain.rows if r.state == "running" and r.note is not None and owner_leg(r.note) == n]
        if owned and outcome in ("handoff", "complete", "stuck", "idle"):
            raise Refuse(1, f"Leg {n} still owns [[{owned[0]}]] (in_progress): finish it (`done`) or set it aside "
                            "first; a Leg closes only between tasks")
        cwd_top = toplevel(os.path.realpath(os.path.expanduser(a.cwd or os.getcwd())))
        commit_only = ([cwd_top] if cwd_top else []) + [t for t in chain.chain_tops() if t != cwd_top]
        out = {"verb": "close", "rollout": ctx.slug, "leg": n, "outcome": outcome, "commit_only": commit_only}
        if outcome == "handoff":
            chain.contend = rank_contention(ctx, chain, n + 1, dead=(n,))   # a fresh Leg's view (ADR 0067 d9)
            plan = plan_next(chain, n + 1, None, None, cap=False, launch=False)
            row = plan.get("row")
            if row is None:
                raise Refuse(1, f"nothing to hand over (next is {plan['action']}): run legs.md § Complete (its close "
                                "--outcome complete takes --reflection), or close --outcome stuck")
            line = f"closed: handoff to Leg {n + 1} in {row.alias} from {row.folder}"
            prog = chain.progress(n)
            pairs = copies_read(chain)[0]   # the next Leg opens in the row's folder inside its Chain copy
            where = (sc.copy_folder(row.folder, pairs) if pairs else None) or os.path.expanduser(row.folder)
            out["handover"] = {
                "title": leg_title(ctx, n + 1), "prompt": leg_prompt(ctx, n + 1),
                "tldr": (f"Leg {n + 1} of the {project_of(ctx)} serial chain. {prog['done']} of {prog['total']} tasks "
                         f"are done; it {first_act(plan)}."),
                "cwd": os.path.realpath(where), "harness": launch_harness(row.alias),
                "launch": chain_launch(pairs, row.alias, row.folder), "task": row.slug}
        elif outcome == "complete":
            plan = plan_next(chain, n, None, None, cap=False, launch=False)
            if plan["action"] != "complete":
                raise Refuse(1, f"the chain is not complete (next is {plan['action']}): close it another way")
            dest = ctx.tasks / "Archive" / "Rollouts" / ctx.rollout.name
            if dest.exists():
                raise Refuse(1, f"archive collision: {dest} exists; nothing written (rename or remove it, then re-run)")
            items = post_items(chain.note)
            lacking = [i["k"] for i in items if i["pointer"] is None and i["k"] not in dispositions]
            if lacking:
                raise Refuse(1, f"Post-rollout item(s) {', '.join(map(str, lacking))} have neither a follow-on pointer "
                                "nor a --disposition: nothing written")
            landed_gate(chain)
            completion_gate(chain)
            release_gate(chain, a.release_error)
            line = "closed: chain complete"
        elif outcome == "stuck":
            k = sum(1 for r in chain.rows if r.state == "set-aside")
            line = f"closed: chain stuck: {k} set aside"
        elif outcome == "idle":
            # p60-5: only rows their `scheduled:` date holds are left to claim; the chain starts again on that date.
            plan = plan_next(chain, n, None, None, cap=False, launch=False)
            if plan["action"] != "idle":
                raise Refuse(1, f"the chain is not idle (next is {plan['action']}): close it another way")
            idle_until = plan["until"]
            line = f"closed: chain idle until {idle_until}"
        elif outcome == "stopped":
            line = f"closed: stopped: {reason_text(a.reason, 200)}"
        else:
            line = f"closed: halted: {reason_text(a.reason, 200)}"
        if outcome == "complete":
            return _complete(ctx, a, chain, leg, plans, dispositions, items, out, line)
        if not ctx.dry:
            log_line(chain.note, leg_line(ctx, n, line))
            save(ctx, chain.note)
            rr._lease_drop(ctx.slug)   # p36-7: a closed Leg holds no place (a stopped or halted claim counts no more)
        prog = chain.progress(n)
        out["progress"] = prog
        out["needs_you"] = needs_you(ctx, chain, outcome, a.reason)
        if outcome == "stuck" and only_waits(chain):
            # ADR 0090 d1: every row left waits only on tasks that can land, so nothing is his: the chain reads stuck,
            # off the Waiting list, and is listed again by itself once they land. Its Leg log line keeps `chain stuck`.
            ons = waited_on(chain)
            more = f" and {len(ons) - 1} more" if len(ons) > 1 else ""
            out["waiting_on"] = ons
            out["status_line"] = status_line(ctx.slug, prog, "done", f"waiting on [[{ons[0]}]]{more}")
        elif outcome == "stuck":
            out["status_line"] = status_line(ctx.slug, prog, "halted",
                                             f"awaiting you: {sum(1 for r in chain.rows if r.state == 'set-aside')} set aside")
        elif outcome == "idle":
            out["until"] = idle_until
            out["status_line"] = status_line(ctx.slug, prog, "done", f"idle until {idle_until}")
        elif outcome == "stopped":
            out["status_line"] = status_line(ctx.slug, prog, "halted", f"stopped: {a.reason}")
        elif outcome == "halt":
            out["status_line"] = status_line(ctx.slug, prog, "halted", f"halt: {a.reason}")
        out["dryRun"] = ctx.dry
        return out


def landed_gate(chain):
    """complete's refusal (ADR 0067 d3): a done row whose `leg_head` entry on a Chain copy is not on its primary's local
    default branch (git is the truth: a hand merge counts), or a primary whose default branch is unresolved, is exit 1
    with nothing written; legs.md § Complete's Land first runs leg.py land until every copy is landed or current. A
    vault-only chain (`chain_copies: []`), or a note with none, passes."""
    pairs = copies_read(chain)[0]
    if not pairs:
        return
    for r in chain.counted():
        if r.state != "done" or r.note is None:
            continue
        for top, sha in rr._leg_tops(r.note, "leg_head"):
            hit = _pair(pairs, top, side=1)
            if hit is None:
                continue
            P = hit[0]
            d = default_branch(P)
            if d is None:
                raise Refuse(1, f"[[{r.slug}]] cannot land: {P} has no default branch resolved (origin/HEAD, main or "
                                "master): fix that checkout, then run leg.py land (legs.md § Complete's Land first); "
                                "nothing written")
            if not is_ancestor(P, sha, f"refs/heads/{d}"):
                raise Refuse(1, f"[[{r.slug}]] is not on {d} in {P}: run leg.py land first (legs.md § Complete's Land "
                                "first); nothing written")


def completion_gate(chain):
    """complete's refusal (ADR 0055): a `completion_verifier:` its reader refuses, or one whose completion verify is not
    decided (green, flake or red), is exit 1 with nothing written."""
    try:
        verifier, _bootstrap, _timeout = rr._completion_config(chain.note)
    except rr.CompletionValueError as e:
        raise Refuse(1, f"completion verify: {e}: fix the note; nothing written")
    if verifier:
        state, attempt, _last, _streak = rr._completion_state(chain.note)
        if state not in rr.COMPLETION_DECIDED:
            raise Refuse(1, f"the completion verify is not decided ({state}, attempt {attempt}): run legs.md § "
                            "Complete's completion verify first, or remove the note's completion_verifier: to "
                            "complete without it; nothing written")


def completion_of(ctx, chain):
    """The decided completion verify as {state, summary, followup} and the fix task's path to commit (a red's, in the
    tasks root), or (None, None) when the note declares no `completion_verifier:` (completion_gate passed first)."""
    verifier, _bootstrap, _timeout = rr._completion_config(chain.note)
    if not verifier:
        return None, None
    state, _attempt, last, _streak = rr._completion_state(chain.note)
    found = rr._find_note(ctx.tasks, f"{rr.COMPLETION_RED_PREFIX}{ctx.slug}") if state == "red" else None
    followup = found.stem if found else None
    commit = found if found is not None and found.parent == ctx.tasks else None
    return {"state": state, "summary": rr._completion_summary(state, last, verifier, followup),
            "followup": followup}, commit


def release_gate(chain, error):
    """complete's refusal (ADR 0089 d6): a declared `release:` whose release is not decided is exit 1 with nothing
    written, unless `error` (--release-error) names the --run that could not record it and nothing is in flight. A decided
    release passes whatever its value reads as now; `error` beside one, or with no release at all, is refused."""
    declared, _command = rr._release_command(chain.note)
    st = rr._release_state(chain.note) if declared else None
    if error is not None and (st is None or st.last):
        raise Refuse(1, (f"the release is decided ({st.state})" if st else "the note declares no release:")
                     + ": close without --release-error; nothing written")
    if st is None or st.last:
        return
    running = rr._release_running(chain.note)
    if error is None or running:
        raise Refuse(1, f"the release is not decided ({'in-flight' if running else 'run'}): run legs.md § Complete's "
                        "release first, or remove the note's release: to complete without it"
                     + ("" if running else "; --release-error is for a `release --run` that exited 1 twice")
                     + "; nothing written")


def release_of(ctx, chain, error, landing):
    """The release as {state, summary, followup}, its fix task's path to commit (in the tasks root) and the lines the land
    follow-on gains, or (None, None, []) when the note declares no `release:` (release_gate passed first). `error`: the
    fix task is filed here, unless a dry run. `landing`: a land follow-on is being filed, so a release held on those
    commits has its re-run rule there, never in the summary line."""
    declared, command = rr._release_command(chain.note)
    if not declared:
        return None, None, []
    stem = f"{rr.RELEASE_RED_PREFIX}{ctx.slug}"
    rule = rr._release_rerun_rule(command)
    if error is not None:
        why, summary = reason_text(error, 300), f"Release: not recorded: {reason_text(error, 300)}"
        try:
            if rr._find_note(ctx.tasks, stem) is None and not ctx.dry:
                rr._write_release_red(ctx.tasks / f"{stem}.md", chain.note, ctx.slug, command,
                                      why, rule, ctx.now, recorded=False)
            state = {"state": "not-recorded", "summary": f"{summary}; fix task [[{stem}]]", "followup": stem}
        except OSError as e:
            state = {"state": "not-recorded", "summary": f"{summary}; no fix task filed: {e}. {rule}", "followup": None}
        st = None
    else:
        st = rr._release_state(chain.note)
    found = rr._find_note(ctx.tasks, stem) if st is None or st.state == "red" else None
    commit = found if found is not None and found.parent == ctx.tasks else None
    if st is None:
        return state, commit, []
    followup = found.stem if found else None
    carried = rr._release_carried(ctx.tasks, ctx.slug)
    more = ["", f"The release of [[{ctx.slug}]] is held until they are. {rule}"] if (
        st.state == "held" and landing and not carried) else []
    return {"state": st.state, "followup": followup,
            "summary": rr._release_summary(st, command, followup, carried=carried or bool(more))}, commit, more


# The land follow-on's own lines (_complete's), and land-chain.py's (`land_done_line`) once a rollout landed them. Whole
# lines, so anything a person added, a sentence at a row's end included, is no form of theirs. A register-listed repo's
# row (`listed <slug>: <words>`) is left out on purpose: its reason is free text, which an added sentence reads like.
LAND_TITLE = "# Land the serial chain's commits"
LAND_INTRO = ("finished, but some of its tasks' `Task:` commits are not on origin. ADR 0028 lands only close-out commits "
              "on its own, so these wait for you")
LAND_WAITS = (", or for the next rollout they would stop, which lands them itself:", ":")   # now, and before p80-1
LAND_ACT = "open a PR from them, or push them"
LAND_COPY_ROW = re.compile(
    r"- `[^`]+` \(`(?P<br>[^`]+)` of `(?P<P>[^`]+)`\): "
    r"(?:merge `(?P=br)` into (?P<dn>`[^`]+`|its default branch) there \(with (?P=dn) checked out: "
    r"`git -C (?P=P) merge (?P=br)`\), then|`(?P=br)` is already on (?:`[^`]+`|its default branch):) "
    rf"(?:{LAND_ACT}(?: \(`(?P=P)` is on `[^`]+`, not `[^`]+`\))?|check the landing route \(.+\), then {LAND_ACT}"
    r"|it goes no further: not landed: (?:swept by the daily sweep|no GitHub origin))")
LAND_SHA_ROW = re.compile(r"  - `(?P<sha>[0-9a-f]{12})` .+ \(\[\[[^\[\]]+\]\]\)")
LAND_DONE = "## Done"
LAND_DONE_ROW = re.compile(r"- \d{4}-\d{2}-\d{2}: `[^`]+` is on origin/\S+(?: by \S+)?(?:, landed for \[\[[^\[\]]+\]\])?")


def land_done_line(day, top, d, url=None, rollout=None):
    """land-chain.py's `## Done` line on a land follow-on: which checkout's commits landed, by which PR and for which
    rollout, each when it is known."""
    return (f"- {day}: `{top}` is on origin/{d}" + (f" by {url}" if url else "")
            + (f", landed for [[{rollout}]]" if rollout else ""))


def land_followup_rest(text):
    """The body lines of a land follow-on that neither _complete nor land_done_line wrote: what a person added, so
    land-chain.py leaves such a note open."""
    link = r"\[\[[^\[\]]+\]\]"
    own = [re.escape(LAND_TITLE), "## Notes", LAND_DONE, LAND_COPY_ROW, LAND_SHA_ROW, LAND_DONE_ROW,
           *(rf"{link} {re.escape(LAND_INTRO + w)}" for w in LAND_WAITS),
           rf"The release of {link} is held until they are\. {re.escape(rr.RELEASE_RULE_HEAD)}.*"]
    body = re.sub(r"\A---\n.*?\n---\n", "", text, count=1, flags=re.S)
    return [ln for ln in body.split("\n") if ln.strip() and not any(re.fullmatch(p, ln.rstrip()) for p in own)]


def _complete(ctx, a, chain, leg, plans, dispositions, items, out, line):
    n = leg["n"]
    completion, red_path = completion_of(ctx, chain)
    written, chain_lines, followups = [], [], []
    # A Chain copy's commits off its primary's default branch need their merge there, whatever its route; leg.py land
    # has put every done task's there before Complete (landed_gate), so a copy files only the origin half, unless a
    # commit is still off that branch (ADR 0067 d3).
    need = [p for p in plans if p[3]]
    release, release_path, held_lines = release_of(ctx, chain, a.release_error, landing=bool(need))
    land_name = None
    if need:
        body = [LAND_TITLE, "", f"[[{ctx.slug}]] {LAND_INTRO}{LAND_WAITS[0]}", ""]
        for top, kind, detail, commits, copy in need:
            act = LAND_ACT
            b, od = land_target(kind, detail)
            P, br, d = copy["checkout"], copy["branch"], copy["default"]
            dn = f"`{d}`" if d else "its default branch"
            tail = (act if kind == "landable" else f"it goes no further: not landed: {detail}" if kind == "deferred"
                    else f"{act} (`{P}` is on `{b}`, not `{od}`)" if kind == "held"
                    else f"check the landing route ({detail}), then {act}")
            merge = (f"merge `{br}` into {dn} there (with {dn} checked out: `git -C {P} merge {br}`), then"
                     if copy["offDefault"] else f"`{br}` is already on {dn}:")
            body.append(f"- `{top}` (`{br}` of `{P}`): {merge} {tail}")
            for sha, subj, task in commits:
                body.append(f"  - `{sha[:12]}` {subj} ([[{task}]])")
        body += held_lines
        base = f"{project_of(ctx)}-followup-land-chain-{ctx.date}"
        land_name, land_path = write_followup(ctx, chain, base, "Land the serial chain's commits", body)
        written.append(land_path)
        followups.append(land_name)
        set_pointer(chain.note, None, land_name, "land the chain's commits")
        log_line(chain.note, leg_line(ctx, n, f"follow-on [[{land_name}]] (land)"))
    for top, kind, detail, commits, copy in plans:
        od = land_target(kind, detail)[1]
        head, d, off = f"{top} ({copy['branch']} of {copy['checkout']})", copy["default"], copy["offDefault"]
        dn = d or "its default branch"
        stuck = (f"; stuck: {detail}" if kind == "stuck" else f"; not landed: {detail}" if kind == "held" else "")
        if off:
            chain_lines.append(f"{head}: {len(off)} not on {dn}{stuck} → [[{land_name}]]")
        elif kind == "stuck" and commits:
            chain_lines.append(f"{head}: all on {dn}{stuck} → [[{land_name}]]")
        elif commits:
            chain_lines.append(f"{head}: all on {dn}, {len(commits)} not on origin/{od}{stuck} → [[{land_name}]]")
        elif kind in ("deferred", "held"):
            chain_lines.append(f"{head}: all on {dn}; not landed: {detail}, nothing filed")
        else:
            chain_lines.append(f"{head}: all on {dn}" + (f" and origin/{od}" if kind == "landable" else ""))
    log_line(chain.note, leg_line(ctx, n, line))
    chain.note.set("status", "done")
    chain.note.set("completed", ctx.date, after=("status",))
    items = post_items(chain.note)
    disp = []
    for i in items:
        if i["k"] in dispositions:
            disp.append(f"{i['k']}. {dispositions[i['k']]}")
        elif i["pointer"]:
            disp.append(f"{i['k']}. → [[{i['pointer']}]]")
    # this Leg's earlier follow-ons, filed by file-followup before close
    for e in chain.log:
        if e["n"] == n and e["kind"] == "follow-on" and e["slug"] and e["slug"] not in followups:
            followups.append(e["slug"])
    content = leg_summary(parse_log(chain.note), n, ctx)
    if completion:
        content.append(f"- {completion['summary']}")
    if release:
        content.append(f"- {release['summary']}")
    content += [f"- {l.strip()}" if not l.strip().startswith("- ") else l.strip() for l in a.log_line]
    content.append("- Post-rollout items: " + ("; ".join(disp) if disp else "none"))
    if chain_lines:
        content += [f"- Chain commits: {l}" for l in chain_lines]
    else:
        content.append("- Chain commits: none")
    content.append(f"- Reflection: {reason_text(a.reflection, 300)}")
    chain.note.append_section(COMPLETION_LOG, "\n".join(content))
    prog = chain.progress(n)
    out.update(progress=prog, needs_you=[], followups=followups,
               status_line=status_line(ctx.slug, prog, "done"), dryRun=ctx.dry)
    if completion:
        out["completionVerify"] = completion
    if release:
        out["release"] = release
    if ctx.dry:
        out.update(archived=None, committed=False)
        return out
    save(ctx, chain.note)
    rr._lease_drop(ctx.slug)   # p36-7: the last Leg's close drops its lease
    dest = ctx.tasks / "Archive" / "Rollouts" / ctx.rollout.name
    dest.parent.mkdir(parents=True, exist_ok=True)
    vault = ctx.vault
    tracked = git(vault, "ls-files", "--error-unmatch", "--", str(ctx.rollout)).returncode == 0
    moved = False
    if tracked:
        moved = git(vault, "mv", "--", str(ctx.rollout), str(dest)).returncode == 0
    if not moved:
        os.rename(ctx.rollout, dest)
        tracked = False
    paths = [str(dest)] + [str(ctx.tasks / f"{f}.md") for f in followups if (ctx.tasks / f"{f}.md").exists()]
    paths += [str(p) for p in (red_path, release_path) if p is not None and p.exists()]
    paths += [str(Path(os.path.expanduser(p)).resolve()) for p in a.also]
    committed = False
    if toplevel(str(vault)):
        add = git(vault, "add", "--", *paths)
        msg = (f"📝 docs(rollout): {ctx.slug} complete, archived\n\nThe serial chain's last Leg (Leg {n}) ran its "
               "Complete (execute legs.md § Complete).\n")
        if add.returncode == 0:
            cm = git(vault, "-c", "core.hooksPath=/dev/null", "commit", "-q", "-m", msg, "--",
                     *(paths + ([str(ctx.rollout)] if tracked else [])))
            committed = cm.returncode == 0
            if not committed:
                out["commitError"] = (cm.stderr or cm.stdout).strip()[:200]
        else:
            out["commitError"] = add.stderr.strip()[:200]
    out.update(archived=str(dest), committed=committed)
    return out


def cmd_handed(ctx, a):
    if sum((bool(a.started), bool(a.manual), bool(a.listed))) != 1:
        raise Usage("handed takes exactly one of --started <id>, --manual <why> and --listed")
    with Lock(ctx):
        chain = Chain(ctx)
        cands = [g for g in chain.legs.values() if (g["closed"] or "").startswith("handoff to Leg")
                 and (ctx.session == "unknown" or g["session"] in (ctx.session, "unknown", None))]
        if not cands:
            raise Refuse(1, "no Leg of this session closed with a handoff: run `leg.py close --outcome handoff` first")
        leg = max(cands, key=lambda g: g["n"])
        n = leg["n"]
        m = re.match(r"handoff to Leg (\d+) in (\S+) from (.*)$", leg["closed"])
        nxt, alias, folder = (int(m.group(1)), m.group(2), m.group(3)) if m else (n + 1, "?", "?")
        pairs = copies_read(chain)[0]   # the Leg log names the Queue folder; the next Leg opens in its Chain copy
        folder = (sc.copy_folder(folder, pairs) if pairs and m else None) or folder
        stamped = False
        # The first logged hand-over wins: once one is logged a handed of any form writes nothing (no line, no stamp, so
        # a stamp Lachy removed is never added back) and prints the logged form's line.
        if leg["handover"] is None and not ctx.dry:
            if a.started:
                text = f"hand-over: started {a.started.strip()}"
            elif a.manual:
                text = f"hand-over: manual ({reason_text(a.manual, 200)})"
            else:
                text = "hand-over: listed"   # P44-4: the chain waits on the Waiting list; the Stage opens Leg N+1
                if not rr._start_unattended(chain.note):
                    chain.note.set(rr.START_KEY, rr.START_UNATTENDED, after=("status",))
                    stamped = True
            log_line(chain.note, leg_line(ctx, n, text))
            save(ctx, chain.note)
            chain = Chain(ctx)
            leg = chain.legs[n]
        form = leg["handover"] or ("started" if a.started else "manual" if a.manual else "listed")
        listed = unlisted = None
        if not ctx.dry:
            got = begin_wait_listed(ctx, chain)
            listed, unlisted = got["listed"], got.get("unlisted")
        prog = chain.progress(n)
        if form.startswith("started"):
            line = status_line(ctx.slug, prog, "done", f"handed off to Leg {nxt}")
        elif form.startswith("manual"):
            line = status_line(ctx.slug, prog, "halted", f"manual handoff: Leg {nxt} in {alias} from {folder}")
        elif listed is False:
            line = status_line(ctx.slug, prog, "halted", f"hand-over not listed: {unlisted}")
        else:
            line = status_line(ctx.slug, prog, "done", f"listed Leg {nxt} on the Waiting list")
        return {"verb": "handed", "rollout": ctx.slug, "leg": n, "handover": leg["handover"], "status_line": line,
                "listed": listed, "unlisted": unlisted, "stamped": stamped, "dryRun": ctx.dry}


def cmd_clear_halt(ctx, a):
    with Lock(ctx):
        chain = Chain(ctx)
        halt = chain.halt()
        if halt is None:
            raise Refuse(1, "no halt stands: nothing to clear")
        if not ctx.dry:
            log_line(chain.note, f"- {ctx.stamp} halt cleared: {reason_text(a.reason, 200)}")
            save(ctx, chain.note)
        return {"verb": "clear-halt", "rollout": ctx.slug, "cleared": halt[0], "leg": halt[1], "dryRun": ctx.dry}


# ---- status and restarted (/thread:status § 5, /thread:repair § 7) ---------------------------------------------------

OUTCOME_WORDS = (("handoff to Leg", "handoff"), ("chain complete", "complete"), ("chain stuck", "stuck"),
                 ("chain idle", "idle"),
                 ("stopped:", "stopped"), ("halted:", "halted"), ("lost", "lost"))


def leg_outcome(closed):
    """A Leg's close line as one word (OUTCOME_WORDS), or None while it is open."""
    if closed is None:
        return None
    return next((w for prefix, w in OUTCOME_WORDS if closed.startswith(prefix)), "other")


def dependants(chain, row):
    """The row's dependants (the module docstring's): transitive, through `merged_into:` tombstones, in Queue order."""
    cands = [r for r in chain.counted() if r.state != "done" and r.note is not None]
    keys, found = {row.slug.lower()}, set()
    grew = True
    while grew:
        grew = False
        for d in cands:
            k = d.slug.lower()
            if k in keys:
                continue
            if any(rr._fold_unit(e, chain.index)[0].lower() in keys for e in rr._dep_entries(d.note)):
                keys.add(k)
                found.add(k)
                grew = True
    return [{"slug": r.slug, "state": r.state, "owner": rr._scalar(r.note.get("owner")) or None}
            for r in chain.rows if r.slug.lower() in found]


def pending_gates(note):
    out = []
    for g in note.section_text(GATES_PENDING).split("\n"):
        g = re.sub(r"^[-*]\s+", "", g.strip())
        if g:
            out.append(g)
    return out


def row_held(chain, r, contend=None):
    """Why next holds row r, or None: its dependencies (holds_of), else the rank's reason (ADR 0067 d9), from contend."""
    if r.state == "missing":
        return "note not found"
    if r.note is None:
        return None
    if r.state == "running" and owner_leg(r.note) is None and rr._valued(r.note.get("owner")):
        return f"in progress ({rr._scalar(r.note.get('owner'))})"
    if r.state == "queued" or (r.state == "running" and not rr._valued(r.note.get("owner"))):
        why = holds_of(chain, r)
        h = ((contend or {}).get("held") or {}).get(r.slug.lower())
        if not why and h is not None:
            why = [h["why"]]
        return "; ".join(why) or None
    return None


def row_json(chain, r, contend=None):
    note = r.note
    out = {"n": r.i + 1, "slug": r.slug, "state": r.state, "status": (rr._status(note) or None) if note else None,
           "owner": (rr._scalar(note.get("owner")) or None) if note else None, "leg": None,
           "launch": r.launch if r.alias else None, "fix": None, "fixes": None, "held": row_held(chain, r, contend),
           "deps": [],
           "dependants": [], "setAside": None}
    if note is None:
        return out
    k = rr._scalar(note.get("leg"))
    out["leg"] = int(k) if k.isdigit() else None
    out["fix"] = rr._wikilink_slug(rr._scalar(note.get("verifies"))) or None
    out["fixes"] = rr._wikilink_slug(rr._scalar(note.get("fixes"))) or None
    out["deps"] = [rr._fold_unit(e, chain.index)[0] for e in rr._dep_entries(note)]
    if r.state not in ("done", "deferred", "other"):
        out["dependants"] = dependants(chain, r)
    if r.state == "set-aside":
        st = rr._status(note)
        if st == "gate-pending":
            gates = pending_gates(note)
            summary = "gated input awaiting sign-off: " + ("; ".join(gates) or "none listed")
        else:
            gates = []
            summary = note.latest_run_text(rr.BLOCKED_SECTIONS.get(st, BLOCKER)).split("\n")[0].strip()
        out["setAside"] = {"status": st, "summary": summary, "gates": gates, "fingerprint": rr._block_fingerprint(note)}
    return out


def legs_json(chain):
    out = []
    for n in sorted(chain.legs):
        g = chain.legs[n]
        own = [e for e in chain.log if e["n"] == n]
        # A lost Leg's `closed: lost` line is its taker's, written at the take-over: never this Leg's own activity.
        mine = [e for e in own if not (e["kind"] == "closed" and e["rest"].split(":", 1)[1].strip().startswith("lost"))]

        def tasks(kind):
            return [{"task": e["slug"], "at": e["stamp"]} for e in own if e["kind"] == kind and e["slug"]]

        took = []
        for e in own:
            m = re.search(r"\(inherited from Leg (\d+)\)", e["rest"]) if e["kind"] == "took" and e["slug"] else None
            if m:
                took.append({"task": e["slug"], "at": e["stamp"], "from": int(m.group(1))})
        aside = []
        for e in own:
            m = re.match(r"^set aside \[\[[^\]]*\]\] \(([^)]*)\)", e["rest"]) if e["kind"] == "set aside" else None
            if m and e["slug"]:
                item = {"task": e["slug"], "at": e["stamp"], "status": m.group(1)}
                w = WAITS_ON_RE.search(e["rest"]) if m.group(1) == "open" else None
                if w:   # a named wait (ADR 0090 d1): only on an `(open)` line, so a block's reason never reads as one
                    item["waitsOn"] = [rr._wikilink_slug(x) for x in LINK_RE.findall(w.group(1))]
                aside.append(item)
        smoke = [{"task": e["slug"], "at": e["stamp"], "result": e["rest"].split("]]", 1)[-1].strip()}
                 for e in own if e["kind"] == "smoke" and e["slug"]]
        reverted = []
        for e in own:
            m = re.match(r"^reverted (\S+) in (.*)$", e["rest"]) if e["kind"] == "reverted" else None
            if m:
                reverted.append({"sha": m.group(1), "top": m.group(2), "at": e["stamp"]})
        kept = []
        for e in own:
            m = re.match(r"^kept (\S+) in (.*?): (.*)$", e["rest"]) if e["kind"] == "kept" else None
            if m:   # p71-2: a commit a set-aside could not revert
                kept.append({"sha": m.group(1), "top": m.group(2), "why": m.group(3), "at": e["stamp"]})
        out.append({"n": n, "owner": f"leg-{n}", "session": g["session"], "alias": g["alias"], "folder": g["folder"],
                    "began": g["began"], "closed": g["closed"], "closedStamp": g["closedStamp"],
                    "outcome": leg_outcome(g["closed"]), "handover": g["handover"], "tookOver": g["tookOver"],
                    "lastAt": mine[-1]["stamp"] if mine else None, "claimed": tasks("claimed"), "took": took,
                    "done": tasks("done"), "setAside": aside, "smoke": smoke, "filed": tasks("filed"),
                    "reverted": reverted, "kept": kept, "followOns": tasks("follow-on")})
    return out


def cleared_json(chain):
    """Every `halt cleared:` line as {at, reason, leg}: leg is the halted Leg it cleared (the latest `closed: halted:`
    line before it)."""
    out, halted = [], None
    for e in chain.log:
        if e["kind"] == "closed" and leg_outcome(e["rest"].split(":", 1)[1].strip()) == "halted":
            halted = e["n"]
        elif e["kind"] == "halt cleared":
            out.append({"at": e["stamp"], "reason": e["rest"], "leg": halted})
    return out


def stall_of(chain, open_leg):
    """The stall (the module docstring's): claimed rows of a closed or absent Leg, with no Leg open; else None."""
    if open_leg is not None:
        return None
    claimed = []
    for r in chain.rows:
        if r.state != "running" or r.note is None:
            continue
        k = owner_leg(r.note)
        if k is None:
            continue
        g = chain.legs.get(k)
        if g is None or g["closed"] is not None:
            claimed.append({"task": r.slug, "owner": f"leg-{k}", "leg": k,
                            "legOutcome": leg_outcome(g["closed"]) if g else "absent"})
    if not claimed:
        return None
    held = ", ".join(f"[[{c['task']}]] (leg-{c['leg']}, {c['legOutcome']})" for c in claimed)
    return {"claimed": claimed,
            "why": f"no Leg is open, yet {held} is claimed: the next Leg inherits it, and nothing starts that Leg"}


def first_act(plan):
    """What a fresh Leg does first, in a hand-over's or a restart's `tldr`: the next row, or a land review (p80-2)."""
    if plan["action"] == "review":
        return f"runs the land review of merge {plan['merge'][:12]}, resolved by hand in its Chain copy"
    return "picks up at the next row"


def restart_of(ctx, chain, plan, n, open_leg, halt, restarted, lapsed=False):
    """The restart (the module docstring's) from a fresh Leg N's contention-aware plan (status's freshRank), or None. A
    `wait` (ADR 0067 d9) is built from its row, as a claim is, and a `review` (p80-2) from its launch, `task` null. `lapsed` (P36-15, waiting_listed's alone): the open Leg's
    Leg lease reads lapsed, so it blocks nothing and the take-over prompt stands; status passes none, so its restart
    still names the open Leg for repair's (d)."""
    if plan["action"] not in ("finish", "claim", "wait", "review", "complete"):
        return None
    take = open_leg is not None
    first, _, rest = leg_prompt(ctx, n).partition("\n")
    prompt = f"{first} --take-over\n{rest}" if take else f"{first}\n{rest}"
    prog = chain.progress()
    out = {"leg": n, "title": leg_title(ctx, n), "prompt": prompt, "takeOver": take}
    pairs, bad = copies_read(chain)   # a Chain copy's chain opens each Leg in its row's folder inside the copy
    if plan["action"] == "complete":
        last = chain.legs.get(chain.last_n()) if chain.legs else None
        folder = (last or {}).get("folder")
        mapped = sc.copy_folder(folder, pairs) if folder and pairs else None
        cwd = os.path.realpath(mapped or os.path.expanduser(folder)) if folder else os.path.realpath(ctx.vault)
        out.update(tldr=(f"Leg {n} of the {project_of(ctx)} serial chain. All {prog['total']} tasks are done; it runs "
                         "the chain's Complete."),
                   cwd=cwd, harness=None, launch=None, task=None, anyLaunch=True)
    else:
        row = plan["row"]
        lead = "takes over the open Leg and " if take else ""
        mapped = sc.copy_folder(row.folder, pairs) if pairs and row.folder else None
        out.update(tldr=(f"Leg {n} of the {project_of(ctx)} serial chain. {prog['done']} of {prog['total']} tasks are "
                         f"done; it {lead}{first_act(plan)}."),
                   cwd=os.path.realpath(mapped or os.path.expanduser(row.folder)), harness=launch_harness(row.alias),
                   launch=chain_launch(pairs, row.alias, row.folder), task=row.slug, anyLaunch=False)
    blocked = None
    listed = restarted is not None and restarted["how"] == "listed"   # repair listed the chain (P44-4): no session
    if halt is not None:
        blocked = "halt"
    elif restarted is not None and not listed:
        blocked = f"restart Leg {restarted['leg']} ({restarted['how']})"
    elif take and not lapsed:
        blocked = f"open Leg {open_leg['n']} (session {open_leg['session'] or 'unknown'})"
    elif chain.legs and not listed:
        blocked = handover_session(chain)
    if blocked is None and bad:
        blocked = f"chain_copies: {bad}: fix the note"
    elif blocked is None and mapped and not os.path.isdir(out["cwd"]):
        hit = next(((c, p) for c, p in pairs if mapped == p or mapped.startswith(p.rstrip("/") + "/")), None)
        blocked = (f"chain copy missing: {hit[1] if hit else mapped} (leg.py copies --rollout "
                   f"{os.path.realpath(ctx.rollout)} remakes it)")
    out["blockedBy"] = blocked
    return out


def chain_emptied(chain):
    """Whether every row has left the chain (ADR 0090 d4): its Queue has rows and none is counted (each deferred out of
    it, folded or dropped). chain_state's `empty` and reconcile-rollout.py defer's emptied-chain line read it, its one
    copy."""
    return bool(chain.rows) and not chain.counted()


def chain_state(chain, inc, paused, superseded, halt, restarted, open_leg, stall, fresh):
    """The chain state (the module docstring's): the first that matches."""
    st = rr._status(chain.note)
    last = chain.legs.get(chain.last_n()) if chain.legs else None
    counted = chain.counted()
    if st == "done":
        return "complete"
    if st == "dropped":
        return "dropped"
    if superseded:
        return "superseded"
    if inc:
        return "incomplete"
    if paused:
        return "paused"
    if halt is not None:
        return "halted"
    if restarted is not None:
        return "restarting"
    if open_leg is not None:
        return "live"
    if last is not None and leg_outcome(last["closed"]) == "handoff":
        return "awaiting-successor"
    if chain_emptied(chain):
        return "empty"   # ADR 0090 d4: every row has left the chain; it holds nothing, and repair drops it
    if counted and all(r.state == "done" for r in counted):
        return "completable"
    if last is not None and leg_outcome(last["closed"]) == "stopped":
        return "stopped"
    if stall is not None:
        return "stalled"
    if fresh["action"] == "idle":
        return "idle"   # p60-5: off the Waiting list until its earliest `scheduled:` date, then ready (or not-started)
    if not any(g["began"] for g in chain.legs.values()):
        return "not-started"
    if fresh["action"] == "stuck":
        return "stuck"
    return "ready"


# The chain states the Waiting list lists (ADR 0076 d3; waiting_listed): never one that needs Lachy or has a Leg.
WAITING_STATES = ("not-started", "ready", "awaiting-successor", "completable")


def handover_session(chain):
    """The session a last Leg closed with a handoff still holds (restart_of's blockedBy and leg_session_of read it):
    `closing Leg <N> (session <id|unknown>)` while no hand-over line is logged (P44-4: its /thread:close writes the
    hand-over last, so close-outs still land in its Chain copy), `handover started <id>` once it handed off to a started
    session that has not begun, else None (a `manual (…)` or `listed` hand-over holds no session; no handoff)."""
    last = chain.legs.get(chain.last_n()) if chain.legs else None
    if last is None or leg_outcome(last["closed"]) != "handoff":
        return None
    ho = last["handover"]
    if ho is None:
        return f"closing Leg {last['n']} (session {last['session'] or 'unknown'})"
    if ho.startswith("started "):
        return f"handover started {ho[len('started '):].strip()}"
    return None


def manual_handover(chain):
    """The reason of a manual hand-over the last Leg closed with (`hand-over: manual (<why>)`), else None."""
    last = chain.legs.get(chain.last_n()) if chain.legs else None
    if last is None or leg_outcome(last["closed"]) != "handoff":
        return None
    m = re.match(r"manual \((.*)\)$", last["handover"] or "")
    return m.group(1) if m else None


def leg_session_of(chain, read):
    """The chain's Leg session (ADR 0076 d3: a Leg holds a place from its start), the one copy unfinished-rollout.py's
    leg_session (the room's count) and waiting_listed read, the first that holds: `open Leg <K>` (an open Leg); a
    standing restart, `restart Leg <N> (<how>)` when `pending` or `started`, none when `listed` (repair listed the chain,
    P44-4: the hand-over below is then not read; a manual one starts none and reads on); `closing Leg <N> (session
    <id|unknown>)` (a last Leg closed with a handoff and no hand-over line yet, P44-4); `handover started <id>` (a last
    Leg handed off to a `started` session that has not begun); else None (a `manual (…)` or `listed` hand-over holds
    no session). `read` is chain_read's (its open_leg and restarted). A begin wait writes nothing, so a session that
    took one still reads here (P41-3)."""
    if read["open_leg"] is not None:
        return f"open Leg {read['open_leg']['n']}"
    restarted = read["restarted"]
    if restarted is not None and restarted["how"] in ("pending", "started"):
        return f"restart Leg {restarted['leg']} ({restarted['how']})"
    if restarted is not None and restarted["how"] == "listed":
        return None
    return handover_session(chain)


def open_leg_lapsed(ctx, chain, read, leases=None):
    """Whether the chain's open Leg's Leg lease reads lapsed (P36-15; reconcile-rollout.py's _Leases, its Leg rule: 90
    min after its last write, 180 for a waiting one, a later boot or wake restarting it): its session died without
    `leg.py close`. No open Leg, no lease file and an unreadable one read False (a Leg on an older snapshot writes none,
    so it stands). `leases` is the caller's _Leases at its own now (unfinished-rollout.py's `waiting`, whose ctx has
    none); without one it reads at ctx.now. The one copy unfinished-rollout.py's room (leg_session) and waiting_listed
    read; a room stop's lease (`room_stop: true`) reads lapsed here too, so the room frees its place, and only
    waiting_listed keeps that parked Leg off the list."""
    if read["open_leg"] is None:
        return False
    leases = leases if leases is not None else rr._Leases(ctx.now)
    return leases.state(ctx.slug, chain.note, leg=True)["state"] == "lapsed"


def waiting_listed(ctx, chain, read, leases=None):
    """Whether unfinished-rollout.py's `waiting` lists the chain (ADR 0076 d3), the one copy of its rule, which begin's
    begin wait, status and handed read too (P41-3, P44-4): (restart, None) when it does (restart_of's, for its next
    Leg), else (None, why not), the first that holds: `no start: unattended`; `its Leg session stands (<s>)`
    (leg_session_of: an open Leg whose Leg lease has not lapsed, or a closing one, keeps a chain off the list; a
    closing Leg's lapse is never read here); `its chain reads <state>` (a state off WAITING_STATES, but `restarting` on
    a standing restart `listed`, repair's listing, P44-4, and `live` on an open Leg whose lease lapsed, P36-15); `a
    manual hand-over stands (Leg <N>: <why>)` (no restart standing and the last Leg handed off by hand: its paste-ready
    prompt is its one start path, until a Leg begins or repair's `restarted --listed` supersedes it, P44-4); `no Leg
    acts next`; `blocked by <restart.blockedBy>`. An open Leg whose Leg lease reads lapsed (open_leg_lapsed, at
    `leases` or ctx.now, P36-15) is no Leg session: its session died without `leg.py close`, so the chain is listed
    with restart_of's `--take-over` prompt (the Stage passes it verbatim) and the Waiting list restarts it, no
    /thread:repair needed. But a lapsed lease a room stop marked (`next --waiting "room stop: …"` sets its `room_stop`,
    every later write carries it, and only a begin drops it: leg_lease) still stands, `its Leg session stands (open
    Leg <K>, room-stopped)`: that session is parked, not dead, and the Stage's re-send resumes it (legs.md § Room
    stop); one whose session died is /thread:repair's to take over. The hold (held_by) is `waiting`'s own, never a
    reason to leave the list."""
    if not rr._start_unattended(chain.note):
        return None, "no start: unattended"
    lapsed = open_leg_lapsed(ctx, chain, read, leases)
    if lapsed and rr._lease_read(ctx.slug)[7]:
        return None, f"its Leg session stands ({leg_session_of(chain, read)}, room-stopped)"
    session = leg_session_of(chain, {**read, "open_leg": None} if lapsed else read)
    if session is not None:
        return None, f"its Leg session stands ({session})"
    restarted = read["restarted"]
    if read["state"] not in WAITING_STATES and not (read["state"] == "restarting" and restarted is not None
                                                    and restarted["how"] == "listed") \
            and not (read["state"] == "live" and lapsed):
        return None, f"its chain reads {read['state']}"
    manual = manual_handover(chain) if restarted is None else None
    if manual is not None:
        return None, f"a manual hand-over stands (Leg {chain.last_n()}: {manual})"
    restart = restart_of(ctx, chain, read["fresh"], read["n_next"], read["open_leg"], read["halt"], read["restarted"],
                         lapsed=lapsed)
    if restart is None:
        return None, "no Leg acts next"
    if restart["blockedBy"] is not None:
        return None, f"blocked by {restart['blockedBy']}"
    return restart, None


def begin_wait_listed(ctx, chain):
    """A begin wait's `listed` and `unlisted` (P41-3): {listed: True} when `waiting` lists the chain as begin leaves it
    (waiting_listed over chain_read: begin wrote nothing), else {listed: False, unlisted: <why>}, so legs.md § Begin
    lists an unlisted one as a needs-you item, since nothing begins it again (a chain that will not read is
    unlisted)."""
    try:
        _restart, why = waiting_listed(ctx, chain, chain_read(ctx, chain))
    except Refuse as e:
        why = f"its chain will not read ({reason_text(e.msg, 120)})"
    return {"listed": True} if why is None else {"listed": False, "unlisted": why}


# ---- the hold (ADR 0060) ---------------------------------------------------------------------------------------------

def _cell_tokens(r):
    """A Queue row's Surfaces cell as canonical tokens, or None when the cell is empty or holds a token parse_token
    refuses."""
    if not r.surfaces:
        return None
    try:
        return [sc.parse_token(t) for t in r.surfaces]
    except ValueError:
        return None


def _note_claim(chain):
    """The note's `surfaces:` as canonical tokens, or None (none, or one parse_token refuses: it reads as `any`)."""
    raw = sc.read_surfaces(chain.note)
    if not raw:
        return None
    try:
        return [sc.parse_token(t) for t in raw]
    except ValueError:
        return None


def unlanded_done(chain, r):
    """A Chain copy's done row not yet landed (ADR 0067 d3): the note carries a well-formed `chain_copies:` (a note
    with none, or a malformed one, reads False), and r is done, with `leg_claims:` (done's stamp), a non-empty `leg_head` and no `leg_landed:` (land's).
    Pure: hold_of reads it; land and Complete ask git, which counts a hand merge too."""
    if r.state != "done" or r.note is None:
        return False
    try:
        if sc.read_chain_copies(chain.note) is None:
            return False
    except ValueError:
        return False
    return (sc.read_list(r.note, "leg_claims") is not None and bool(rr._leg_tops(r.note, "leg_head"))
            and not rr._valued(r.note.get("leg_landed")))


def leg_claim_tokens(r):
    """A done row's `leg_claims:` as canonical tokens, bookkeeping aside (ADR 0067 d5), a malformed one skipped."""
    out, raw = [], (sc.read_list(r.note, "leg_claims") if r.note is not None else None) or []
    for x in raw:
        try:
            tok = sc.parse_token(x)
        except ValueError:
            continue
        if not sc.bookkeeping(tok) and tok not in out:
            out.append(tok)
    return out


def holder_tokens(chain, r):
    """What row r holds against another chain's claim (ADR 0067 d9): a row in progress its Surfaces cell (else the
    note's claim, else `any`); a done row not yet landed (unlanded_done) that cell plus its `leg_claims:`, bookkeeping
    aside; any other row nothing. Pure: one helper for hold_of's `holding` (begin's (O) holder half reads it) and
    rank_contention's holder rows, so the two count the same tokens."""
    if r.state == "running":
        return list(_cell_tokens(r) or _note_claim(chain) or [("any", "")])
    if unlanded_done(chain, r):
        toks = list(_cell_tokens(r) or _note_claim(chain) or [("any", "")])
        return toks + [t for t in leg_claim_tokens(r) if t not in toks]
    return []


# ---- what a set-aside row holds (p71-2, ADR 0090 § p71-2) ------------------------------------------------------------

STANDING_KEY = "leg_standing"   # set-aside's stamp: the places a set-aside row's work still stands in ("cell": unknown)
KEPT_KEY = "leg_kept"           # set-aside's stamp: `<top>@<sha40>` of each commit it could not revert, still standing
STANDING_CELL = "cell"          # the sentinel: the stamp could not say what stands, so the row holds its whole cell
ASIDE_WHY = {"never": "never begun", "none": "set aside, nothing standing", "work": "set aside, standing work",
             "legacy": "set aside, reverted by an older engine", "cell": "set aside, no standing record: its whole cell"}


def _top_item(item):
    """Whether a raw `<top>@<7-40 hex>` item reads as rr._leg_tops reads one (it skips any other)."""
    top, sep, sha = item.rpartition("@")
    return bool(sep and top and re.fullmatch(r"[0-9a-f]{7,40}", sha))


def whole_tops(note, key):
    """(rr._leg_tops of key, whether every raw item of it read): an item _leg_tops skips is a damaged record."""
    raw = sc.read_list(note, key) or []
    return rr._leg_tops(note, key), all(_top_item(x) for x in raw)


def aside_log(chain, r):
    """Row r's set-aside history in the Leg log (pure): {prev: a `set aside` line names it, claims: its `claimed` and
    `took` lines, since: one of those follows its latest `set aside` line (any, with none), last: that line's index}."""
    k = r.slug.lower()
    es = [(i, e) for i, e in enumerate(chain.log) if (e["slug"] or "").lower() == k]
    asides = [i for i, e in es if e["kind"] == "set aside"]
    claims = [i for i, e in es if e["kind"] in ("claimed", "took")]
    last = asides[-1] if asides else None
    return {"prev": bool(asides), "claims": len(claims), "last": last,
            "since": any(i > last for i in claims) if last is not None else bool(claims)}


def chain_primaries(chain):
    """The case-folded primary checkouts of the note's `chain_copies:` pairs ([] with none, or a malformed key)."""
    return {os.path.normpath(c).casefold() for c, _p in (copies_read(chain)[0] or [])}


def copied_token(t, prims):
    """Whether a token is a `repo:` token whose checkout is a Chain copy's primary: its work stands in the copy's
    commits (a revert undoes it), never in place."""
    c = sc.checkout_of(t) if t[0] == "repo" else None
    return c is not None and os.path.normpath(c[1]).casefold() in prims


def _aside_rule(chain, r):
    """What a set-aside row holds by the rule (ADR 0090 § p71-2), whatever its state: (tokens, why, exact). Pure: the
    note and the Leg log only. The first that matches:
      1. a `leg_standing:` key: its tokens (bookkeeping aside); any item parse_token refuses (the `cell` sentinel
         included) reads as the cell;
      2. no stamp and never claimed (no `leg_base:` key, no `claimed` or `took` line for it): nothing (`never begun`);
      3. no stamp, and its latest `set aside` line directly preceded, in the same Leg, by a `reverted` line (an older
         engine's --revert): the cell less its `repo:` tokens under a Chain copy's primary (vault, `ext:`, `any` and
         in-place `repo:` tokens stay held);
      4. else the cell (a `leg_base` empty, damaged or whole with no record, an older engine's gate set-aside).
    exact is False when the reading is the cell for want of a record (rules 1's sentinel and 4): a stamp written from it
    is the sentinel. tokens is None only when that cell is empty or malformed."""
    cell = _cell_tokens(r)
    raw = sc.read_list(r.note, STANDING_KEY)
    if raw is not None:
        toks = []
        for x in raw:
            try:
                t = sc.parse_token(x)
            except ValueError:
                return cell, ASIDE_WHY["cell"], False
            if not sc.bookkeeping(t) and t not in toks:
                toks.append(t)
        return toks, ASIDE_WHY["work" if toks else "none"], True
    lg = aside_log(chain, r)
    if r.note.get("leg_base") is None and not lg["claims"]:
        return [], ASIDE_WHY["never"], True
    last = lg["last"]
    if last is not None and last > 0 and chain.log[last - 1]["kind"] == "reverted" and \
            chain.log[last - 1]["n"] == chain.log[last]["n"] and cell is not None:
        prims = chain_primaries(chain)
        return [t for t in cell if not copied_token(t, prims)], ASIDE_WHY["legacy"], True
    return cell, ASIDE_WHY["cell"], False


def aside_holds(chain, r):
    """(tokens, why) of a row the set-aside rule narrows (_aside_rule), else None, so the row holds its cell as any
    unlanded row does. Pure. It reads (i) a row set aside (`set-aside`), and (ii) a named wait (ADR 0090 d1): a queued
    row a dependency holds, stamped `leg_standing:`, whose latest `set aside` line has no `claimed` or `took` line
    after it. None for a row with no note, a row merely held behind another (X6), a `scheduled:` hold, a row in
    progress (owned or not), and a row whose cell is empty or malformed (hold_of's fail-closed path)."""
    if r.note is None or _cell_tokens(r) is None:
        return None
    if r.state == "queued":
        if sc.read_list(r.note, STANDING_KEY) is None or not dep_holds(chain, r):
            return None
        lg = aside_log(chain, r)
        if lg["last"] is None or lg["since"]:
            return None
    elif r.state != "set-aside":
        return None
    toks, why, _exact = _aside_rule(chain, r)
    return (toks, why) if toks is not None else None


def first_began(chain):
    """The Leg log's first `began:` stamp, raw, or None before Leg 1 (ADR 0067 d4's order reads it)."""
    return next((e["stamp"] for e in chain.log if e["kind"] == "began"), None)


UNDATED = 10 ** 9   # a never-begun chain's missing or malformed `captured:` sorts after every dated one


def _captured_ordinal(captured):
    """A `captured:` value's date as an ordinal (its first 10 characters, YYYY-MM-DD), else UNDATED."""
    s = rr._scalar(captured)[:10] if captured else ""
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
        return UNDATED
    try:
        return datetime.fromisoformat(s).date().toordinal()
    except ValueError:
        return UNDATED


def order_key(slug, began, rank=None, captured=None):
    """ADR 0067 d4's order, rank-led (d9): (tier, unstamped, -rank ts, rank n, t2, case-folded slug). tier 0 is a chain
    that began (its first `began:` stamp parses), 1 one that never began, so a running chain always sorts before an idle
    never-begun one; inside a tier a stamped chain (rank: serial-chains.py's read_estate_rank, {n, at, ts}) sorts before
    every unstamped one, a later pass before an earlier one, then the lower n. t2 is the began stamp in tier 0 (the first
    to begin), and in tier 1 the `captured:` date (the earlier schedule; a missing or malformed one sorts last). Slug
    order breaks what is left. Aging never enters it: begin and land keep one static total order. The one copy:
    unfinished-rollout.py's serial_waits, land's actual-claim check, rank_contention and estate-dispatch.py's rank-stamp
    read it."""
    ts = rr._parse_ts(began) if began else None
    tier, t2 = (0, ts.timestamp()) if ts is not None else (1, _captured_ordinal(captured))
    if rank:
        return (tier, 0, -rank["ts"], rank["n"], t2, slug.casefold())
    return (tier, 1, 0.0, 0, t2, slug.casefold())


def first_by(key_h, key_r):
    """Why H sorts before R in order_key's order, read at the first component that differs: the tier `began first`;
    the stamp, the pass or n `ranks above (estate rank <n>)`; t2 `began first` (tier 0) or `was scheduled first`
    (tier 1); else `comes first by slug (neither has begun | both began at the same stamp)`."""
    i = next((k for k in range(len(key_h)) if key_h[k] != key_r[k]), len(key_h))
    if i == 0:
        return "began first"
    if i in (1, 2, 3):
        return f"ranks above (estate rank {key_h[3]})"
    if i == 4:
        return "began first" if key_h[0] == 0 else "was scheduled first"
    return "comes first by slug (" + ("neither has begun" if key_h[0] == 1 else "both began at the same stamp") + ")"


def chain_rank(chain):
    """The chain's estate rank (serial-chains.py's read_estate_rank), or None: unstamped, or a malformed stamp."""
    return sc.read_estate_rank(chain.note, rr._parse_ts)


def rank_warn(chain):
    """A WARN's text when the note carries an estate rank key that read_estate_rank cannot read, else None."""
    raw = [rr._scalar(chain.note.get(k)) for k in sc.ESTATE_RANK_KEYS]
    if any(raw) and chain_rank(chain) is None:
        return (f"estate_rank: {raw[0] or '<none>'}, estate_rank_at: {raw[1] or '<none>'} is malformed: read as "
                "unstamped (ADR 0067 d9)")
    return None


def chain_key(chain, began=None):
    """order_key of a Chain: its slug, first `began:` (else `began`, the stamp a chain with no `began:` line reads as:
    rank_contention's own fresh-Leg view passes its now), estate rank and `captured:`."""
    return order_key(chain.ctx.slug, first_began(chain) or began, chain_rank(chain), chain.note.get("captured"))


def waits_of(chain, rows):
    """hold_of's `waits` (ADR 0090 d1, d2): one {row, on, rollout, why, kind} per dep_holds entry of each row with a
    note, in Queue order. `rollout`: for `task`, the rollout the unit's note names while rr._live_rollout reads it live,
    else null (nothing is building it); for `fix`, this chain (a self edge no walk follows); for `broken`, null."""
    out = []
    for r in rows:
        if r.note is None:
            continue
        for h in dep_holds(chain, r):
            ro = None
            if h["kind"] == "fix":
                ro = chain.ctx.slug
            elif h["kind"] == "task":
                entry = chain.index.get(h["on"].lower())
                value = entry[1].get("rollout") if entry is not None else None
                if value is not None and rr._live_rollout(chain.ctx.tasks, value):
                    ro = rr._wikilink_slug(rr._scalar(value))
            out.append({"row": r.slug, "on": h["on"], "rollout": ro, "why": h["why"], "kind": h["kind"]})
    return out


def hold_of(chain, read):
    """What the unfinished chain holds (the module docstring's *The hold*): {scope, why, held, released, unlanded,
    undone, pending, rows, warn, began, open, rank, captured, holding, waits, onlyWaits, byCell}, tokens in canonical
    text. A set-aside row (and a named wait) holds what aside_holds reads in place of its cell (p71-2), and `rows[]`
    says so ({holds, holdsWhy}); `byCell` {unlanded, scope} is the reading by the rule before p71-2 (every unlanded row
    its whole cell, any row in progress widening a stuck chain), which unfinished-rollout.py's legacy reader reads for
    a chain whose engine snapshot predates p71-2. Pure: no git, no subprocess (unfinished-rollout.py calls it
    in-process)."""
    fmt = lambda toks: [sc.fmt_token(t) for t in toks]  # noqa: E731
    claim = _note_claim(chain)
    whole = claim if claim is not None else [("any", "")]
    counted = chain.counted()
    undone_rows = [r for r in counted if r.state != "done"]
    pend_rows = [r for r in counted if unlanded_done(chain, r)]
    undone, undone_c, aside, bad = [], [], {}, None
    if not chain.rows:
        bad = "its ## Queue has no rows"
    for r in undone_rows:
        toks = _cell_tokens(r)
        if toks is None:
            bad = f"row [[{r.slug}]]'s Surfaces cell is empty or holds a token parse_token refuses"
            break
        undone_c += [t for t in toks if t not in undone_c]
        ah = aside_holds(chain, r)   # p71-2: a set-aside row holds only what of its work still stands
        if ah is not None:
            aside[r.slug.lower()] = ah
            toks = ah[0]
        undone += [t for t in toks if t not in undone]
    if bad:
        undone, undone_c = list(whole), list(whole)
    # A Chain copy's done row still holds its cell until it lands on its primary's default branch (ADR 0067 d3).
    unlanded, unlanded_c = list(undone), list(undone_c)
    for r in ([] if bad else pend_rows):
        toks = _cell_tokens(r)
        if toks is None:
            unlanded, unlanded_c = list(whole), list(whole)
            break
        unlanded += [t for t in toks if t not in unlanded]
        unlanded_c += [t for t in toks if t not in unlanded_c]
    began = first_began(chain)
    ol = chain.open_leg()
    holding = []
    for r in counted:
        holding += [t for t in holder_tokens(chain, r) if t not in holding]
    rank = chain_rank(chain)

    def row_hold(r):
        ah = None if bad else aside.get(r.slug.lower())
        if ah is not None:
            return {"holds": fmt(ah[0]), "holdsWhy": ah[1]}
        return {"holds": fmt(whole if bad else (_cell_tokens(r) or whole)), "holdsWhy": None}

    # The reading before p71-2 (unfinished-rollout.py's legacy reader): stuck only with no row in progress at all.
    old_stuck = read["state"] == "stuck" and claim is not None and not bad and \
        not any(r.state == "running" for r in chain.rows)
    out = {"scope": "whole", "why": f"chain {read['state']}: it holds its whole claim", "held": fmt(whole),
           "released": [], "unlanded": fmt(unlanded), "undone": fmt(undone), "pending": [r.slug for r in pend_rows],
           "rows": [{"slug": r.slug, "state": r.state, "surfaces": list(r.surfaces), "folder": r.folder, **row_hold(r)}
                    for r in counted if r in undone_rows or r in pend_rows], "warn": rank_warn(chain),
           "began": began, "open": {"n": ol["n"], "folder": ol["folder"]} if ol is not None else None,
           "rank": rank, "captured": rr._scalar(chain.note.get("captured")) or None, "holding": fmt(holding),
           "waits": waits_of(chain, undone_rows),
           "onlyWaits": read["state"] in ("stuck", "not-started", "stopped") and read["fresh"]["action"] == "stuck"
           and only_waits(chain),
           "byCell": {"unlanded": fmt(unlanded_c), "scope": "stuck" if old_stuck else "whole"}}
    if read["state"] == "empty":
        # ADR 0090 d4: every row has left the chain, so it holds nothing: its whole claim is released.
        out.update(scope="stuck", held=[], released=fmt(claim or []), unlanded=[], undone=[],
                   why="chain empty: every row has left it, so it holds nothing (ADR 0090)",
                   byCell={"unlanded": [], "scope": "stuck"})
        return out
    if read["state"] != "stuck" or claim is None:
        return out
    # Only a row claimed by an owner (a Leg's, a person's) widens a stuck chain to its whole claim (p71-2): a row handed
    # back or signed, not yet claimed, is no work in progress, so it holds its cell as any unlanded row does.
    running = next((r for r in chain.rows if in_mid_task(r)), None)
    if running is not None:
        bad = f"[[{running.slug}]] reads in progress"
    if bad:
        out["why"] = f"chain stuck, but {bad}: it holds its whole claim"
        out["warn"] = "; ".join(w for w in (out["why"], out["warn"]) if w)
        return out
    cells = []
    for r in chain.rows:
        cells += _cell_tokens(r) or []
    held = list(undone) + [t for t in claim if t not in cells and t not in undone]
    k = sum(r.state == "set-aside" for r in counted)
    out.update(scope="stuck", held=fmt(held), released=fmt([t for t in claim if t not in held]),
               why=f"chain stuck ({k} set aside): it holds only its unlanded rows' surfaces (ADR 0060)")
    return out


# ---- the rank: same-file waits at claim, wait-die (ADR 0067 d9) ----------------------------------------------------

RANK_AGE_MINUTES = 60        # aging: a chain's earliest standing rank line lifts it one place per hour
RANK_LAND_MINUTES = 15       # (H): an earlier chain's `done` line this young, with no stand since, is about to land
RANK_WAIT_MAX_MINUTES = 180  # every wait's bound: past it the hold is stalled, and the Leg closes stopped
RANK_POLL_SECONDS = 15       # `wait`'s read-only poll
RANK_KINDS = {"rank wait": "wait", "rank retry": "retry"}


def _minutes_since(now, stamp):
    """Minutes from a stamp to now (0 for a stamp that will not parse, or one in the future)."""
    ts = rr._parse_ts(stamp) if stamp else None
    return max(0.0, (now - ts).total_seconds() / 60.0) if ts is not None else 0.0


def standing_lines(chain, dead=()):
    """The standing rank lines of chain's open Leg ([] with no open Leg, or when that Leg is in dead): a `rank wait:` or
    `rank retry:` line stands from its write until a `claimed`, `took` or `set aside` line for its task in the same Leg,
    or that Leg's `closed:` line (a closed Leg is no open Leg). [{task, kind (wait | retry), at, on}], in write order."""
    ol = chain.open_leg()
    if ol is None or ol["n"] in dead:
        return []
    out = []
    for e in chain.log:
        if e["n"] != ol["n"] or not e["slug"]:
            continue
        if e["kind"] in RANK_KINDS:
            m = re.search(r" on \[\[([^\]|#]+)", e["rest"])
            out.append({"task": e["slug"], "kind": RANK_KINDS[e["kind"]], "at": e["stamp"],
                        "on": m.group(1) if m else None})
        elif e["kind"] in ("claimed", "took", "set aside"):
            out = [x for x in out if x["task"].lower() != e["slug"].lower()]
    return out


def _lifts(now, lines):
    """Aging: floor(minutes since the earliest standing line / RANK_AGE_MINUTES), else 0."""
    stamps = [ts for ts in (rr._parse_ts(x["at"]) for x in lines) if ts is not None]
    return int(max(0.0, (now - min(stamps)).total_seconds() / 60.0) // RANK_AGE_MINUTES) if stamps else 0


def _meet(A, B):
    """The first (a, b) of A x B that overlap (serial-chains.py's overlaps), else None."""
    return next(((a, b) for a in A for b in B if sc.overlaps(a, b)), None)


def rank_contention(ctx, chain, n, dead=()):
    """The rank's read for Leg n of a chain in Chain copies (ADR 0067 d9; the module docstring's *The rank*): which of
    its rows another copied chain holds or reserves on a code file, and how. ctx-level and git-free: other_serial plus
    peer_chain, kept to peers with a well-formed `chain_copies:`; {} work when this note has none (a note with no
    `chain_copies:`, or a malformed key), and an unreadable peer is a WARN that holds nothing. dead: this chain's Legs read as closed (a fresh
    Leg's view), whose standing lines do not count. This chain's order_key reads it as begun at now when it has no
    `began:` line (chain_key's began: a fresh Leg 1, as begin's launch check and status's freshRank read it before the
    line exists); every peer's is its own. {held: {slug: {kind (wait | die), dead, on, token, task, why, landFirst}},
    land: {task, on, token, rows, lands} | None, lifts, pos, key (this chain's, as read), warns, standing: {slug: {task,
    kinds, at, age}}, lines}. A row's die is dead whenever any earlier holder of it with no open Leg holds it, whatever
    the peers' order: it cannot clear until that holder's Leg opens. plan_next reads it as chain.contend; chain_read,
    chain_state, stall_of and hold_of never set it."""
    out = {"held": {}, "land": None, "lifts": 0, "pos": None, "key": None, "warns": [], "standing": {}, "lines": []}
    try:
        if sc.read_chain_copies(chain.note) is None:
            return out
    except ValueError:
        return out
    now = ctx.now
    peers = []
    for path, note in other_serial(ctx):
        try:
            if sc.read_chain_copies(note) is None:
                continue
        except ValueError:
            continue
        try:
            peers.append(peer_chain(ctx, path))
        except Exception as e:  # noqa: BLE001 — chain_hold's catch: an unreadable peer holds nothing here
            why = e.msg if isinstance(e, Refuse) else f"{type(e).__name__}: {e}"
            out["warns"].append(f"WARN: [[{path.stem}]] could not be read ({reason_text(why, 120)}): it holds nothing "
                                "against this chain's claims (ADR 0067 d9); git's merge at landing is the backstop")
    every = [chain] + peers
    # This chain reads as begun: its own contention is always read for a Leg that runs or is about to begin (begin's
    # launch check and status's freshRank run before Leg 1's `began:` line exists), so a never-begun chain's first Leg
    # sees the order its claims read, never tier 1 behind every begun peer whatever its stamp.
    key = {id(C): chain_key(C) for C in peers}
    key[id(chain)] = chain_key(chain, began=rr._stamp(now))
    pos = {id(C): i for i, C in enumerate(sorted(every, key=lambda C: key[id(C)]))}
    lines = {id(C): standing_lines(C, dead if C is chain else ()) for C in every}
    lifts = {id(C): _lifts(now, lines[id(C)]) for C in every}

    def before(A, B):
        return key[id(A)] < key[id(B)]

    def eff(C):
        return (pos[id(C)] - lifts[id(C)], -lifts[id(C)], pos[id(C)])

    def toks(C, r):
        return sc.rank_tokens(holder_tokens(C, r))

    slug_of = lambda C: C.ctx.slug  # noqa: E731
    mine = {r.slug: toks(chain, r) for r in chain.counted() if unlanded_done(chain, r)}
    mine_all = [t for ts in mine.values() for t in ts]

    def not_running(X, h):
        """None while h runs: X has an open Leg and, for an unlanded h, no earlier third chain's unlanded done rows meet
        it by their `leg_claims:` (claim_stand's test, one hop, read from the notes). Else ('dead', None) or ('behind',
        E)."""
        if X.open_leg() is None:
            return ("dead", None)
        if unlanded_done(X, h):
            ht = toks(X, h)
            for E in peers:
                if E is not X and before(E, X) and any(unlanded_done(E, r) and _meet(sc.rank_tokens(leg_claim_tokens(r)), ht)
                                                      for r in E.counted()):
                    return ("behind", E)
        return None

    holders = []
    for X in peers:
        for h in X.counted():
            ht = toks(X, h)
            if ht:
                holders.append((X, h, ht, not_running(X, h)))
    reserves = []
    for X in peers:
        for ln in lines[id(X)]:
            row = X.row(ln["task"])
            if row is not None:
                rt = sc.rank_tokens(_cell_tokens(row) or _note_claim(X) or [("any", "")])
                if rt:
                    reserves.append((X, ln, rt))
    fixes = {r.slug.lower() for r, _v in chain.fixes()}
    held = {}
    for r in chain.counted():
        if r.state == "done":
            continue
        T = sc.rank_tokens(_cell_tokens(r) or _note_claim(chain) or [("any", "")])
        if not T:
            continue
        die = wait = None
        for X, h, ht, nr in holders:
            p = _meet(T, ht)
            if p is None:
                continue
            tok, x = sc.fmt_token(p[1]), slug_of(X)
            base = {"on": x, "token": tok, "task": h.slug, "landFirst": []}
            if nr is not None:
                # A dead holder's die wins over a live one found first (peers come in path order): the row cannot clear
                # until that holder's Leg opens, so a retry on it is stalled, never a 180-minute poll.
                if before(X, chain) and (die is None or (nr[0] == "dead" and not die["dead"])):
                    die = dict(base, kind="die", dead=nr[0] == "dead", why=(
                        f"rank: [[{x}]] holds {tok} with no open Leg; its next Leg finishes or lands it" if nr[0] == "dead"
                        else f"rank: [[{x}]] holds {tok} unlanded behind [[{slug_of(nr[1])}]]; retry later"))
                continue
            behind = unlanded_done(X, h) and before(chain, X) and _meet(mine_all, ht) is not None
            if behind and r.slug.lower() in fixes:
                continue   # a holder behind this chain never holds its fix row: the fix is what lets this chain land
            lf = [s for s, mt in mine.items() if _meet(mt, ht)] if behind else []   # its own rows that land first
            if eff(chain) < eff(X):
                wait = wait or dict(base, kind="wait", dead=False, landFirst=lf, why=(
                    f"rank: [[{x}]] holds {tok} in [[{h.slug}]]; this chain ranks above and waits for it to finish and "
                    "land"))
            elif die is None:
                die = dict(base, kind="die", dead=False, landFirst=lf,
                           why=f"rank: [[{x}]] ranks above and holds {tok}; retry later")
        for X, ln, rt in reserves:
            p = _meet(T, rt)
            if p is not None and die is None and eff(X) < eff(chain):
                tok = sc.fmt_token(p[1])
                die = {"kind": "die", "dead": False, "on": slug_of(X), "token": tok, "task": ln["task"], "landFirst": [],
                       "why": f"rank: [[{slug_of(X)}]] ranks above and reserves {tok}; retry later"}
        if die or wait:
            held[r.slug.lower()] = die or wait
    # (H): this chain's first own row not yet landed, about to stand behind an earlier chain that is landing.
    land = None
    first = next((r for r in chain.rows if r.slug in mine), None)
    for C in (sorted(peers, key=lambda C: key[id(C)]) if first is not None else []):
        ol = C.open_leg()
        if not before(C, chain) or ol is None:
            continue
        crows = [r for r in C.counted() if unlanded_done(C, r) and _meet(toks(C, r), mine[first.slug])]
        if not crows or any(r.state == "running" and r.note is not None and owner_leg(r.note) == ol["n"]
                            for r in C.counted()):
            continue
        waits = any(x["kind"] == "wait" and (x["on"] or "").lower() == ctx.slug.lower() for x in lines[id(C)])
        names = {r.slug.lower() for r in crows}
        fresh = any(e["kind"] == "done" and (e["slug"] or "").lower() in names
                    and _minutes_since(now, e["stamp"]) < RANK_LAND_MINUTES
                    and not any(x["kind"] == "land stood" and x["pos"] > e["pos"] for x in C.log) for e in C.log)
        if waits or fresh:
            ctoks = [t for r in crows for t in toks(C, r)]
            p = _meet(mine[first.slug], ctoks)
            land = {"task": first.slug, "on": slug_of(C), "token": sc.fmt_token(p[1]), "rows": [r.slug for r in crows],
                    "lands": [s for s, mt in mine.items() if _meet(mt, ctoks)]}
            break
    standing = {}
    for ln in lines[id(chain)]:
        s = standing.setdefault(ln["task"].lower(), {"task": ln["task"], "kinds": [], "at": ln["at"],
                                                     "age": _minutes_since(now, ln["at"])})
        s["kinds"].append(ln["kind"])
    out.update(held=held, land=land, lifts=lifts[id(chain)], pos=pos[id(chain)], key=list(key[id(chain)]),
               standing=standing, lines=lines[id(chain)])
    return out


class RankLock(Lock):
    """The machine-wide rank lock (ADR 0067 d9): an exclusive fcntl.flock on `<leg lock dir>/rank-claim.lock`, taken
    inside the rollout's lock (never the other way round, and never nested with land's repo lock) around claim's
    contention read, its plan, its save and its log, and `wait`'s log, so two chains never claim one file at once. A wait
    past the same timeout is exit 5, nothing written. --dry-run takes none."""

    def __init__(self, ctx):
        super().__init__(ctx)
        self.path = os.path.join(os.path.dirname(self.path), "rank-claim.lock")
        self.what = "the rank lock: another chain's claim"


def write_rows(chain, n):
    """The rows Leg n writes (ADR 0060 d3): the counted rows not done, and the done ones on its smoke list (a failed
    smoke files a fix on its target's surfaces), in Queue order. Pure: write_set and unfinished-rollout.py's chain_hold
    (the rows' launch folders) read it."""
    smoke = {e["task"].lower() for e in smoke_list(chain, n)}
    return [r for r in chain.counted() if r.state != "done" or r.slug.lower() in smoke]


def write_set(chain, n):
    """What Leg n writes (ADR 0060 d3): the Surfaces cells of write_rows(chain, n), canonical and deduplicated; a row
    whose cell is empty or malformed gives the note's whole claim (`any` when that reads as any)."""
    out = []
    for r in write_rows(chain, n):
        toks = _cell_tokens(r)
        if toks is None:
            toks = _note_claim(chain) or [("any", "")]
        out += [t for t in toks if t not in out]
    return [sc.fmt_token(t) for t in out]


def smoke_set(chain, n):
    """What Leg n smokes (p71-2): the Surfaces cells of the done rows among write_rows(chain, n), canonical and
    deduplicated; a row whose cell is empty or malformed gives the note's whole claim (`any` when that reads as any).
    unfinished-rollout.py's serial_waits reads smoke(C) from it, so a set-aside row's released cell, which write_set
    still names, is never read as a place the chain smokes and yields for."""
    out = []
    for r in write_rows(chain, n):
        if r.state != "done":
            continue
        toks = _cell_tokens(r)
        if toks is None:
            toks = _note_claim(chain) or [("any", "")]
        out += [t for t in toks if t not in out]
    return [sc.fmt_token(t) for t in out]


HELD_RE = re.compile(r"^\[\[([^\]]+)\]\] .*? holds `([^`]+)`")
CYCLE_WARN = "WARN: hold cycle: "   # unfinished-rollout.py check --resume's hold-cycle line (ADR 0090 d3)


def _secs(x):
    """A timeout in seconds as the reason names it: whole seconds without a fraction."""
    return f"{x:g}"


def surface_recheck(ctx, chain, n, retry=True):
    """unfinished-rollout.py's `check --shape serial --resume` over write_set(chain, n), read-only (ADR 0060 d3):
    (held, failed, unanswered). ([{rollout, token}], None, None) on a hit, ([], None, None) on none or an empty write
    set, (None, <why>, None) when the check fails (exit 2, an OS error, an unreadable answer), and (None, None, <why>)
    when it never answers (P41-3): the first run waits recheck_timeout() (60 s); a timeout runs it once more at
    recheck_retry() (180 s) when `retry` (begin's), and a second timeout, or a first one without retry (status's, so it
    stays inside serial-score's cap), reads `no answer in <a>+<b> s` (`<a> s` without retry). Unanswered is never a
    pass and never a refusal: begin reads it as a begin wait."""
    toks = write_set(chain, n)
    if not toks:
        return [], None, None
    cmd = [sys.executable, str(UNFINISHED_PY), "check", "--shape", "serial", "--resume", ctx.slug,
           "--tasks-dir", str(ctx.tasks)]
    for t in toks:
        cmd += ["--surface", t]
    waits = [recheck_timeout()] + ([recheck_retry()] if retry else [])
    r = None
    for w in waits:
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=w, stdin=subprocess.DEVNULL)
            break
        except subprocess.TimeoutExpired:
            continue
        except (OSError, subprocess.SubprocessError) as e:
            return None, reason_text(f"{type(e).__name__}: {e}", 160), None
    if r is None:
        return None, None, f"no answer in {'+'.join(_secs(w) for w in waits)} s"
    out = r.stdout.strip()
    if r.returncode == 0 and out == "none":
        return [], None, None
    if r.returncode == 3 and out.startswith("refuse "):
        held, cycle = [], None
        for line in r.stderr.splitlines():
            m = HELD_RE.match(line)
            if m:
                held.append({"rollout": m.group(1), "token": m.group(2)})
            elif line.startswith(CYCLE_WARN) and cycle is None:
                # ADR 0090 d3: the check names a hold cycle through this chain; each held entry carries its chains.
                cycle = list(dict.fromkeys(rr._wikilink_slug(x) for x in LINK_RE.findall(line[len(CYCLE_WARN):])))
        if cycle:
            for h in held:
                h["cycle"] = cycle
        return (held, None, None) if held else (None, f"no holds line beside `{out}`", None)
    line = next((x for x in r.stderr.splitlines() if x.startswith("unfinished-rollout:")), "") or out
    return None, reason_text(line or f"exit {r.returncode}", 160), None


def chain_read(ctx, chain):
    """The chain's read (the module docstring's *The chain*), the one copy status, hold_of and unfinished-rollout.py's
    in-process load use: {inc, paused, superseded, open_leg, halt, restarted, n_next, fresh, stall, state}. ctx needs
    only `rollout` (unfinished-rollout.py passes a SimpleNamespace)."""
    note = chain.note
    if rr._truthy_flag(note.get("incomplete")):
        inc = "incomplete: true (/thread:schedule never finished it)"
    else:
        inc = rr.incomplete(ctx.rollout, note, chain.linked, chain.index) or None
    if rr._valued(note.get("paused")):
        paused = rr._scalar(note.get("paused"))
    elif rr._truthy_flag(note.get("pause_requested")):
        paused = "pause_requested"
    else:
        paused = None
    superseded = (rr._wikilink_slug(rr._scalar(note.get("superseded_by"))) or rr._scalar(note.get("superseded_by"))) \
        if rr._valued(note.get("superseded_by")) else None
    open_leg = chain.open_leg()
    halt = chain.halt()
    restarted = standing_restart(chain.log)
    n_next = chain.last_n() + 1
    fresh = plan_next(chain, n_next, None, None, cap=False, launch=False,
                      dead=(open_leg["n"],) if open_leg is not None else ())
    stall = stall_of(chain, open_leg)
    state = chain_state(chain, inc, paused, superseded, halt, restarted, open_leg, stall, fresh)
    return {"inc": inc, "paused": paused, "superseded": superseded, "open_leg": open_leg, "halt": halt,
            "restarted": restarted, "n_next": n_next, "fresh": fresh, "stall": stall, "state": state}


def rank_json(chain, contend):
    """status's `rank` block (ADR 0067 d9): {stamp (the estate rank, or null), warn (a malformed stamp), key (order_key,
    as the contention read it: a never-begun chain's as begun now, pos's own), pos, lifts, standing [{task, kind, at}],
    contention {held, land, warns}}; pos and lifts are null for a note with no `chain_copies:`."""
    contend = contend or {}
    return {"stamp": chain_rank(chain), "warn": rank_warn(chain), "key": contend.get("key") or list(chain_key(chain)),
            "pos": contend.get("pos"), "lifts": contend.get("lifts", 0) if contend.get("pos") is not None else None,
            "standing": [{"task": x["task"], "kind": x["kind"], "at": x["at"]} for x in contend.get("lines") or []],
            "contention": {"held": contend.get("held") or {}, "land": contend.get("land"), "warns": contend.get("warns") or []}}


def cmd_status(ctx, a):
    chain = Chain(ctx)
    note = chain.note
    if rr._shape(note) != "serial":
        raise Refuse(1, f"{ctx.slug} is not a serial rollout (shape: {rr._scalar(note.get('shape')) or 'parallel'}): "
                        "read it with reconcile-rollout.py status")
    read = chain_read(ctx, chain)   # contention-free: the chain state, the stall and the hold never read the rank
    inc, paused, superseded = read["inc"], read["paused"], read["superseded"]
    open_leg, halt, restarted = read["open_leg"], read["halt"], read["restarted"]
    n_next, fresh, stall, state = read["n_next"], read["fresh"], read["stall"], read["state"]
    # begin refuses each terminal state, so no Leg acts next: no restart, no smoke list, no next act.
    ended = state in TERMINAL
    # The rank (ADR 0067 d9): freshRank, a fresh Leg N's plan with the contention read (this chain's open Leg read as
    # dead, no cap, no launch boundary), which the restart and begin's launch check share; the open Leg's own plan.
    dead = (open_leg["n"],) if open_leg is not None else ()
    fresh_contend = {} if ended else rank_contention(ctx, chain, n_next, dead=dead)
    chain.contend = fresh_contend
    fresh_rank = plan_next(chain, n_next, None, None, cap=False, launch=False, dead=dead)
    own_contend = fresh_contend
    if open_leg is not None:
        own_contend = {} if ended else rank_contention(ctx, chain, open_leg["n"])
        chain.contend = own_contend
        own = plan_next(chain, open_leg["n"], open_leg["alias"], open_leg["folder"])
        # The Capacity alone (p36-7): status runs in another session (the Reflection's, /thread:status), so it never
        # reads a Login's quota; it writes no lease.
        own = own if ended else leg_gate(ctx, chain, own, quota=False)[0]
    else:
        own = fresh_rank
    chain.contend = {}
    restart = None if ended else restart_of(ctx, chain, fresh_rank, n_next, open_leg, halt, restarted)
    if restart is not None and restart["blockedBy"] is None:
        # ADR 0060 d3: what the next Leg writes, re-checked against the other rollouts (begin's re-check, read-only).
        held, failed, unanswered = surface_recheck(ctx, chain, n_next, retry=False)
        if failed:
            restart["blockedBy"] = f"surface re-check failed: {failed}"
        elif unanswered:
            restart["blockedBy"] = f"surface re-check unanswered: {unanswered}"
        elif held:
            restart["blockedBy"] = f"surface held by [[{held[0]['rollout']}]] ({held[0]['token']})"
            if held[0].get("cycle"):
                restart["cycle"] = held[0]["cycle"]   # ADR 0090 d3: a hold cycle through this chain, no wait ends it
    items = needs_you(ctx, chain, None, None)
    if halt is not None:
        items.append(f"[[{ctx.slug}]] halted at Leg {halt[1]}: {reason_text(halt[0], 140)}: the halt is yours to "
                     f"clear → /thread:repair [[{ctx.slug}]]")
    last = chain.legs.get(chain.last_n()) if chain.legs else None
    # A manual hand-over is a paste, unless repair listed the chain since (a paste would double-start it, P44-4).
    relisted = restarted is not None and restarted["how"] == "listed"
    if last is not None and leg_outcome(last["closed"]) == "handoff" and (last["handover"] or "").startswith("manual") \
            and not relisted:
        m = re.match(r"handoff to Leg (\d+) in (\S+) from (.*)$", last["closed"])
        where = chain_launch(copies_read(chain)[0], m.group(2), m.group(3)) if m else "its launch"
        items.append(f"[[{ctx.slug}]] manual hand-over: start Leg {last['n'] + 1} in {where} with the prompt "
                     f"(/thread:status shows it), or /thread:repair [[{ctx.slug}]]")
    if restarted is not None and restarted["how"] in ("pending", "manual"):
        if restarted["how"] == "manual":
            items.append(f"[[{ctx.slug}]] restart of Leg {restarted['leg']} is a manual handoff "
                         f"({reason_text(restarted['manual'] or '', 100)}): paste its prompt in its launch")
        else:
            items.append(f"[[{ctx.slug}]] restart of Leg {restarted['leg']} pending since {restarted['at']} (session "
                         f"{restarted['session']}): wait for it, or /thread:repair [[{ctx.slug}]] once that session is gone")
    if stall is not None:
        items.append(f"[[{ctx.slug}]] stalled: {stall['why']} → /thread:repair [[{ctx.slug}]]")
    fixes = [{"task": r.slug, "verifies": v, "state": r.state} for r, v in chain.fixes() if r.state != "done"]
    _listed, unlisted = waiting_listed(ctx, chain, read)   # whether `waiting` lists it (P44-4), the list's one rule
    return {"verb": "status", "rollout": ctx.slug,
            "note": {"status": rr._status(note) or None, "archived": ctx.archived, "incomplete": inc,
                     "paused": paused, "supersededBy": superseded},
            "progress": chain.progress(open_leg["n"] if open_leg is not None else None), "chain": state,
            "openLeg": open_leg["n"] if open_leg is not None else None,
            "halt": {"reason": halt[0], "leg": halt[1]} if halt is not None else None,
            "haltCleared": cleared_json(chain), "restarted": restarted,
            "restarts": [{"leg": e["leg"], "how": e["how"], "started": e["started"], "manual": e["manual"],
                          "session": e["session"], "at": e["stamp"]} for e in chain.log if e["kind"] == "restart"],
            "legs": legs_json(chain), "rows": [row_json(chain, r, own_contend) for r in chain.rows],
            "smoke": [] if ended else smoke_list(chain, open_leg["n"] if open_leg is not None else n_next),
            "fixes": fixes, "next": None if ended else next_json(own), "stall": stall, "restart": restart,
            "hold": hold_of(chain, read), "rank": rank_json(chain, own_contend), "needsYou": items,
            "listed": unlisted is None, "unlisted": unlisted}


def restarted_json(ctx, chain, out):
    """restarted's JSON plus `listed` and `unlisted` (begin_wait_listed over the chain as it now reads, P44-4), both
    null under --dry-run."""
    listed = unlisted = None
    if not ctx.dry:
        got = begin_wait_listed(ctx, chain)
        listed, unlisted = got["listed"], got.get("unlisted")
    return {**out, "listed": listed, "unlisted": unlisted}


def cmd_restarted(ctx, a):
    forms = [f for f, on in (("pending", a.pending), ("started", a.started is not None),
                              ("manual", a.manual is not None), ("listed", a.listed)) if on]
    if len(forms) != 1:
        raise Usage("restarted takes exactly one of --pending, --started <id>, --manual <why> and --listed")
    if (a.started is not None and not a.started.strip()) or (a.manual is not None and not a.manual.strip()):
        raise Usage("--started needs the new Session's id, and --manual its reason")
    with Lock(ctx):
        chain = Chain(ctx)
        validate_note(ctx, chain)
        if ctx.session == "unknown":
            raise Refuse(1, "`leg.py restarted` needs this session's id: pass `--session <id>` (no CLAUDE_CODE_SESSION_ID "
                            "or CODEX_THREAD_ID is set); nothing written")
        halt = chain.halt()
        if halt is not None:
            raise Refuse(3, f"halted at Leg {halt[1]}: {halt[0]}; nothing restarts until `leg.py clear-halt --reason <why>`")
        n = a.leg
        g = chain.legs.get(n)
        if g is not None and g["began"]:
            return restarted_json(ctx, chain, {"verb": "restarted", "rollout": ctx.slug, "leg": n,
                                               "restarted": standing_restart(chain.log), "recorded": False,
                                               "began": True, "dryRun": ctx.dry})
        if n != chain.last_n() + 1:
            raise Refuse(1, f"Leg {n} is not the next Leg (Leg {chain.last_n() + 1}): nothing written")
        form = forms[0]
        if form == "listed":
            open_leg = chain.open_leg()
            if open_leg is not None:
                raise Refuse(1, f"an open Leg stands (Leg {open_leg['n']}): a take-over starts through create_thread "
                                "(repair § 7 (e)); nothing written")
        if form == "pending":
            text = f"restart: Leg {n} pending (session {ctx.session})"
        elif form == "started":
            text = f"restart: Leg {n} started {a.started.strip().split()[0]}"
        elif form == "listed":
            text = f"restart: Leg {n} listed"
        else:
            text = f"restart: Leg {n} manual ({reason_text(a.manual, 200)})"
        cur = standing_restart(chain.log)
        if cur is not None:
            same = next((e for e in reversed(chain.log) if e["kind"] == "restart"), None)
            if same is not None and f"restart: Leg {same['leg']} {same['rest']}" == text:
                return restarted_json(ctx, chain, {"verb": "restarted", "rollout": ctx.slug, "leg": n, "restarted": cur,
                                                   "recorded": False, "began": False, "dryRun": ctx.dry})
            update = (cur["how"] == "pending" and form != "pending" and cur["session"] not in (None, "unknown")
                      and cur["session"] == ctx.session)
            if not update and not a.replace:
                raise Refuse(3, f"a restart of Leg {cur['leg']} stands ({cur['how']}, {cur['at']}): check that session; "
                                "--replace once it is gone", restarted=cur)
        if not ctx.dry:
            log_line(chain.note, f"- {ctx.stamp} {text}")
            if form == "listed" and not rr._start_unattended(chain.note):
                chain.note.set(rr.START_KEY, rr.START_UNATTENDED, after=("status",))   # the same save (P44-4)
            save(ctx, chain.note)
            chain = Chain(ctx)
        return restarted_json(ctx, chain, {"verb": "restarted", "rollout": ctx.slug, "leg": n,
                                           "restarted": standing_restart(chain.log) if not ctx.dry else None,
                                           "recorded": not ctx.dry, "dryRun": ctx.dry})


# ---- main -----------------------------------------------------------------------------------------------------------

def engine_guard(note):
    """engine-snapshot.py's guard() for the note, loaded from this tree (ADR 0043): its refusal line, else None."""
    try:
        mod = _load("thread_engine_snapshot", PLUGIN / "skills" / "_shared" / "scripts" / "engine-snapshot.py")
    except Usage:   # only positive evidence refuses
        return None
    return mod.guard(note, PLUGIN, "skills/execute/scripts/leg.py")


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Usage(message)


def parser():
    p = Parser(prog="leg.py", description="A serial rollout's Leg bookkeeping (see the module docstring).")
    common = Parser(add_help=False)
    common.add_argument("--rollout", required=True)
    common.add_argument("--tasks-dir")
    common.add_argument("--vault")
    common.add_argument("--now")
    common.add_argument("--session")
    common.add_argument("--harness", choices=("claude", "codex"))
    common.add_argument("--dry-run", action="store_true")
    sub = p.add_subparsers(dest="verb", parser_class=Parser)
    s = sub.add_parser("begin", parents=[common])
    s.add_argument("--cwd")
    g = s.add_mutually_exclusive_group()
    g.add_argument("--take-over", action="store_true")
    g.add_argument("--resume", type=int)
    s = sub.add_parser("next", parents=[common])
    s.add_argument("--waiting")
    s = sub.add_parser("wait", parents=[common])
    s.add_argument("--task", required=True)
    s.add_argument("--for", dest="for_", type=float, default=540.0)
    s = sub.add_parser("claim", parents=[common])
    s.add_argument("--task", required=True)
    s.add_argument("--inherit", action="store_true")
    s.add_argument("--gate", action="append", default=[])
    s = sub.add_parser("change", parents=[common])
    s.add_argument("--task", required=True)
    s.add_argument("--top")
    s = sub.add_parser("smoke", parents=[common])
    s.add_argument("--task", required=True)
    s.add_argument("--result", required=True, choices=("pass", "fail", "not-run"))
    s.add_argument("--why")
    s = sub.add_parser("file-fix", parents=[common])
    s.add_argument("--target", required=True)
    s.add_argument("--cause", required=True, choices=("own", "chain", "outside", "drift"))
    s.add_argument("--culprit")
    s.add_argument("--evidence", required=True)
    s.add_argument("--excerpt")
    s = sub.add_parser("done", parents=[common])
    s.add_argument("--task", required=True)
    s.add_argument("--verify", choices=("pass", "none"))
    s.add_argument("--review", action="append", default=[])
    s.add_argument("--cwd")
    s = sub.add_parser("security", parents=[common])
    s.add_argument("--task", required=True)
    s = sub.add_parser("set-aside", parents=[common])
    s.add_argument("--task", required=True)
    g = s.add_mutually_exclusive_group(required=True)
    g.add_argument("--reason")
    g.add_argument("--scan-ask", action="store_true")
    s.add_argument("--kind", choices=("block", "gate"), default="block")
    s.add_argument("--status", choices=("blocked", "review-blocked", "plan-blocked"))
    s.add_argument("--revert", action="store_true")
    s.add_argument("--nothing-stands", action="store_true")   # p71-2: none of the task's in-place edits stand
    s.add_argument("--mid-work", action="store_true")   # p72-2: a gate met mid-work: the row's in-place places stand
    s.add_argument("--gate", action="append", default=[])
    s.add_argument("--waits-on", action="append", default=[])
    sub.add_parser("post-items", parents=[common])
    s = sub.add_parser("wait-on", parents=[common])   # p71-4: the Stops pass's no-Leg door; guard-exempt
    s.add_argument("--task", required=True)
    s.add_argument("--why")
    s.add_argument("--waits-on", action="append", default=[])
    s.add_argument("--title")
    s.add_argument("--surface", action="append", default=[])
    s.add_argument("--broken", action="store_true")
    s.add_argument("--withdraw", action="store_true")
    s.add_argument("--not-taken", action="store_true")   # p72-1: a pass hand-back no session took is taken back
    s.add_argument("--overturn", action="store_true")    # p72-1: with --not-taken, his undo of that hand-back
    s.add_argument("--ran")
    s.add_argument("--gh-bin", default="gh")
    s = sub.add_parser("file-followup", parents=[common])
    s.add_argument("--title", required=True)
    s.add_argument("--why", required=True)
    s.add_argument("--item", type=int)
    s.add_argument("--surface", action="append", default=[])
    s.add_argument("--launch-folders")
    s = sub.add_parser("close", parents=[common])
    s.add_argument("--outcome", required=True, choices=OUTCOMES)
    s.add_argument("--reason")
    s.add_argument("--cwd")
    s.add_argument("--disposition", action="append", default=[])
    s.add_argument("--log-line", action="append", default=[])
    s.add_argument("--also", action="append", default=[])
    s.add_argument("--reflection")
    s.add_argument("--release-error")
    s = sub.add_parser("handed", parents=[common])
    s.add_argument("--started")
    s.add_argument("--manual")
    s.add_argument("--listed", action="store_true")
    s = sub.add_parser("clear-halt", parents=[common])
    s.add_argument("--reason", required=True)
    sub.add_parser("status", parents=[common])
    sub.add_parser("copies", parents=[common])
    s = sub.add_parser("land", parents=[common])
    s.add_argument("--verified", action="append", default=[])
    s.add_argument("--reviewed", action="append", default=[])
    s.add_argument("--accept", action="append", default=[])
    s.add_argument("--review-open")
    s.add_argument("--red")
    s.add_argument("--retire", action="store_true")
    s = sub.add_parser("restarted", parents=[common])
    s.add_argument("--leg", type=int, required=True)
    s.add_argument("--pending", action="store_true")
    s.add_argument("--started")
    s.add_argument("--manual")
    s.add_argument("--listed", action="store_true")
    s.add_argument("--replace", action="store_true")
    return p


VERBS = {"begin": cmd_begin, "next": cmd_next, "wait": cmd_wait, "claim": cmd_claim, "change": cmd_change,
         "smoke": cmd_smoke, "file-fix": cmd_file_fix, "done": cmd_done, "security": cmd_security,
         "set-aside": cmd_set_aside, "post-items": cmd_post_items,
         "file-followup": cmd_file_followup, "close": cmd_close, "handed": cmd_handed, "clear-halt": cmd_clear_halt,
         "status": cmd_status, "restarted": cmd_restarted, "copies": cmd_copies, "land": cmd_land,
         "wait-on": cmd_wait_on}
# The writing verbs an archived (completed) note refuses up front (land but its --retire); begin refuses it as done,
# with its status line.
ARCHIVE_REFUSED = ("claim", "wait", "smoke", "file-fix", "done", "security", "set-aside", "close", "handed",
                   "clear-halt", "restarted", "copies", "land", "wait-on")
# The verbs any root runs (the Engine snapshot guard, ADR 0043): status writes nothing; wait-on (p71-4) is the Stops
# pass's, run from the live root on any chain (and, p72-5, on a parallel note's task), and writes only forms every live
# snapshot reads (a row's `blocked-by:`, `status:` and `## Blocker diagnosis` run, a Leg-log line in set-aside's
# grammar, a `## Stops pass` entry and a filed follow-up), under the same Leg lock (engine-snapshot.md § Cross-version
# state).
GUARD_EXEMPT = ("status", "wait-on")


def main(argv=None) -> int:
    global rr, sc
    verb = None
    try:
        args = parser().parse_args(argv)
        verb = args.verb
        if not verb:
            raise Usage("name a verb: " + ", ".join(VERBS))
        rr = _load("reconcile_rollout", RR_SRC)
        sc = _load("serial_chains", SC_SRC)
        ctx = Ctx(args)
        if verb not in GUARD_EXEMPT:
            refusal = engine_guard(ctx.rollout)
            if refusal:   # ADR 0043: a stamped chain's Legs run on its Engine snapshot; nothing written
                print(refusal, file=sys.stderr)
                return 2
        if ctx.archived and verb in ARCHIVE_REFUSED and not (verb == "land" and args.retire):
            raise Refuse(1, f"{ctx.slug} is complete and archived ({ctx.rollout}): only file-followup and land --retire "
                            "write after Complete, and neither writes into the archived note")
        emit(VERBS[verb](ctx, args))
        return 0
    except Usage as e:
        print(f"leg: {e}", file=sys.stderr)
        return 2
    except Refuse as e:
        if e.code == 2:
            print(f"leg: {e.msg}", file=sys.stderr)
            return 2
        e.extra.pop("reason", None)
        emit({"verb": verb, "exit": e.code, "error": e.msg, **e.extra})
        print(f"leg: {e.msg}", file=sys.stderr)
        return e.code


if __name__ == "__main__":
    sys.exit(main())
