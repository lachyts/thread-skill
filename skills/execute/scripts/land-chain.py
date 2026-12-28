#!/usr/bin/env python3
"""land-chain.py: the commits a finished serial chain left on a checkout's default branch reach origin when they would
stop a rollout (p80-1, ADR 0028 as amended 2026-12-28, ADR 0067 d3).

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/land-chain.py classify --repo P --branch d [--vault V]
    python3 …/land-chain.py owe    --rollout <note> --repo P --branch d
    python3 …/land-chain.py owed   --rollout <note>
    python3 …/land-chain.py land   --repo P --branch d [--rollout <note>] [--vault V] [--wait S] [--interval S] [--polls N]
    python3 …/land-chain.py settle [--rollout <note>] [--vault V]

This docstring is the one copy of the contract. pushed-base.sh calls classify and owe; execute § 2.7 (SKILL.md) calls
owed, land and settle. Three siblings are loaded by path, none of their logic copied: leg.py (the land merge, the
route, the follow-on's own lines), reconcile-rollout.py (notes) and land-carrier.py (gh, checks, the queue marker, the
note lock). --vault is where the notes are, `~/repos/obsidian` when unset. Diagnostics are `land-chain: …` lines on
stderr. Stdlib only, python >= 3.9.

classify  Whether every commit P's local d is ahead of origin/d by was put there by a finished serial chain. Read-only,
  no network. leg.py puts a chain on d only as the merge `🔀 land: merge chain/<X> into <d>`, d its first parent, so
  each commit on the first-parent line of origin/<d>..<d> must be one, and each X must be finished: its note reads
  `shape: serial` and `status: done`, its `chain_copies:` names P, no `completion-red-<X>` task is open, and its land
  follow-on is not dropped or cancelled. Exit 0: the chains, one slug a line, newest first. Exit 3: one `land-chain:
  not a finished chain's: <sha12> <subject> (<why>)` line per other commit. Exit 2: usage, or P cannot be read.

owe  The rollout's owed mark, `<state>/thread/chain-lands/owed/<the note's stem>.json` ({version: 1, rollout, since,
  clones}; <state> is $XDG_STATE_HOME, else ~/.local/state): its base check stopped on a finished chain's commits and
  has not passed since. An atomic replace; a second clone is added, the first `since` kept. Exit 0, or 1 with one line.

owed  Reads that mark; loads no sibling and runs no git. Exit 0 `chain landing owed since <stamp>: <clones>`; exit 3
  `no chain landing owed`; exit 1 the state directory cannot be read; exit 2 usage. The file's presence decides,
  whatever it holds, so a caller goes on without execute § 2.7 only on exit 3.

land  Lands P's d by one PR, a merge commit, so every commit keeps its id (land.sh --own-branch --queue on branch
  `land/<X>`, X the newest chain, from a scratch tree). P's HEAD, index, work tree and local d are never written. One
  stdout line: exit 0 `landed <url>` (`landed` alone when nothing was ahead, or no PR is known), 4 `in flight: <url, or
  the lock>` (run the same command again), 3 `not landed: <why>`, 2 usage or a sibling that does not load. In order:
  1. --wait (540 s, also the most) runs from the process's start, its last tenth (2 s at least) kept for settling and
     clean-up: every network call and land.sh end before it. With --rollout the owed mark is written first, by owe's
     function; one that cannot be written is exit 3.
  2. `<git common dir>/thread/chain-origin.lock`, waited for until that tenth (exit 4 names it). leg.py's
     chain-land.lock is another lock: a chain may land on d meanwhile.
  3. origin's d is fetched, and this repo's record read: `<state>/thread/chain-lands/<repo>-<hash>.json` ({version: 1,
     repo, branch, tip, chains, head, pr, url, auto, rollout}; any other version is ignored). `auto`: its PR has had
     auto-merge on, by land.sh's `queued <url>` or as a later call read it.
  4. A record whose tip is on origin/d settles. One whose PR is open with auto-merge off, and stopped by a person, is
     exit 3 naming it, never queued again: its newest marker is `held` or `withdrawn`, or it has none and `auto` is set.
     One whose PR is open, holds the tip and is queued (auto-merge on, or its newest marker `queued`) is only polled:
     land.sh is never run on it again, since the landing carrier may have pushed a merge there that land.sh's own-branch
     rules would refuse. Any other, never queued (red at the queueing, or cut before it), starts afresh from d's tip.
  5. Afresh: nothing ahead is `landed`; else classify, whose refusal is exit 3.
  6. Before any branch, PR or marker: leg.py's route for P is landable or held, GitHub reads push access and merge
     commits allowed, and the tip conflicts with origin/d on no path but a close-out's. Else exit 3.
  7. The record, then the scratch tree `<state>/thread/land-trees/<repo>-<hash>-<X>`, git hooks off; only a leftover
     at that exact path is removed first.
  8. land.sh, under LAND_DEADLINE (240 s at most, and 70% of what is left); then the tree and the local branch go. A
     result that timed out is exit 4; its other refusals are exit 3.
  9. A poll every --interval s (30), at most --polls times (the tests' seam): the tip on origin/d; the PR merged (by a
     squash: exit 0 with a note, nothing settled) or closed (exit 3, the record dropped); its checks red (exit 3); the
     PR dirty and the tip now in conflict on a code path (exit 3). Anything else waits, a failed read included.
  10. The record settles and is deleted. The owed mark stays: only settle --rollout clears it.
  A TERM, INT or HUP stops the running child's group, removes the tree and the local branch, drops the lock and exits
  128+N; the record and the mark stay, so the next call goes on.

settle  Every record whose tip is on its repo's local origin/d settles and is deleted; no fetch, and a repo whose lock
  is held is left. With --rollout, that rollout's owed mark is then removed, and no other's. No record: no sibling is
  loaded. Always exit 0. To settle one chain is to find its land follow-on (its Leg log's `follow-on [[f]] (land)`) and,
  in one step under the note lock, add a dated `## Done` line naming the repo, the PR and the rollout, and close it
  (`status: done`, `completed:`) when all of these hold: it is `status: open` with no valued `rollout:`, every sha it
  lists is on its own checkout's origin default branch, it carries no release rule, and leg.land_followup_rest finds
  nothing a person added. Otherwise it stays open with the line. A closed one is left alone, a missing one is a note,
  and a write that fails is a WARN that keeps the record.
"""
import argparse
import contextlib
import hashlib
import importlib.util
import json
import os
import re
import shutil
import signal
import sys
import time
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import quote

