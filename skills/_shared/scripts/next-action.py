#!/usr/bin/env python3
"""The next-action slot's one writer and reader (estate ADR 0008; task-writer.md § 4b).

python >= 3.8 with PyYAML — the same reader as the estate's next-action-blanks.py. Called as:

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/next-action.py <verb> ... [--vault PATH] [--json]

Verbs:

  set-down <task> --action <line|->  The set-down write (stash, defer, close): overwrite the task's
                                     `next_action:`, then point `next_task:` at the task on every project
                                     note its `projects:` links.
  fill <task> [--action <line|->]    Every other writer (orient): the same targets, but `next_task:` only
                                     where the slot is blank or dead, `next_action:` only where blank.
  read <project>...                  Each project's slot: live, blank, dead (with the reason), or unparseable
                                     (a live task whose frontmatter does not parse: mend it, never fill over it).
                                     The first live link whose note can be read is the slot; only when every
                                     live one is broken does it read unparseable, with the first one's why.
  mend <task>                        Quote the plain values the task's YAML error names, so its frontmatter
                                     parses (orient § 4, schedule § 1.5): `parses`, `unmendable:<why>` or
                                     `mended:<key,…>`. Only a value that fails to scan on its own is quoted,
                                     as one JSON double-quoted string, which YAML reads back as exactly the
                                     text that was there; a value starting with one of '[{|>&*!%@` is never
                                     touched, nor a run-on value, nor a value that scans but will not
                                     construct (`x: !!int abc`); a date no calendar holds is no fault (it
                                     reads as text): alone it reads `parses`, and beside a quoting fault it
                                     never stops the mend, its line kept. The quoting rule is the estate's
                                     frontmatter_yaml.quote_fix (~/repos/workspaces/_shared/hooks/), ported
                                     because the plugin cannot import from there, and pinned by the same
                                     cases in tests/next-action.test.mjs. Its checks stand in for the
                                     estate's PreToolUse frontmatter hook, which sees no script write: the
                                     result must load as a mapping with the original top-level keys, and
                                     each quoted line must read back as its old text, before the one save.
  captures [--slug S] [--thread-file P] [--for-close]
                                     Thread captures: open, `thread`-tagged tasks directly under
                                     Work/Tasks, each with whether its writer marked it
                                     (`capture: continuation`), whether it is named <S> and whether its
                                     text names <P>. --for-close keeps only a capture matched by <S> or
                                     <P> — close's concrete match; the marker alone is none.
  now <task> --thread-file <P> --text <block|->
                                     Close's Now refresh (task-writer.md § 4b, Close's Now): place the
                                     agent-written block in the `## Now` section of each project note the
                                     task's `projects:` links (the set-down's targets), only where that
                                     section names the thread file <P>.

`--action -` reads the line from stdin, so any character is safe:
    next-action.py set-down <task> --action - <<'EOF'
    Find the council's phone number
    EOF

`--text -` reads the Now block from stdin the same way. The block is at most 5 lines with no blank line. Its first
line is exactly `As of YYYY-MM-DD, from the thread:` (a real date), the opener. No other line is the opener, a heading
or a fence line, or opens a closing marker (`**Next task:**`, `**Thread:**`, `**History:**`): each would break the
next run's placement. A block that breaks the shape is refused. A dead task is not refused, because the Now is no
pointer.

The Now section is the one level-2 heading reading exactly `## Now` outside a ``` or ~~~ fence (`## Now / Next` is
none), up to the next `#`/`##` heading outside a fence, or the end of the file. Its placement:
  - The run runs from the section's one opener, the dated `As of YYYY-MM-DD, from the thread:` at column 0 outside
    a fence, to the first blank line, closing-marker line or section end. Any other line opening `As of ` (a hand
    `As of last week, ...` paragraph, or `As of 2026-08-01 Lachy wrote ...`) is no opener: it is hand text.
  - The thread guard first: the lines the write keeps must name <P>, or the note is skipped `not this thread's Now`
    (another thread's Now, or one naming none, `**Thread:** none yet`). The kept lines are the section without the
    run it replaces, whose old text may name another thread; with no run (an insert, or a skip below) the whole
    section. In practice that is the closing `**Thread:**` link. The needles are <P> raw, `~`-expanded, fully
    percent-encoded (`urllib.parse.quote`, `/` and `~` kept) and spaces-only `%20`, each matched as a substring of
    the kept lines, never followed by another path character (`[A-Za-z0-9_-]`, or a `.` before one), tried at every
    occurrence: `THREAD.md.bak` and `THREAD.mdx` never count, and a sentence-ending `THREAD.md.` does. There is no
    leading guard: the needle is absolute, so a false leading match needs a path holding a whole absolute path, and a
    `vscode://file` prefix would defeat a leading boundary. `captures` keeps its two raw needles and no guard: its
    writer (task-writer.md § 4) writes the raw path.
  - The run is replaced by the block; everything else is kept. A section whose non-blank lines are all closing lines
    gets [blank, block, blank] above them. A section with hand text but no opener is skipped `Now has no "As of"
    line`, never partly replaced. A note with no `## Now` is `absent`; one is never added.
  - Not editable, so skipped `Now not editable (<why>)`: two `## Now` sections, two openers (`two As of lines`), a
    heading or fence line in the run, line breaks other than \\n in the section, or a result that does not re-read
    (the frontmatter's bytes and parse unchanged, the placed run equal to the block). The new lines take the
    heading's line ending.

<task> and <project> are a name, or — when the argument contains a `/` — a path inside the vault
(absolute, or relative to the vault; never to the working directory). A path with no `.md` that names no
file resolves as a path-qualified link does (`Work/Tasks/x` or its suffix `Tasks/x`, any case; refused when
it names two notes), so the task column of a `read` slot row (a link's own target) can be passed to `mend`
as it is. A task must sit directly under Work/Tasks; a project must be a `project`-tagged note under
Work/Projects, outside Archive/.

Links resolve as Obsidian resolves them: an exact-case name first, else any case; an optional `.md`;
a path-qualified `[[Work/Tasks/x]]`, and when no note sits at that full vault path, every note whose
path ends in it at a folder boundary (`[[Tasks/x]]`), an exact-case one first. Tags read as culture_lib's
tags_of reads them: lower-cased, a leading `#` dropped, a scalar `tags: project, ai` split on commas and
whitespace. A link is dead when its target is missing, lives only under an
Archive/ folder, carries the `archived` tag, has status done, merged or dropped, or is no task (no
`task` tag: a same-named `Library/Culture/Kitchen.md` never keeps a done `Work/Tasks/Kitchen.md`
pointer live, and a note with no frontmatter is no task). Its reason is the first task copy's, else
`not a task`. A target whose frontmatter is broken (unreadable, unclosed or not parsing) is never dead.

A note that is not valid UTF-8 is read as culture_lib reads it, each bad byte a U+FFFD, so it is judged
like any other note; it is never written (a set-down's or fill's project row skips it `frontmatter not
editable (...)`, a task's own edit is refused, mend reads `unmendable:not valid UTF-8`, now skips it
`Now not editable (not valid UTF-8)`), since a write would put U+FFFD in place of its bytes. Only this
script's own Vault reads so (Vault(lossy=True)); a script that imports it keeps the strict read, such a
note `unreadable`.

A note's frontmatter does not parse when its load raises a YAMLError, or a ValueError or TypeError from
a constructor (`x: !!int abc`); its why then carries where, `frontmatter does not parse (line N,
<key>)`: N the file's own 1-based line, the key the top-level property it sits in. A date no calendar
holds (`created: 2026-02-30`) is no such fault here: Obsidian still reads that note, so on a ValueError
each read the verbs make loads the block again with every date in it kept as text (TextDatesLoader,
culture_lib's text_dates rule, as /weekly's next-action-blanks.py reads it): a note's own read; the
re-read of a write and of now's placement, each through the loader the note was read with (Note.loader),
so a write never turns a date into text or back; mend's loop and its check; and where_of, which steps
past such a date to the real fault. Two stay strict on purpose: `quoted` asks only whether a value scans (a
YAMLError, which no loader changes), and the compose that finds an edit's key and reads back mend's
quoted lines constructs no value. Only this script's own Vault reads so (Vault(text_dates=True)); a
script that imports it keeps the strict read (load_error's and Note's default). A note that never opens
`---` (an empty one included) has no frontmatter: out of scope, never broken.

Writes change one top-level key, located by the YAML parser itself: the key's lines become one
`key: "<value>"` line with JSON escaping, or the line is added before the closing `---`. Every edit is
re-parsed before anything is saved — the key must hold exactly the new value and every other key must
be unchanged, else the write is refused. Files are rewritten in place, so a note's creation time
survives. All targets are checked before the first write.

Output: one tab-separated row per outcome (tab, newline and backslash escaped as \\t \\n \\\\), or
`--json` for a list of objects:

    task      <task>     next_action  written | kept | unchanged
    project   <name>     next_task    written | kept | unchanged    <vault-relative path>
    project   <name>     now          written | unchanged | absent  <vault-relative path>
    skip      <name>     <reason>
    slot      <name>     live | blank | dead:<reason> | unparseable:<why>   <task>   <next_action or task name>
                         (<why>: `frontmatter does not parse (line N, <key>)`, `no closed frontmatter`,
                         `frontmatter is not a mapping` or `unreadable`)
    mend      <task>     parses | unmendable:<why> | mended:<key,…>
    capture   <task>     <status>     <match,…>        (thread-tag, plus marked, slug and/or thread-file)

Rows name each target by its link in `projects:` order; a link resolve_project skips is a `skip` row each time it
occurs, and a later link to a project note already met gives no row.

Exit 0 on success (skips, and mend's `parses` and `unmendable:` rows, included). Exit 2 when the input
is refused (mend's included: a path that names no note, a name that names no task note directly under
Work/Tasks or names two, a task that is not directly under Work/Tasks; now's: a block that breaks the shape,
a --thread-file that is not absolute or names no file) — stderr then carries one line
starting `next-action: ` and nothing was written. Exit 3 when the vault or PyYAML is missing.
"""
import argparse
import datetime
import json
import os
import re
import sys
import urllib.parse

