#!/usr/bin/env python3
"""The Fast tier's selector (ADR 0073 d1, p43-2): the test files a diff reaches, read from tests/fast-tier.map.

`bash tests/run.sh --fast` (`make test-fast`, which the self-rollout's verifier runs with THREAD_SKIP_SLOW=1) runs
`select` and then only the test files it prints; `bash tests/run.sh`, `--fast` and `--only` all run `check` first.
Stdlib only: it writes nothing, imports no repo module, and silences SyntaxWarning while it parses a script. This
docstring is the one copy of its rules; the map's header holds only the line syntax and the glob rule.

Commands
  select [--base REV] [--ignore-full] [--mac [--adds] [--skip-slow] [--budget S]] [--paths P...]
      The first line is `FULL<TAB><reason>`, or `FAST<TAB><base sha><TAB><source><TAB><n changed paths>` followed by
      the selected entries, sorted, one per line (collected test paths and `@merge-task-self-tests`). With --paths
      the changed paths are those given, git is never asked for a diff, and the base and source fields are `-`.
      --ignore-full reads the reach as if no line were FULL (a FULL line then only places its paths); only the tests
      and the follow-ups pass it, never run.sh, and never with --mac. Without --paths, each untracked path Changed
      paths leaves out gets one stderr line, `fast-tier: <p>: untracked and placed by no map line, left out (CI never
      sees it)`, and the FAST header counts only the paths it read.
      --mac selects the Mac reach (below; run.sh passes it in mode fast under THREAD_MAC_REACH=1), and its FAST header
      gains three fields: `<mac|direct><TAB><predicted seconds|-><TAB><hubs|->`, the hubs comma-joined (the direct
      tier's are only those placed at a changed path itself); a FULL line is unchanged. Without --mac the header is
      byte-identical to the one above. --adds says the given paths add or delete a file (with --paths only: a diff
      from git reads its own); --skip-slow costs the run as THREAD_SKIP_SLOW=1 runs it, the SLOW suites the diff does
      not edit left out; --budget S replaces MAC_BUDGET (the tests and replay's only). All go before --paths.
  check
      `fast-tier map: ok (...)`, exit 0, or one `fast-tier map: <problem>` line per problem, exit 1.
  slow [--base REV | --paths P...]
      The Slow tier against the diff (ADR 0084 d3): one line per SLOW suite, sorted by its path, `OUT<TAB><test>` for
      one a `THREAD_SKIP_SLOW=1` run leaves out and `KEPT<TAB><test>` for one the diff itself changes (a changed path
      that is the SLOW test, rule (1)'s paths). The changed paths are read as select reads them (Base, Changed paths;
      --paths gives them instead); when they cannot be read (a base that does not resolve, no merge base, a failed
      diff) none counts as changed, so every SLOW suite is OUT, as select's FULL fallback then runs none of them.
      tests/run.sh runs it only in --fast mode under THREAD_SKIP_SLOW=1 (its header holds the filter).
  cost
      The predicted seconds (rounded) of a run of the entries on stdin, one per line, or `-` when the cost model has
      none (The Mac reach's cost). tests/run.sh's `== selection:` line reads it.
  hubs
      One JSON line, `{"hubs": {<hub>: {"hub": [...], "smoke": [...]}}, "walkers": [...]}`: each HUB pattern's HUB
      entries and SMOKE entries, and the `** ALSO` line's entries (the walkers), sorted. The weekly Reflection's
      smokeEscapes reads it (skills/reflect/scripts/reflect.py).
  replay [--rev REV] [--count N] [--node-coef C]
      The audit's replay (docs/audits/test-suite-audit-2026-12-07.md § 1), read-only, with today's map and weights:
      REV's (default HEAD) last N (default 70) first-parent commits, close-out merges (`Merge pull request #<n> from
      <owner>/close/...`) left out, each read as `git diff -z --name-status --no-renames <c>^1 <c>`. One line per
      commit, `<sha12><TAB><wide predicted><TAB><mac|direct|full><TAB><files><TAB><mac predicted><TAB><A|-><TAB>
      <subject>` (A: the commit adds or deletes a file), then `median<TAB><wide><TAB><mac>`. Both are costed under
      --skip-slow; a FULL commit costs every collected test less the SLOW ones, plus the self-tests, and has that set's
      files. --node-coef replaces PREDICT_NODE. For each direct commit it asserts the direct set and its hubs are a
      subset of the Mac set's at an unbounded budget, and exits 1 naming the commit when not.
  Exit 0 on FAST or FULL, 1 on a check problem, 2 on usage.

Collected tests: the files run.sh runs (COLLECTED, its globs; tests/fast-tier.test.sh C3 pins them to run.sh).

Base: --base (run.sh passes the THREAD_VERIFY_BASE it captured before unsetting it), else origin/HEAD, else
origin/master, else origin/main, each checked with `git rev-parse --verify -q <rev>^{commit}`; the diff base is then
`git merge-base <base> HEAD`. A base that does not resolve, or a failed merge-base (a shallow clone), is FULL.

Changed paths: `git diff -z --name-status --no-renames <merge base>` (the working tree against it, so staged and
unstaged edits count, and a rename counts both paths), plus the untracked paths, `git ls-files -z --others
--exclude-standard` less any path the diff lists (one `git rm --cached` left in both counts as tracked), minus
`.claude/**` (other sessions' worktrees and the harness's state). None left is FULL. Once the index is built, every
untracked path that is no collected test and that no line places (a line that is not ALSO, rule (2)'s test) is left
out, each with its stderr note: CI's checkout holds no untracked file, so such a path is local scratch (a
`.scratch/x.py`), and rule (2)'s FULL for it would run the full suite for a file no merge carries. An untracked
collected test, or an untracked path a line places (a new script under skills/**), still counts. None left then is
FULL too (`no changed paths from <base> once <n> untracked paths no map line places are left out`). --paths never
leaves a path out. The diff adds when a path's status is A or D (a rename is both) or an untracked path is kept; a
path left out is no add. Only --mac reads it.

The index, built once per run:
  - Collected tests: the collected files `git ls-files -z -co --exclude-standard` lists that exist on disk and lie
    outside `.claude/`, so an untracked new test counts.
  - Carriers: the tracked files (`git ls-files -z`, the index) that exist on disk, lie outside `.claude/` and `docs/`,
    and end in .py, .sh, .js, .mjs or .json. An untracked file is no carrier (a local scratch script would reach
    whatever it names; staged, it is one), and nor is a file under docs/ (a test that runs a docs file names what it
    drives itself: serial-chains' P8 runs a docs/spikes replay and names serial-chains.py). Collected tests,
    tests/run.sh and this file are never carriers: this file names merge-task.sh and run.sh names the harness, and a
    carrier that names a path is reached by it. Only select holds to the tracked ones: checks (i) and (k1) read every
    tests/lib helper on disk, an untracked one too, since CI's checkout tracks it by then (a check that skipped it
    would pass here and fail there), and check (d) names an untracked file that names a script it fails.
  - A carrier's naming text: for .py its str and bytes constants, docstrings dropped (an unparseable file: its whole
    text); for .sh every line whose first non-blank character is not `#`; for anything else its whole text. A test's
    text is always its whole text.
  - A basename made only of [A-Za-z0-9_.-] is named when a text holds it as a whole token: the text is split on
    every other character and each token's trailing dots are dropped. Any other basename matches as a substring.
  - The runner map: RUN_FORM over each test's naming text (the .sh carrier rule for a .sh test, the whole text for
    the rest). RUN_FORM is the word bash, sh or node, optionally followed by --test, at the start of a line or after
    whitespace, `;`, `&`, `|`, `(`, a backtick or a quote; its operand, quotes removed, equals a collected test's path
    or ends with `/` and that path. A test that runs itself is ignored.

The map (tests/fast-tier.map). A line matches a path when its pattern does; a matching line that is not ALSO places
the path. Lines: `<pattern>` alone places the path and leaves the result to its reach; `<pattern> FULL` is the full
suite; `<pattern> NONE` places it and selects nothing of its own (a path only NONE lines place selects only the ALSO
entries of its lines, the walkers); `<pattern> <entry>...` places it and selects the entries;
`<pattern> HUB <entry>...` declares a hub: its suites, which rule (3) stops at (several lines of one pattern add up);
`<pattern> SMOKE <test>...` gives the hub's smoke list, which the Mac reach takes instead (check (l)): exact collected
test paths, no glob and no `@`; it places nothing, and several lines of one pattern add up;
`<pattern> ALSO <entry>...` selects the entries on top and never places. An entry is a collected test path, a glob
over collected tests, or `@merge-task-self-tests` (run.sh's two merge-task.sh self-tests, plain lines only).
`FOREIGN <basename>...` names files the scripts read in other roots (a vault's notes, another repo's docs): such a
name pushes only tests/lib carriers, never a script, so a script that reads some note's SKILL.md is not reached by
this repo's SKILL.md files. `FOREIGN-ONLY <name> <test>... # <what it holds>` declares tests that hold the FOREIGN
name <name> only as another root's file (a fixture repo's THREAD.md, a temp vault's note, a string or a comment) and
never read this repo's: such a test is no namer of <name> (rule 3), so a prose change to the real file does not select
it; it still selects for every other name it holds. A test that reads the real file, or runs a script on this tree
that does, never goes on the line. `READERS <name>...` declares FOREIGN names whose readers are declared: each tracked
file of that basename has plain lines (its readers lines, pattern ending in the name) listing the tests that read it,
so a change to one selects only its lines' entries (rule 3), never every test that names the word, and check (k) keeps
the lines true; a FOREIGN-ONLY line of a READERS name only exempts its tests from check (k). `OWN-LISTINGS <test>...
# (i)|(ii) <what it lists>` excuses tests from check (f). `SLOW <test>...` declares the Slow tier (ADR 0084 d3): each
entry one exact collected test path, no glob and no `@`. A SLOW line places nothing and selects nothing: select never
reads it, only `slow` and check (j) do. `RETURNED <test> <YYYY-MM-DD> <reason words...>` records a suite returned to the
Fast tier (ADR 0084 Decided for you 2, p54-18: the weekly Reflection files that return for a SLOW suite red on master
twice in four weeks, for breaks the PR checks left out): one exact collected test path, the date it returned and why.
It places nothing and selects nothing either; only check (j) reads it, so the suite needs no SLOW line however long it
runs.

Rules, for each changed path p, in sorted order; the first FULL is the result:
  (1) p is a collected test (present or deleted). It selects itself when it exists (a runner of a deleted test now
      fails, so the deleted one never runs), the plain and ALSO entries of every line matching it, and every
      collected test whose text names basename(p), one level, through the index: a runner's operand and a reader's
      path both hold that basename as a token. Rule (1) never gives FULL.
  (2) No line places p: FULL (`<p>: not in the map`). An untracked path no line places never reaches this rule:
      Changed paths leaves it out with a note (CI never sees it); `--paths` never leaves one out.
  (3) Otherwise a worklist one carrier deep: p, then the carriers p pushes, each level in sorted order. For each item
      q:
      - a FULL line places q: FULL (`<p>: marked FULL`, or `<p>: reaches <q>, marked FULL`);
      - no line places q, a reached carrier: FULL (`<p>: reaches <q>, not in the map`);
      - otherwise q adds the ALSO entries of its matching lines on top (never reach), and then
        - only NONE lines place q: q adds nothing more and pushes nothing, so a path only NONE lines place selects
          only the ALSO entries of its lines (the walkers: a diff under tests/e2e/ still changes text they read);
        - a HUB line places q: q adds, as reach, the entries of its placing lines and pushes nothing. A hub is named
          by carriers across the repo, so following them selects nearly every suite (185 of 189 test files on
          2026-11-11), and its line's check (i) keeps its declared suites whole instead. The reach ends there: a suite
          that drives the hub only through another carrier (a loader's own suite) does not run at merge, ADR 0073 d1's
          accepted risk, which the completion verifier and master's run hold;
        - else q adds, as reach, the plain entries of its placing lines, and then
          - basename(q) is a READERS name: q adds nothing more and pushes nothing. Its readers lines are its reach;
            the tests that name the word are not (a basename every skill's file shares would select them all), nor
            are a tests/lib helper's users, and check (k) keeps the lines whole;
          - else q adds every collected test that names basename(q) (for a FOREIGN basename, minus its FOREIGN-ONLY
            tests), and when q is p every carrier that names basename(p) is pushed (a FOREIGN basename pushes only
            tests/lib carriers). A carrier's own text changes what it names, never who names it, so reach follows
            names from the changed path outward, one step: a pushed carrier pushes nothing. So a suite that drives
            p only through two carriers (p named by a, a by b, b's suite) does not run at merge, ADR 0073 d1's
            accepted risk as at a hub, which the completion verifier and master's full suite hold before anything
            goes live (ADR 0084); check (d) still holds every script to a reach that is not empty.
  (4) p is placed, not only by NONE lines, and its reach is empty: FULL (`<p>: reaches no test`). An untracked
      carrier counts only once staged, so a new script whose only suite runs it through a second new script that is
      not yet staged reaches no test here, while CI, where both are tracked, reaches that suite.
  (5) Once every path is read and the result is FAST, the selection is closed over runners: every collected test
      that runs a selected test (the runner map) is added, until nothing new is. `@merge-task-self-tests` is no file
      and has no runners. --ignore-full applies (5) too.

The Mac reach (--mac, ADR 0088 d1 to d4): the Mac's verify runs less than the PR check, master and completion, which
keep the reach above. It is rules (1) to (5) with three changes:
  (a) A HUB line that places q adds that hub's SMOKE entries, never its HUB entries (another line's plain entries
      still count), and records q among the hubs.
  (b) ALSO entries (the walkers) count only when the diff adds: in rule (1) and in rule (3) alike; a content-only diff
      runs none. A walker lists the tree and reads the contents of what it lists (run-record-writers greps every
      script, refs every ADR citation), so a content-only diff can turn one red: its check moves to the PR check, which
      runs every walker, one CI round later (ADR 0088 d3's trade-off, which smokeEscapes' walkers count reads back).
  (c) The budget. A FAST selection whose predicted cost is over MAC_BUDGET (240 s) becomes the direct tier: per path
      p, rule (1) with (b); else rule (3) evaluated only at q = p, with the Mac branches (FULL; NONE-only; a hub's
      SMOKE entries; a READERS name's readers lines; else its plain entries plus its namers, less FOREIGN-ONLY), the
      ALSO entries under (b), and no pushed carrier; then rule (5). An empty reach there is no FULL (rule (4)): the
      PR check runs what it leaves out. It is a subset of the Mac set, keeps every changed collected test and the
      walkers on adds, and may cost more than the budget; its hubs are only those placed at q = p, so a hub reached
      through a pushed carrier, whose SMOKE list the direct tier never ran, is never named. FULL stays FULL.
  The cost (ADR 0088 Decided for you 3): PREDICT_FIXED + PREDICT_SHELL × the shell seconds + PREDICT_NODE × the node
  seconds, the suite audit's fit, from SHARD_WEIGHTS's rows (`.sh` and `@merge-task-self-tests` are shell, `.mjs`
  node). An unweighted file costs its size times the median seconds per byte of its kind's weighted rows whose files
  exist (shard.py's rule over the whole file, not the input); unweighted self-tests cost 0. A missing weights file, a
  row that is not `<seconds><TAB><entry>` with positive seconds and one entry once, or an unweighted entry of a kind
  with no such row gives no prediction (`-`), and no prediction is no cut. Under --skip-slow the SLOW suites the diff
  does not edit are left out of the cost, as run.sh's filter leaves them out of the run.

check:
  (a) The map parses: known keywords only (FOREIGN, FOREIGN-ONLY, READERS, OWN-LISTINGS, SLOW, RETURNED, FULL, NONE,
      ALSO, HUB, SMOKE), FULL and NONE stand alone, each SLOW and SMOKE line names at least one entry and each is one
      exact path (no glob, no `@`), each RETURNED line names one exact path (no glob, no `@`), a YYYY-MM-DD date that parses and at
      least one reason word, and no suite has two RETURNED lines, HUB and ALSO list at least one entry,
      `@merge-task-self-tests` is the only `@` entry and sits on plain lines only, each OWN-LISTINGS line names at
      least one test and carries a trailing `# (i) ...` or `# (ii) ...` comment, each FOREIGN-ONLY line names a
      FOREIGN name and at least one test and carries a trailing `# ...` comment, and each READERS line names at least
      one name and each is a FOREIGN name.
  (b) Every exact pattern exists on disk, and every glob matches at least one tracked file.
  (c) Every entry resolves to collected tests, and an exact test entry (an OWN-LISTINGS or FOREIGN-ONLY one too) is
      collected.
  (d) Every source (SOURCES: skills/*/scripts/*, hooks/*, skills/*/*.workflow.js, skills/*/diagnostics/*.workflow.js)
      is placed, and its rule-(3) result is FULL or has a non-empty reach: every script maps to a test or to the
      full-suite list. A reach made only of SLOW suites is a problem too (`its only tests are SLOW`): GitHub's check
      leaves them out, so such a script would merge with no test run; it reads the reach only, never ALSO, so the
      walkers never count as a script's tests. The reach is select's, through tracked carriers only, so an untracked
      file that names the script carries it only once staged: a `reaches no test` problem names each such file
      (`<f> names it but is untracked, and a file carries a name only once staged`), so a new script whose suite
      runs it through a second new script reads as the missing `git add` it is.
  (e) Every tests/fixtures/<d>/ has a `tests/fixtures/<d>/**` line whose plain entries hold every consumer of <d>: a
      collected test whose text holds <d> in either FIXTURE form, or one that names a tests/lib helper whose text
      does. FIXTURE_LITERAL is `fixtures/<d>` followed by a character outside [A-Za-z0-9_.-] or by the end of the
      text (so a dir named `ab` never claims the consumers of `ab-c`); FIXTURE_SEGMENTS is quoted path segments,
      `'fixtures', '<d>'` or `'tests/fixtures', "<d>/..."` as path.join takes them.
  (f) Every collected test that lists a directory is on the `** ALSO` line (the walkers, which every changed path
      selects) or on OWN-LISTINGS. A test lists a directory when its text holds a LISTING form:
      - any test: an import of contract-text.mjs binding walk, textFiles or skillCount, or a namespace or default
        import of it; readdirSync(, readdir(, opendirSync(, globSync(, ls-files, os.walk(, os.listdir(, os.scandir(
        or rglob(;
      - a node test: a spawned grep, find or ls (spawnSync, execSync, execFileSync, spawn, execFile or exec( whose
        first word is one), a spawned git whose argv holds 'grep' or 'ls-files' (or whose string runs git grep or git
        ls-files), flags ignored since they may come from variables; or cpSync( of root, ROOT or PLUGIN, bare or
        through path.join;
      - a .sh test, on a non-comment line: find, ls, grep with an r/R flag cluster, cp with an r/R/a flag, tar, rsync,
        or `for ... in` with a glob, whose command word follows the start of the line, whitespace, `;`, `&`, `|`, `(`,
        a backtick or a quote (a command inside a string the test runs later counts), with a root operand among its
        operands (up to the next `|`, `;`, `&`, `)` or backtick). A root operand is `.` or `./...` (on a line holding
        `cd <x>`, `.` stands for the nearest <x> before it), a token starting with skills, hooks, tests, docs, evals,
        .github or .claude-plugin, or one starting with $root, $ROOT, $ROOTDIR, $PLUGIN, $HERE, $CLAUDE_PLUGIN_ROOT,
        $PWD or $(pwd, quoted or braced. git grep, git ls-files and git ls-tree count with no -C, and with -C <x> when
        <x> is a root operand;
      - a test that runs another collected test (RUN_FORM) inherits that test's class.
      Also a problem: an OWN-LISTINGS entry that lists nothing, a contract-text walker import on OWN-LISTINGS, and a
      test that runs a walker without being on the walkers line itself.
      OWN-LISTINGS excuses two kinds of test, and each entry's comment says which and what it lists:
      (i) a test whose listings stay in its own temp dirs, or that copies the tree only to run named scripts from
          the copy;
      (ii) a test whose only repo walk is this selector's own index, and whose real-tree results change only through
          a FULL change or a change to a path the test names by basename, so that rule (1) or (3) selects it; its
          comment names those paths.
  (g) Every FOREIGN name is the basename of a tracked file, and every FOREIGN-ONLY test names its line's name (one
      that no longer does is stale: drop it).
  (h) Every repo file that tests/run.sh names, read by the .sh carrier rule (its non-comment lines), is marked FULL
      or carries `@merge-task-self-tests` on a line: run.sh's own inputs run in every mode.
  (i) Every HUB line names one exact path, and its pattern's lines together list every collected test that names the
      hub's basename and every one that names a tests/lib helper naming it: a suite that drives a hub is on its list,
      or the map says which is missing. A helper is any file on disk under tests/lib/ the carrier rule would take but
      for tracking, an untracked one too, read by its naming text: CI's checkout tracks a new helper, so the local
      check holds it now. A list may hold more (a suite a hub's loader runs, say); an entry is never required to name
      the hub.
  (j) The Slow tier follows measured seconds (ADR 0084 d3). CI_SECONDS (tests/ci-seconds.tsv) holds one row per
      suite, `<seconds><TAB><suite>`, a positive number and a path, `#` comment and blank lines skipped; its header
      names the source (GitHub's macOS jobs, each suite's median), the window and how to regenerate it. Problems: a
      SLOW entry that is not a collected test on disk; SLOW lines and no CI_SECONDS; a row that does not parse, or a
      second row for one suite; a row whose suite is not a collected test (stale: drop it); a SLOW suite with no row,
      or whose row is under SLOW_LEAVE (150 s: drop its SLOW line); and a row at or over SLOW_JOIN (180 s) whose suite
      is not SLOW (add it), unless a RETURNED line returned it (ADR 0084 Decided for you 2: that line is the exemption,
      with its date and reason, and the 180 s rule holds for every other suite). A suite joins at SLOW_JOIN and leaves
      only under SLOW_LEAVE, one sixth lower, so a suite whose median drifts near the cutoff does not swap in and out:
      between the two either state passes, and every swap is an edit to this map, which is FULL. A RETURNED suite that
      is also on a SLOW line is a problem (drop one), and so is a RETURNED entry that is not a collected test. With no
      SLOW line, no RETURNED line and no CI_SECONDS, (j) is silent.
  (k) Each READERS name N's readers are declared (p54-4), since rule (3) selects only them. A test on a FOREIGN-ONLY
      N line or on the `** ALSO` walkers line is exempt. A line of an N file is a plain line whose pattern matches a
      tracked file named N.
      (k1) Every collected test that names N, and every one that names a tests/lib helper whose naming text names N
           (check (i)'s form and helpers, an untracked one included), is an entry of a line of an N file (`<t> names
           N` or `<t> names <helper>, which names N`, `but is on no line of a N file`).
      (k2) A test whose text holds a read of a tracked N file f is an entry of a plain line matching f. A read is
           READ_LITERAL, f's own path whose left edge is the text start or a character outside [A-Za-z0-9_.-];
           READ_SEGMENTS, quoted path segments, `'<f's last dir segment>', 'N'` as path.join takes them (a segment
           two N files share is read as either, and a line matching either clears it); or, in a test under
           skills/<s>/tests/, READ_UP, `../N` (never a `../../N`) or `'..', 'N'`, which read skills/<s>/N. So
           `orient-all/N` is never a read of `orient/N` or of an `all/N`.
      (k3) A readers line, a plain line whose pattern's last segment is exactly N, holds only tests that name N or
           a tests/lib carrier that does: one that no longer does is stale (drop it).
  (l) Every HUB pattern has a SMOKE line and every SMOKE pattern a HUB line (ADR 0088 d2), and each SMOKE entry is a
      collected test on disk, on its hub's HUB lists, and not SLOW: the Mac's smoke list is a Fast-tier part of the
      list the PR check runs.
"""
import ast
import datetime
import fnmatch
import json
import math
import os
import re
import statistics
import subprocess
import sys
import warnings

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MAP = "tests/fast-tier.map"
SELF = "tests/lib/fast-tier.py"
RUNNER = "tests/run.sh"
SELF_TESTS = "@merge-task-self-tests"
COLLECTED = ("skills/execute/tests/*.test.mjs", "tests/*.test.mjs", "tests/contracts/*.test.mjs",
             "skills/execute/tests/*.test.sh", "tests/*.test.sh")