try:
    import fcntl
except ImportError:  # no flock (Windows): no lock, as leg.py's
    fcntl = None

sys.dont_write_bytecode = True

START = time.monotonic()
HERE = Path(__file__).resolve().parent
SHARED = HERE.parent.parent / "_shared" / "scripts"
LAND_SH = SHARED / "land.sh"
VERSION = 1
WAIT_MAX = 540
LAND_MAX = 240
GIT_TIMEOUT = 60
TREE_TIMEOUT = 180
SETTLE_BUDGET = 60
STOPPED = {"held": "it is held (ADR 0028 § 3)", "withdrawn": "its queue was withdrawn (ADR 0078 d2)"}

leg = rr = lc = None


class NotLanded(Exception):
    """Exit 3: its message is why."""


class InFlight(Exception):
    """Exit 4: its message is the PR, or the lock, it waits on."""


class Unreadable(Exception):
    """Exit 2: P or d cannot be read."""


def say(msg):
    print(f"land-chain: {msg}", file=sys.stderr)


def load():
    """The three siblings, wired as their own main()s wire them, hooks off for every git child of the carrier's _run."""
    global leg, rr, lc

    def by_path(name, src):
        spec = importlib.util.spec_from_file_location(name, str(src))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod
    leg = by_path("thread_leg", HERE / "leg.py")
    leg.rr = rr = by_path("reconcile_rollout", leg.RR_SRC)
    leg.sc = by_path("serial_chains", leg.SC_SRC)
    lc = by_path("thread_land_carrier", SHARED / "land-carrier.py")
    lc.BJ = lc._load_bj()
    if lc.BJ is None:
        raise ImportError("background_job.py")
    env = lc._env()
    k = int(env["GIT_CONFIG_COUNT"])
    env.update({f"GIT_CONFIG_KEY_{k}": "core.hooksPath", f"GIT_CONFIG_VALUE_{k}": "/dev/null",
                "GIT_CONFIG_COUNT": str(k + 1)})
    lc.ENV = env


# ---- state: the records and the owed marks (no sibling needed) -----------------------------------------------------

def state_dir():
    x = os.environ.get("XDG_STATE_HOME") or ""
    return Path(x if os.path.isabs(x) else os.path.expanduser("~/.local/state")) / "thread"