VAULT_DEFAULT = os.path.expanduser("~/repos/obsidian")
DEAD_STATUSES = {"done", "merged", "dropped"}
OPEN_STATUSES = {"open", "in_progress"}  # after normalising `-` to `_`: the vault writes both
CAPTURE_MARKER = "continuation"  # `capture: continuation`, stamped by stash and defer (task-writer.md § 4)
TASKS_DIR = os.path.join("Work", "Tasks")
PROJECTS_DIR = os.path.join("Work", "Projects")
LINK_RE = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]")
# Characters YAML counts as line breaks that splitting on "\n" would not: refuse to edit around them.
ODD_BREAKS = re.compile("\r(?!\n)|[\x85\u2028\u2029]")
# mend's quoting rule, ported verbatim from the estate's ~/repos/workspaces/_shared/hooks/frontmatter_yaml.py (its
# quote_fix): the plugin cannot import from the workspaces repo, so tests/next-action.test.mjs pins the same cases.
# KEY_LINE is a top-level or nested `key: value` line; a value starting with NOT_PLAIN is never plain text, so never
# touched; MAX_FIXES bounds the passes.
KEY_LINE = re.compile(r"^(?P<indent>[ \t]*)(?P<key>[A-Za-z0-9_][A-Za-z0-9_ .-]*?):[ \t]+(?P<value>\S.*?)[ \t]*$")
NOT_PLAIN = tuple("'[{|>&*!%@`")
MAX_FIXES = 50
# A top-level key line, its value possibly empty (`scheduled: `): the key set mend's result must keep.
# culture_lib's _TAG_SPLIT: a scalar `tags:` value is split on these.
TAG_SPLIT = re.compile(r"[,\s]+")
TOP_KEY = re.compile(r"^(?P<key>[A-Za-z0-9_][A-Za-z0-9_ .-]*?):(?:[ \t]|$)")
# The Now refresh (`now`): the block's shape, the section's heading and end, and the closing line's markers. NOW_OPENER
# is both the block's first line and the run's anchor in a section (is_opener): a hand line opening `As of last week`
# is neither.
NOW_MAX_LINES = 5
NOW_HEADING = "## Now"
NOW_OPENER = re.compile(r"^As of (\d{4}-\d{2}-\d{2}), from the thread:$")
CLOSING_MARKERS = ("**Next task:**", "**Thread:**", "**History:**")
HEADING_LINE = re.compile(r"^\s{0,3}#{1,6}(?:\s|$)")
FENCE_LINE = re.compile(r"^\s{0,3}(?:```|~~~)")
FENCE_OPEN = re.compile(r"^ {0,3}(`{3,}|~{3,})")
SECTION_END = re.compile(r"^ {0,3}#{1,2}(?:\s|$)")
# A thread-file needle never followed by another path character; a lone `.` ending a sentence is fine.
AFTER_PATH = r"(?![A-Za-z0-9_-]|\.[A-Za-z0-9_-])"

