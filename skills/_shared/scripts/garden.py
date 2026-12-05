#!/usr/bin/env python3
"""Orient's garden finder (ADR 0087 d2 and d7; CONTEXT.md **Garden**): say whether a project note's folder keeps an
ideas garden, whether that garden opted out of being tended at orient, and whether the idea-pass helper that tends it
is installed. Orient § 1.5 runs it once on a project orient and spawns the helper only on `ready`.

python >= 3.8 with PyYAML. It reads frontmatter through next-action.py (imported by path, never run), so the vault
keeps one frontmatter reader. Called as:

    garden.py find <note> [--vault PATH] [--helper PATH]

<note> is orient § 1's vault-relative `note` field (`Work/Projects/Interactive/Live Visuals Lab/Live Visuals Lab.md`).
Defaults: ~/repos/obsidian and ~/.agents/skills/idea-pass/references/orient-helper.md, the helper's marker (ADR 0087's
helper contract).

The garden. The folder of <note> is a garden when it lies under Work/Projects/, <note> is its folder note (the note's
stem equals the folder's name) and `<folder>/ideas/ideas.md` exists: idea-pass's own Discovery shape, its glob
`Work/Projects/**/ideas/ideas.md`, with no registry. Any other note has none.

The opt-out, the one copy of its schema (ADR 0087 d7), read from `<garden>/AGENTS.md`:
  - no AGENTS.md takes part;
  - an AGENTS.md whose frontmatter is broken (next-action.py's Note.broken: it opens and does not parse, is not a
    mapping or never closes) or that cannot be read opts out, reason `AGENTS.md: <why>`;
  - an AGENTS.md with no frontmatter takes part (an AGENTS.md usually has none);
  - `garden-orient:` absent, true, or a string equal to "on" ignoring case takes part; false (a bare `off`, which
    YAML reads as false), or a string equal to "off" ignoring case, opts out; any other value, null included, opts
    out, reason `garden-orient: <value> is neither on nor off`.

Output: one compact JSON object on stdout:

    note    the note as given
    garden  the garden's folder, vault-relative, or null
    name    the garden folder's name, or null
    path    the garden's folder, absolute, or null
    state   none | opted-out | no-helper | ready, the first that holds in that order
    reason  one line saying why
    helper  the helper marker's absolute path

It reads only the note's existence, a stat of `ideas/ideas.md`, AGENTS.md's frontmatter and the helper's existence. It
never lists a directory, never opens an idea note and writes nothing.

Exit 0 with the object. Exit 2 on a usage error, or a note that is not a file or lies outside the vault: stderr carries
one line starting `garden: `. Exit 3 when the vault or PyYAML is missing, or next-action.py will not load.
"""
import argparse
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
NEXT_ACTION_PY = os.path.join(HERE, "next-action.py")
VAULT_DEFAULT = "~/repos/obsidian"
HELPER_DEFAULT = "~/.agents/skills/idea-pass/references/orient-helper.md"
KEY = "garden-orient"


def fail(code, reason):
    sys.stderr.write("garden: %s\n" % reason)
    sys.exit(code)


def _load(name, path):
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ImportError("no loader for %s" % path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class Parser(argparse.ArgumentParser):
    def error(self, message):
        fail(2, message)


def opt_out(NA, agents):
    """The reason the garden opted out, or None when it takes part (the docstring's schema)."""
    if not os.path.lexists(agents):
        return None
    note = NA.Note.load(agents)
    if note.broken:
        return "AGENTS.md: %s" % note.why
    if note.fm is None or KEY not in note.fm:
        return None
    value = note.fm[KEY]
    if value is True or (isinstance(value, str) and value.lower() == "on"):
        return None
    if value is False or (isinstance(value, str) and value.lower() == "off"):
        return "%s: off" % KEY
    return "%s: %s is neither on nor off" % (KEY, "null" if value is None else value)


def find(NA, vroot, note, helper):
    head = {"note": note, "garden": None, "name": None, "path": None, "state": "none", "reason": None, "helper": helper}
    full = os.path.normpath(os.path.join(vroot, note))
    if os.path.commonpath([full, vroot]) != vroot:
        fail(2, "%s lies outside the vault %s" % (note, vroot))
    if not os.path.isfile(full):
        fail(2, "%s is not a note in %s" % (note, vroot))
    rel = os.path.relpath(full, vroot).split(os.sep)
    folder, stem = rel[:-1], os.path.splitext(rel[-1])[0]
    if len(folder) < 3 or folder[:2] != ["Work", "Projects"]:
        head["reason"] = "not under Work/Projects/"
        return head
    if stem != folder[-1]:
        head["reason"] = "not its folder's folder note"
        return head
    path = os.path.join(vroot, *folder)
    if not os.path.isfile(os.path.join(path, "ideas", "ideas.md")):
        head["reason"] = "no ideas/ideas.md beside it"
        return head
    head.update(garden="/".join(folder), name=folder[-1], path=path)
    why = opt_out(NA, os.path.join(path, "AGENTS.md"))
    if why is not None:
        head.update(state="opted-out", reason=why)
    elif not os.path.isfile(helper):
        head.update(state="no-helper", reason="no helper at %s" % helper)
    else:
        head.update(state="ready", reason="an ideas garden, and its helper is installed")
    return head


def main(argv):
    p = Parser(prog="garden", allow_abbrev=False,
               description="Orient's garden finder: is there an ideas garden, did it opt out, is the helper in (ADR 0087).")
    p.add_argument("verb", choices=["find"])
    p.add_argument("note")
    p.add_argument("--vault", default=VAULT_DEFAULT)
    p.add_argument("--helper", default=HELPER_DEFAULT)
    args = p.parse_args(argv)
    try:
        NA = _load("thread_next_action", NEXT_ACTION_PY)
    except Exception as e:  # a broken install: report it as this script, never as a traceback
        fail(3, "cannot load %s: %s" % (NEXT_ACTION_PY, e))
    if NA.yaml is None:
        fail(3, "PyYAML is required: python3 -m pip install pyyaml")
    vroot = os.path.normpath(os.path.abspath(os.path.expanduser(args.vault)))
    if not os.path.isdir(vroot):
        fail(3, "no vault at %s" % vroot)
    helper = os.path.abspath(os.path.expanduser(args.helper))
    print(json.dumps(find(NA, vroot, args.note, helper), separators=(",", ":"), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