SOURCES = ("skills/*/scripts/*", "hooks/*", "skills/*/*.workflow.js", "skills/*/diagnostics/*.workflow.js")
CARRIER_SUFFIXES = (".py", ".sh", ".js", ".mjs", ".json")
FIXTURES = "tests/fixtures"
CI_SECONDS = "tests/ci-seconds.tsv"
SLOW_JOIN = 180    # check (j): a suite measured at or over this is SLOW, unless a RETURNED line returned it
SLOW_LEAVE = 150   # … and a SLOW suite leaves only under this
LIB = "tests/lib/"
WALKERS = "**"
SHARD_WEIGHTS = "tests/shard-weights.tsv"
# The Mac reach's cost model (ADR 0088 Decided for you 3): the suite audit's fit of 55 tasks' verify times,
# docs/audits/test-suite-audit-2026-12-07.md § 1, verify ≈ 55 + 0.274 × shell local-s + 0.086 × node CI-s.
PREDICT_FIXED = 55
PREDICT_SHELL = 0.274
PREDICT_NODE = 0.086
MAC_BUDGET = 240   # predicted seconds: a Mac selection over this runs the direct tier (ADR 0088 d4)
CLOSE_MERGE = re.compile(r"Merge pull request #\d+ from [^/\s]+/close/")   # replay leaves close-out merges out
KEYWORD = re.compile(r"[A-Z][A-Z-]*\Z")
GLOB_CHARS = re.compile(r"[*?\[]")
TOKEN = re.compile(r"[A-Za-z0-9_.-]+")
TOKEN_NAME = re.compile(r"[A-Za-z0-9_.-]+\Z")
_LEAD = r"(?:^|(?<=[\s;&|(`'\"]))"   # a command word's left edge: line start, blank, ; & | ( ` or a quote
RUN_FORM = re.compile(_LEAD + r"(?:bash|sh|node)(?:[ \t]+--test)?[ \t]+([^\s;&|)`]+)", re.M)
FIXTURE_LITERAL = r"fixtures/{d}(?![A-Za-z0-9_.-])"
FIXTURE_SEGMENTS = r"""['"](?:[^'"\n]*/)?fixtures['"]\s*,\s*['"]{d}['"/]"""
READ_LITERAL = r"(?<![A-Za-z0-9_.-]){f}"                                      # check (k2): f's own path
READ_SEGMENTS = r"""['"](?:[^'"\n]*/)?({segs})['"]\s*,\s*['"]{name}['"]"""   # … its last dir segment, then N
READ_UP = r"""(?<![A-Za-z0-9_.-])(?<!\.\./)\.\./{name}|['"]\.\.['"]\s*,\s*['"]{name}['"]"""   # … skills/<s>/tests/'s
NO_CARRIERS = ("docs/",)   # a file under docs/ is no carrier
LISTING_ANY = re.compile(r"readdirSync\(|\breaddir\(|opendirSync\(|globSync\(|ls-files|os\.walk\(|os\.listdir\("
                         r"|os\.scandir\(|rglob\(")