def lands_dir():
    return state_dir() / "chain-lands"


def stem(rollout):
    name = os.path.basename(rollout.rstrip("/"))
    return name[:-3] if name.endswith(".md") else name


def mark_path(rollout):
    return lands_dir() / "owed" / f"{stem(rollout)}.json"


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, indent=1)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    finally:
        with contextlib.suppress(OSError):
            tmp.unlink()


def read_json(path):
    """The file's object when it is one of this version, else {}: garbled, of another version, or not there."""
    try:
        obj = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return obj if isinstance(obj, dict) and obj.get("version") == VERSION else {}


def owe(rollout, repo, branch):
    path = mark_path(rollout)
    cur = read_json(path)
    clones = cur.get("clones") if isinstance(cur.get("clones"), list) else []
    here = {"repo": os.path.realpath(os.path.expanduser(repo)), "branch": branch}
    write_json(path, {"version": VERSION, "rollout": stem(rollout),
                      "since": cur.get("since") or datetime.now().astimezone().isoformat(timespec="seconds"),
                      "clones": clones + ([] if here in clones else [here])})


def cmd_owe(a):
    try:
        owe(a.rollout, a.repo, a.branch)
    except OSError as e:
        say(f"the owed mark for {stem(a.rollout)} cannot be written: {e}")
        return 1
    return 0


def cmd_owed(a):
    path = mark_path(a.rollout)
    try:
        os.stat(path)
    except FileNotFoundError:
        print("no chain landing owed")
        return 3
    except OSError as e:
        say(f"cannot read {path}: {e}")
        return 1
    cur = read_json(path)
    clones = [f"{c.get('repo')} ({c.get('branch')})" for c in cur.get("clones") or [] if isinstance(c, dict)]
    print(f"chain landing owed since {cur.get('since') or 'an unreadable mark'}: {', '.join(clones) or 'clones unread'}")
    return 0


# ---- classify ------------------------------------------------------------------------------------------------------

def tasks_dir(vault):
    return Path(os.path.expanduser(vault or lc.VAULT_DEFAULT)) / "Work" / "Tasks"


def note_of(tasks, slug):
    """(path, Note), (path, None) when it cannot be read, or (None, None)."""
    path = rr._find_note(tasks, slug)
    try:
        return path, rr.Note(path) if path else None
    except (OSError, ValueError):
        return path, None


def followup_of(note):
    """The chain's land follow-on, from its Leg log's last `follow-on [[f]] (land)`, or None."""
    return next((e["slug"] for e in reversed(leg.parse_log(note))
                 if e["kind"] == "follow-on" and e["slug"] and e["rest"].rstrip().endswith("(land)")), None)


def unfinished(tasks, slug, top):
    """Why chain <slug> is no finished chain of this checkout, or None."""
    path, note = note_of(tasks, slug)
    if note is None:
        return f"[[{slug}]] cannot be read" if path else f"no note [[{slug}]]"
    if rr._shape(note) != "serial":
        return f"[[{slug}]] is no serial chain"
    if rr._status(note) != "done":
        return f"[[{slug}]] is not finished, its status is {rr._status(note) or 'empty'}"
    try:
        pairs = leg.sc.read_chain_copies(note) or []
    except ValueError as e:
        return f"[[{slug}]]'s chain_copies: {e}"
    if not any(leg._fold(c) == leg._fold(top) for c, _copy in pairs):
        return f"[[{slug}]]'s chain_copies: does not name {top}"
    red = rr.COMPLETION_RED_PREFIX + slug
    path, note_red = note_of(tasks, red)
    if path and (note_red is None or rr._status(note_red) not in lc.FIX_CLOSED):
        return f"[[{red}]] is open"
    f = followup_of(note)
    _path, note_f = note_of(tasks, f) if f else (None, None)
    if note_f is not None and rr._status(note_f) in ("dropped", "cancelled"):
        return f"its land follow-on [[{f}]] is {rr._status(note_f)}"
    return None