try:
    import yaml
    LOADER = getattr(yaml, "CSafeLoader", None) or yaml.SafeLoader  # libyaml when present: same result, faster
    # What a load can raise on bad input (frontmatter_yaml.py's own tuple): a YAMLError for the syntax, and a plain
    # ValueError or TypeError from a constructor (`due: 2026-02-30`, `x: !!int abc`), which carries no mark.
    LOAD_ERRORS = (yaml.YAMLError, ValueError, TypeError)

    class TextDatesLoader(LOADER):
        """LOADER with the implicit timestamp resolver removed, so every date and timestamp reads as the text it is
        (culture_lib's _TextDatesLoader): the read of a block holding a date no calendar holds."""

    TextDatesLoader.yaml_implicit_resolvers = {
        first: [r for r in resolvers if r[0] != "tag:yaml.org,2002:timestamp"]
        for first, resolvers in LOADER.yaml_implicit_resolvers.items()
    }
except ImportError:
    yaml = None
    LOAD_ERRORS = (ValueError, TypeError)


class Refused(Exception):
    pass


def fail(code, reason):
    sys.stderr.write("next-action: %s\n" % reason)
    sys.exit(code)


class Parser(argparse.ArgumentParser):
    def error(self, message):
        fail(2, message)


# ---- Frontmatter ------------------------------------------------------------------------------------

def split_lines(text):
    """Lines with their endings, split on "\\n" only (a CRLF line keeps its "\\r\\n")."""
    return re.findall(r"[^\n]*\n|[^\n]+$", text)


def find_span(lines):
    """(1, closing) when line 0 opens frontmatter and a later `---` line closes it, else None."""
    if lines and lines[0].rstrip() == "---":
        for i in range(1, len(lines)):
            if lines[i].rstrip() == "---":
                return (1, i)
    return None


def ending_of(line):
    return line[len(line.rstrip("\r\n")):]


def load_error(text, text_dates=False):
    """None when `text` loads as YAML, else the exception the load raised (one of LOAD_ERRORS). With text_dates, a
    ValueError (a date no calendar holds) loads it again through TextDatesLoader, as Note does, and only that load's
    error counts."""
    try:
        try:
            yaml.load(text, Loader=LOADER)
        except ValueError:
            if not text_dates:
                raise
            yaml.load(text, Loader=TextDatesLoader)
    except LOAD_ERRORS as e:
        return e
    return None


def mark_line(e):
    """A YAMLError's 0-based line: its problem mark first, else its context mark, else 0."""
    mark = getattr(e, "problem_mark", None) or getattr(e, "context_mark", None)
    return mark.line if mark is not None else 0


def where_of(body, e, text_dates=False):
    """`line N, <key>` (N the file's own 1-based line), `line N`, or None: where a load error sits in a frontmatter
    block, `body` its lines without their endings.

    A YAMLError names the first of (mark_line, the line before) that is a KEY_LINE whose value fails on its own, the
    order mend tries, so a flow list that never closes (its mark on the next line, or past the block's end) names its
    own line; else the mark's line, clamped to the block. A mark-less constructor error names the first KEY_LINE whose
    value fails on its own (frontmatter_yaml._problem's rule), else nothing; with text_dates a date no calendar holds
    is no such value (value_error). The key is the nearest top-level key at or above that line, so a nested or run-on
    break names the property it belongs to."""
    if not body:
        return None
    if isinstance(e, yaml.YAMLError):
        at = mark_line(e)
        at = next((i for i in (at, at - 1)
                   if 0 <= i < len(body) and isinstance(value_error(body[i], text_dates), yaml.YAMLError)),
                  min(at, len(body) - 1))
    else:
        at = next((i for i, ln in enumerate(body) if value_error(ln, text_dates) is not None), None)
        if at is None:
            return None
    key = next((m.group("key") for m in (TOP_KEY.match(body[i]) for i in range(at, -1, -1)) if m), None)
    return "line %d, %s" % (at + 2, key) if key else "line %d" % (at + 2)


def value_error(line, text_dates=False):
    """The error a KEY_LINE's value raises on its own (`k: <value>`), or None: no KEY_LINE, or a value that loads
    (load_error's text_dates)."""
    m = KEY_LINE.match(line)
    return load_error("k: " + m.group("value"), text_dates) if m else None


def quoted(line):
    """The line with its value as a JSON double-quoted string, or None (frontmatter_yaml._quoted, ported).

    Only a value that fails to scan on its own is quoted: one that loads (`priority: 3` stays a number), or that scans
    but will not construct (`due: 2026-02-30`), is not what quoting mends. A value that starts and ends with `"` around
    bare inner quotes is quoted whole, outer pair included: whether that pair is delimiters (`"A "B" C"`) or the text's
    own (`"A" - "B"`) cannot be told from the line, and keeping it loses nothing. Escapes mixed with bare quotes, or a
    value starting with NOT_PLAIN, are left alone."""
    m = KEY_LINE.match(line)
    if not m:
        return None
    value = m.group("value")
    if not isinstance(load_error("k: " + value), yaml.YAMLError):
        return None
    if value.startswith('"'):
        if not (value.endswith('"') and len(value) >= 2):
            return None
        inner = value[1:-1]
        if '"' not in inner.replace('\\"', ""):
            return None  # a well-formed quoted value is not what broke
        if "\\" in inner:
            return None  # escapes mixed with bare quotes: too ambiguous to mend
    elif value.startswith(NOT_PLAIN):
        return None
    return "%s%s: %s" % (m.group("indent"), m.group("key"), json.dumps(value, ensure_ascii=False))


def continues(body, i):
    """Whether line i's value runs on to the next line (a multi-line plain scalar): frontmatter_yaml._continues."""
    if i + 1 >= len(body):
        return False
    here = len(body[i]) - len(body[i].lstrip(" \t"))
    nxt = body[i + 1]
    if not nxt.strip():
        return False
    there = len(nxt) - len(nxt.lstrip(" \t"))
    return there > here and not nxt.lstrip().startswith(("- ", "#")) and not KEY_LINE.match(nxt)