LISTING_LITERALS = ("readdirSync(", "readdir(", "opendirSync(", "globSync(", "ls-files", "os.walk(", "os.listdir(",
                    "os.scandir(", "rglob(")
CONTRACT_IMPORT = re.compile(r"""\bimport\s+([^'";]*?)\s*from\s*['"][^'"]*contract-text\.mjs['"]""", re.S)
WALK_NAMES = ("walk", "textFiles", "skillCount")
_SPAWN = r"\b(?:spawnSync|execSync|execFileSync|spawn|execFile|exec)\(\s*"
NODE_SPAWN_LIST = re.compile(_SPAWN + r"""['"`](?:grep|find|ls)(?=['"`\s])""")
NODE_SPAWN_GIT = re.compile(_SPAWN + r"""(?:['"`]git\s+(?:-C\s+\S+\s+)?(?:grep|ls-files)\b"""
                            r"""|['"`]git['"`]\s*,\s*\[[^\]]*['"`](?:grep|ls-files)['"`])""")
NODE_CPSYNC = re.compile(r"cpSync\(\s*(?:path\.join\(\s*)?(?:root|ROOT|PLUGIN)\b")
SH_LIST = re.compile(_LEAD + r"(find|ls|grep|cp|tar|rsync)(?=[ \t])([^|;&)`\n]*)", re.M)
SH_FOR = re.compile(_LEAD + r"for[ \t]+\w+[ \t]+in[ \t]+([^;\n]*)", re.M)
SH_GIT = re.compile(_LEAD + r"git((?:[ \t]+-C[ \t]+\S+)?)[ \t]+(?:grep|ls-files|ls-tree)\b", re.M)
SH_CD = re.compile(_LEAD + r"cd[ \t]+(\S+)")
ROOT_DIRS = re.compile(r"(?:skills|hooks|tests|docs|evals|\.github|\.claude-plugin)(?![A-Za-z0-9_-])")
ROOT_VARS = re.compile(r"\$(?:\{(?:root|ROOT|ROOTDIR|PLUGIN|HERE|CLAUDE_PLUGIN_ROOT|PWD)\}"
                       r"|(?:root|ROOT|ROOTDIR|PLUGIN|HERE|CLAUDE_PLUGIN_ROOT|PWD)(?![A-Za-z0-9_])|\(pwd)")


