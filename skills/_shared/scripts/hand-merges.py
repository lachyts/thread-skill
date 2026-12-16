#!/usr/bin/env python3
"""The paths a merge's resolution was made by hand on: the close path's one reading of a merge (p70-1).

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/hand-merges.py --repo <top> <merge>

It is the reading leg.py's `hand_merges` makes for a serial chain (p36-19, PR #576), shared by land.sh's O10 (the
merges after R of an own-branch --queue) and landing-loop.py's `count` (its `after:` line), so the two close-path
readers cannot drift apart. The merge must have exactly two parents. git re-runs their automatic merge
(`git merge-tree --write-tree --name-only`, git 2.38+, in <top> so its merge attributes apply), with
`--allow-unrelated-histories` so a merge made that way re-runs as it was made (as `--remerge-diff` did), and the paths
are the union of the paths that automatic merge conflicts on and the paths the merge's tree differs from its tree on
(`git diff-tree --no-renames`, so a rename names both paths). `git show --remerge-diff` is not enough: it shows
nothing for a binary kept as ours, or a modify/delete left in the tree, since the automatic tree already holds the
committed version there; the conflict list names both. A clean automatic merge, committed as git made it, has none.
No path is filtered: the callers leave out docs/reviews/ and the close-out paths themselves.

  exit 0  each path on stdout, NUL-terminated, sorted (nothing for a clean merge)
  exit 2  usage error
  exit 3  the merge cannot be read (not two parents, git too old, an object missing): one `hand-merges: <why>` line
          on stderr, git's first line ending ` (needs git 2.38+)` only when merge-tree gave its usage (exit 129 or a
          `usage:` line), as a git before 2.38 does

Before any git call, main() drops the caller's `git rev-parse --local-env-vars` names (GIT_DIR & co.), as
landing-loop.py's scrub() does; importing the module (landing-loop.py loads it by path) changes no environment.
Stdlib only, python >= 3.9.
"""
import os
import subprocess
import sys

sys.dont_write_bytecode = True


class Unread(Exception):
    """The merge cannot be read: its message is why."""


def _git(top, *args, ok=(0,)):
    try:
        p = subprocess.run(["git", "-C", top, "-c", "core.quotePath=false", *args], capture_output=True, text=True,
                           encoding="utf-8", errors="surrogateescape", timeout=300)
    except (OSError, subprocess.SubprocessError) as e:
        raise Unread("git %s: %s" % (args[0], e))
    if p.returncode not in ok:
        lines = [x.strip() for x in p.stderr.splitlines() if x.strip()]
        old = args[0] == "merge-tree" and (p.returncode == 129 or any(x.startswith("usage:") for x in lines))
        raise Unread("git %s: %s" % (args[0], lines[0] if lines else "exit %d" % p.returncode)
                     + (" (needs git 2.38+)" if old else ""))
    return p.stdout


def paths(top, merge):
    """The sorted paths merge's resolution was made by hand on (the header); raises Unread."""
    parents = _git(top, "rev-list", "--parents", "-n", "1", merge).split()[1:]
    if len(parents) != 2:
        raise Unread("it has %d parents" % len(parents))
    auto, *hit = _git(top, "merge-tree", "--write-tree", "--allow-unrelated-histories", "--no-messages", "--name-only",
                      "-z", *parents, ok=(0, 1)).split("\0")
    if not auto.strip():
        raise Unread("git merge-tree: no tree (needs git 2.38+)")
    diff = _git(top, "diff-tree", "-r", "-z", "--name-only", "--no-renames", auto, merge).split("\0")
    return sorted({p for p in [*hit, *diff] if p})


def scrub():
    try:
        names = subprocess.run(["git", "rev-parse", "--local-env-vars"], capture_output=True, text=True,
                               timeout=30).stdout.split()
    except (OSError, subprocess.SubprocessError):
        names = []
    for n in names:
        os.environ.pop(n, None)


def main(argv):
    if len(argv) != 3 or argv[0] != "--repo" or not argv[1] or not argv[2]:
        print("usage: hand-merges.py --repo <top> <merge>", file=sys.stderr)
        return 2
    scrub()
    try:
        out = paths(argv[1], argv[2])
    except Unread as e:
        print("hand-merges: %s" % e, file=sys.stderr)
        return 3
    sys.stdout.buffer.write("".join(p + "\0" for p in out).encode("utf-8", "surrogateescape"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