class Note:
    """A note's text, its lines (endings kept) and its frontmatter parsed by PyYAML.

    `fm` is the parsed mapping, or None — `error` then says why (no closed frontmatter, does not
    parse, not a mapping, unreadable), a bare token its readers match on. A load error also sets
    `where` (`line N, <key>`, or None when nothing can be placed), and `why` is the error with it.
    With text_dates, a load's ValueError (a date no calendar holds) re-reads the block through
    TextDatesLoader, every date in it then text; a re-read that fails too does not parse. `loader`
    is the loader whose read `fm` is (None when none read it); given, it is the one loader tried,
    so a re-read of an edit (edited's check, now's) reads as the note it checks did."""

    def __init__(self, path, text, text_dates=False, loader=None):
        self.path, self.text, self.text_dates, self.loader = path, text, text_dates, loader
        self.lossy = False  # read with U+FFFD for bytes that are not UTF-8 (load's lossy): never written
        self.lines = split_lines(text)
        self.span = find_span(self.lines)
        self.where = None
        self.fm, self.error = self._parse()

    @property
    def why(self):
        """The error, with ` (<where>)` when the load error could be placed."""
        return "%s (%s)" % (self.error, self.where) if self.error and self.where else self.error

    @property
    def broken(self):
        """Present but unreadable frontmatter: the one copy of the rule. A note that never opens `---` (an empty one
        included) has no frontmatter, so it is out of scope, never broken; one that opens and never closes is."""
        return self.fm is None and (self.error != "no closed frontmatter" or
                                    (bool(self.lines) and self.lines[0].rstrip() == "---"))

    @classmethod
    def load(cls, path, text_dates=False, lossy=False):
        """The note at `path`. One that is not valid UTF-8 is `unreadable`, or with lossy read as culture_lib reads
        it, each bad byte a U+FFFD, and marked `lossy` so no write puts that text back."""
        try:
            try:
                with open(path, encoding="utf-8", newline="") as fh:
                    return cls(path, fh.read(), text_dates)
            except UnicodeDecodeError:
                if not lossy:
                    raise
                with open(path, encoding="utf-8", errors="replace", newline="") as fh:
                    note = cls(path, fh.read(), text_dates)
                note.lossy = True
                return note
        except (OSError, UnicodeDecodeError):
            note = cls(path, "", text_dates)
            note.fm, note.error = None, "unreadable"
            return note

    def body(self):
        return "".join(self.lines[self.span[0]:self.span[1]])

    def _parse(self):
        if self.span is None:
            return None, "no closed frontmatter"
        loader = self.loader or LOADER
        try:
            try:
                fm = yaml.load(self.body(), Loader=loader)
            except ValueError:  # a date no calendar holds (`created: 2026-02-30`): Obsidian still reads the note
                if self.loader or not self.text_dates:
                    raise
                loader = TextDatesLoader
                fm = yaml.load(self.body(), Loader=loader)
        except LOAD_ERRORS as e:
            self.loader = None
            self.where = where_of([ln.rstrip("\r\n") for ln in self.lines[self.span[0]:self.span[1]]], e,
                                  self.text_dates)
            return None, "frontmatter does not parse"
        self.loader = loader
        if fm is None:
            return {}, None
        if not isinstance(fm, dict):
            return None, "frontmatter is not a mapping"
        return fm, None

    def get(self, key):
        return (self.fm or {}).get(key)

    def edited(self, key, value):
        """The note's text with `key: "<value>"` set, checked by re-parsing. Raises Refused."""
        if self.fm is None:
            raise Refused("%s: %s" % (self.path, self.error))
        if self.lossy:
            raise Refused("%s: not valid UTF-8; left alone" % self.path)
        body = self.body()
        if ODD_BREAKS.search(body):
            raise Refused("%s: frontmatter has line breaks other than \\n" % self.path)
        root = yaml.compose(body, Loader=LOADER)
        hits = [(k, v) for k, v in (root.value if root is not None else [])
                if isinstance(k, yaml.ScalarNode) and k.value == key]
        if len(hits) > 1:
            raise Refused("%s carries `%s:` more than once" % (self.path, key))
        lines, first = list(self.lines), self.span[0]
        if hits:
            k, v = hits[0]
            start = first + k.start_mark.line
            end = first + v.end_mark.line + (1 if v.end_mark.column else 0)
            while end - 1 > start and lines[end - 1].strip() == "":  # keep blank lines after the value
                end -= 1
            end = max(end, start + 1)
            ending = ending_of(lines[end - 1]) or ending_of(lines[start]) or "\n"
            lines[start:end] = ["%s: %s%s" % (key, json.dumps(value, ensure_ascii=False), ending)]
        else:
            close = self.span[1]
            ending = ending_of(lines[close - 1]) or ending_of(lines[0]) or "\n"
            if lines[close - 1] and not ending_of(lines[close - 1]):
                lines[close - 1] += ending
            lines.insert(close, "%s: %s%s" % (key, json.dumps(value, ensure_ascii=False), ending))
        check = Note(self.path, "".join(lines), self.text_dates, self.loader)  # read as this note was
        want = dict(self.fm)
        want[key] = value
        if check.fm != want:
            raise Refused("%s: editing `%s:` would change other frontmatter; left alone" % (self.path, key))
        return check.text

    def save(self, text):
        if self.lossy:  # every writer checks before its first save; this is the last guard
            raise Refused("%s: not valid UTF-8; left alone" % self.path)
        with open(self.path, "r+", encoding="utf-8", newline="") as fh:  # in place: keep the inode
            fh.write(text)
            fh.truncate()


def as_list(value):
    if value is None:
        return []
    return value if isinstance(value, list) else [value]


def tags_of(note):
    """A note's tags as culture_lib's tags_of reads them: lower-cased, a leading `#` dropped, a scalar split on commas
    and whitespace, None and empty items dropped."""
    value = note.get("tags")
    items = TAG_SPLIT.split(value) if isinstance(value, str) else as_list(value)
    return {t for t in (str(x).lstrip("#").strip().lower() for x in items if x is not None) if t}


def status_of(note):
    return str(note.get("status") or "").strip().lower().replace("-", "_")


def dead_note(note):
    """Why a readable note is no live target — `archived` or its dead status — else None."""
    if "archived" in tags_of(note):
        return "archived"
    return status_of(note) if status_of(note) in DEAD_STATUSES else None


def links_in(value):
    """Wikilink targets in a property. An unquoted `[[x]]` parses as [['x']]; plain text is no link."""
    out = []
    for item in as_list(value):
        if isinstance(item, list):
            out += [str(x).split("|")[0].split("#")[0].strip() for x in item if x]
        elif item is not None:
            out += [m.strip() for m in LINK_RE.findall(str(item))]
    return [t for t in out if t]


def text_of(value):
    return "" if value is None else str(value).strip()


# ---- The vault --------------------------------------------------------------------------------------

