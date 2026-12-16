#!/usr/bin/env python3
"""landing-loop.py — close's own-branch landing loop, its count kept in git (ADR 0065 d2 as amended, ADR 0070; p39-13).

    landing-loop.py open    --repo <top> --base origin/<d> --pr <url>
    landing-loop.py count   --repo <top> --base origin/<d> --since <createdAt>
    landing-loop.py consume --repo <top> --base origin/<d> --since <createdAt> --doc docs/reviews/<x>.md
                            --outcome next|queue|held
    landing-loop.py sweep   --repo <top> --base origin/<d> --since <createdAt>
    landing-loop.py record  --repo <top> --base origin/<d> --since <createdAt> --overtime <k>
                            --kind re-run|verify-re-run|fix|fix-attempt|review --key <text> [--check <name>]...
                            [--then next|queue|budget|review:<k>]
    landing-loop.py takeout --repo <top> --base origin/<d> --since <createdAt> --stage <text> --why <line>
    landing-loop.py rerun   --repo <top> [--slug <o/r>] --reviewed <R> [--check <name>]...
    landing-loop.py wait    --repo <top> [--slug <o/r>] --reviewed <R> [--check <name>]... [--bound S (540, at most
                            560)] [--interval S (15)] [--settle-reads N (6)] [--call-timeout S (20)]

close/SKILL.md § Land the own branch is its one caller; this header is the one copy of its contract. Stdlib only.

Environment. Before any git call it drops every name `git rev-parse --local-env-vars` lists (GIT_DIR, GIT_INDEX_FILE
and the rest, as land.sh does), so git reads --repo's repository and nothing else; GIT_AUTHOR_DATE and
GIT_COMMITTER_DATE are not among them and stay. Git runs as `git -C <top>`.

Exit codes. 0 with its result lines on stdout. 2 for a usage error or a refusal: one `landing-loop: <why>` stderr
line (a refusal's line is its subcommand's own, `consume: …`, `record: …`), nothing written. 3 when git, the PR or
the checks cannot be read: one `landing-loop: <why>` stderr line, or `wait: unreadable <line>` on stdout.

The window. Every subcommand that reads history takes --repo, --base and --since (open takes --pr and reads
--since from the PR). It walks `git log --topo-order <base>..HEAD`, never `--since`. When the walk holds the open
marker (a commit carrying a `Landing-round: 0 open <t>` trailer whose <t> is the same instant as --since), the window
is anchored on it: the marker and every commit after it (`<marker>..HEAD`) are in the window, whatever their committer
times, and no commit before it is, so a clock that runs behind GitHub's drops nothing the landing wrote. With no
marker (a legacy landing, or open before it marks), a commit is in the window when its committer time is at or after
--since. The filter runs here, so an out-of-order date never stops the walk. Docs are the files directly under docs/reviews/ that a commit in the window
added (`--full-history --no-merges --no-renames`), each read at its adding commit and at its newest version in the
window (its newest touching commit there that is no deletion). Front matter is a first `---` line to the next;
a value loses a ` # comment`, trailing blanks and one pair of matching quotes.

The trailers. `Landing-round: <n> <next|queue|held> <doc>` on a consume commit, and `Landing-round: 0 open
<createdAt>` on the open marker (another createdAt is ignored). Only window commits' trailers count.

The records (ADR 0070 d2). `docs/reviews/<YYYY-MM-DD>-overtime-<k>-<H7>.txt` (mode: overtime, overtime, kind, key,
head, then checks: a JSON array on a re-run, or then: on a verify-re-run) and `docs/reviews/<YYYY-MM-DD>-take-out-
<H7>.txt` (mode: take-out, after, stage, why, head), each value one JSON value. Each is force-added (`git add -f`, so a
default-deny .gitignore never refuses it) and committed, then deleted in a second commit, both by pathspec. They are
.txt because fresh-review's `review-round.py --branch-docs` reads .md docs only, and land.sh's budget_ids reads only
`mode: code` docs.

open --pr <url>: one bounded `gh pr view <url> --json createdAt,body` (20 s; a failure exits 3, `landing-loop:
cannot read <url>: <first line>`). Prints `since: <createdAt>`, then one of:
  open: already <sha7>   the window holds a trailer or a record (the sha is the oldest such commit);
  open: legacy <n>       the window holds none, the PR body's first line starts with land.sh O12's
                         ``Own-branch landing for ` ``, createdAt is before LEGACY_UNTIL, and the window holds a
                         consumed `mode: code` doc with a `round:` (n is the highest such round): the old close
                         opened this landing, so its count is read from its consumed docs until its first trailer;
  open: marked <sha7>    otherwise: an empty commit `🔧 chore(review): landing opened` carrying
                         `Landing-round: 0 open <createdAt>` (`--allow-empty --only`, so staged work stays staged).
LEGACY_UNTIL is compared with the PR's createdAt only, never with the clock.

count prints, in order:
  counting: trailers | legacy <N> | none      trailers when the window holds one; else legacy when it holds a
                                              consumed `mode: code` doc with a `round:` (N its highest round);
  round: <n>                                  the highest trailer n (the marker's 0 included); in legacy that N;
  before: <sha> <doc> | none                  the newest commit in topo order carrying the highest n that names a
                                              doc (the newest wins a tie); in legacy that doc's newest version;
  pending: <doc> round <n+1>[ lost <l>] | none
                                              the newest `mode: code` doc at HEAD whose HEAD copy is not consumed,
                                              whose `round:` is round + 1, added after the window's newest trailer
                                              (in legacy, after the newest consumed doc's commit; in an empty
                                              window, anywhere in it); records never move that point;
  overtime: <k>                               the highest `overtime:` among the window's added docs/reviews/ files,
                                              deleted ones included (a take-out record carries none);
  allowance: <a> | unresolved (<why>)         `.settings.overtime_runs.value` from rollout-settings.py --repo <top>;
  last: none | round <n> <next|queue|held|open> | legacy round <n> | record <k> <kind> | take-out <k> <stage>
                                              take-out whenever the window holds a take-out record, else the newest
                                              marker in topo order (a trailer, a record's adding commit, or in
                                              legacy the newest consumed doc's commit);
  after: <N> <M> | unknown                    over the commits after last:'s commit (after base when last: none),
                                              ^base: N touch a path outside docs/reviews/, M of them touch a path
                                              outside the top-level close-out paths too (a top-level THREAD.md, a
                                              file directly under the top-level docs/handoffs/); a merge is read by
                                              skills/_shared/scripts/hand-merges.py, land.sh's reading too (the
                                              paths git's automatic merge of its two parents conflicts on, and those
                                              its tree differs on; git 2.38+), and an unreadable one (an octopus,
                                              or the helper failing to load) gives unknown;
  after a record: last-key: <key>, a last-check: <name> line per check, and last-then: <then> on a verify-re-run;
  after a take-out: last-why: <line>.

consume: refuses (exit 2) a doc with `lost: 1` (`consume: lost round <doc>: re-dispatch it first`), a doc that is not
`mode: code` or has no `round:`, a round other than count's round + 1, and a doc missing from disk, unless a window
trailer already names it: then `consume: already consumed <doc> at <sha7>`, exit 0, no commit. `lost: 2` is accepted.
Otherwise it sets `status: consumed` (adding the line when absent), runs `git add -f -- <doc>` (the doc whole: its
`## Disposition`, an appended `## Confirm` table) and commits by pathspec, `📝 docs(review): consume fresh-review
<sha7>/<diff6>` with the trailer `Landing-round: <n> <outcome> <doc>`; a doc already consumed and unchanged against
HEAD gets an empty commit carrying the trailer (`--allow-empty --only`). Prints `consume: <doc> round <n> <outcome>
<sha7>`.

sweep: deletes every `status: consumed` .md doc still at HEAD that the window added (`git rm -q`, one commit by
pathspec, `🔧 chore(review): consumed review docs — delete (history keeps them)`): `sweep: deleted <N> <sha7>`, else
`sweep: nothing to delete`.

record: refuses (exit 2) a k other than count's overtime + 1, a k above the allowance (`record: above the
allowance`) or an unresolved allowance, --check on any kind but re-run, a verify-re-run with no --then, and --then on
any other kind. Writes the record, its commit `🔧 chore(review): Overtime run <k> (<kind>)`, then its deletion,
`🔧 chore(review): Overtime run <k> recorded (history keeps it)`. Prints `record: overtime <k> <kind> <sha7> <sha7>`.

takeout: k is count's overtime. Writes the take-out record, `🔧 chore(review): taken out after <k> Overtime run(s)
(ADR 0070 d5)`, then its deletion, `🔧 chore(review): take-out recorded (history keeps it)`, and prints `takeout: <k>
<stage> <sha7> <sha7>`; with a take-out record already in the window, `takeout: already taken out at <sha7>`, exit 0,
nothing committed. It spends no Overtime run.

The checks (rerun and wait) are read as land.sh's LAND_CHECKS_PY reads them: a commit's check-runs (`?per_page=100`)
and combined status, the newest check-run per name by id, a status only for a name with no check-run, and a failure
is `failure`. The slug is --slug, else `bash <skills>/_shared/scripts/land.sh --origin-slug <top>`. Every gh call
runs in its own process group (start_new_session), cut at the smaller of its own timeout and the time left, the group
killed (SIGKILL) at the cut, and none starts with under 1 s left.

rerun: its names are the --check names, else every name that failed on R. For R's newest failed check-run whose
html_url or details_url holds `/actions/runs/<id>`, it runs `gh run rerun <id> --failed -R <slug>` once per distinct
id. Per name: `rerun: started <name> <id>`, `rerun: cannot <name> (a status | not an Actions run)`, `rerun: none
<name>` (no failure of it on R) or `rerun: failed <name> <first error line>`. Bounded at 60 s.

wait: H is HEAD. Its names are the --check names plus every name that failed on R, read first; with none it prints
`wait: done` at once and reads no H. A read is four gh calls (R's check-runs and status, then H's), good only when
all four succeed. One deadline, monotonic + bound, covers the slug lookup and every call; the sleep between reads is
min(interval, the time left). A name settles when H's newest run of it has completed and R's newest run is not
pending, or (`H none`) when R's newest run is not pending and --settle-reads consecutive good reads all show it
absent on H while every check H has is completed. Output: a `check <name> H <none|pending|<conclusion>> R
<none|pending|<conclusion>>` line per name from the last good read, then `wait: done`, `wait: cut` (the deadline
came after at least one good read) or `wait: unreadable <first error line>` (exit 3). It runs for at most the bound
plus one process-group kill.
"""
import argparse
import datetime
import importlib.util
import json
import os
import re
import signal
import subprocess
import sys
import time
from pathlib import Path