def chains_of(top, base, tip, d, tasks):
    """([finished chain], newest first; [`<sha12> <subject> (<why>)`] of every other commit) on the first-parent line of
    base..tip. Unreadable when git cannot list it."""
    log = leg.git_out(top, "log", "--first-parent", "--format=%H%x00%P%x00%s", f"{base}..{tip}")
    if log is None:
        raise Unreadable(f"cannot list {base}..{tip} in {top}")
    chains, bad, why_of = [], [], {}
    for line in log.split("\n") if log else []:
        sha, parents, subj = line.split("\0", 2)
        m = re.fullmatch(re.escape(leg.LAND_MERGE) + r"chain/(\S+) into (.+)", subj)
        if not (m and leg.land_onto(subj, parents.split())):
            why = "no chain's land merge"
        elif m.group(2) != d:
            why = f"it lands on {m.group(2)}, not {d}"
        else:
            slug = m.group(1)
            if slug not in why_of:
                why_of[slug] = unfinished(tasks, slug, top)
            why = why_of[slug]
            if why is None and slug not in chains:
                chains.append(slug)
        if why:
            bad.append(f"{sha[:12]} {subj} ({why})")
    return chains, bad


def checkout(repo, d):
    """(P's toplevel, d's tip); Unreadable when either is not there."""
    top = leg.toplevel(os.path.expanduser(repo))
    if not top:
        raise Unreadable(f"{repo} is not a git work tree")
    tip = leg.git_out(top, "rev-parse", "-q", "--verify", f"refs/heads/{d}^{{commit}}")
    if not tip:
        raise Unreadable(f"{top} has no local branch {d}")
    return top, tip


def cmd_classify(a):
    top, tip = checkout(a.repo, a.branch)
    chains, bad = chains_of(top, f"refs/remotes/origin/{a.branch}", tip, a.branch, tasks_dir(a.vault))
    for b in bad:
        print(f"land-chain: not a finished chain's: {b}")
    if bad:
        return 3
    for c in chains:
        print(c)
    return 0


# ---- git and the lock ----------------------------------------------------------------------------------------------

def git(top, *args, timeout=GIT_TIMEOUT, raw=False):
    """(rc, stdout, why): one git child under the carrier's bound and process-group stop."""
    rc, out, err, timed_out = lc._run(["git", "-C", str(top), *args], lc._bound(timeout), raw=raw)
    return (rc or 1, out, "timed out") if timed_out else (rc, out, lc._why(err))


def fetch(top, d):
    """origin's d into refs/remotes/origin/<d>: None, or why it failed."""
    rc, _out, why = git(top, "fetch", "-q", "--no-tags", "origin", f"+refs/heads/{d}:refs/remotes/origin/{d}")
    return None if rc == 0 else (why or f"exit {rc}")


def code_conflicts(top, tip, d):
    """The paths tip and origin/d conflict on, close-out paths left out (the carrier resolves those), sorted; None when
    git cannot say."""
    rc, out, _why = git(top, "merge-tree", "--write-tree", "-z", tip, f"refs/remotes/origin/{d}", raw=True)
    if rc == 0:
        return []
    if rc != 1:
        return None
    _tree, conflicts, _msgs = lc._parse_merge_tree(out.decode("utf-8", "replace"))
    return sorted(p for p in conflicts if not lc.closeout_shaped(p))