class Vault:
    def __init__(self, root, text_dates=False, lossy=False):
        """text_dates: read every note as Note(text_dates=True) does; lossy: read a note that is not valid UTF-8 as
        Note.load(lossy=True) does (both this script's own verbs)."""
        if not os.path.isdir(root):
            fail(3, "no vault at %s" % root)
        self.root = os.path.realpath(root)
        self.text_dates, self.lossy = text_dates, lossy
        self._index = None
        self._notes = {}

    def index(self):
        """(lower name -> [rel], lower rel without .md -> rel), built on first use.

        Each directory's entries are walked in sorted order, so a name's notes list the same on every file system: a
        shallower copy before a deeper one (os.walk lists a directory's files before it descends), then sibling
        directories by name."""
        if self._index is None:
            by_name, by_path = {}, {}
            for d, dirs, files in os.walk(self.root):
                dirs[:] = sorted(x for x in dirs if not x.startswith("."))
                for name in sorted(files):
                    if name.lower().endswith(".md"):
                        rel = os.path.relpath(os.path.join(d, name), self.root)
                        by_name.setdefault(name[:-3].lower(), []).append(rel)
                        by_path[rel[:-3].replace(os.sep, "/").lower()] = rel
            self._index = (by_name, by_path)
        return self._index

    @staticmethod
    def archived(rel):
        return "Archive" in rel.split(os.sep)[:-1]

    def note(self, rel):
        if rel not in self._notes:
            self._notes[rel] = Note.load(os.path.join(self.root, rel), self.text_dates, self.lossy)
        return self._notes[rel]

    def targets(self, link):
        """Every note a wikilink target can mean, as Obsidian resolves it. A path-qualified one is the note at that
        full vault path, else every note whose path ends in it at a folder boundary (`Tasks/x` is
        `Work/Tasks/x`, never `Work/MyTasks/x`), an exact-case one first."""
        by_name, by_path = self.index()
        t = link.strip()
        t = t[:-3] if t.lower().endswith(".md") else t
        if "/" in t:
            t = t.strip("/")
            rel = by_path.get(t.lower())
            if rel:
                return [rel]
            hits = [p for p in by_name.get(t.rsplit("/", 1)[-1].lower(), [])
                    if ("/" + p[:-3].replace(os.sep, "/")).lower().endswith("/" + t.lower())]
            exact = [p for p in hits if ("/" + p[:-3].replace(os.sep, "/")).endswith("/" + t)]
            return exact or hits
        hits = by_name.get(t.lower(), [])
        exact = [p for p in hits if os.path.basename(p)[:-3] == t]
        return exact or list(hits)  # an exact-case name wins, as in Obsidian

    def live_copy(self, link):
        """(rel of a live copy, None), or (None, why the link is dead): the first task copy's reason, else
        `not a task`. A copy is live only when it is a task (`task` in its tags) and not dead_note, or when its
        frontmatter is broken (never dead on no evidence)."""
        paths = self.targets(link)
        if not paths:
            return None, "missing"
        live = [p for p in paths if not self.archived(p)]
        if not live:
            return None, "archived"
        reasons = []
        for rel in live:
            note = self.note(rel)
            if note.broken:
                return rel, None
            if "task" in tags_of(note):
                why = dead_note(note)
                if why is None:
                    return rel, None
                reasons.append(why)
        return None, reasons[0] if reasons else "not a task"

    def path_arg(self, arg):
        """The vault-relative path an argument containing a `/` names, or None for a name. A path with no `.md` that
        names no file resolves as a path-qualified wikilink does (`Work/Tasks/x` or its folder-boundary suffix
        `Tasks/x`, any case, an exact-case note first), so the task column of a `read` slot row (a link's own target)
        can be passed back as it is; one that names two notes is refused. A path whose vault-relative form is one
        segment (`./x`, `<vault>/x`, `Foo/../x`) is looked up only at the vault's top, never as a bare name."""
        if "/" not in arg and os.sep not in arg:
            return None
        raw = os.path.expanduser(arg)
        full = os.path.realpath(raw if os.path.isabs(raw) else os.path.join(self.root, raw))
        if os.path.commonpath([full, self.root]) != self.root:
            raise Refused("%s is outside the vault (%s)" % (arg, self.root))
        rel = os.path.relpath(full, self.root)
        if os.path.isfile(full):
            return rel
        t = rel.replace(os.sep, "/")
        if arg.lower().endswith(".md"):
            linked = []
        elif "/" in t:
            linked = self.targets(t)
        else:  # targets would read one segment as a bare name, anywhere in the vault
            top = self.index()[1].get(t.lower())
            linked = [top] if top else []
        if not linked:
            raise Refused("no note at %s" % arg)
        if len(linked) > 1:
            raise Refused("%s names %d notes: %s" % (arg, len(linked), ", ".join(linked)))
        return linked[0]

    def resolve_task(self, arg):
        rel = self.path_arg(arg)
        if rel is None:
            hits = [p for p in self.targets(arg) if os.path.dirname(p) == TASKS_DIR]
            if not hits:
                raise Refused("no task note %r directly under %s" % (arg, TASKS_DIR))
            if len(hits) > 1:
                raise Refused("%r names %d task notes: %s" % (arg, len(hits), ", ".join(hits)))
            rel = hits[0]
        if os.path.dirname(rel) != TASKS_DIR:
            raise Refused("%s is not directly under %s" % (rel, TASKS_DIR))
        return rel

    def resolve_project(self, arg, link=False):
        """(rel, None) for a project note, or (None, why it is skipped). `arg` is a command-line name
        or vault path, or — with link=True — a wikilink target from `projects:`, resolved as a link."""
        rel = None if link else self.path_arg(arg)
        paths = [rel] if rel else self.targets(arg)
        live = [p for p in paths if not self.archived(p)]
        inside = [p for p in live if p.startswith(PROJECTS_DIR + os.sep)]
        if not paths:
            return None, "no note"
        if not live:
            return None, "archived"
        if not inside:
            return None, "not a project note (%s)" % live[0]
        if len(inside) > 1:
            return None, "ambiguous (%s)" % ", ".join(inside)
        note = self.note(inside[0])
        if note.fm is None:
            return None, "%s (%s)" % (note.error, inside[0])
        tags = tags_of(note)
        if "project" in tags:
            return inside[0], None
        if "area" in tags:
            return None, "area note (%s)" % inside[0]
        return None, "not a project note (%s)" % inside[0]


# ---- Verbs ------------------------------------------------------------------------------------------

def read_action(action):
    if action is None:
        return None
    if action == "-":
        action = sys.stdin.read()
        action = action[:-1] if action.endswith("\n") else action
        action = action[:-1] if action.endswith("\r") else action
    if "\n" in action or "\r" in action:
        raise Refused("the action must be one line")
    action = action.strip()
    if not action:
        raise Refused("the action is blank")
    return action


def project_targets(vault, task):
    """The set-down's targets, in `projects:` link order: (link, None, why) for each link resolve_project skips (one
    per occurrence), (link, rel, None) for the first link to each project note; a later link to the same note yields
    nothing. set-down, fill and now each name their rows by `link`."""
    seen = set()
    for link in links_in(task.get("projects")):
        prel, why = vault.resolve_project(link, link=True)
        if why:
            yield link, None, why
            continue
        if prel in seen:
            continue
        seen.add(prel)
        yield link, prel, None