sys.dont_write_bytecode = True

SKILLS = Path(__file__).resolve().parent.parent.parent
LAND_SH = SKILLS / "_shared" / "scripts" / "land.sh"
SETTINGS = SKILLS / "_shared" / "scripts" / "rollout-settings.py"
HAND_MERGES = SKILLS / "_shared" / "scripts" / "hand-merges.py"
LEGACY_UNTIL = "2027-01-01T00:00:00Z"
LAND_LINE = "Own-branch landing for `"
OUTCOMES = ("next", "queue", "held")
KINDS = ("re-run", "verify-re-run", "fix", "fix-attempt", "review")
BOUND_MAX = 560
REVIEWS = "docs/reviews/"
# git's own list when `git rev-parse --local-env-vars` cannot run (git 2.47's 15 names).
LOCAL_ENV = ("GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT",
             "GIT_OBJECT_DIRECTORY", "GIT_DIR", "GIT_WORK_TREE", "GIT_IMPLICIT_WORK_TREE", "GIT_GRAFT_FILE",
             "GIT_INDEX_FILE", "GIT_NO_REPLACE_OBJECTS", "GIT_REPLACE_REF_BASE", "GIT_PREFIX", "GIT_SHALLOW_FILE",
             "GIT_COMMON_DIR")


class Stop(Exception):
    def __init__(self, line, rc):
        Exception.__init__(self, line)
        self.line, self.rc = line, rc