_DOC_OWNERS = (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
_NO_CONSTANTS = (ast.Name, ast.Load, ast.Store, ast.Del, ast.alias, ast.Pass, ast.Break, ast.Continue)


def git(*args):
    """(rc, stdout) of one git call in ROOT; never raises."""
    try:
        p = subprocess.run(["git", *args], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    except OSError:
        return 127, b""
    return p.returncode, p.stdout


def match(pattern, path):
    """A map pattern against a repo-relative path, segment by segment: fnmatchcase on each segment (so `*`, `?` and
    `[...]` never cross a `/`), and a whole `**` segment matches zero or more segments."""
    return _match(tuple(pattern.split("/")), tuple(path.split("/")))


def _match(ps, xs):
    if not ps:
        return not xs
    if ps[0] == "**":
        return any(_match(ps[1:], xs[i:]) for i in range(len(xs) + 1))
    return bool(xs) and fnmatch.fnmatchcase(xs[0], ps[0]) and _match(ps[1:], xs[1:])


def collected(path):
    return any(match(g, path) for g in COLLECTED)


def read(path):
    try:
        with open(os.path.join(ROOT, path), encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return ""


def sh_code(text):
    """The .sh carrier rule: every line whose first non-blank character is not `#`."""
    return "\n".join(l for l in text.split("\n") if not l.lstrip().startswith("#"))


def py_strings(text):
    """A .py file's str and bytes constants, docstrings dropped; its whole text when it does not parse. A hand-rolled
    walk (ast.walk costs twice as much), which skips the nodes that hold no constant."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            tree = ast.parse(text)
    except (SyntaxError, ValueError):
        return text
    out, stack = [], [tree]
    while stack:
        node = stack.pop()
        cls = type(node)
        if cls is ast.Constant:
            v = node.value
            if type(v) is str:
                out.append(v)
            elif type(v) is bytes:
                out.append(v.decode("utf-8", "replace"))
            continue
        if cls in _NO_CONSTANTS:
            continue
        doc = None
        if cls in _DOC_OWNERS and node.body:
            first = node.body[0]
            if type(first) is ast.Expr and type(first.value) is ast.Constant and type(first.value.value) is str:
                doc = first
        for field in node._fields:
            v = getattr(node, field, None)
            if type(v) is list:
                stack.extend(x for x in v if x is not doc and isinstance(x, ast.AST))
            elif isinstance(v, ast.AST):
                stack.append(v)
    return "\n".join(out)


def naming_text(path, text):
    if path.endswith(".py"):
        return py_strings(text)
    if path.endswith(".sh"):
        return sh_code(text)
    return text


def tokens(text):
    return {t.rstrip(".") for t in TOKEN.findall(text)}


def unquote(s):
    return s.replace('"', "").replace("'", "")


class Line:
    """One map line: its number, pattern, kind (PLACE, PLAIN, FULL, NONE, HUB or ALSO) and resolved entries."""
    def __init__(self, no, pattern, kind):
        self.no, self.pattern, self.kind = no, pattern, kind
        self.entries = set()   # collected test paths and SELF_TESTS


class Repo:
    def __init__(self):
        rc, out = git("ls-files", "-z", "-co", "--exclude-standard")
        self.git_ok = rc == 0
        listed = sorted({p for p in out.decode("utf-8", "replace").split("\0") if p and not p.startswith(".claude/")})
        self.files = [p for p in listed if os.path.isfile(os.path.join(ROOT, p))]
        rc, out = git("ls-files", "-z")
        self.tracked = sorted({p for p in out.decode("utf-8", "replace").split("\0") if p})
        self.tests = [p for p in self.files if collected(p)]
        test_set = set(self.tests)
        never = test_set | {RUNNER, SELF}
        tracked = set(self.tracked)   # carriers are tracked files only: an untracked scratch script names nothing
        shaped = [p for p in self.files if p.endswith(CARRIER_SUFFIXES) and p not in never
                  and not p.startswith(NO_CARRIERS)]
        self.carriers = [p for p in shaped if p in tracked]
        self.unstaged = [p for p in shaped if p not in tracked]   # carriers once staged: only checks read them
        self.naming = {p: naming_text(p, read(p)) for p in self.carriers}   # a carrier's naming text
        self.text = {p: read(p) for p in self.tests}                        # a test's whole text
        self.carrier_index = {}
        for p in self.carriers:
            for tok in tokens(self.naming[p]):
                self.carrier_index.setdefault(tok, set()).add(p)
        self.test_index = {}
        for p in self.tests:
            for tok in tokens(self.text[p]):
                self.test_index.setdefault(tok, set()).add(p)
        # The runner map: test -> the collected tests it runs; ran_by is its inverse.
        self.runs, self.ran_by = {}, {}
        by_base = {}
        for t in self.tests:
            by_base.setdefault(os.path.basename(t), []).append(t)
        for p in self.tests:
            body = sh_code(self.text[p]) if p.endswith(".sh") else self.text[p]
            got = set()
            for m in RUN_FORM.finditer(body):
                op = unquote(m.group(1))
                for t in by_base.get(os.path.basename(op), ()):
                    if t != p and (op == t or op.endswith("/" + t)):
                        got.add(t)
            self.runs[p] = got
            for t in got:
                self.ran_by.setdefault(t, set()).add(p)
        (self.map_lines, self.foreign, self.own, self.foreign_only, self.slow, self.readers,
         self.parse_problems, self.returned, self.smoke_lines) = parse_map(self)
        self.smoke = {}   # hub pattern -> its SMOKE entries that are collected tests (check (l) reads the rest)
        for _no, pat, entries in self.smoke_lines:
            self.smoke.setdefault(pat, set()).update(e for e in entries if e in test_set)
        self.foreign_only_tests = {}   # FOREIGN name -> its FOREIGN-ONLY tests
        for _no, name, t in self.foreign_only:
            self.foreign_only_tests.setdefault(name, set()).add(t)
        self._matching = {}

    # ---- naming ----
    def namers(self, base, pool):
        """The items of `pool` (carriers or tests) whose text names `base`."""
        index, texts = (self.carrier_index, self.naming) if pool == "carriers" else (self.test_index, self.text)
        if TOKEN_NAME.match(base):
            return set(index.get(base.rstrip("."), ()))
        items = self.carriers if pool == "carriers" else self.tests
        return {p for p in items if base in texts[p]}

    def unstaged_namers(self, base, under=""):
        """The untracked files under `under` that would be carriers once staged and whose naming text names `base`, by
        namers' rule. Select never reads them; checks (d), (i) and (k1) do."""
        got = set()
        for p in self.unstaged:
            if p.startswith(under):
                text = naming_text(p, read(p))
                if (base.rstrip(".") in tokens(text)) if TOKEN_NAME.match(base) else (base in text):
                    got.add(p)
        return got

    def lib_namers(self, base):
        """Checks (i) and (k1): the tests/lib helpers on disk, tracked or not, whose naming text names `base`. CI's
        checkout tracks a new helper, so a check that read only the tracked ones would pass here and fail there."""
        return {c for c in self.namers(base, "carriers") if c.startswith(LIB)} | self.unstaged_namers(base, LIB)

    def matching(self, path):
        got = self._matching.get(path)
        if got is None:
            got = [l for l in self.map_lines if match(l.pattern, path)]
            self._matching[path] = got
        return got

    # ---- the rules ----
    def reach(self, p, ignore_full=False, mac=False, adds=True, direct=False, hubs=None):
        """Rule (3) from p, one carrier deep: (full reason | None, reach, also, none_only). mac reads the Mac reach's
        branches (a hub gives its SMOKE entries, ALSO entries only when adds), direct reads only q = p and pushes no
        carrier, and hubs, when given, gains each hub the reach places."""
        def kind(l):
            return "PLACE" if (ignore_full and l.kind == "FULL") else l.kind
        placing = [l for l in self.matching(p) if l.kind != "ALSO"]
        if not placing:
            return f"{p}: not in the map", set(), set(), False
        none_only = all(kind(l) == "NONE" for l in placing)
        seen, level, reach, also = {p}, [p], set(), set()
        while level:
            nxt = []
            for q in sorted(level):
                lines = self.matching(q)
                placing = [l for l in lines if l.kind != "ALSO"]
                if any(kind(l) == "FULL" for l in placing):
                    return (f"{p}: marked FULL" if q == p else f"{p}: reaches {q}, marked FULL"), reach, also, False
                if not placing:
                    return f"{p}: reaches {q}, not in the map", reach, also, False
                # Every placed item adds its lines' ALSO entries (the walkers), a NONE-only one too: a diff to a NONE
                # path, tests/e2e/ say, still changes text a walker reads.
                for l in lines:
                    if l.kind == "ALSO" and (adds or not mac):
                        also |= l.entries
                if all(kind(l) == "NONE" for l in placing):
                    continue
                if any(l.kind == "HUB" for l in placing):
                    # The reach ends at a hub: its declared suites, kept whole by check (i); the Mac reach takes its
                    # SMOKE entries instead, check (l)'s, and records the hub.
                    for l in placing:
                        if not (mac and l.kind == "HUB"):
                            reach |= l.entries
                    if mac:
                        reach |= self.smoke.get(q, set())
                        if hubs is not None:
                            hubs.add(q)
                    continue
                base = os.path.basename(q)
                for l in placing:
                    reach |= l.entries
                if base in self.readers:
                    # A READERS name: its readers lines are its reach (check (k) keeps them whole), never every test
                    # that names the word, and it pushes no carrier, a tests/lib helper included.
                    continue
                named_by = self.namers(base, "tests")
                pushed = self.namers(base, "carriers")
                if base in self.foreign:
                    named_by -= self.foreign_only_tests.get(base, set())
                    pushed = {c for c in pushed if c.startswith(LIB)}
                reach |= named_by
                if q != p or direct:
                    continue   # one carrier deep: a pushed carrier pushes nothing, and the direct tier pushes none
                for c in pushed:
                    if c not in seen:
                        seen.add(c)
                        nxt.append(c)
            level = nxt
        return None, reach, also, none_only

    def select(self, paths, ignore_full=False, mac=False, adds=True, direct=False, hubs=None):
        """(full reason | None, selected entries). mac, adds, direct and hubs as reach takes them; the direct tier
        never reads an empty reach as FULL (rule (4)), since the Mac set it trims was FAST."""
        selected = set()
        for p in sorted(paths):
            if collected(p):
                if p in self.text:
                    selected.add(p)
                for l in self.matching(p):
                    if l.kind != "ALSO" or adds or not mac:
                        selected |= l.entries
                selected |= self.namers(os.path.basename(p), "tests")
                continue
            full, reach, also, none_only = self.reach(p, ignore_full, mac, adds, direct, hubs)
            if full:
                return full, set()
            if not none_only and not reach and not direct:
                return f"{p}: reaches no test", set()
            selected |= reach | also
        todo = [t for t in selected if t != SELF_TESTS]
        while todo:
            t = todo.pop()
            for r in self.ran_by.get(t, ()):
                if r not in selected:
                    selected.add(r)
                    todo.append(r)
        return None, selected


def parse_map(repo):
    """(lines, FOREIGN names, OWN-LISTINGS (line, test) pairs, FOREIGN-ONLY (line, name, test) triples, SLOW (line, test)
    pairs, READERS names, problems, RETURNED (line, test, date, reason) tuples, SMOKE (line, pattern, entries) triples)
    of tests/fast-tier.map, entries resolved (a SMOKE line's as written: check (l) holds them)."""
    lines, foreign, own, foreign_only, slow, readers, problems = [], set(), [], [], [], set(), []
    returned, smoke = [], []
    try:
        with open(os.path.join(ROOT, MAP), encoding="utf-8") as f:
            raw = f.read().split("\n")
    except OSError:
        return lines, foreign, own, foreign_only, slow, readers, [f"{MAP} is missing"], returned, smoke
    fo_names = []   # (line, name) of each FOREIGN-ONLY line, checked once every FOREIGN line is read
    rd_names = []   # (line, name) of each READERS name, checked the same way
    for no, text in enumerate(raw, 1):
        body, _, comment = text.partition("#")
        words = body.split()
        if not words:
            continue
        head, rest = words[0], words[1:]
        where = f"{MAP}:{no}"
        if head == "FOREIGN":
            if not rest:
                problems.append(f"{where}: FOREIGN names no basename (check a)")
            foreign.update(rest)
            continue
        if head == "OWN-LISTINGS":
            if not rest:
                problems.append(f"{where}: OWN-LISTINGS names no test (check a)")
            if not re.match(r"\s*\((?:i|ii)\)", comment):
                problems.append(f"{where}: an OWN-LISTINGS line ends with a `# (i) ...` or `# (ii) ...` comment saying "
                                f"which kind it is and what it lists (check a)")
            own.extend((no, t) for t in rest)
            continue
        if head == "FOREIGN-ONLY":
            if len(rest) < 2:
                problems.append(f"{where}: FOREIGN-ONLY names a FOREIGN name and at least one test (check a)")
            if not comment.strip():
                problems.append(f"{where}: a FOREIGN-ONLY line ends with a `# ...` comment saying what its tests hold "
                                f"the name as (check a)")
            if rest:
                fo_names.append((no, rest[0]))
                foreign_only.extend((no, rest[0], t) for t in rest[1:])
            continue
        if head == "READERS":
            if not rest:
                problems.append(f"{where}: READERS names no name (check a)")
            readers.update(rest)
            rd_names.extend((no, n) for n in rest)
            continue
        if head == "SLOW":
            if not rest:
                problems.append(f"{where}: SLOW names no test (check a)")
            for t in rest:
                if t.startswith("@") or GLOB_CHARS.search(t):
                    problems.append(f"{where}: SLOW {t}: a SLOW entry is one exact collected test path (check a)")
                else:
                    slow.append((no, t))
            continue
        if head == "RETURNED":
            if len(rest) < 3:
                problems.append(f"{where}: RETURNED names <test> <YYYY-MM-DD> <reason>: the suite, the date it returned "
                                f"and why (check a)")
                continue
            t, day, reason = rest[0], rest[1], " ".join(rest[2:])
            if t.startswith("@") or GLOB_CHARS.search(t):
                problems.append(f"{where}: RETURNED {t}: a RETURNED entry is one exact collected test path (check a)")
                continue
            try:
                ok_day = bool(re.match(r"\d{4}-\d\d-\d\d\Z", day)) and bool(datetime.date.fromisoformat(day))
            except ValueError:
                ok_day = False
            if not ok_day:
                problems.append(f"{where}: {day} is no YYYY-MM-DD date (check a)")
                continue
            prev = next((n for n, x, _d, _r in returned if x == t), None)
            if prev is not None:
                problems.append(f"{where}: RETURNED {t} has a second line (the first is line {prev}) (check a)")
                continue
            returned.append((no, t, day, reason))
            continue
        if KEYWORD.match(head):
            problems.append(f"{where}: unknown keyword {head} (check a)")
            continue
        if rest and rest[0] == "SMOKE":
            if len(rest) < 2:
                problems.append(f"{where}: SMOKE lists no entry (check a)")
            entries = []
            for t in rest[1:]:
                if t.startswith("@") or GLOB_CHARS.search(t):
                    problems.append(f"{where}: SMOKE {t}: a SMOKE entry is one exact collected test path (check a)")
                else:
                    entries.append(t)
            smoke.append((no, head, entries))
            continue
        kind = "PLACE"
        if rest and rest[0] in ("FULL", "NONE"):
            kind = rest[0]
            if len(rest) > 1:
                problems.append(f"{where}: {rest[0]} stands alone on its line (check a)")
            rest = []
        elif rest and rest[0] == "ALSO":
            kind, rest = "ALSO", rest[1:]
            if not rest:
                problems.append(f"{where}: ALSO lists no entry (check a)")
        elif rest and rest[0] == "HUB":
            kind, rest = "HUB", rest[1:]
            if not rest:
                problems.append(f"{where}: HUB lists no entry (check a)")
        elif rest:
            kind = "PLAIN"
        line = Line(no, head, kind)
        for w in rest:
            if KEYWORD.match(w):
                problems.append(f"{where}: {w} is not an entry; FULL, NONE, ALSO, HUB and SMOKE come first on a line "
                                f"(check a)")
            elif w.startswith("@"):
                if w != SELF_TESTS:
                    problems.append(f"{where}: {w}: {SELF_TESTS} is the only @ entry (check a)")
                elif kind != "PLAIN":
                    problems.append(f"{where}: {SELF_TESTS} sits on plain lines only (check a)")
                else:
                    line.entries.add(w)
            elif GLOB_CHARS.search(w):
                got = {t for t in repo.tests if match(w, t)}
                if not got:
                    problems.append(f"{where}: the entry {w} matches no collected test (check c)")
                line.entries |= got
            else:
                if w not in repo.tests:
                    problems.append(f"{where}: the entry {w} is not a collected test (check c)")
                else:
                    line.entries.add(w)
        lines.append(line)
    for no, name in fo_names:
        if name not in foreign:
            problems.append(f"{MAP}:{no}: FOREIGN-ONLY {name}: {name} is not a FOREIGN name (check a)")
    for no, name in rd_names:
        if name not in foreign:
            problems.append(f"{MAP}:{no}: READERS {name}: {name} is not a FOREIGN name (check a)")
    return lines, foreign, own, foreign_only, slow, readers, problems, returned, smoke


# ---- check (f): directory listings ------------------------------------------------------------------------------

def root_operand(tok, cd=None):
    t = unquote(tok)
    if t == "." or t.startswith("./"):
        return cd is None or root_operand(cd)
    return bool(ROOT_DIRS.match(t) or (t.startswith("$") and ROOT_VARS.match(t)))


def _nearest_cd(line, pos):
    found = None
    for m in SH_CD.finditer(line, 0, pos):
        found = m.group(1)
    return found


def sh_listing(text):
    """The first .sh LISTING form on a non-comment line, as a short label, or ''."""
    for line in sh_code(text).split("\n"):
        for m in SH_LIST.finditer(line):
            cmd, ops = m.group(1), m.group(2).split()
            if cmd == "grep" and not any(re.match(r"-[A-Za-z]*[rR][A-Za-z]*\Z", o) for o in ops):
                continue
            if cmd == "cp" and not any(re.match(r"-[A-Za-z]*[rRa][A-Za-z]*\Z", o) for o in ops):
                continue
            cd = _nearest_cd(line, m.start())
            if any(root_operand(o, cd) for o in ops if not o.startswith("-")):
                return f"{cmd} over the tree: {line.strip()[:80]}"
        for m in SH_FOR.finditer(line):
            ops = m.group(1).split()
            if any(GLOB_CHARS.search(o) and root_operand(o) for o in ops):
                return f"for-in over a tree glob: {line.strip()[:80]}"
        for m in SH_GIT.finditer(line):
            c = m.group(1).split()
            if not c or root_operand(c[-1]):
                return f"git listing: {line.strip()[:80]}"
    return ""


def contract_walker(text):
    """True when the text imports contract-text.mjs's walk, textFiles or skillCount, or all of it."""
    for m in CONTRACT_IMPORT.finditer(text):
        clause = m.group(1).strip()
        if not clause.startswith("{"):
            return True   # a default or namespace import (`X`, `* as X`, `X, { ... }`)
        names = [n.strip().split()[0] for n in clause.strip("{} \n").split(",") if n.strip()]
        if any(n in WALK_NAMES for n in names):
            return True
    return False


def listing_form(path, text):
    """The test's own LISTING form, as a short label, or ''. Each regex runs behind a substring guard, which keeps
    check near a second on this repo."""
    if "contract-text" in text and contract_walker(text):
        return "a contract-text walk import"
    if any(lit in text for lit in LISTING_LITERALS):
        m = LISTING_ANY.search(text)
        if m:
            return m.group(0)
    if path.endswith(".sh"):
        return sh_listing(text)
    if any(q + w in text for q in "'\"`" for w in ("grep", "find", "ls", "git")):
        for rx, label in ((NODE_SPAWN_LIST, "a spawned listing"), (NODE_SPAWN_GIT, "a spawned git listing")):
            m = rx.search(text)
            if m:
                return f"{label}: {m.group(0)[:60]}"
    if "cpSync(" in text:
        m = NODE_CPSYNC.search(text)
        if m:
            return f"a tree copy: {m.group(0)[:60]}"
    return ""


def fixture_form(text, d):
    """The FIXTURE form in which a text holds the fixture dir d, or ''."""
    if "fixtures/" + d in text and re.search(FIXTURE_LITERAL.format(d=re.escape(d)), text):
        return "fixtures/" + d
    if ("fixtures'" in text or 'fixtures"' in text) and re.search(FIXTURE_SEGMENTS.format(d=re.escape(d)), text):
        return f"'fixtures', '{d}'"
    return ""


# ---- check ------------------------------------------------------------------------------------------------------

def check(repo):
    if not repo.git_ok:
        return [f"git ls-files failed in {ROOT}: the map is checked against a git checkout"], ""
    problems = list(repo.parse_problems)
    by_pattern = {}
    for l in repo.map_lines:
        by_pattern.setdefault(l.pattern, []).append(l)
    # (b) patterns
    for l in repo.map_lines:
        if GLOB_CHARS.search(l.pattern):
            if not any(match(l.pattern, t) for t in repo.tracked):
                problems.append(f"{MAP}:{l.no}: the glob {l.pattern} matches no tracked file (check b)")
        elif not os.path.exists(os.path.join(ROOT, l.pattern)):
            problems.append(f"{MAP}:{l.no}: {l.pattern} does not exist (check b)")
    # (c) OWN-LISTINGS entries are collected tests
    for no, t in repo.own:
        if t not in repo.tests:
            problems.append(f"{MAP}:{no}: the OWN-LISTINGS entry {t} is not a collected test (check c)")
    for no, _name, t in repo.foreign_only:
        if t not in repo.tests:
            problems.append(f"{MAP}:{no}: the FOREIGN-ONLY entry {t} is not a collected test (check c)")
    # (d) sources
    sources = [p for p in repo.files if any(match(g, p) for g in SOURCES)]
    slow = {t for _no, t in repo.slow}
    for s in sources:
        full, reach, _also, none_only = repo.reach(s)
        if full == f"{s}: not in the map":
            problems.append(f"{s}: not placed by any map line; give it a line (check d)")
        elif not full and not reach:
            unstaged = ", ".join(sorted(repo.unstaged_namers(os.path.basename(s))))
            hint = (f" ({unstaged} names it but is untracked, and a file carries a name only once staged)"
                    if unstaged else "")
            problems.append(f"{s}: reaches no test; name it in a test, give its line entries, or mark it FULL{hint} "
                            f"(check d)")
        elif not full and reach <= slow:
            problems.append(f"{s}: its only tests are SLOW; name it in a Fast-tier test or mark it FULL (check d)")
    # (e) fixture dirs
    dirs = sorted({p.split("/")[2] for p in repo.tracked if p.startswith(FIXTURES + "/") and p.count("/") >= 3})
    helpers = [p for p in repo.files if p.startswith(LIB)]
    helper_text = {h: read(h) for h in helpers}
    for d in dirs:
        consumers = {}
        for t in repo.tests:
            form = fixture_form(repo.text[t], d)
            if form:
                consumers[t] = f"holds {form}"
        for h in helpers:
            form = fixture_form(helper_text[h], d)
            if form:
                for t in repo.namers(os.path.basename(h), "tests"):
                    consumers.setdefault(t, f"names {h}, which holds {form}")
        pat = f"{FIXTURES}/{d}/**"
        lines = [l for l in by_pattern.get(pat, ()) if l.kind == "PLAIN"]
        if not lines:
            problems.append(f"{FIXTURES}/{d}/: no `{pat} <test>...` line naming its consumers (check e)")
            continue
        have = set().union(*(l.entries for l in lines))
        for t in sorted(consumers):
            if t not in have:
                problems.append(f"{MAP}:{lines[0].no}: {t} {consumers[t]} but is missing from the {pat} line (check e)")
    # (f) directory listings
    walkers = set()
    for l in by_pattern.get(WALKERS, ()):
        if l.kind == "ALSO":
            walkers |= l.entries
    own = {t for _no, t in repo.own}
    direct = {t: listing_form(t, repo.text[t]) for t in repo.tests}
    lists = {}

    def lists_dir(t, stack=()):
        if t in lists:
            return lists[t]
        if direct[t]:
            lists[t] = direct[t]
            return lists[t]
        got = ""
        for u in sorted(repo.runs.get(t, ())):
            if u not in stack and lists_dir(u, stack + (t,)):
                got = f"runs {u}, which lists a directory"
                break
        lists[t] = got
        return got

    for t in repo.tests:
        why = lists_dir(t)
        ran_walkers = sorted(u for u in repo.runs.get(t, ()) if u in walkers)
        if ran_walkers and t not in walkers:
            problems.append(f"{t}: runs the walker {ran_walkers[0]}, so it belongs on the `** ALSO` walkers line itself "
                            f"(OWN-LISTINGS is not enough) (check f)")
        elif why and t not in walkers and t not in own:
            problems.append(f"{t}: lists a directory ({why}); add it to the `** ALSO` walkers line, or to OWN-LISTINGS "
                            f"with its kind (check f)")
    for no, t in repo.own:
        if t not in repo.text:
            continue
        if not lists_dir(t):
            problems.append(f"{MAP}:{no}: the OWN-LISTINGS entry {t} lists nothing; drop it (check f)")
        if contract_walker(repo.text[t]):
            problems.append(f"{MAP}:{no}: {t} walks the tree through contract-text.mjs, so it belongs on the `** ALSO` "
                            f"walkers line, never OWN-LISTINGS (check f)")
    # (g) FOREIGN names
    basenames = {}
    for p in repo.tracked:
        basenames.setdefault(os.path.basename(p), []).append(p)
    for name in sorted(repo.foreign):
        if name not in basenames:
            problems.append(f"{MAP}: the FOREIGN name {name} is the basename of no tracked file (check g)")
    for no, name, t in repo.foreign_only:
        if t in repo.text and t not in repo.namers(name, "tests"):
            problems.append(f"{MAP}:{no}: {t} does not name {name}; drop it from that FOREIGN-ONLY line (check g)")
    # (h) run.sh's own inputs
    named = tokens(sh_code(read(RUNNER)))
    for name in sorted(named):
        for p in basenames.get(name, ()):
            lines = repo.matching(p)
            if not any(l.kind == "FULL" or SELF_TESTS in l.entries for l in lines):
                problems.append(f"{RUNNER} names {p}; mark it FULL or give it {SELF_TESTS} on a line (check h)")
    # (i) a hub's declared suites are whole
    hubs = {}
    for l in repo.map_lines:
        if l.kind == "HUB":
            hubs.setdefault(l.pattern, []).append(l)
    for pat, lines in sorted(hubs.items()):
        if GLOB_CHARS.search(pat):
            problems.append(f"{MAP}:{lines[0].no}: {pat}: a HUB line names one exact path (check i)")
            continue
        base = os.path.basename(pat)
        listed = set().union(*(l.entries for l in lines))
        drivers = {t: "names it" for t in repo.namers(base, "tests")}
        for h in sorted(repo.lib_namers(base)):
            for t in repo.namers(os.path.basename(h), "tests"):
                drivers.setdefault(t, f"names {h}, which names it")
        for t in sorted(set(drivers) - listed):
            problems.append(f"{MAP}:{lines[0].no}: {t} {drivers[t]} but is missing from the HUB line of {pat} (check i)")
    # (l) each hub has its SMOKE line, the Mac reach's (ADR 0088 d2)
    problems += check_smoke(repo, hubs, slow)
    # (j) the Slow tier follows measured seconds
    problems += check_slow(repo)
    # (k) a READERS name's readers are declared
    problems += check_readers(repo, walkers)
    if problems:
        return problems, ""
    summary = (f"{len(repo.map_lines)} lines, {len(sources)} sources placed, {len(dirs)} fixture dirs, "
               f"{len(walkers)} walkers, {len(own)} own-listings, {len(slow)} slow")
    return [], summary


def reader_reads(t, text, name, files, segs):
    """Check (k2): the reads of the READERS name `name` in test t's text, each a sorted tuple of the tracked files
    named `name` it may read (several when a last dir segment is shared). `segs` maps each last dir segment to its
    files."""
    got = []
    for f in files:
        if f in text and re.search(READ_LITERAL.format(f=re.escape(f)), text):
            got.append((f,))
    if segs and ("'" + name in text or '"' + name in text):
        rx = READ_SEGMENTS.format(segs="|".join(re.escape(s) for s in sorted(segs)), name=re.escape(name))
        for seg in sorted({m.group(1) for m in re.finditer(rx, text)}):
            got.append(tuple(sorted(segs[seg])))
    m = re.match(r"skills/([^/]+)/tests/", t)
    if m:
        up = f"skills/{m.group(1)}/{name}"
        if up in files and re.search(READ_UP.format(name=re.escape(name)), text):
            got.append((up,))
    return sorted(set(got))


def check_readers(repo, walkers):
    """Check (k)'s problems: each READERS name's readers lines against the tests that name it and read its files."""
    problems = []
    for name in sorted(repo.readers):
        files = sorted(p for p in repo.tracked if os.path.basename(p) == name)
        segs = {}
        for f in files:
            if os.path.dirname(f):
                segs.setdefault(os.path.basename(os.path.dirname(f)), []).append(f)
        on = {f: set().union(*(l.entries for l in repo.matching(f) if l.kind == "PLAIN")) for f in files}
        declared = set().union(*on.values())
        exempt = repo.foreign_only_tests.get(name, set()) | walkers
        why = {t: f"names {name}" for t in repo.namers(name, "tests")}
        for h in sorted(repo.lib_namers(name)):
            for t in repo.namers(os.path.basename(h), "tests"):
                why.setdefault(t, f"names {h}, which names {name}")
        # (k1) every namer is declared on some file's line
        for t in sorted(set(why) - exempt - declared):
            problems.append(f"{t} {why[t]} but is on no line of a {name} file (check k)")
        # (k2) a read of one file is declared on that file's line (a read holds the name, so only namers are read)
        for t in sorted(repo.namers(name, "tests") - exempt):
            for group in reader_reads(t, repo.text[t], name, files, segs):
                if not any(t in on[f] for f in group):
                    g = " or ".join(group)
                    problems.append(f"{t} reads {g} but is on no line of {g} (check k)")
        # (k3) a readers line holds only tests that name the name, or a tests/lib helper that does
        for l in repo.map_lines:
            if l.kind == "PLAIN" and l.pattern.split("/")[-1] == name:
                for t in sorted(l.entries - {SELF_TESTS}):
                    if t not in why:
                        problems.append(f"{MAP}:{l.no}: {t} does not name {name}; drop it from that readers line "
                                        f"(check k)")
    return problems


def check_smoke(repo, hubs, slow):
    """Check (l)'s problems: each HUB pattern's SMOKE line, and each SMOKE entry against its hub's HUB lists."""
    problems, seen = [], set()
    smoked = {pat for _no, pat, _entries in repo.smoke_lines}
    for pat, lines in sorted(hubs.items()):
        if pat not in smoked:
            problems.append(f"{MAP}:{lines[0].no}: the hub {pat} has no SMOKE line; give it `{pat} SMOKE <test>...`, the "
                            f"suites the Mac's verify runs for it (check l)")
    for no, pat, entries in repo.smoke_lines:
        if pat not in hubs:
            if pat not in seen:
                problems.append(f"{MAP}:{no}: SMOKE {pat}: {pat} has no HUB line (check l)")
            seen.add(pat)
            continue
        listed = set().union(*(l.entries for l in hubs[pat]))
        for t in entries:
            if t not in repo.tests:
                problems.append(f"{MAP}:{no}: the SMOKE entry {t} is not a collected test (check l)")
            elif t not in listed:
                problems.append(f"{MAP}:{no}: the SMOKE entry {t} is not on the HUB line of {pat} (check l)")
            elif t in slow:
                problems.append(f"{MAP}:{no}: the SMOKE entry {t} is SLOW; a smoke list holds Fast-tier suites only "
                                f"(check l)")
    return problems


def check_slow(repo):
    """Check (j)'s problems: the SLOW lines against CI_SECONDS, and the RETURNED lines' exemption."""
    problems, first = [], {}   # first: SLOW test -> its first line
    for no, t in repo.slow:
        first.setdefault(t, no)
        if t not in repo.tests:
            problems.append(f"{MAP}:{no}: the SLOW entry {t} is not a collected test (check j)")
    returned = {t for _no, t, _day, _why in repo.returned}
    for no, t, _day, _why in repo.returned:
        if t not in repo.tests:
            problems.append(f"{MAP}:{no}: the RETURNED entry {t} is not a collected test (check j)")
        elif t in first:
            problems.append(f"{MAP}:{no}: {t} is both SLOW and RETURNED: drop one (check j)")
    try:
        with open(os.path.join(ROOT, CI_SECONDS), encoding="utf-8") as f:
            raw = f.read().split("\n")
    except OSError:
        if first:
            problems.append(f"{CI_SECONDS} is missing: the SLOW lines are held to its measured seconds (check j)")
        return problems
    rows = {}   # suite -> (row number, seconds)
    for no, text in enumerate(raw, 1):
        if not text.strip() or text.lstrip().startswith("#"):
            continue
        where = f"{CI_SECONDS}:{no}"
        parts, secs = text.split("\t"), None
        if len(parts) == 2 and parts[1] and parts[1] == parts[1].strip():
            try:
                secs = float(parts[0])
            except ValueError:
                pass
        if secs is None or not 0 < secs < float("inf"):   # NaN fails the comparison too
            problems.append(f"{where}: not a <seconds><TAB><suite> row with positive seconds (check j)")
            continue
        t = parts[1]
        if t in rows:
            problems.append(f"{where}: {t} has a second row (the first is line {rows[t][0]}) (check j)")
            continue
        rows[t] = (no, secs)
        if t not in repo.tests:
            problems.append(f"{where}: {t} is not a collected test; drop its row (check j)")
        elif secs >= SLOW_JOIN and t not in first and t not in returned:
            problems.append(f"{where}: {t} is measured at {secs:g} s, at or over {SLOW_JOIN} s: add it to a SLOW line "
                            f"(check j)")
    for t, no in sorted(first.items()):
        if t not in repo.tests:
            continue
        if t not in rows:
            problems.append(f"{MAP}:{no}: the SLOW suite {t} has no row in {CI_SECONDS} (check j)")
        elif rows[t][1] < SLOW_LEAVE:
            problems.append(f"{MAP}:{no}: the SLOW suite {t} is measured at {rows[t][1]:g} s, under {SLOW_LEAVE} s: drop "
                            f"its SLOW line (check j)")
    return problems


# ---- the Mac reach's cost (ADR 0088 d4) -------------------------------------------------------------------------

def read_weights():
    """{entry: seconds} of SHARD_WEIGHTS, or None when it is missing or a row is not `<seconds><TAB><entry>` with
    positive seconds and an entry listed once (shard.py's rows; it dies on a bad one, the cost reads none)."""
    try:
        with open(os.path.join(ROOT, SHARD_WEIGHTS), encoding="utf-8") as f:
            raw = f.read().split("\n")
    except OSError:
        return None
    weights = {}
    for text in raw:
        if not text.strip() or text.startswith("#"):
            continue
        parts = text.split("\t")
        if len(parts) != 2 or not parts[1] or parts[1] != parts[1].strip() or parts[1] in weights:
            return None
        try:
            secs = float(parts[0])
        except ValueError:
            return None
        if not (math.isfinite(secs) and secs > 0):
            return None
        weights[parts[1]] = secs
    return weights


def entry_kind(e):
    return "shell" if e == SELF_TESTS or e.endswith(".sh") else "node" if e.endswith(".mjs") else None


def size(path):
    try:
        return os.path.getsize(os.path.join(ROOT, path))
    except OSError:
        return 0


def predict(entries, weights, node_coef=PREDICT_NODE):
    """The predicted seconds of a run of `entries`, PREDICT_FIXED + PREDICT_SHELL × shell seconds + node_coef × node
    seconds, or None (no weights, or an unweighted entry of a kind no weighted row on disk gives a rate for). An
    unweighted file costs its size times the median seconds per byte of its kind's weighted rows whose files exist;
    unweighted self-tests cost 0, as shard.py seeds them."""
    if weights is None:
        return None
    secs, rates = {"shell": 0.0, "node": 0.0}, {}
    for e in sorted(entries):
        kind = entry_kind(e)
        if kind is None:
            return None
        if e in weights:
            secs[kind] += weights[e]
            continue
        if e == SELF_TESTS:
            continue
        if kind not in rates:
            got = [w / size(x) for x, w in weights.items() if entry_kind(x) == kind and x != SELF_TESTS and size(x) > 0]
            rates[kind] = statistics.median(got) if got else None
        if rates[kind] is None:
            return None
        secs[kind] += size(e) * rates[kind]
    return PREDICT_FIXED + PREDICT_SHELL * secs["shell"] + node_coef * secs["node"]


def costed(repo, entries, skip_slow, changed):
    """The entries a run costs: under skip_slow, less the SLOW suites the diff does not edit (run.sh's filter)."""
    if not skip_slow:
        return set(entries)
    slow = {t for _no, t in repo.slow}
    return {e for e in entries if e not in slow or e in changed}


def mac_selection(repo, paths, adds, skip_slow, budget, weights, node_coef=PREDICT_NODE):
    """The Mac reach (ADR 0088 d1 to d4): (full reason | None, "mac" | "direct", selected, predicted | None, hubs). A
    FAST Mac set predicted over `budget` becomes the direct tier, costed on its own; no prediction is no cut."""
    hubs = set()
    full, selected = repo.select(paths, mac=True, adds=adds, hubs=hubs)
    if full:
        return full, None, set(), None, set()
    changed = set(paths)
    pred = predict(costed(repo, selected, skip_slow, changed), weights, node_coef)
    if pred is None or pred <= budget:
        return None, "mac", selected, pred, hubs
    hubs = set()
    _full, selected = repo.select(paths, mac=True, adds=adds, direct=True, hubs=hubs)
    return None, "direct", selected, predict(costed(repo, selected, skip_slow, changed), weights, node_coef), hubs


def fmt_secs(x):
    return "-" if x is None else str(round(x))


# ---- the CLI ----------------------------------------------------------------------------------------------------

def name_status(out):
    """(paths, adds) of `git diff -z --name-status --no-renames` output: adds is any A or D status."""
    words = out.decode("utf-8", "replace").split("\0")
    paths, adds = set(), False
    for i in range(0, len(words) - 1, 2):
        status, path = words[i], words[i + 1]
        if path:
            paths.add(path)
            adds = adds or status[:1] in ("A", "D")
    return paths, adds


def changed_paths(base):
    """(full reason | None, merge base, source, paths, untracked, adds) from git: untracked is the paths no diff lists,
    and adds is whether the diff adds or deletes a path (main adds a kept untracked one)."""
    revs = [("--base", base)] if base is not None else [(r, r) for r in ("origin/HEAD", "origin/master", "origin/main")]
    sha = source = None
    for source_name, rev in revs:
        rc, out = git("rev-parse", "--verify", "-q", rev + "^{commit}")
        if rc == 0 and out.strip():
            sha, source = out.decode().strip(), source_name
            break
    if sha is None:
        if base is not None:
            return f"base {base} does not resolve", None, None, [], set(), False
        return "no base: origin/HEAD, origin/master and origin/main do not resolve", None, None, [], set(), False
    rc, out = git("merge-base", sha, "HEAD")
    if rc != 0 or not out.strip():
        return f"no merge base of {sha[:12]} and HEAD (a shallow clone?)", None, None, [], set(), False
    mb = out.decode().strip()
    rc, diff = git("diff", "-z", "--name-status", "--no-renames", mb)
    if rc != 0:
        return f"git diff from {mb[:12]} failed", None, None, [], set(), False
    _rc, others = git("ls-files", "-z", "--others", "--exclude-standard")
    listed, adds = name_status(diff)
    untracked = {p for p in others.decode("utf-8", "replace").split("\0") if p} - listed
    return None, mb, source, listed | untracked, untracked, adds


def usage(msg=""):
    if msg:
        print(f"fast-tier: {msg}", file=sys.stderr)
    print("usage: fast-tier.py select [--base REV] [--ignore-full] [--mac [--adds] [--skip-slow] [--budget S]]"
          " [--paths P...] | check | slow [--base REV | --paths P...] | cost | hubs"
          " | replay [--rev REV] [--count N] [--node-coef C]", file=sys.stderr)
    return 2


def slow_cmd(rest):
    """`slow`: each SLOW suite, KEPT when the diff changes it, else OUT."""
    base = paths = None
    if rest[:1] == ["--paths"]:
        paths = rest[1:]
    elif len(rest) == 2 and rest[0] == "--base":
        base = rest[1]
    elif rest:
        return usage(f"slow takes --base REV or --paths P..., got {' '.join(rest)}")
    if paths is None:
        full, _mb, _source, paths, _untracked, _adds = changed_paths(base)
        if full:
            paths = []   # the diff cannot be read: nothing counts as changed, so every SLOW suite is OUT
    changed = set(paths)
    for t in sorted({t for _no, t in Repo().slow}):
        print(f"{'KEPT' if t in changed else 'OUT'}\t{t}")
    return 0


def cost_cmd(rest):
    """`cost`: the predicted seconds of the entries on stdin, one per line, or `-`."""
    if rest:
        return usage("cost takes no arguments")
    entries = {e for e in sys.stdin.read().split("\n") if e}
    print(fmt_secs(predict(entries, read_weights())))
    return 0


def hubs_cmd(rest):
    """`hubs`: each hub's HUB and SMOKE entries and the walkers, one JSON line."""
    if rest:
        return usage("hubs takes no arguments")
    repo = Repo()
    got, walkers = {}, set()
    for l in repo.map_lines:
        if l.kind == "HUB":
            got.setdefault(l.pattern, {"hub": set(), "smoke": set()})["hub"] |= l.entries
        elif l.kind == "ALSO" and l.pattern == WALKERS:
            walkers |= l.entries
    for pat, entries in repo.smoke.items():
        got.setdefault(pat, {"hub": set(), "smoke": set()})["smoke"] |= entries
    print(json.dumps({"hubs": {h: {k: sorted(v) for k, v in d.items()} for h, d in got.items()},
                      "walkers": sorted(walkers)}, sort_keys=True))
    return 0


def replay_cmd(rest):
    """`replay`: the wide and Mac selections' predicted seconds over REV's last N first-parent commits (the audit's
    method, today's map and weights), under THREAD_SKIP_SLOW's costing."""
    rev, count, node_coef = "HEAD", 70, PREDICT_NODE
    i = 0
    while i < len(rest):
        a, v = rest[i], rest[i + 1] if i + 1 < len(rest) else None
        try:
            if a == "--rev" and v:
                rev = v
            elif a == "--count" and v and int(v) >= 1:
                count = int(v)
            elif a == "--node-coef" and v and float(v) >= 0:
                node_coef = float(v)
            else:
                return usage(f"replay takes --rev REV, --count N and --node-coef C, got {a}")
        except ValueError:
            return usage(f"{a} {v}: not a number")
        i += 2
    rc, out = git("log", "--first-parent", "--format=%H%x09%P%x09%s", rev)
    if rc != 0:
        print(f"fast-tier: replay: git log {rev} failed", file=sys.stderr)
        return 2
    commits = []
    for line in out.decode("utf-8", "replace").split("\n"):
        sha, _, rest_ = line.partition("\t")
        parents, _, subject = rest_.partition("\t")
        if not sha or not parents or CLOSE_MERGE.match(subject):
            continue
        commits.append((sha, parents.split()[0], subject))
        if len(commits) == count:
            break
    repo, weights = Repo(), read_weights()
    everything = set(repo.tests) | {SELF_TESTS}
    wides, macs = [], []
    for sha, parent, subject in commits:
        _rc, diff = git("diff", "-z", "--name-status", "--no-renames", parent, sha)
        paths, adds = name_status(diff)
        paths = sorted(p for p in paths if not p.startswith(".claude/"))
        full, selected = repo.select(paths) if paths else ("no changed paths", set())
        wide = predict(costed(repo, everything if full else selected, True, set(paths)), weights, node_coef)
        mfull, reach, msel, mac, hubs = (mac_selection(repo, paths, adds, True, MAC_BUDGET, weights, node_coef)
                                         if paths else (full, None, set(), None, set()))
        if mfull:
            reach, msel, mac = "full", everything, wide
        if reach == "direct":
            _f, _r, wider, _p, whubs = mac_selection(repo, paths, adds, True, float("inf"), weights, node_coef)
            if not (msel <= wider and hubs <= whubs):
                print(f"fast-tier: replay: {sha[:12]}'s direct tier is no subset of its Mac set: "
                      f"{', '.join(sorted((msel - wider) | (hubs - whubs)))}", file=sys.stderr)
                return 1
        wides.append(wide)
        macs.append(mac)
        print(f"{sha[:12]}\t{fmt_secs(wide)}\t{reach}\t{len(msel)}\t{fmt_secs(mac)}\t{'A' if adds else '-'}\t{subject}")
    med = [None if not xs or None in xs else statistics.median(xs) for xs in (wides, macs)]
    print(f"median\t{fmt_secs(med[0])}\t{fmt_secs(med[1])}")
    return 0


def main(argv):
    if not argv:
        return usage()
    cmd, rest = argv[0], argv[1:]
    if cmd == "cost":
        return cost_cmd(rest)
    if cmd == "hubs":
        return hubs_cmd(rest)
    if cmd == "replay":
        return replay_cmd(rest)
    if cmd == "check":
        if rest:
            return usage("check takes no arguments")
        problems, summary = check(Repo())
        for p in problems:
            print(f"fast-tier map: {p}")
        if problems:
            return 1
        print(f"fast-tier map: ok ({summary})")
        return 0
    if cmd == "slow":
        return slow_cmd(rest)
    if cmd != "select":
        return usage(f"unknown command {cmd}")
    base, paths, ignore_full = None, None, False
    mac = adds = skip_slow = False
    budget = None
    i = 0
    while i < len(rest):
        a = rest[i]
        if a == "--base" and i + 1 < len(rest):
            base, i = rest[i + 1], i + 2
        elif a == "--ignore-full":
            ignore_full, i = True, i + 1
        elif a in ("--mac", "--adds", "--skip-slow"):
            mac, adds, skip_slow = mac or a == "--mac", adds or a == "--adds", skip_slow or a == "--skip-slow"
            i += 1
        elif a == "--budget" and i + 1 < len(rest):
            try:
                budget = float(rest[i + 1])
            except ValueError:
                return usage(f"--budget {rest[i + 1]}: not a number")
            i += 2
        elif a == "--paths":
            paths, i = rest[i + 1:], len(rest)
        else:
            return usage(f"unknown argument {a}")
    if (adds or skip_slow or budget is not None) and not mac:
        return usage("--adds, --skip-slow and --budget go with --mac")
    if mac and ignore_full:
        return usage("--ignore-full reads the wide reach only, never --mac")
    untracked = set()   # --paths never leaves a path out
    if paths is not None:
        if base is not None:
            return usage("--paths takes no --base")
        mb = source = "-"
    else:
        if adds:
            return usage("--adds goes with --paths: a diff from git reads its own adds")
        full, mb, source, paths, untracked, adds = changed_paths(base)
        if full:
            print(f"FULL\t{full}")
            return 0
    paths = sorted({p for p in paths if p and not p.startswith(".claude/")})
    if not paths:
        print(f"FULL\tno changed paths from {base if base is not None else (mb if mb != '-' else 'the given paths')}")
        return 0
    repo = Repo()
    # Changed paths: an untracked path no line places is local scratch CI never sees, so it is left out with a note.
    left = [p for p in paths if p in untracked and not collected(p)
            and not any(l.kind != "ALSO" for l in repo.matching(p))]
    for p in left:
        print(f"fast-tier: {p}: untracked and placed by no map line, left out (CI never sees it)", file=sys.stderr)
    if left:
        paths = [p for p in paths if p not in set(left)]
        if not paths:
            print(f"FULL\tno changed paths from {base if base is not None else mb} once {len(left)} untracked paths "
                  f"no map line places are left out")
            return 0
    if not mac:
        full, selected = repo.select(paths, ignore_full)
        tail = ""
    else:
        # A kept untracked path is an add: CI's checkout holds it as a new file.
        adds = adds or any(p in untracked for p in paths)
        full, reach, selected, pred, hubs = mac_selection(repo, paths, adds, skip_slow,
                                                          MAC_BUDGET if budget is None else budget, read_weights())
        tail = f"\t{reach}\t{fmt_secs(pred)}\t{','.join(sorted(hubs)) or '-'}"
    if full:
        print(f"FULL\t{full}")
        return 0
    print(f"FAST\t{mb}\t{source}\t{len(paths)}{tail}")
    for e in sorted(selected):
        print(e)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