def write(vault, task_arg, action, overwrite):
    action = read_action(action)
    if overwrite and action is None:
        raise Refused("set-down needs --action")
    rel = vault.resolve_task(task_arg)
    task = vault.note(rel)
    if task.fm is None:
        raise Refused("%s: %s" % (rel, task.error))
    why = dead_note(task)
    if why:
        raise Refused("%s is %s; a pointer to it would be dead" % (rel, why))
    name = os.path.basename(rel)[:-3]
    pointer = "[[%s]]" % name

    # Plan every edit, and check each one re-parses, before the first write.
    plan, rows = [], []
    if action is None or not (overwrite or not text_of(task.get("next_action"))):
        head = "kept"
    elif task.get("next_action") == action:
        head = "unchanged"
    else:
        plan.append((task, task.edited("next_action", action)))
        head = "written"
    rows.append({"kind": "task", "name": name, "field": "next_action", "result": head})

    for link, prel, why in project_targets(vault, task):
        if why:
            rows.append({"kind": "skip", "name": link, "result": why})
            continue
        note = vault.note(prel)
        blank = all(vault.live_copy(t)[0] is None for t in links_in(note.get("next_task")))
        if not (overwrite or blank):
            result = "kept"
        elif note.get("next_task") == pointer:
            result = "unchanged"
        else:
            try:
                plan.append((note, note.edited("next_task", pointer)))
            except Refused as e:
                rows.append({"kind": "skip", "name": link, "result": "frontmatter not editable (%s)" % e})
                continue
            result = "written"
        rows.append({"kind": "project", "name": link, "field": "next_task", "result": result, "path": prel})

    for note, text in plan:  # the task file first: the pointer never lands before its target
        note.save(text)
    return rows


def read_slots(vault, args):
    rows = []
    for arg in args:
        rel, why = vault.resolve_project(arg)
        name = os.path.basename(rel)[:-3] if rel else arg
        if why:
            rows.append({"kind": "skip", "name": name, "result": why})
            continue
        links = links_in(vault.note(rel).get("next_task"))
        if not links:
            rows.append({"kind": "slot", "name": name, "result": "blank", "task": None, "next_action": None})
            continue
        copies = [(t,) + vault.live_copy(t) for t in links]
        live = [(t, r) for t, r, _ in copies if r]
        if not live:
            reason = "; ".join("%s %s" % (t, why) for t, _, why in copies)
            rows.append({"kind": "slot", "name": name, "result": "dead:" + reason, "task": links[0], "next_action": None})
            continue
        # The first live link whose note can be read is the slot. Only when every live one is broken (Note.broken) does
        # it read `unparseable:` with the first one's why, never `live` with its next_action lost.
        readable = [(t, r) for t, r in live if not vault.note(r).broken]
        if not readable:
            target, trel = live[0]
            rows.append({"kind": "slot", "name": name, "result": "unparseable:" + vault.note(trel).why, "task": target,
                         "next_action": target})
            continue
        target, trel = readable[0]
        tnote = vault.note(trel)
        line = text_of(tnote.get("next_action"))
        rows.append({"kind": "slot", "name": name, "result": "live", "task": target, "next_action": line or target})
    return rows


def mend(vault, task_arg):
    """Quote the plain values a task note's YAML error names, so its frontmatter parses: one `mend` row.

    `parses` when the note is not broken (no frontmatter is not broken), and nothing is written; `unmendable:<why>`
    when quoting cannot mend it, and nothing is written; `mended:<key,...>` when it did (each key once, in line order),
    the note saved in place once. Only a note whose frontmatter does not parse is tried, one with no line break but
    "\n" (a CRLF ending is fine), and only a YAMLError: a value that scans but will not construct (`x: !!int abc`)
    is no quoting fault. Each pass takes the error's line, then the line before (a run-on value's line is never
    touched), and quotes the first one `quoted` accepts; up to MAX_FIXES passes, re-loading after each (load_error
    with the note's text_dates, so a date no calendar holds is no fault and stops nothing). The result is
    checked whole before the save, standing in for the estate's PreToolUse frontmatter hook, which sees no script
    write: it loads as a mapping, its top-level keys are the original block's (TOP_KEY, empty values included), and
    each quoted line composes back to a str scalar equal to its original value text."""
    rel = vault.resolve_task(task_arg)
    note = vault.note(rel)
    name = os.path.basename(rel)[:-3]

    def row(result):
        return [{"kind": "mend", "name": name, "result": result}]
    if not note.broken:
        return row("parses")
    if note.error != "frontmatter does not parse":
        return row("unmendable:" + note.why)
    if note.lossy:  # quoting would save U+FFFD in place of its bad bytes
        return row("unmendable:not valid UTF-8")
    lines = note.lines[note.span[0]:note.span[1]]
    if any(ODD_BREAKS.search(ln) for ln in lines):  # a lone CR, NEL, U+2028, U+2029; a CRLF ending is fine
        return row("unmendable:frontmatter has line breaks other than \\n")
    body = [ln.rstrip("\r\n") for ln in lines]
    original = list(body)

    def unmendable(e):
        where = where_of(body, e, note.text_dates)
        return row("unmendable:frontmatter does not parse" + (" (%s)" % where if where else ""))
    e = load_error("\n".join(body), note.text_dates)
    if not isinstance(e, yaml.YAMLError):
        return unmendable(e)
    tried, mended = set(), []
    for _ in range(MAX_FIXES):
        at = mark_line(e)
        for i in (at, at - 1):
            if 0 <= i < len(body) and i not in tried and not continues(body, i):
                fixed = quoted(body[i])
                if fixed is not None and fixed != body[i]:
                    tried.add(i)
                    mended.append(i)
                    body[i] = fixed
                    break
        else:
            return unmendable(e)
        e = load_error("\n".join(body), note.text_dates)
        if e is None:
            break
        if not isinstance(e, yaml.YAMLError):
            return unmendable(e)
    else:
        return unmendable(e)
    text = "".join(note.lines[:note.span[0]] + [b + ending_of(ln) for b, ln in zip(body, lines)] + note.lines[note.span[1]:])
    if not mended_whole(Note(note.path, text, note.text_dates), original, mended):
        return row("unmendable:mending would change other frontmatter")
    note.save(text)
    keys = dict.fromkeys(KEY_LINE.match(original[i]).group("key") for i in sorted(mended))  # a duplicate key once
    return row("mended:" + ",".join(keys))