def first_line(s):
    for l in (s or "").splitlines():
        if l.strip():
            return " ".join(l.split())[:300]
    return ""


def scrub():
    try:
        names = subprocess.run(["git", "rev-parse", "--local-env-vars"], capture_output=True, text=True,
                               timeout=30).stdout.split()
    except (OSError, subprocess.SubprocessError):
        names = []
    for n in set(names) | set(LOCAL_ENV):
        os.environ.pop(n, None)


def git(top, *args, ok=(0,), quiet=False):
    try:
        p = subprocess.run(["git", "-C", top, "-c", "core.quotePath=false", *args], capture_output=True,
                           text=True, encoding="utf-8", errors="surrogateescape", timeout=300)
    except (OSError, subprocess.SubprocessError) as e:
        raise Stop("landing-loop: git %s: %s" % (args[0], e), 3)
    if p.returncode not in ok:
        if quiet:
            return None
        raise Stop("landing-loop: git %s: %s" % (args[0], first_line(p.stderr) or "exit %d" % p.returncode), 3)
    return p.stdout


def instant(s):
    t = (s or "").strip()
    if t.endswith("Z"):
        t = t[:-1] + "+00:00"
    d = datetime.datetime.fromisoformat(t)
    if d.tzinfo is None:
        raise ValueError("no time zone in %r" % s)
    return d.timestamp()


def unquote(v):
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
        return v[1:-1]
    return v


def front(text):
    """A review doc's front matter, by close's one reader (the header): {} when there is none."""
    lines = (text or "").splitlines()
    if not lines or lines[0].rstrip("\r") != "---":
        return {}
    out = {}
    for l in lines[1:]:
        l = l.rstrip("\r")
        if l == "---":
            return out
        m = re.match(r"^([A-Za-z_][\w-]*):(.*)$", l)
        if not m:
            continue
        v = re.sub(r"\s+#.*$", "", m.group(2).strip()).strip()
        out[m.group(1)] = unquote(v)
    return {}


def record_front(text):
    """A record's front matter: every value one JSON value."""
    lines = (text or "").splitlines()
    if not lines or lines[0] != "---":
        return {}
    out = {}
    for l in lines[1:]:
        if l == "---":
            return out
        k, sep, v = l.partition(": ")
        if not sep:
            continue
        try:
            out[k] = json.loads(v)
        except ValueError:
            out[k] = v
    return {}


def as_int(v):
    v = str(v if v is not None else "").strip()
    return int(v) if re.fullmatch(r"[0-9]+", v) else None


def direct_review(p):
    return p.startswith(REVIEWS) and len(p) > len(REVIEWS) and "/" not in p[len(REVIEWS):]


def closeout_top(p):
    if p == "THREAD.md":
        return True
    rest = p[len("docs/handoffs/"):] if p.startswith("docs/handoffs/") else None
    return bool(rest) and "/" not in rest


TRAILER_RE = re.compile(r"^([0-9]+) (open|next|queue|held)(?: (\S.*))?$")