@contextlib.contextmanager
def origin_lock(top, until):
    """The repo's chain-origin.lock, polled for until the monotonic time `until`; InFlight naming it when it is held."""
    path = Path(leg._common(top)) / "thread" / "chain-origin.lock"
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "a") as fh:   # closing the file drops the flock
        while fcntl is not None:
            try:
                fcntl.flock(fh, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                if time.monotonic() >= until:
                    raise InFlight(f"{path}, held by another landing") from None
                time.sleep(0.1)
        yield


@contextlib.contextmanager
def uncut():
    """A clean-up a signal never cuts short: one that arrives meanwhile is raised once it is done."""
    late = []
    old = {sg: signal.signal(sg, lambda n, _f: late.append(n)) for sg in lc.SIGNALS}
    try:
        yield
    finally:
        for sg, h in old.items():
            signal.signal(sg, h)
        if late:
            raise lc._Signalled(late[0])


# ---- the record, and settling it -----------------------------------------------------------------------------------

def repo_key(top):
    common = leg._common(top) or top
    return f"{os.path.basename(top)}-{hashlib.sha256(common.casefold().encode()).hexdigest()[:12]}"


def read_record(path):
    r = read_json(path)
    ok = (all(isinstance(r.get(k), str) and r[k] for k in ("repo", "branch", "tip", "head"))
          and isinstance(r.get("chains"), list))
    return r if ok else None


def on_origin(rec):
    return leg.is_ancestor(rec["repo"], rec["tip"], f"refs/remotes/origin/{rec['branch']}")


def listed_landed(text):
    """Whether the follow-on lists a commit, and every one it lists is on its own checkout's origin default branch."""
    top, seen = None, False
    for ln in text.split("\n"):
        row, sha = leg.LAND_COPY_ROW.fullmatch(ln.rstrip()), leg.LAND_SHA_ROW.fullmatch(ln.rstrip())
        if row:
            top = row.group("P")
        elif sha:
            d = leg.default_branch(top) if top and os.path.isdir(top) else None
            if not d or not leg.is_ancestor(top, sha.group("sha"), f"refs/remotes/origin/{d}"):
                return False
            seen = True
    return seen


def settle_chain(slug, rec, tasks):
    """The module docstring's settling of one chain; False only when a write failed."""
    _path, note = note_of(tasks, slug)
    f = followup_of(note) if note is not None else None
    path = rr._find_note(tasks, f) if f else None
    if path is None:
        say(f"[[{slug}]] has no land follow-on to settle")
        return True
    day = datetime.now().astimezone().strftime("%Y-%m-%d")
    line = leg.land_done_line(day, rec["repo"], rec["branch"], rec.get("url"), rec.get("rollout"))
    said = []

    def edit(text, fm):
        if lc._scalar(fm.get("status")).lower() in lc.FIX_CLOSED:
            return None
        n = rr.Note(path, text=text)
        named = f"`{rec['repo']}` is on origin/{rec['branch']}" + (f" by {rec['url']}" if rec.get("url") else "")
        if not any(leg.LAND_DONE_ROW.fullmatch(x) and named in x for x in text.split("\n")):
            n.append_line(leg.LAND_DONE, line)
        if (lc._retire(fm) and rr.RELEASE_RULE_HEAD not in text and not leg.land_followup_rest(text)
                and listed_landed(text)):
            n.set("status", "done")
            n.set("completed", day, after=("status",))
        said.append("done" if rr._status(n) == "done" else "left open, its commits landed")
        return n.render()
    try:
        wrote = lc._rewrite(SimpleNamespace(wrote=False), path, edit)
        why = "its frontmatter cannot be read" if wrote is None else None
    except (OSError, ValueError, lc._Deadline) as e:
        why = str(e) or "out of time"
    if why:
        say(f"WARN: [[{f}]] not settled: {why}")
        return False
    if wrote:
        say(f"[[{f}]] {said[-1]}")
    return True


def settle_record(path, rec, tasks):
    if all([settle_chain(c, rec, tasks) for c in rec["chains"] if isinstance(c, str)]):
        path.unlink(missing_ok=True)


def cmd_settle(a):
    paths = sorted(lands_dir().glob("*.json")) if lands_dir().is_dir() else []
    try:
        if paths:
            load()
            lc.DEADLINE_AT = time.monotonic() + SETTLE_BUDGET
    except Exception as e:  # noqa: BLE001 — settling never fails a caller: the records stay for the next
        say(f"WARN: cannot load its siblings: {type(e).__name__}: {e}")
        paths = []
    for path in paths:
        rec = read_record(path)
        try:
            if rec is None or not leg._common(rec["repo"]):
                continue
            with contextlib.suppress(InFlight), origin_lock(rec["repo"], 0):
                if on_origin(rec):
                    settle_record(path, rec, tasks_dir(a.vault))
        except OSError as e:
            say(f"WARN: {path.name} not settled: {e}")
    if a.rollout:
        try:
            mark_path(a.rollout).unlink(missing_ok=True)
        except OSError as e:
            say(f"WARN: the owed mark for {stem(a.rollout)} is not cleared: {e}")
    return 0


# ---- land ------------------------------------------------------------------------------------------------------------

class Landing:
    """One `land` call on P, its lock held: steps 3 to 10."""

    def __init__(self, a, top, soft, hard):
        self.top, self.d, self.soft, self.hard = top, a.branch, soft, hard
        self.interval, self.polls = a.interval, a.polls
        self.rollout = stem(a.rollout) if a.rollout else None
        self.tasks = tasks_dir(a.vault)
        self.key = repo_key(top)
        self.path = lands_dir() / f"{self.key}.json"
        self.rec, self.slug = None, None

    def save(self, **kv):
        self.rec.update(kv)
        write_json(self.path, self.rec)

    def where(self):
        return self.rec.get("url") or f"{self.rec['head']} of {self.slug}"

    def landed(self):
        lc.DEADLINE_AT = self.hard
        settle_record(self.path, self.rec, self.tasks)
        return f"landed {self.rec['url']}" if self.rec.get("url") else "landed"

    def run(self):
        behind = fetch(self.top, self.d)
        if behind:
            say(f"cannot fetch origin/{self.d} in {self.top}: {behind}")
        rc, out, _err, _t = lc._run(["bash", str(LAND_SH), "--origin-slug", self.top], lc._bound(GIT_TIMEOUT))
        self.slug = out if rc == 0 else None
        self.rec = read_record(self.path)
        if self.rec and on_origin(self.rec):
            return self.landed()
        if not (self.rec and self.slug and self.resumes()):
            if not self.afresh(behind):
                return "landed"
        return self.poll()

    # -- step 4: is the record's PR one to only wait on, or one a person stopped? --

    def pull(self):
        """The record's PR (GitHub's reading), looked up by its branch when land.sh named none (it was cut, or merged it
        at once); None when there is none."""
        if not self.rec.get("pr"):
            rows = json.loads(lc.gh("pr", "list", "-R", self.slug, "--head", self.rec["head"], "--state", "all",
                                    "--json", "number,url,isCrossRepository", "--limit", "10"))
            rows = [r for r in rows if not r.get("isCrossRepository")]
            if not rows:
                return None
            self.save(pr=rows[0]["number"], url=rows[0]["url"])
        return lc.api_json(f"repos/{self.slug}/pulls/{self.rec['pr']}")

    def queued(self, pr):
        """Whether the record's open PR is queued; NotLanded when a person has stopped it."""
        if pr.get("auto_merge"):
            self.save(auto=True)
            return True
        me = lc._flat(lc.gh("api", "user", "--jq", ".login"))
        m = lc.newest_marker(lc.api_json(f"repos/{self.slug}/issues/{self.rec['pr']}/comments?per_page=100",
                                         paginate=True), me)
        if m:
            why = STOPPED.get(m[2])
        else:
            why = "its auto-merge was switched off" if self.rec.get("auto") else None
        if why:
            raise NotLanded(f"{self.where()} was stopped: {why}")
        return bool(m)

    def resumes(self):
        """True: go to the poll. False: start afresh. A failed read is no verdict, so it is the poll's."""
        try:
            pr = self.pull()
            if pr is None:
                return False
            if pr.get("state") == "open" and not self.queued(pr):   # merged or closed: the poll's first round says
                return False
            try:
                cmp = lc.api_json(f"repos/{self.slug}/compare/{self.rec['tip']}...{pr['head']['sha']}")
            except lc.GhError as e:
                if "HTTP 404" in str(e):   # the tip never reached GitHub
                    return False
                raise
            return cmp.get("status") in ("ahead", "identical")
        except (lc.GhError, ValueError, LookupError, AttributeError, TypeError) as e:
            say(f"cannot read {self.where()}: {e}")
            return True

    # -- steps 5 to 8 --

    def afresh(self, behind):
        """A new landing from d's tip, up to land.sh's own result; False when nothing is ahead."""
        base, tip = f"refs/remotes/origin/{self.d}", checkout(self.top, self.d)[1]
        chains, bad = chains_of(self.top, base, tip, self.d, self.tasks)
        if not chains and not bad:
            self.path.unlink(missing_ok=True)
            return False
        if bad:
            for b in bad:
                say(f"not a finished chain's: {b}")
            raise NotLanded(f"not a finished chain's: {bad[0]}" + (f", and {len(bad) - 1} more" if len(bad) > 1 else ""))
        if behind:
            raise NotLanded(f"cannot fetch origin/{self.d}: {behind}")
        kind, detail = leg.route(self.top)
        if kind not in ("landable", "held") or not self.slug:
            raise NotLanded(detail if kind != "stuck" else f"stuck: {detail}")
        if leg.land_target(kind, detail)[1] != self.d:
            raise NotLanded(f"its default branch is {leg.land_target(kind, detail)[1]}, not {self.d}")
        try:
            repo = lc.api_json(f"repos/{self.slug}")
        except lc.GhError as e:
            raise NotLanded(f"cannot read {self.slug}: {e}") from None
        if (repo.get("permissions") or {}).get("push") is not True:
            raise NotLanded(f"no push access to {self.slug}")
        if repo.get("allow_merge_commit") is not True:
            raise NotLanded(f"{self.slug} takes no merge commits, so its reviewed commits would land under other ids")
        paths = code_conflicts(self.top, tip, self.d)
        if paths is None:
            raise NotLanded(f"git cannot merge {tip[:12]} with origin/{self.d}")
        if paths:
            raise NotLanded(f"{self.d} conflicts with origin/{self.d} in {', '.join(paths)}")
        self.rec = {"version": VERSION, "repo": self.top, "branch": self.d, "tip": tip, "chains": chains,
                    "head": f"land/{chains[0]}", "pr": None, "url": None, "auto": False, "rollout": self.rollout}
        self.save()
        self.land_sh(tip)
        return True

    def land_sh(self, tip):
        head = self.rec["head"]
        tree = state_dir() / "land-trees" / f"{self.key}-{self.rec['chains'][0]}"
        with self.scratch(tree, head, tip):
            left = lc._bound(WAIT_MAX)
            env = dict(lc.ENV, LAND_DEADLINE=str(max(1, int(min(LAND_MAX, left * 0.7)))), LAND_RECORD_TIMEOUT="1",
                       THREAD_REVIEW_ROUND=str(tree.parent / "no-review-round"))   # the chain's Legs recorded its rounds
            _rc, out, err, timed_out = lc._run(["bash", str(LAND_SH), "--own-branch", "--branch", head, "--queue",
                                                "--reviewed", tip, "--", str(tree)], left, env=env)
        if err:
            print(err, file=sys.stderr)
        res = out.split("\n")[-1]
        m = re.search(r"https://\S+/pull/([0-9]+)", res)
        if m:
            self.save(pr=int(m.group(1)), url=m.group(0), auto=res.startswith("queued https://"))
        if res == "landed":   # its line names no PR
            with contextlib.suppress(lc.GhError, ValueError, LookupError, AttributeError, TypeError):
                self.pull()
        if timed_out or (res.startswith("stuck: ") and ("timed out" in res or "deadline passed" in res)):
            raise InFlight(self.where())
        if res != "landed" and not res.startswith("queued"):
            raise NotLanded(res[len("not landed: "):] if res.startswith("not landed: ") else res or "land.sh gave no result")

    @contextlib.contextmanager
    def scratch(self, tree, head, tip):
        """The scratch tree on branch `head` at tip; both are gone afterwards, however the body ends."""
        def drop():
            for _try in range(2):   # the second takes the entry a by-hand removal of the tree left
                git(self.top, "worktree", "remove", "--force", "--force", str(tree))
                if not tree.exists():
                    break
                shutil.rmtree(tree, ignore_errors=True)
        ours = str(tree) in (leg.git_out(self.top, "worktree", "list", "--porcelain") or "")
        if ours or tree.exists():
            drop()
        old = leg.git_out(self.top, "rev-parse", "-q", "--verify", f"refs/heads/{head}^{{commit}}")
        if old and not ours and not any(leg.is_ancestor(self.top, old, x) for x in (tip, f"refs/remotes/origin/{head}")):
            raise NotLanded(f"a local {head} holds commits of its own")
        tree.parent.mkdir(parents=True, exist_ok=True)
        try:
            rc, _out, why = git(self.top, "worktree", "add", "-q", "--no-track", "-B", head, str(tree), tip,
                                timeout=TREE_TIMEOUT)
            if rc != 0:
                raise NotLanded(f"no scratch tree at {tree}: {why}")
            yield
        finally:
            with uncut():
                was, lc.DEADLINE_AT = lc.DEADLINE_AT, None   # a clean-up is never skipped for want of time
                drop()
                git(self.top, "branch", "-D", head)
                lc.DEADLINE_AT = was

    # -- step 9 --

    def poll(self):
        ctx = SimpleNamespace(base_tip=lambda slug, ref: lc.api_json(
            f"repos/{slug}/git/ref/heads/{quote(ref, safe='/')}")["object"]["sha"])
        rounds = 0
        while True:
            why = fetch(self.top, self.d)
            if why:
                say(f"cannot fetch origin/{self.d}: {why}")
            if on_origin(self.rec):
                return self.landed()
            try:
                done = self.verdict(ctx)
            except (lc.GhError, ValueError, LookupError, AttributeError, TypeError) as e:
                say(f"cannot read {self.where()}: {e}")
                done = None
            if done:
                return done
            rounds += 1
            if rounds == self.polls or time.monotonic() + self.interval >= self.soft:
                raise InFlight(self.where())
            time.sleep(self.interval)

    def verdict(self, ctx):
        """One round's reading of the PR: a `landed` line, None to wait on, or NotLanded."""
        pr = self.pull()
        if pr is None:
            return None
        url = self.rec.get("url")
        if pr.get("merged"):
            if fetch(self.top, self.d):
                return None
            if on_origin(self.rec):   # it merged since this round's fetch
                return self.landed()
            say(f"{url} merged, but not as a merge commit: {self.rec['tip'][:12]} is not on origin/{self.d}, so no "
                "follow-on is settled")
            self.path.unlink(missing_ok=True)
            return f"landed {url}"
        if pr.get("state") != "open":
            self.path.unlink(missing_ok=True)
            raise NotLanded(f"{url} was closed unmerged")
        checks = lc.read_checks(ctx, self.slug, pr["head"]["sha"], pr["base"]["ref"])
        if checks["cls"] == "red":
            raise NotLanded(f"ci failed: {', '.join(lc._failing(checks))} {url}")
        if pr.get("mergeable_state") == "dirty":
            paths = code_conflicts(self.top, self.rec["tip"], self.d)
            if paths:
                raise NotLanded(f"{url} conflicts with origin/{self.d} in {', '.join(paths)}")
        return None


def cmd_land(a):
    hard = START + a.wait
    soft = hard - max(a.wait / 10, 2)
    lc.DEADLINE_AT = soft
    lc.KILL_GRACE = min(lc.KILL_GRACE, (hard - soft) / 2)
    for sg in lc.SIGNALS:
        signal.signal(sg, lc._on_signal)
    try:
        top = checkout(a.repo, a.branch)[0]
        if a.rollout:
            try:
                owe(a.rollout, top, a.branch)
            except OSError as e:
                raise NotLanded(f"the owed mark for {stem(a.rollout)} cannot be written: {e}") from None
        with origin_lock(top, soft):
            job = Landing(a, top, soft, hard)
            try:
                print(job.run())
            except lc._Deadline:
                raise InFlight(job.where() if job.rec else f"{top}, out of time before its PR") from None
        return 0
    except InFlight as e:
        print(f"in flight: {e}")
        return 4
    except NotLanded as e:
        print(f"not landed: {e}")
        return 3
    except OSError as e:
        print(f"not landed: {e}")
        return 3
    except lc._Signalled as e:
        for sg in lc.SIGNALS:
            signal.signal(sg, signal.SIG_DFL)
        say(f"stopped by signal {e.signum}")
        return 128 + e.signum


# ---- main -----------------------------------------------------------------------------------------------------------

def bounded_int(low, high=None):
    def parse(value):
        n = int(value)
        if n < low or (high is not None and n > high):
            raise argparse.ArgumentTypeError(f"must be {low} or more" + (f" and {high} or less" if high else ""))
        return n
    return parse


def main(argv=None):
    p = argparse.ArgumentParser(prog="land-chain.py", allow_abbrev=False,
                                description="A finished serial chain's commits reach origin (p80-1).")
    sub = p.add_subparsers(dest="verb", required=True)
    verbs = {"classify": cmd_classify, "owe": cmd_owe, "owed": cmd_owed, "land": cmd_land, "settle": cmd_settle}
    s = {v: sub.add_parser(v, allow_abbrev=False) for v in verbs}
    for v in ("classify", "owe", "land"):
        s[v].add_argument("--repo", required=True)
        s[v].add_argument("--branch", required=True)
    for v in ("owe", "owed", "land", "settle"):
        s[v].add_argument("--rollout", required=v in ("owe", "owed"), help="the rollout note, or its stem")
    for v in ("classify", "land", "settle"):
        s[v].add_argument("--vault", default=None, help="where the notes are (default ~/repos/obsidian)")
    s["land"].add_argument("--wait", type=bounded_int(1, WAIT_MAX), default=WAIT_MAX)
    s["land"].add_argument("--interval", type=bounded_int(0), default=30)
    s["land"].add_argument("--polls", type=bounded_int(1), default=None)
    a = p.parse_args(argv)
    if a.verb in ("classify", "land"):
        try:
            load()
        except Exception as e:  # noqa: BLE001 — a sibling that does not load is this one line, never a traceback
            say(f"cannot load its siblings: {type(e).__name__}: {e}")
            return 2
    try:
        return verbs[a.verb](a)
    except Unreadable as e:
        say(str(e))
        return 2


if __name__ == "__main__":
    sys.exit(main())