def mended_whole(check, original, mended):
    """Whether mend's result changes nothing but the quoting: it loads as a mapping whose top-level keys are the
    original block's, and each mended line's (key, value) pair composes to a str scalar equal to its old value text."""
    if not isinstance(check.fm, dict):
        return False
    keys = {m.group("key") for m in (TOP_KEY.match(ln) for ln in original) if m}
    if set(check.fm) != keys:
        return False
    pairs, todo, seen = {}, [yaml.compose(check.body(), Loader=LOADER)], set()
    while todo:
        node = todo.pop()
        if id(node) in seen:  # an alias shares its anchor's node, and a recursive one would loop
            continue
        seen.add(id(node))
        if isinstance(node, yaml.MappingNode):
            for k, v in node.value:
                pairs.setdefault(k.start_mark.line, (k, v))
                todo += [k, v]
        elif isinstance(node, yaml.SequenceNode):
            todo += node.value
    for i in mended:
        m = KEY_LINE.match(original[i])
        k, v = pairs.get(i, (None, None))
        if not (isinstance(k, yaml.ScalarNode) and k.value == m.group("key") and isinstance(v, yaml.ScalarNode) and
                v.tag == "tag:yaml.org,2002:str" and v.value == m.group("value")):
            return False
    return True


def thread_needles(path):
    """The forms a note names a thread file in, as `captures` matches it: the argument raw and `~`-expanded."""
    return {path, os.path.expanduser(path)}


def captures(vault, slug, thread_file, for_close):
    needles = thread_needles(thread_file) if thread_file else set()
    rows = []
    tasks = os.path.join(vault.root, TASKS_DIR)
    for fname in sorted(os.listdir(tasks)) if os.path.isdir(tasks) else []:
        if not fname.lower().endswith(".md"):
            continue
        note = vault.note(os.path.join(TASKS_DIR, fname))
        if note.fm is None or "thread" not in tags_of(note) or dead_note(note) or status_of(note) not in OPEN_STATUSES:
            continue
        base = fname[:-3]
        why = ["thread-tag"]
        if text_of(note.get("capture")) == CAPTURE_MARKER:
            why.append("marked")
        if slug and base.lower() == slug.lower():
            why.append("slug")
        if needles and any(n in note.text for n in needles):
            why.append("thread-file")
        if for_close and not {"slug", "thread-file"} & set(why):
            continue
        rows.append({"kind": "capture", "name": base, "result": status_of(note), "match": ",".join(why)})
    return rows


# ---- now: close's Now refresh -----------------------------------------------------------------------

def now_needles(path):
    """The forms a Now names a thread file in: thread_needles' two, plus each one fully percent-encoded (`/` and `~`
    kept) and spaces-only `%20`, the house link rule's form (it asks only that spaces be encoded)."""
    raw = thread_needles(path)
    return raw | {urllib.parse.quote(n, safe="/~") for n in raw} | {n.replace(" ", "%20") for n in raw}


def names_thread(text, needles):
    """Whether `text` names the thread file: a needle not followed by another path character, at any occurrence."""
    return any(re.search(re.escape(n) + AFTER_PATH, text) for n in needles)


def is_closing(line):
    return line.lstrip().startswith(CLOSING_MARKERS)


def is_opener(line):
    """Whether a line is the dated Now opener, `As of YYYY-MM-DD, from the thread:` at column 0 (its ending and trailing
    blanks aside): the one line a run starts at, and the one the block holds only as its first."""
    return bool(NOW_OPENER.match(line.rstrip()))


def read_now(text):
    """The Now block's lines, or Refused when it breaks the shape (the module docstring's `--text -`)."""
    if text == "-":
        text = sys.stdin.read()
    text = text[:-1] if text.endswith("\n") else text
    text = text[:-1] if text.endswith("\r") else text
    lines = [ln[:-1] if ln.endswith("\r") else ln for ln in text.split("\n")]
    if any(ODD_BREAKS.search(ln) for ln in lines):
        raise Refused("the Now block has line breaks other than \\n")
    lines = [ln.rstrip(" \t") for ln in lines]
    if not any(lines):
        raise Refused("the Now block is empty")
    if len(lines) > NOW_MAX_LINES:
        raise Refused("the Now block is %d lines; it holds at most %d lines" % (len(lines), NOW_MAX_LINES))
    if not all(ln.strip() for ln in lines):
        raise Refused("the Now block holds a blank line")
    m = NOW_OPENER.match(lines[0])
    if not m:
        raise Refused("the Now block must open `As of YYYY-MM-DD, from the thread:`")
    try:
        datetime.date.fromisoformat(m.group(1))
    except ValueError:
        raise Refused("the Now block's %s is no date" % m.group(1))
    for ln in lines[1:]:
        if is_opener(ln):
            raise Refused("the Now block holds a second `As of YYYY-MM-DD, from the thread:` line")
        if HEADING_LINE.match(ln) or FENCE_LINE.match(ln):
            raise Refused("the Now block holds a heading or fence line")
        if is_closing(ln):
            raise Refused("the Now block holds a closing line (%s)" % ", ".join(CLOSING_MARKERS))
    return lines


def fenced_lines(lines, start):
    """For each line: whether it is a fence line or inside a ``` or ~~~ fence, from `start` on (a close fence repeats its
    opener's character, at least as many times, and nothing after it)."""
    out, opener = [False] * len(lines), None
    for i in range(start, len(lines)):
        text = lines[i].rstrip("\r\n")
        m = FENCE_OPEN.match(text)
        if opener is None:
            if m:
                opener, out[i] = m.group(1), True
            continue
        out[i] = True
        if m and m.group(1)[0] == opener[0] and len(m.group(1)) >= len(opener) and not text[m.end():].strip():
            opener = None
    return out


def now_section(note):
    """(h, e, fenced) for the note's one `## Now` section (its heading's index, its end's), None when it has none, or
    Refused when it has two. Only the lines after the frontmatter are read."""
    lines = note.lines
    start = note.span[1] + 1 if note.span else 0
    fenced = fenced_lines(lines, start)
    heads = [i for i in range(start, len(lines)) if not fenced[i] and lines[i].rstrip() == NOW_HEADING]
    if not heads:
        return None
    if len(heads) > 1:
        raise Refused("two ## Now sections")
    h = heads[0]
    e = next((i for i in range(h + 1, len(lines)) if not fenced[i] and SECTION_END.match(lines[i])), len(lines))
    return h, e, fenced