class Window:
    """The landing's window (the header): its commits, trailers, records and docs."""

    def __init__(self, top, base, since):
        self.top, self.base = top, base
        try:
            self.since = instant(since)
        except ValueError:
            raise Stop("landing-loop: --since %r is no ISO time with a zone" % since, 2)
        if subprocess.run(["git", "-C", top, "rev-parse", "--verify", "-q", base + "^{commit}"],
                          capture_output=True).returncode != 0:
            raise Stop("landing-loop: --base %s is no commit here" % base, 3)
        out = git(top, "log", "--topo-order",
                  "--format=%x1e%H%x1f%ct%x1f%P%x1f%(trailers:key=Landing-round,valueonly,separator=%x1d)",
                  base + "..HEAD")
        self.order, self.pos, self.parents, self.inwin = [], {}, {}, set()
        self.trailers = []  # (pos, sha, n, outcome, doc|None)
        rows, markers = [], set()  # rows: (pos, sha, newer, parsed)
        for rec in out.split("\x1e"):
            rec = rec.strip("\n")
            if not rec:
                continue
            sha, ct, parents, tr = (rec.split("\x1f") + ["", "", ""])[:4]
            p = len(self.order)
            self.order.append(sha)
            self.pos[sha] = p
            self.parents[sha] = parents.split()
            values = [v.strip() for v in tr.replace("\n", "\x1d").split("\x1d") if v.strip()]
            parsed, marker = [], False
            for v in values:
                m = TRAILER_RE.match(v)
                if not m:
                    continue
                n, outcome, rest = int(m.group(1)), m.group(2), (m.group(3) or "").strip()
                if outcome == "open":
                    try:
                        same = n == 0 and instant(rest) == self.since
                    except ValueError:
                        same = False
                    if same:
                        marker = True
                        parsed.append((n, outcome, None))
                elif rest:
                    parsed.append((n, outcome, rest))
            try:
                newer = int(ct) >= self.since
            except ValueError:
                newer = False
            if marker:
                markers.add(sha)
            rows.append((p, sha, newer, parsed))
        if markers:
            # Anchored on the marker: it and every commit after it, whatever their dates. --topo-order shows no parent
            # before its children, so the walk from the oldest reaches each parent first.
            for sha in reversed(self.order):
                if sha in markers or any(q in self.inwin for q in self.parents[sha]):
                    self.inwin.add(sha)
        else:
            self.inwin = {sha for _, sha, newer, _ in rows if newer}
        for p, sha, _, parsed in rows:
            if sha in self.inwin:
                for n, outcome, doc in parsed:
                    self.trailers.append((p, sha, n, outcome, doc))
        self._docs()

    def _docs(self):
        out = git(self.top, "log", "--topo-order", "--full-history", "--no-merges", "--no-renames",
                  "--format=%x1e%H", "--name-status", self.base + "..HEAD", "--", REVIEWS)
        touches = {}
        for rec in out.split("\x1e"):
            lines = [l for l in rec.split("\n") if l.strip()]
            if not lines:
                continue
            sha = lines[0].strip()
            if sha not in self.inwin:
                continue
            for l in lines[1:]:
                st, _, path = l.partition("\t")
                if direct_review(path):
                    touches.setdefault(path, []).append((self.pos[sha], sha, st[:1]))
        self.docs, self.records = {}, []
        for path, ts in touches.items():
            ts.sort()
            adds = [t for t in ts if t[2] == "A"]
            if not adds:
                continue
            add = adds[0]
            add_text = git(self.top, "show", "%s:%s" % (add[1], path))
            ver = next(t for t in ts if t[2] != "D")
            d = {"path": path, "add_pos": add[0], "add_sha": add[1], "add_text": add_text,
                 "ver_pos": ver[0], "ver_sha": ver[1]}
            d["ver_text"] = add_text if ver[1] == add[1] else git(self.top, "show", "%s:%s" % (ver[1], path))
            if path.endswith(".txt"):
                rf = record_front(add_text)
                if rf.get("mode") in ("overtime", "take-out"):
                    d["rec"] = rf
                    self.records.append(d)
            self.docs[path] = d

    def code_docs(self):
        for d in self.docs.values():
            if d["path"].endswith(".md"):
                fm = front(d["ver_text"])
                if fm.get("mode") == "code" and as_int(fm.get("round")) is not None:
                    yield d, fm

    def overtime(self):
        k = 0
        for d in self.docs.values():
            v = as_int(d["rec"].get("overtime")) if "rec" in d else as_int(front(d["add_text"]).get("overtime"))
            if v is not None and v > k:
                k = v
        return k

    def named(self, doc):
        """The newest window trailer naming <doc>, or None."""
        hits = [t for t in self.trailers if t[4] == doc]
        return min(hits) if hits else None

    def at_head(self, path):
        return subprocess.run(["git", "-C", self.top, "cat-file", "-e", "HEAD:" + path],
                              capture_output=True).returncode == 0

    def reading(self):
        """count's reading, as a dict (the header's count)."""
        r = {}
        legacy = [(as_int(fm["round"]), d) for d, fm in self.code_docs() if fm.get("status") == "consumed"]
        if self.trailers:
            r["counting"] = "trailers"
            n = max(t[2] for t in self.trailers)
            r["round"] = n
            named = [t for t in self.trailers if t[2] == n and t[4]]
            r["before"] = (min(named)[1], min(named)[4]) if named else None
            point = min(t[0] for t in self.trailers)
        elif legacy:
            n = max(x[0] for x in legacy)
            r["counting"] = "legacy %d" % n
            r["round"] = n
            top = min(((d["ver_pos"], d) for k, d in legacy if k == n), key=lambda x: x[0])[1]
            r["before"] = (top["ver_sha"], top["path"])
            r["legacy"] = (top["ver_pos"], top["ver_sha"], n)
            point = min(d["ver_pos"] for k, d in legacy)
        else:
            r["counting"], r["round"], r["before"] = "none", 0, None
            point = len(self.order)
        pend = []
        for d in self.docs.values():
            if not d["path"].endswith(".md") or d["add_pos"] >= point:
                continue
            if not self.at_head(d["path"]):
                continue
            fm = front(git(self.top, "show", "HEAD:" + d["path"]))
            if fm.get("mode") != "code" or fm.get("status") == "consumed" or as_int(fm.get("round")) != r["round"] + 1:
                continue
            pend.append((d["add_pos"], d["path"], fm.get("lost")))
        r["pending"] = min(pend) if pend else None
        r["overtime"] = self.overtime()
        takeouts = [d for d in self.records if d["rec"].get("mode") == "take-out"]
        if takeouts:
            d = min(takeouts, key=lambda x: x["add_pos"])
            r["last"] = ("take-out", d["add_pos"], d["add_sha"], d["rec"])
        else:
            marks = [(t[0], t[1], "round %d %s" % (t[2], t[3]), None) for t in self.trailers]
            marks += [(d["add_pos"], d["add_sha"], "record %s %s" % (d["rec"].get("overtime"), d["rec"].get("kind")),
                       d["rec"]) for d in self.records]
            if "legacy" in r:
                marks.append((r["legacy"][0], r["legacy"][1], "legacy round %d" % r["legacy"][2], None))
            r["last"] = ("mark",) + min(marks, key=lambda m: m[0]) if marks else None
        return r

    def after(self, sha):
        """`<N> <M>` over the commits after <sha> (after base when None), or `unknown`."""
        rng = [sha + "..HEAD", "^" + self.base] if sha else [self.base + "..HEAD"]
        n = m = 0
        for c in git(self.top, "rev-list", *rng).split():
            if len(self.parents.get(c, [])) > 1:
                out = hand_merges(self.top, c)
            else:
                out = git(self.top, "diff-tree", "--no-commit-id", "--name-only", "-r", "-z", "--root", c, quiet=True)
            if out is None:
                return "unknown"
            paths = [p for p in out.split("\0") if p.strip()]
            outside = [p for p in paths if not p.startswith(REVIEWS)]
            if outside:
                n += 1
                if [p for p in outside if not closeout_top(p)]:
                    m += 1
        return "%d %d" % (n, m)


def hand_merges(top, merge):
    """The merge's hand-resolved paths, NUL-joined, from hand-merges.py's `paths` (loaded by path once), or None when
    the helper cannot be loaded (OSError, ImportError, SyntaxError) or cannot read the merge (its Unread): `after:`
    then reads unknown, failing closed. Any other error is a bug in the helper and is raised."""
    global _HM
    if _HM is None:
        try:
            spec = importlib.util.spec_from_file_location("hand_merges", str(HAND_MERGES))
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
        except (OSError, ImportError, SyntaxError):
            return None
        _HM = mod
    try:
        return "\0".join(_HM.paths(top, merge))
    except _HM.Unread:
        return None


_HM = None


def allowance(top):
    try:
        p = subprocess.run([sys.executable, str(SETTINGS), "--repo", top], capture_output=True, text=True,
                           timeout=60)
    except (OSError, subprocess.SubprocessError) as e:
        return None, "rollout-settings.py: %s" % e
    if p.returncode != 0:
        return None, "rollout-settings.py exit %d: %s" % (p.returncode, first_line(p.stderr))
    try:
        v = json.loads(p.stdout)["settings"]["overtime_runs"]["value"]
    except (ValueError, KeyError, TypeError) as e:
        return None, "rollout-settings.py: bad JSON (%s)" % e
    if not isinstance(v, int) or isinstance(v, bool) or v < 0:
        return None, "rollout-settings.py: overtime_runs is %r" % (v,)
    return v, None


def short(sha):
    return (sha or "")[:7]


def commit(top, *args):
    git(top, "commit", "-q", *args)
    return git(top, "rev-parse", "HEAD").strip()


# ---- open -----------------------------------------------------------------------------------------------------------

def cmd_open(a, top):
    out, err = gh(["pr", "view", a.pr, "--json", "createdAt,body"], 20, cwd=top)
    if out is None:
        raise Stop("landing-loop: cannot read %s: %s" % (a.pr, err), 3)
    try:
        pr = json.loads(out)
        created, body = pr["createdAt"], pr.get("body") or ""
        instant(created)
    except (ValueError, KeyError, TypeError) as e:
        raise Stop("landing-loop: cannot read %s: bad JSON (%s)" % (a.pr, e), 3)
    w = Window(top, a.base, created)
    print("since: %s" % created)
    marks = [t[0] for t in w.trailers] + [d["add_pos"] for d in w.records]
    if marks:
        print("open: already %s" % short(w.order[max(marks)]))
        return
    legacy = [as_int(fm["round"]) for d, fm in w.code_docs() if fm.get("status") == "consumed"]
    if body.splitlines()[:1] and body.splitlines()[0].startswith(LAND_LINE) and \
            instant(created) < instant(LEGACY_UNTIL) and legacy:
        print("open: legacy %d" % max(legacy))
        return
    sha = commit(top, "--allow-empty", "--only", "-m", "🔧 chore(review): landing opened",
                 "-m", "Landing-round: 0 open %s" % created)
    print("open: marked %s" % short(sha))


# ---- count ----------------------------------------------------------------------------------------------------------

def cmd_count(a, top):
    w = Window(top, a.base, a.since)
    r = w.reading()
    out = ["counting: %s" % r["counting"], "round: %d" % r["round"],
           "before: %s %s" % r["before"] if r["before"] else "before: none"]
    if r["pending"]:
        lost = as_int(r["pending"][2])
        out.append("pending: %s round %d%s" % (r["pending"][1], r["round"] + 1, " lost %d" % lost if lost else ""))
    else:
        out.append("pending: none")
    out.append("overtime: %d" % r["overtime"])
    v, why = allowance(top)
    out.append("allowance: %d" % v if v is not None else "allowance: unresolved (%s)" % why)
    last = r["last"]
    if last is None:
        out += ["last: none", "after: %s" % w.after(None)]
    elif last[0] == "take-out":
        rec = last[3]
        out += ["last: take-out %s %s" % (rec.get("after"), rec.get("stage")), "after: %s" % w.after(last[2]),
                "last-why: %s" % rec.get("why")]
    else:
        _, _, sha, desc, rec = last
        out += ["last: %s" % desc, "after: %s" % w.after(sha)]
        if rec:
            out.append("last-key: %s" % rec.get("key"))
            out += ["last-check: %s" % c for c in (rec.get("checks") or [])]
            if rec.get("kind") == "verify-re-run":
                out.append("last-then: %s" % rec.get("then"))
    print("\n".join(out))


# ---- consume --------------------------------------------------------------------------------------------------------

def doc_rel(top, doc):
    p = doc
    if os.path.isabs(p):
        try:
            p = os.path.relpath(os.path.realpath(p), os.path.realpath(top))
        except ValueError:
            p = doc
    if not direct_review(p) or not p.endswith(".md") or ".." in p.split("/"):
        raise Stop("landing-loop: --doc %s is no review doc directly under docs/reviews/" % doc, 2)
    return p