def locate_now(note, needles):
    """Where a Now block goes: ("absent",), ("skip", reason), ("replace", h, a, b) for the run [a, b), or ("insert", h,
    k) above line k. `needles` None skips the thread guard (the self-check's re-read)."""
    try:
        found = now_section(note)
    except Refused as e:
        return ("skip", "Now not editable (%s)" % e)
    if found is None:
        return ("absent",)
    h, e, fenced = found
    lines = note.lines
    anchors = [i for i in range(h + 1, e) if not fenced[i] and is_opener(lines[i])]
    a = b = None
    if len(anchors) == 1:
        a = anchors[0]
        b = next((i for i in range(a + 1, e) if not lines[i].strip() or is_closing(lines[i])), e)
    # The guard reads only the lines the write keeps: the section without the run it replaces, whose old text may name
    # another thread. With no run to replace (an insert, or a skip below) that is the whole section.
    kept = lines[h:a] + lines[b:e] if a is not None else lines[h:e]
    if needles is not None and not names_thread("".join(kept), needles):
        return ("skip", "not this thread's Now")
    if ODD_BREAKS.search("".join(lines[h:e])):
        return ("skip", "Now not editable (line breaks other than \\n)")
    if len(anchors) > 1:
        return ("skip", "Now not editable (two As of lines)")
    if not anchors:
        body = [i for i in range(h + 1, e) if lines[i].strip()]
        if body and all(is_closing(lines[i]) for i in body):
            return ("insert", h, body[0])
        return ("skip", 'Now has no "As of" line')
    if any(HEADING_LINE.match(ln) or FENCE_LINE.match(ln) for ln in lines[a:b]):
        return ("skip", "Now not editable (heading or fence in its As of run)")
    return ("replace", h, a, b)


def now_edited(note, block, needles):
    """(result, text): ("absent"|"unchanged", None), ("written", the new text), or ("skip", reason)."""
    where = locate_now(note, needles)
    if where[0] == "absent":
        return ("absent", None)
    if where[0] == "skip":
        return where
    if note.lossy:  # a write would save U+FFFD in place of its bad bytes
        return ("skip", "Now not editable (not valid UTF-8)")
    lines = list(note.lines)
    ending = ending_of(lines[where[1]]) or "\n"
    new = [ln + ending for ln in block]
    if where[0] == "replace":
        _, _, a, b = where
        if not ending_of(lines[b - 1]):  # the run ends the file without a newline: so does the block
            new[-1] = block[-1]
        lines[a:b] = new
    else:
        _, h, k = where
        lines[h + 1:k] = [ending] + new + [ending]
    text = "".join(lines)
    check = Note(note.path, text, note.text_dates, note.loader)  # read as the note was
    close = note.span[1] + 1 if note.span else 0
    again = locate_now(check, None)
    if (check.lines[:close] != note.lines[:close] or check.fm != note.fm or again[0] != "replace"
            or [ln.rstrip("\r\n") for ln in check.lines[again[2]:again[3]]] != block):
        return ("skip", "Now not editable (placement did not re-read)")
    return ("unchanged", None) if text == note.text else ("written", text)


def now(vault, task_arg, text, thread_file):
    """Close's Now refresh: the block placed in each target's `## Now` that names the thread file (module docstring).
    Every target is planned before the first save; each save is in place."""
    block = read_now(text)
    path = os.path.expanduser(thread_file)
    if not os.path.isabs(path):
        raise Refused("--thread-file must be an absolute path: %s" % thread_file)
    if not os.path.isfile(path):
        raise Refused("no thread file at %s" % thread_file)
    needles = now_needles(thread_file)
    rel = vault.resolve_task(task_arg)
    task = vault.note(rel)
    if task.fm is None:
        raise Refused("%s: %s" % (rel, task.error))
    plan, rows = [], []
    for link, prel, why in project_targets(vault, task):
        if why:
            rows.append({"kind": "skip", "name": link, "result": why})
            continue
        note = vault.note(prel)
        result, new = now_edited(note, block, needles)
        if result == "skip":
            rows.append({"kind": "skip", "name": link, "result": new})
            continue
        if result == "written":
            plan.append((note, new))
        rows.append({"kind": "project", "name": link, "field": "now", "result": result, "path": prel})
    for note, new in plan:
        note.save(new)
    return rows


def cell(value):
    return (value or "").replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n").replace("\r", "\\r")


def emit(rows, as_json):
    if as_json:
        sys.stdout.write(json.dumps(rows, ensure_ascii=False, indent=2) + "\n")
        return
    for r in rows:
        if r["kind"] == "slot":
            cols = [r["kind"], r["name"], r["result"], r["task"], r["next_action"]]
        elif r["kind"] == "capture":
            cols = [r["kind"], r["name"], r["result"], r["match"]]
        elif r["kind"] in ("skip", "mend"):
            cols = [r["kind"], r["name"], r["result"]]
        else:
            cols = [r["kind"], r["name"], r["field"], r["result"]] + ([r["path"]] if "path" in r else [])
        sys.stdout.write("\t".join(cell(c) for c in cols) + "\n")


def main(argv):
    p = Parser(prog="next-action", description="The next-action slot's writer and reader (estate ADR 0008).")
    p.add_argument("--vault", default=VAULT_DEFAULT)
    p.add_argument("--json", action="store_true")
    sub = p.add_subparsers(dest="verb", parser_class=Parser)
    s = sub.add_parser("set-down")
    s.add_argument("task")
    s.add_argument("--action", required=True)
    f = sub.add_parser("fill")
    f.add_argument("task")
    f.add_argument("--action")
    r = sub.add_parser("read")
    r.add_argument("project", nargs="+")
    m = sub.add_parser("mend")
    m.add_argument("task")
    c = sub.add_parser("captures")
    c.add_argument("--slug")
    c.add_argument("--thread-file")
    c.add_argument("--for-close", action="store_true")
    n = sub.add_parser("now")
    n.add_argument("task")
    n.add_argument("--thread-file", required=True)
    n.add_argument("--text", required=True)
    for sp in (s, f, r, m, c, n):  # accept the global flags after the verb too
        sp.add_argument("--vault", default=argparse.SUPPRESS)
        sp.add_argument("--json", action="store_true", default=argparse.SUPPRESS)
    args = p.parse_args(argv)
    if not args.verb:
        fail(2, "a verb is required: set-down | fill | read | mend | captures | now")
    if yaml is None:
        fail(3, "PyYAML is required: python3 -m pip install pyyaml")

    vault = Vault(os.path.expanduser(args.vault), text_dates=True, lossy=True)
    try:
        if args.verb == "set-down":
            rows = write(vault, args.task, args.action, overwrite=True)
        elif args.verb == "fill":
            rows = write(vault, args.task, args.action, overwrite=False)
        elif args.verb == "read":
            rows = read_slots(vault, args.project)
        elif args.verb == "mend":
            rows = mend(vault, args.task)
        elif args.verb == "now":
            rows = now(vault, args.task, args.text, args.thread_file)
        else:
            rows = captures(vault, args.slug, args.thread_file, args.for_close)
    except Refused as e:
        fail(2, str(e))
    emit(rows, args.json)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