def set_consumed(text):
    lines = text.split("\n")
    end = None
    for i, l in enumerate(lines[1:], 1):
        if l.rstrip("\r") == "---":
            end = i
            break
    for i in range(1, end):
        if re.match(r"^status:", lines[i]):
            lines[i] = "status: consumed" + ("\r" if lines[i].endswith("\r") else "")
            return "\n".join(lines)
    lines.insert(end, "status: consumed")
    return "\n".join(lines)


def cmd_consume(a, top):
    rel = doc_rel(top, a.doc)
    w = Window(top, a.base, a.since)
    hit = w.named(rel)
    if hit:
        print("consume: already consumed %s at %s" % (rel, short(hit[1])))
        return
    path = os.path.join(top, rel)
    if not os.path.isfile(path):
        raise Stop("consume: %s is not on disk, and no trailer names it" % rel, 2)
    with open(path, encoding="utf-8", errors="surrogateescape", newline="") as f:
        text = f.read()
    fm = front(text)
    if as_int(fm.get("lost")) == 1:
        raise Stop("consume: lost round %s: re-dispatch it first" % rel, 2)
    rnd = as_int(fm.get("round"))
    if fm.get("mode") != "code" or rnd is None:
        raise Stop("consume: %s is no code round (mode: %s, round: %s)" % (rel, fm.get("mode"), fm.get("round")), 2)
    want = w.reading()["round"] + 1
    if rnd != want:
        raise Stop("consume: %s is round %d, not the landing's next round %d" % (rel, rnd, want), 2)
    if fm.get("status") != "consumed":
        text = set_consumed(text)
        with open(path, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
            f.write(text)
    git(top, "add", "-f", "--", rel)
    subject = "📝 docs(review): consume fresh-review %s/%s" % (short(fm.get("head")), (fm.get("diff_digest") or "")[:6])
    trailer = "Landing-round: %d %s %s" % (rnd, a.outcome, rel)
    if subprocess.run(["git", "-C", top, "diff", "--cached", "--quiet", "HEAD", "--", rel]).returncode == 0:
        sha = commit(top, "--allow-empty", "--only", "-m", subject, "-m", trailer)
    else:
        sha = commit(top, "-m", subject, "-m", trailer, "--", rel)
    print("consume: %s round %d %s %s" % (rel, rnd, a.outcome, short(sha)))


# ---- sweep ----------------------------------------------------------------------------------------------------------

def cmd_sweep(a, top):
    w = Window(top, a.base, a.since)
    gone = []
    for d in sorted(w.docs.values(), key=lambda x: x["path"]):
        if not d["path"].endswith(".md") or not w.at_head(d["path"]):
            continue
        if front(git(top, "show", "HEAD:" + d["path"])).get("status") == "consumed":
            gone.append(d["path"])
    if not gone:
        print("sweep: nothing to delete")
        return
    git(top, "rm", "-q", "--", *gone)
    sha = commit(top, "-m", "🔧 chore(review): consumed review docs — delete (history keeps them)", "--", *gone)
    print("sweep: deleted %d %s" % (len(gone), short(sha)))


# ---- record and takeout ---------------------------------------------------------------------------------------------

def write_record(top, name, fields):
    rel = REVIEWS + name
    path = os.path.join(top, rel)
    if os.path.lexists(path):
        raise Stop("landing-loop: %s already exists" % rel, 2)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write("---\n" + "".join("%s: %s\n" % (k, json.dumps(v)) for k, v in fields) + "---\n")
    return rel


def land_record(top, rel, first, second):
    git(top, "add", "-f", "--", rel)
    a = commit(top, "-m", first, "--", rel)
    git(top, "rm", "-q", "--", rel)
    b = commit(top, "-m", second, "--", rel)
    return a, b


def cmd_record(a, top):
    if a.kind not in KINDS:
        raise Stop("record: --kind %s is none of %s" % (a.kind, ", ".join(KINDS)), 2)
    if a.check and a.kind != "re-run":
        raise Stop("record: --check goes only on a re-run", 2)
    if a.kind == "verify-re-run" and not a.then:
        raise Stop("record: a verify-re-run needs --then", 2)
    if a.then and a.kind != "verify-re-run":
        raise Stop("record: --then goes only on a verify-re-run", 2)
    if a.then and not re.fullmatch(r"next|queue|budget|review:[0-9]+", a.then):
        raise Stop("record: --then %s is none of next, queue, budget, review:<k>" % a.then, 2)
    if not a.key.strip() or "\n" in a.key:
        raise Stop("record: --key is one non-empty line", 2)
    w = Window(top, a.base, a.since)
    k = w.overtime() + 1
    if a.overtime != k:
        raise Stop("record: overtime %d is not the next run (%d)" % (a.overtime, k), 2)
    v, why = allowance(top)
    if v is None:
        raise Stop("record: allowance unresolved (%s)" % why, 2)
    if a.overtime > v:
        raise Stop("record: above the allowance (run %d of %d)" % (a.overtime, v), 2)
    head = git(top, "rev-parse", "HEAD").strip()
    fields = [("mode", "overtime"), ("overtime", a.overtime), ("kind", a.kind), ("key", a.key), ("head", head)]
    if a.kind == "re-run":
        fields.append(("checks", a.check or []))
    if a.then:
        fields.append(("then", a.then))
    rel = write_record(top, "%s-overtime-%d-%s.txt" % (datetime.date.today().isoformat(), a.overtime, head[:7]),
                       fields)
    s1, s2 = land_record(top, rel, "🔧 chore(review): Overtime run %d (%s)" % (a.overtime, a.kind),
                         "🔧 chore(review): Overtime run %d recorded (history keeps it)" % a.overtime)
    print("record: overtime %d %s %s %s" % (a.overtime, a.kind, short(s1), short(s2)))


def cmd_takeout(a, top):
    for name, v in (("--stage", a.stage), ("--why", a.why)):
        if not v.strip() or "\n" in v:
            raise Stop("takeout: %s is one non-empty line" % name, 2)
    w = Window(top, a.base, a.since)
    done = [d for d in w.records if d["rec"].get("mode") == "take-out"]
    if done:
        print("takeout: already taken out at %s" % short(min(done, key=lambda x: x["add_pos"])["add_sha"]))
        return
    k = w.overtime()
    head = git(top, "rev-parse", "HEAD").strip()
    rel = write_record(top, "%s-take-out-%s.txt" % (datetime.date.today().isoformat(), head[:7]),
                       [("mode", "take-out"), ("after", k), ("stage", a.stage), ("why", a.why), ("head", head)])
    s1, s2 = land_record(top, rel, "🔧 chore(review): taken out after %d Overtime run(s) (ADR 0070 d5)" % k,
                         "🔧 chore(review): take-out recorded (history keeps it)")
    print("takeout: %d %s %s %s" % (k, a.stage, short(s1), short(s2)))


# ---- the checks: rerun and wait -------------------------------------------------------------------------------------

def gh(args, timeout, deadline=None, cwd=None):
    """(stdout, None) or (None, why). Its own process group, cut at min(timeout, time left), killed at the cut."""
    t = float(timeout)
    if deadline is not None:
        left = deadline - time.monotonic()
        if left < 1:
            return None, "deadline: no time left for gh %s" % args[0]
        t = min(t, left)
    try:
        p = subprocess.Popen(["gh", *args], stdout=subprocess.PIPE, stderr=subprocess.PIPE, stdin=subprocess.DEVNULL,
                             start_new_session=True, cwd=cwd)
    except OSError as e:
        return None, "gh: %s" % e
    try:
        out, err = p.communicate(timeout=t)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(p.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass
        try:
            p.communicate(timeout=5)
        except subprocess.TimeoutExpired:
            pass
        return None, "gh %s timed out after %ds" % (args[0], max(1, int(t)))
    if p.returncode != 0:
        return None, first_line(err.decode("utf-8", "replace")) or "gh %s exit %d" % (args[0], p.returncode)
    return out.decode("utf-8", "replace"), None


def load_checks(cr, st):
    a, b = json.loads(cr), json.loads(st)
    runs = a.get("check_runs") if isinstance(a, dict) else None
    sts = b.get("statuses") if isinstance(b, dict) else None
    if not isinstance(runs, list) or not isinstance(sts, list):
        raise ValueError("unexpected checks JSON")
    out = {}
    for r in sorted(runs, key=lambda r: r.get("id") or 0):
        name = " ".join(str(r.get("name") or "").split()) or "?"
        m = re.search(r"/actions/runs/([0-9]+)", (r.get("html_url") or "") + " " + (r.get("details_url") or ""))
        out[name] = {"done": r.get("status") == "completed", "c": r.get("conclusion") or "", "kind": "run",
                     "run": m.group(1) if m else None}
    for s in sts:
        name = " ".join(str(s.get("context") or "").split()) or "?"
        state = s.get("state") or ""
        if name not in out:
            out[name] = {"done": state != "pending", "c": "" if state == "pending" else state, "kind": "status",
                         "run": None}
    return out


def read_checks(slug, sha, timeout, deadline, cwd):
    """One commit's checks, or raise Stop with the first error line."""
    cr, err = gh(["api", "repos/%s/commits/%s/check-runs?per_page=100" % (slug, sha)], timeout, deadline, cwd)
    if cr is None:
        raise Stop(err, 3)
    st, err = gh(["api", "repos/%s/commits/%s/status" % (slug, sha)], timeout, deadline, cwd)
    if st is None:
        raise Stop(err, 3)
    try:
        return load_checks(cr, st)
    except (ValueError, AttributeError, TypeError) as e:
        raise Stop("checks JSON: %s" % e, 3)


def resolve_slug(a, top, deadline):
    if a.slug:
        return a.slug
    t = 30.0
    if deadline is not None:
        t = deadline - time.monotonic()
        if t < 1:
            raise Stop("deadline: no time left for the slug", 3)
    try:
        p = subprocess.Popen(["bash", str(LAND_SH), "--origin-slug", top], stdout=subprocess.PIPE,
                             stderr=subprocess.PIPE, stdin=subprocess.DEVNULL, start_new_session=True)
        out, err = p.communicate(timeout=t)
    except subprocess.TimeoutExpired:
        os.killpg(p.pid, signal.SIGKILL)
        p.communicate()
        raise Stop("land.sh --origin-slug timed out", 3)
    except OSError as e:
        raise Stop("land.sh --origin-slug: %s" % e, 3)
    slug = out.decode().strip()
    if p.returncode != 0 or not slug:
        raise Stop("no GitHub origin (land.sh --origin-slug exit %d)" % p.returncode, 3)
    return slug


def full_sha(top, rev):
    out = git(top, "rev-parse", "--verify", "-q", rev + "^{commit}", ok=(0, 1), quiet=True)
    if not out or not out.strip():
        raise Stop("landing-loop: --reviewed %s is no commit here" % rev, 2)
    return out.strip()


def cmd_rerun(a, top):
    deadline = time.monotonic() + 60
    R = full_sha(top, a.reviewed)
    try:
        slug = resolve_slug(a, top, deadline)
        r = read_checks(slug, R, 20, deadline, top)
    except Stop as e:
        raise Stop("landing-loop: cannot read the checks of %s: %s" % (short(R), e.line), 3)
    names = a.check or sorted(n for n, e in r.items() if e["c"] == "failure")
    ids, lines = {}, {}
    for n in names:
        e = r.get(n)
        if not e or e["c"] != "failure":
            lines[n] = "rerun: none %s" % n
        elif e["kind"] == "status":
            lines[n] = "rerun: cannot %s (a status)" % n
        elif not e["run"]:
            lines[n] = "rerun: cannot %s (not an Actions run)" % n
        else:
            ids.setdefault(e["run"], []).append(n)
    for rid, ns in ids.items():
        _, err = gh(["run", "rerun", rid, "--failed", "-R", slug], 60, deadline, top)
        for n in ns:
            lines[n] = "rerun: failed %s %s" % (n, err) if err else "rerun: started %s %s" % (n, rid)
    for n in names:
        print(lines[n])


def state(e):
    if e is None:
        return "none"
    return (e["c"] or "completed") if e["done"] else "pending"


def cmd_wait(a, top):
    if not 0 < a.bound <= BOUND_MAX:
        raise Stop("landing-loop: --bound %s is outside (0, %d]" % (a.bound, BOUND_MAX), 2)
    if a.interval <= 0 or a.call_timeout <= 0 or a.settle_reads < 1:
        raise Stop("landing-loop: --interval, --call-timeout and --settle-reads must be positive", 2)
    deadline = time.monotonic() + a.bound
    R = full_sha(top, a.reviewed)
    H = git(top, "rev-parse", "HEAD").strip()
    names, last, err, streak, settled = None, None, None, {}, False
    try:
        slug = resolve_slug(a, top, deadline)
    except Stop as e:
        print("wait: unreadable %s" % e.line)
        raise Stop("", 3)
    while not settled:
        try:
            r = read_checks(slug, R, a.call_timeout, deadline, top)
            if names is None:
                names = list(a.check or [])
                names += sorted(n for n, e in r.items() if e["c"] == "failure" and n not in names)
                if not names:
                    print("wait: done")
                    return
            h = read_checks(slug, H, a.call_timeout, deadline, top)
            last = (h, r)
            settled = True
            h_done = all(e["done"] for e in h.values())
            for n in names:
                he, rn = h.get(n), r.get(n)
                r_quiet = rn is None or rn["done"]
                if he is not None and he["done"] and r_quiet:
                    continue
                if he is None and r_quiet and h_done:
                    streak[n] = streak.get(n, 0) + 1
                    if streak[n] >= a.settle_reads:
                        continue
                else:
                    streak[n] = 0
                settled = False
        except Stop as e:
            err, streak = e.line, {}
        if settled:
            break
        left = deadline - time.monotonic()
        if left < 1:
            break
        time.sleep(min(a.interval, left))
        if deadline - time.monotonic() < 1:
            break
    if last is None:
        print("wait: unreadable %s" % (err or "no read finished"))
        raise Stop("", 3)
    h, r = last
    for n in names:
        print("check %s H %s R %s" % (n, state(h.get(n)), state(r.get(n))))
    print("wait: done" if settled else "wait: cut")


# ---- main -----------------------------------------------------------------------------------------------------------

class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Stop("landing-loop: %s" % message, 2)


def parser():
    p = Parser(prog="landing-loop.py", add_help=False)
    sub = p.add_subparsers(dest="cmd", required=True, parser_class=Parser)

    def window(q, since=True):
        q.add_argument("--repo", required=True)
        q.add_argument("--base", required=True)
        if since:
            q.add_argument("--since", required=True)
        return q

    window(sub.add_parser("open", add_help=False), since=False).add_argument("--pr", required=True)
    window(sub.add_parser("count", add_help=False))
    q = window(sub.add_parser("consume", add_help=False))
    q.add_argument("--doc", required=True)
    q.add_argument("--outcome", required=True, choices=OUTCOMES)
    window(sub.add_parser("sweep", add_help=False))
    q = window(sub.add_parser("record", add_help=False))
    q.add_argument("--overtime", required=True, type=int)
    q.add_argument("--kind", required=True)
    q.add_argument("--key", required=True)
    q.add_argument("--check", action="append", default=[])
    q.add_argument("--then")
    q = window(sub.add_parser("takeout", add_help=False))
    q.add_argument("--stage", required=True)
    q.add_argument("--why", required=True)
    for name in ("rerun", "wait"):
        q = sub.add_parser(name, add_help=False)
        q.add_argument("--repo", required=True)
        q.add_argument("--slug")
        q.add_argument("--reviewed", required=True)
        q.add_argument("--check", action="append", default=[])
        if name == "wait":
            q.add_argument("--bound", type=float, default=540)
            q.add_argument("--interval", type=float, default=15)
            q.add_argument("--settle-reads", type=int, default=6)
            q.add_argument("--call-timeout", type=float, default=20)
    return p


CMDS = {"open": cmd_open, "count": cmd_count, "consume": cmd_consume, "sweep": cmd_sweep, "record": cmd_record,
        "takeout": cmd_takeout, "rerun": cmd_rerun, "wait": cmd_wait}


def main(argv):
    scrub()
    try:
        a = parser().parse_args(argv)
        top = git(a.repo, "rev-parse", "--show-toplevel").strip()
        CMDS[a.cmd](a, top)
    except Stop as e:
        if e.line:
            sys.stderr.write(e.line + "\n")
        return e.rc
    sys.stdout.flush()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
