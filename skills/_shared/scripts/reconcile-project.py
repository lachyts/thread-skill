#!/usr/bin/env python3
"""reconcile-project.py — find (and, with --apply, close) project-level Drift: finished work still open.

ADR 0026 § Decision 1: one shared step. A dry run (the default) writes nothing; --apply writes the
unambiguous list, and callers pass it only once the human has authorised the fix. Stdlib only,
python >= 3.9. Called as:

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/reconcile-project.py --project <slug>
        [--vault ~/repos/obsidian] [--phases N[,M...]] [--kinds phase,task,rollout]
        [--apply [--only <dry-run.json> | -]] [--json] [--today YYYY-MM-DD] [--gh-bin gh | --no-gh]

It prints two lists, UNAMBIGUOUS (U) and AMBIGUOUS (A), each item with a reason. A dry run (the default)
writes nothing. --apply writes the U list only; A items are never touched. It never commits the vault.

Paths. P = <vault>/Work/Phases (root only, never Phases/Archive). T = <vault>/Work/Tasks (root).
A = T/Archive/** (recursive, excluding R). R = T/Archive/Rollouts.

Classification is by `tags` only. A PHASE note has `phase` in its tags. A TASK note has `task` in its
tags and neither `rollout` nor `phase` in its tags; frontmatter keys named `phase:` or `rollout:` are
ignored for classification (every real task note carries a `phase: N` key). A ROLLOUT note has `rollout`
in its tags.

Terms. The vault grammar (skills/_shared/vault-grammar.md) defines the phase number N (whole or fractional:
`p3`, `p3.5`), the filename prefixes and the status sets; PHASE_N, LANDED, ACTIVE, phase_key and phase_sort
below are its pinned copies. A status is read lower-cased with `-` as `_`, so `in-progress` (TaskNotes'
spelling) and `in_progress` are either spelling of one ACTIVE status. LANDED = {done, merged, dropped}. A
HOLD status is any status other than landed, open, in_progress or review (parked, blocked, ...): a
deliberate hold, not drift. A task's rollout is LIVE when its `rollout:` wikilink resolves to a file in T
root, and RETIRED when it resolves into R, into A, or to no note. A task with no `rollout:` link has no
rollout: neither live nor retired.

Scoping. Task candidates are always `<slug>-p<N>-*` (so `--project chorus` never picks up a
`chorus-cmux-*` task). --phases N,M (each whole or fractional, `3,3.5`; the whole part compares
numerically, so `03` is `3`) restricts phase candidates to those N and task candidates to filenames
starting `<slug>-pN-` (vault grammar § Phase and task filenames: `-p3-` never reaches `-p3.5-`); rollout
detection ignores it. --kinds (default all three) selects which kinds are listed and written; a kind
outside --kinds is never written, even as a dependency.

Unknown slug. A --project that no note under P, T or their archives carries is a usage error (exit 2, one
stderr line naming it, nothing written), never an empty dry run: an empty result reads as "nothing to
close". A note carries the slug when its filename starts `<slug>-p<N>-` or `<slug>-rollout`, or starts
`<slug>-` and is no other slug's phase, task or dated rollout (`narcissus-avp-p1-1-x` is no note of
`narcissus`). When a project note under Work/Projects has that name (compared as a slug, so `AVP show` and
`avp-show` both find it), the line adds the slugs the notes linking it in `projects:` use, most used first.

1. FINISHED PHASE. Candidate: a phase note in P named `<slug>-p<N>-*.md` at `status: open`. Its tasks
   are the task notes in T and A whose filename starts with the literal `<slug>-p<N>-` (so `-p1-` never
   reaches `-p10-`); a slug present in both T and A counts twice.
   - Zero tasks: in neither list (planned-but-unsplit phases are not drift).
   - Every task landed: U, action `status: done` + `completed: <today>` (directly after `status:`),
     `depends_on: []`. The vault's daily sweep moves it to Phases/Archive.
   - Every non-landed task is a U finished task (rule 2): U with `depends_on: [those slugs]` when `task`
     is in --kinds; otherwise A, `needs task <slug> closed first`, and no task is written. A dependency whose
     action is `landed, carried (status: review)` (rule 2) keeps the phase out of both lists, one `skipped`
     line `phase <slug> left open: [[<task>]] lands carried (ADR 0078 d1)`: its fix is not done until Proven.
     One that lands owed (`status: done`) closes it as before; prove's carry-back reopens it once that note goes
     back to review and its judge leaves it there (reconcile-rollout.py's _carry_back_close).
   - A QUIET task keeps the phase out of both lists, whatever its other tasks are: a hold, a task at
     `review` under a live rollout (status/repair own that step: the queue integrates it and `resume` lands it
     once its PR merges) or with no `rollout:` at all (a human review step, nothing to repair), a carried fix
     (`review` with a valued `merged:`, reconcile-rollout.py's _carried_fix, ADR 0078 d1: landed, awaiting proof)
     whatever its rollout's liveness, or a genuinely open task with no evidence. Resolving the other tasks could
     never close such a phase: once `prove` proves its last fix, the vault's daily sweep closes it.
   - Otherwise any non-landed task that is A, skipped, unparseable, archived-but-open (in A or tagged
     `archived`, not landed: a carried fix moved into Archive/ by hand reads `archived but review` here, before the
     carried-fix test), or at `review` under a retired rollout (one resolving into R, into A or to no note, and no
     carried fix: `run /thread:repair`) makes the phase A, naming it.
2. FINISHED TASK. Candidate: a task note in T root named `<slug>-p<N>-*` at `open` or `in_progress`
   (either spelling: `in-progress` too).
   Evidence precedence:
   - `pr:` a `https://github.com/.../pull/N` URL (quoted or bare): decided by (a) alone.
   - `pr:` present but not a URL (e.g. `pr: 7`): A, `pr: is not a URL; cannot verify`.
   - `pr:` absent or empty: decided by (b) alone.
   (a) PR. `gh pr view <url> --json state,mergedAt`, one call per distinct URL, cached, 20 s timeout.
       MERGED is evidence; its mergedAt is kept for the landing write (Apply). OPEN or CLOSED is A (`pr: <url> is <STATE> but the completion log records
       it`) when (b) would have fired, else not drift. gh missing, disabled or erroring: skipped, never U.
   (b) Completion log. The task's `rollout:` resolves into R, and a line of that note's
       `## Completion log` section (up to the next `## ` heading) NAMES the task: a wikilink
       `[[<stem>` followed by `]]`, `|`, `\\|` (an escaped alias inside a table) or `#`; or its short
       id `p<N>-<M>`, bounded so `p8-1` never matches `p8-10` or `demo-p8-1` (nor `p3.5-2` `p3.5-20`). A
       naming line is evidence only if all three hold, else the task is A:
       (1) it is a table row (`^\\s*\\|`) or a list bullet (`^\\s*([-*+]|\\d+\\.)\\s`), else
           `log names it only in prose`;
       (2) a PR ref (`/pull/N` or `#N`) lies in the mention's own SEGMENT, from the end of the mention to
           the next `[[`, `;`, ` · ` or end of line, else `log names it without a PR ref`;
       (3) the line has no negative marker (case-insensitive, word-bounded): deferred, follow-up, filed,
           not landed, partial(ly), held out, dropped, pointer, re-scoped, rewritten, superseded,
           reverted, not merged, unmerged, abandoned, cancel(l)ed, not dispatched, skipped, withdrawn.
           Link targets and URLs are not scanned (a task named `...-partial-log` is no disposition);
           the reason quotes the markers.
       Any failing naming line makes the task A. A rollout in R at `status: done` whose log never names
       the task is A (`its rollout is archived done, but the log does not record it`). Evidence (b) on a fix (a
       task with a `clears:` item) is A too: `a fix (clears:) with no pr: URL: Live cannot be read; set pr: and run
       reconcile-rollout.py prove --tasks <t> --land` (ADR 0078 d1).
   A task with evidence is still A when (i) its body (fenced code stripped; link targets and URLs not
   scanned) reads as a partial landing (case-insensitive, deliberately broad: `open here`, `still open`,
   `not yet <word>`, `partially merged/...`, `remain(s|ing)`, `outstanding`, `still to do/build/...`,
   `TODO`, `only item/part/step <n>`, a bold `**Open...**` label or a line-leading `Open:`; the reason
   quotes the match) or has an unchecked `- [ ]`; (ii) it has
   `owner:` and its rollout is live; (iii) the note does not parse. The U write is the landing write
   /thread:execute's mark-done makes (Apply), and its action names that write, read at detect time through
   reconcile-rollout.py's _land_outcome (local: the live file, read once, and the walk only on a carried verdict):
   `status: done`, `landed, carried (status: review)` or `landed, carry-back owed (status: done)`.
3. MISFILED SUPERSEDED ROLLOUT. Candidate: a rollout note in T root or A (not R) named
   `<slug>-rollout*` with a non-empty `superseded_by:`. U, action `move to Archive/Rollouts/<name>`;
   A when that destination already exists.

Apply. Order: tasks, then phases, then rollout moves. Writes go through reconcile-rollout.py (the engine
module, loaded once before any vault read, load_engine; if it cannot be loaded the script exits 2): its `Note`
(line-surgical frontmatter edits), its landing verdict and writers, and its `_move_no_clobber`, the move's one
copy. A task's write is _land_outcome's (ADR 0078 d1; the live file read once, the walk only on a carried verdict),
one of three: done (a serial chain's task included): `status: done`, today's single write; carried
(_carry_write: `status: review`, `merged:` from gh's mergedAt else now; written line `task <slug>: landed, carried
(status: review)`); owed (_owed_write: `status: done` for an engine that reads a carried fix as awaiting
Integration; written line `task <slug>: landed, carry-back owed (status: done; <why>)`). Neither is an errors
entry; only a save's OSError is. Apply reads the verdict again at write time (the walk fresh), so a note changed
since detect lands as it reads then. A phase is written only if every slug in its depends_on landed done or owed in
this run and every one of its task files re-reads from disk as landed; a dependency that landed carried since
detect leaves it open, rule 1's one `skipped` line, never an error; otherwise it is skipped with `phase <slug>
skipped: dependency <task> <reason>`. A rollout move never overwrites:
R is created if missing, then `os.link` (which fails atomically when the destination exists; that clash is
reported and the item reclassified A) and `unlink(src)`; where hard links are unsupported, an exclusive-create
copy. If `unlink(src)` fails the destination is removed again (rollback); a failed rollback names both copies (`two
copies left: <src>, <dst>`). Per-item failures go to `errors` and never stop independent items.

Bound apply. --apply recomputes U at write time, so on a vault a live rollout is writing, a plain --apply
can close more than a human reviewed. A caller that dry-runs, asks and then applies passes the reviewed
dry run's --json to `--apply --only <file>` (`-` reads stdin). It writes only the intersection of the
recomputed U and the reviewed `unambiguous` list, matched on (kind, slug) alone (never action or reason:
a phase's action carries today's date). A recomputed U item the review did not list is NEW SINCE REVIEW:
listed, never written (the next dry run lists it again). A reviewed item that is no longer U is REVIEWED,
NOT APPLIED, with one of two reasons. `now ambiguous: <its ambiguous reason>` when it is on the recomputed
AMBIGUOUS list, which needs a human; `no longer drift (closed, moved or out of scope since review)`
otherwise, which is benign: the ceremony, a mark-done or an earlier bound apply closed or moved it, or
--kinds/--phases no longer reach it. A reviewed phase whose depends_on names a task outside the bound set
is withheld before apply (`depends on <task>, not in the reviewed list`). None of these exits 1. The
reviewed file must be a dry run of the same project and vault: a JSON object with `project` equal to
--project, a `vault` that resolves to --vault, `applied: false` and an `unambiguous` list of objects each
with a kind in KINDS and a non-empty string slug; anything else is a usage error (exit 2) before any
write. A plain --apply is unchanged; execute's phase-close ceremony uses it, with no review in between.

gh. --no-gh (gh `disabled`), or a --gh-bin that does not resolve (gh `missing`), skips every (a) lookup;
`skipped` then carries `PR evidence (gh unavailable) for <slugs>`. A per-URL gh error is skipped too.

Output. Text: a header (`dry run: nothing written; pass --apply` or `applied`), then `Unambiguous (n)`,
`Ambiguous (n)`, `Skipped (n)` and, on apply, `Written (n)` and `Errors (n)`. --json: {project, vault,
today, kinds, phases, applied, gh: ok|missing|disabled, unambiguous: [{kind, slug, path, action, reason,
depends_on}], ambiguous: [{kind, slug, path, reason}], skipped: [str], written: [str], errors: [str]}; paths
are vault-relative. `phases` is null without --phases, else the canonical phases in numeric order, a whole
number as an int and a fractional one as its string (`--phases 3.50,03,3.5` gives `[3, "3.5", "3.50"]`), so
no two distinct phases print alike. With --only (and only then): the header reads `applied (bound to the
reviewed list: <file>)`, `New since review (n)` and `Reviewed, not applied (n)` come before `Written (n)`,
and the JSON adds new_since_review: [{kind, slug, path, action, reason, depends_on}] and
reviewed_not_applied: [{kind, slug, reason}]. `unambiguous` stays the full recomputed list; `written` holds
only bound writes.

Exit codes. 0: it ran (drift or none). 1: an --apply write or move failed, or a dependent phase was
skipped. 2: usage error (missing --project, a --project no note carries, bad --kinds/--phases/--today, no
Work/ under --vault; --only without --apply, or an --only file that is unreadable, not JSON or not a dry
run of this project and vault) or reconcile-rollout.py missing or unloadable.
"""
import argparse
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
from collections import Counter
from datetime import date, datetime
from pathlib import Path

KINDS = ("phase", "task", "rollout")
# The vault grammar's pinned copies (skills/_shared/vault-grammar.md; tests/contracts/vault-grammar.test.mjs).
PHASE_N = r"\d+(?:\.\d+)?"  # a phase number: whole or fractional with a literal dot (`3`, `3.5`)
LANDED = {"done", "merged", "dropped"}
ACTIVE = {"open", "in_progress"}  # statuses are read with `-` as `_` (Rec.status)
NOTE_SRC = Path(__file__).resolve().parent.parent.parent / "execute/scripts/reconcile-rollout.py"
# A U task's action: the landing write apply makes, by _land_outcome's verdict (ADR 0078 d1), named at detect time.
LAND_ACTIONS = {"done": "status: done", "carried": "landed, carried (status: review)",
                "owed": "landed, carry-back owed (status: done)"}

PR_URL_RE = re.compile(r"^https://github\.com/[^/\s]+/[^/\s]+/pull/\d+/?$")
PR_REF_RE = re.compile(r"/pull/\d+|(?<![\w&])#\d+")
LINE_SHAPE_RE = re.compile(r"^\s*(\||([-*+]|\d+\.)\s)")
SEGMENT_END_RE = re.compile(r"\[\[|;| · ")
NEGATIVE_RE = re.compile(r"\b(deferred|follow-?up|filed|not landed|partial(ly)?|held out|dropped|pointer"
                         r"|re-?scoped|rewritten|superseded|reverted|not merged|unmerged|abandoned|cancell?ed"
                         r"|not dispatched|skipped|withdrawn)\b", re.I)
# A note that reads as a partial landing. Deliberately broad: a false hit only makes a task ambiguous
# (a human looks), a miss lets --apply close unfinished work.
PARTIAL_RE = re.compile(r"\bopen here\b|\bstill open\b|\bnot yet \w+|\bpartial(ly)? (landed|merged|built|done|shipped)"
                        r"|\bremain(s|ing)?\b|\boutstanding\b|\bstill to (do|build|land|come|ship)\b|\bTODO\b"
                        r"|\bonly (items?|parts?|steps?) \d|\*\*open\b[^*\n]*\*\*|^[ \t]*([-*+][ \t]+)?open:",
                        re.I | re.M)
UNCHECKED_RE = re.compile(r"^\s*[-*+]\s+\[ \]", re.M)
FENCE_RE = re.compile(r"^(```|~~~)[^\n]*\n.*?^\1[^\n]*$", re.M | re.S)
WIKILINK_RE = re.compile(r"\[\[([^\]|#\\]+)")
# The slug a phase, task or dated rollout filename carries.
OWNER_RE = re.compile(rf"^(.+?)-(?:p{PHASE_N}-|rollout-\d{{4}}-)")
# What the negative-marker scan ignores: link targets and URLs are names, not prose (a task named
# `…-partial-log` or a `/follow-up` path is no disposition). Aliases stay: they are display text.
MARKER_BLIND_RE = re.compile(r"\[\[[^\]|#\\]*|https?://\S+")


# phase_key and phase_sort are pinned too: the contract test checks them, and reconcile-rollout.py's
# _phase_key/_phase_sort, against the doc's own examples (`03` is `3`, `3.5` and `3.50` distinct, the order).
def phase_key(n: str) -> str:
    """A phase number's canonical form: the whole part numeric (`03` is `3`), the fractional part literal."""
    whole, dot, frac = n.partition(".")
    return str(int(whole)) + dot + frac


def phase_sort(n: str):
    """Numeric order (`2` before `10`, `3.5` before `5`); `3.5` and `3.50` stay distinct and ordered."""
    return float(n), n


def die(msg: str, code: int = 2):
    print(f"reconcile-project: {msg}", file=sys.stderr)
    sys.exit(code)


def load_engine():
    """reconcile-rollout.py as a module (side-effect-free on import): its Note, the one sanctioned frontmatter writer;
    its landing verdict and writers (ADR 0078 d1); and _move_no_clobber, the move's one copy."""
    sys.dont_write_bytecode = True
    try:
        spec = importlib.util.spec_from_file_location("reconcile_rollout", NOTE_SRC)
        if spec is None or spec.loader is None:
            raise ImportError("no loader for this path")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        mod.Note  # noqa: B018 — the one name every caller needs, read now so a stale copy fails here
        return mod
    except Exception as e:  # noqa: BLE001 — any failure to load is the same exit-2 condition
        die(f"cannot load Note from {NOTE_SRC} (skills/execute/scripts/reconcile-rollout.py): {e}")


# ---- read-only frontmatter ----------------------------------------------------------------------------

def _unq(s: str) -> str:
    s = s.strip()
    if len(s) >= 2 and s[0] == s[-1] and s[0] in "\"'":
        return s[1:-1]
    return s


def read_frontmatter(text: str):
    """(fields, body): scalars, block lists and inline `[a, b]` lists. ValueError when there is none."""
    m = re.match(r"^---\n(.*?\n)---\n(.*)$", text, re.S)
    if not m:
        raise ValueError("no YAML frontmatter block found")
    fields, key = {}, None
    for line in m.group(1).split("\n"):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        kv = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if kv:
            key, val = kv.group(1), kv.group(2).strip()
            if val.startswith("[") and val.endswith("]") and not val.startswith("[["):
                fields[key] = [_unq(x) for x in val[1:-1].split(",") if x.strip()]
            else:
                fields[key] = _unq(val)
            continue
        item = re.match(r"^\s*-\s+(.*)$", line)
        if item and key is not None:
            cur = fields.get(key)
            fields[key] = (cur if isinstance(cur, list) else []) + [_unq(item.group(1))]
    return fields, m.group(2)


class Rec:
    """One vault note, read-only."""

    def __init__(self, path: Path, where: str):
        self.path, self.where, self.stem = path, where, path.stem
        self.fm, self.body, self.err = None, "", None
        try:
            self.fm, self.body = read_frontmatter(path.read_text())
        except (OSError, UnicodeDecodeError, ValueError) as e:
            self.err = str(e)

    def scalar(self, key: str) -> str:
        v = (self.fm or {}).get(key)
        if isinstance(v, list):
            v = v[0] if v else ""
        return (v or "").strip()

    @property
    def tags(self) -> set:
        v = (self.fm or {}).get("tags") or []
        return {t.strip().lstrip("#").lower() for t in ([v] if isinstance(v, str) else v) if t.strip()}

    @property
    def status(self) -> str:
        return self.scalar("status").lower().replace("-", "_")  # vault grammar § Statuses

    def is_task(self) -> bool:
        return self.fm is not None and "task" in self.tags and not ({"rollout", "phase"} & self.tags)


# ---- the Completion-log reader ------------------------------------------------------------------------

def short_id(stem: str, slug: str):
    m = re.match(rf"^{re.escape(slug)}-(p{PHASE_N}-\d+)(?=-|$)", stem)
    return m.group(1) if m else None


def find_mentions(stem: str, slug: str, line: str):
    """End offsets of every mention of the task `stem` on `line` (wikilink or bounded short id)."""
    ends = [m.end() for m in re.finditer(rf"\[\[{re.escape(stem)}(?=\]\]|\\?\||#)", line)]
    sid = short_id(stem, slug)
    if sid:
        ends += [m.end() for m in re.finditer(rf"(?<![\w-]){re.escape(sid)}(?![\w-])", line)]
    return sorted(ends)


def pr_ref_in_segment(line: str, end: int) -> bool:
    stop = SEGMENT_END_RE.search(line, end)
    return bool(PR_REF_RE.search(line[end:stop.start() if stop else len(line)]))


def completion_log_lines(body: str):
    out, inside = [], False
    for line in body.split("\n"):
        if re.match(r"^##\s+Completion log\b", line):
            inside = True
            continue
        if inside and line.startswith("## "):
            break
        if inside:
            out.append(line)
    return out


def excerpt(line: str, width: int = 120) -> str:
    s = line.strip()
    return s if len(s) <= width else s[: width - 1] + "…"


# ---- an unknown slug -----------------------------------------------------------------------------------

def carries(slug: str, stem: str) -> bool:
    """Whether a note's filename carries the slug (docstring, Unknown slug)."""
    return bool(re.match(rf"^{re.escape(slug)}-(?:p{PHASE_N}-|rollout)", stem)
                or (stem.startswith(f"{slug}-") and not OWNER_RE.match(stem)))


def refuse_unknown_slug(vault: Path, slug: str):
    """Exit 2 when no note under Work/Phases, Work/Tasks or their archives carries the slug, naming the slugs the
    notes of a project note of that name use."""
    work = vault / "Work"
    paths = [p for d in ("Phases", "Tasks") for p in (work / d).rglob("*.md")]
    if any(carries(slug, p.stem) for p in paths):
        return
    as_slug = lambda s: re.sub(r"[\W_]+", "-", s.casefold()).strip("-")  # noqa: E731
    name = next((p.stem for p in sorted((work / "Projects").rglob("*.md"))
                 if as_slug(p.stem) == as_slug(slug) and "project" in Rec(p, "").tags), None)
    hint = ""
    if name is not None:
        used = Counter()
        for p in paths:
            m = OWNER_RE.match(p.stem)
            links = (Rec(p, "").fm or {}).get("projects") if m else None
            links = WIKILINK_RE.findall(" ".join(links) if isinstance(links, list) else links or "")
            if name.casefold() in (x.strip().rsplit("/", 1)[-1].casefold() for x in links):
                used[m.group(1)] += 1
        ranked = sorted(used.items(), key=lambda kv: (-kv[1], kv[0]))[:3]
        hint = f'; the notes of project "{name}" use' + (
            ": " + ", ".join(f"{s} ({n})" for s, n in ranked) if ranked else " no slug, so it has nothing to reconcile")
    die(f"--project {slug!r} matches no phase, task or rollout note under Work/Phases, Work/Tasks or their "
        f"archives{hint}")


# ---- detection ----------------------------------------------------------------------------------------

class Detector:
    def __init__(self, vault: Path, slug: str, kinds, phases, today: str, gh_mode: str, gh_path, engine=None):
        self.vault, self.slug, self.kinds, self.phases, self.today = vault, slug, kinds, phases, today
        self.gh_mode, self.gh_path, self.gh_cache = gh_mode, gh_path, {}
        self.engine = engine          # reconcile-rollout.py's module: the carried-fix, clears: and landing readers
        self.merged_at = {}           # PR URL -> gh's mergedAt, for the landing write
        self.land_memo = {}           # task path -> (outcome, why): its landing verdict, read once (land_outcome)
        self._live, self._live_done, self._walk = None, False, None
        work = vault / "Work"
        self.P, self.T = work / "Phases", work / "Tasks"
        self.A, self.R = self.T / "Archive", self.T / "Archive" / "Rollouts"
        md = lambda d: sorted(d.glob("*.md")) if d.is_dir() else []  # noqa: E731
        self.t_recs = [Rec(p, "T") for p in md(self.T)]
        self.a_recs = [Rec(p, "A") for p in (sorted(self.A.rglob("*.md")) if self.A.is_dir() else [])
                       if self.R not in p.parents]
        self.p_recs = [Rec(p, "P") for p in md(self.P)]
        self.a_stems = {r.stem for r in self.a_recs}
        self.task_memo = {}
        self.gh_unavailable = []
        self.U, self.Amb, self.skipped = [], [], []

    def rel(self, p: Path) -> str:
        try:
            return str(p.relative_to(self.vault))
        except ValueError:
            return str(p)

    def resolve_rollout(self, rec: Rec):
        """('live'|'R'|'A'|'none', path-or-None, stem) for a task's `rollout:` wikilink. 'live' is CONTEXT.md's
        **Live rollout**: a rollout note directly in `Work/Tasks/` (R is Archive/Rollouts, A the rest of Archive)."""
        m = WIKILINK_RE.search(rec.scalar("rollout"))
        stem = m.group(1).strip() if m else ""
        if not stem:
            return "none", None, ""
        if (self.T / f"{stem}.md").is_file():
            return "live", self.T / f"{stem}.md", stem
        if (self.R / f"{stem}.md").is_file():
            return "R", self.R / f"{stem}.md", stem
        if stem in self.a_stems:
            return "A", None, stem
        return "none", None, stem

    def gh_state(self, url: str):
        """('state', STATE) or ('error', message). Only called when gh_mode == 'ok'."""
        if url not in self.gh_cache:
            try:
                p = subprocess.run([self.gh_path, "pr", "view", url, "--json", "state,mergedAt"],
                                   capture_output=True, text=True, timeout=20)
                if p.returncode != 0:
                    msg = (p.stderr.strip().splitlines() or [f"exit {p.returncode}"])[-1]
                    res = ("error", msg)
                else:
                    got = json.loads(p.stdout)
                    res = ("state", str(got["state"]).upper())
                    self.merged_at[url] = got.get("mergedAt") if isinstance(got.get("mergedAt"), str) else None
            except subprocess.TimeoutExpired:
                res = ("error", "timed out after 20 s")
            except (OSError, ValueError, KeyError, TypeError) as e:
                res = ("error", f"unreadable gh result: {e}")
            self.gh_cache[url] = res
        return self.gh_cache[url]

    def log_evidence(self, rec: Rec, rollout):
        """(b): ('evidence', text) | ('A', reason) | (None, None)."""
        kind, path, name = rollout
        if kind != "R":
            return None, None
        rnote = Rec(path, "R")
        if rnote.fm is None:
            return "A", f"its rollout [[{name}]] does not parse: {rnote.err}"
        naming = [(line, ends) for line in completion_log_lines(rnote.body)
                  for ends in [find_mentions(rec.stem, self.slug, line)] if ends]
        if not naming:
            if rnote.status == "done":
                return "A", f"its rollout [[{name}]] is archived done, but the log does not record it"
            return None, None
        for line, ends in naming:
            if not LINE_SHAPE_RE.match(line):
                return "A", f"log names it only in prose: {excerpt(line)}"
            if not any(pr_ref_in_segment(line, e) for e in ends):
                return "A", f"log names it without a PR ref: {excerpt(line)}"
            markers = []
            for mk in NEGATIVE_RE.finditer(MARKER_BLIND_RE.sub(" ", line)):
                if mk.group(0).lower() not in (x.lower() for x in markers):
                    markers.append(mk.group(0))
            if markers:
                return "A", f"log line carries {', '.join(markers)}: {excerpt(line)}"
        return "evidence", f"the completion log of [[{name}]] records it: {excerpt(naming[0][0])}"

    def eval_task(self, rec: Rec):
        """('U'|'A'|'skip'|None, reason) for a T-root task candidate; memoised by path."""
        if rec.path in self.task_memo:
            return self.task_memo[rec.path]
        res = self._eval_task(rec)
        self.task_memo[rec.path] = res
        return res

    def _engine_note(self, rec: Rec):
        """The engine's Note for a parsed Rec, or None (no engine, or it will not read)."""
        if self.engine is None:
            return None
        try:
            return self.engine.Note(rec.path)
        except (OSError, ValueError):
            return None

    def carried_fix(self, rec: Rec) -> bool:
        """reconcile-rollout.py's _carried_fix, the rule's one copy: `review` with a valued `merged:`."""
        n = self._engine_note(rec) if rec.status == "review" else None
        return bool(n is not None and self.engine._carried_fix(n))

    def is_fix(self, rec: Rec) -> bool:
        """A fix: its note has a `clears:` item (reconcile-rollout.py's _clears)."""
        n = self._engine_note(rec) if "clears" in (rec.fm or {}) else None
        return bool(n is not None and self.engine._clears(n))

    def live(self):
        """The Primary refresh's live file, read once per run (reconcile-rollout.py's _live_read): None when unreadable,
        which watches every repo (fail closed), with one WARN."""
        if not self._live_done:
            self._live_done = True
            self._live, why = self.engine._live_read(self.engine._live_file(None))
            if why:
                print(f"WARN: reconcile-project: {why}: every repo reads watched (fail closed)", file=sys.stderr)
        return self._live

    def walk(self):
        """The engine's walk of T (Archive included), taken once, and only on a carried verdict (_land_outcome)."""
        if self._walk is None:
            self._walk = self.engine._walk_of(self.T)
        return self._walk

    def land_outcome(self, rec: Rec):
        """(outcome, why): rule 2's landing verdict for a U task at detect time, reconcile-rollout.py's _land_outcome:
        local (the live file, read once, and the walk only on a carried verdict), so the dry run names the write apply
        makes (LAND_ACTIONS). ("done", None) with no engine or a note it will not read."""
        if rec.path not in self.land_memo:
            n = self._engine_note(rec)
            if n is None:
                self.land_memo[rec.path] = ("done", None)
            else:
                outcome, _live_at_merge, why = self.engine._land_outcome(n, self.T, self.live(), self.walk)
                self.land_memo[rec.path] = (outcome, why)
        return self.land_memo[rec.path]

    def _eval_task(self, rec: Rec):
        if rec.fm is None:
            return "A", f"the note does not parse: {rec.err}"
        rollout = self.resolve_rollout(rec)
        pr = rec.scalar("pr")
        if pr:
            if not PR_URL_RE.match(pr):
                return "A", f"pr: {pr} is not a URL; cannot verify"
            if self.gh_mode != "ok":
                self.gh_unavailable.append(rec.stem)
                return "skip", "PR evidence (gh unavailable)"
            kind, val = self.gh_state(pr)
            if kind == "error":
                return "skip", f"PR evidence skipped: gh pr view {pr}: {val}"
            if val in ("OPEN", "CLOSED"):
                if self.log_evidence(rec, rollout)[0] == "evidence":
                    return "A", f"pr: {pr} is {val} but the completion log records it"
                return None, None
            if val != "MERGED":
                return "skip", f"PR evidence skipped: gh reports {val} for {pr}"
            evidence = f"pr: {pr} is MERGED"
        else:
            kind, text = self.log_evidence(rec, rollout)
            if kind != "evidence":
                return kind, text
            if self.is_fix(rec):
                return "A", (f"a fix (clears:) with no pr: URL: Live cannot be read; set pr: and run "
                             f"reconcile-rollout.py prove --tasks {rec.stem} --land")
            evidence = text
        body = FENCE_RE.sub("", rec.body)
        m = PARTIAL_RE.search(MARKER_BLIND_RE.sub(" ", body))
        if m:
            return "A", f"{evidence}, but the note reads as a partial landing: \"{m.group(0)}\""
        if UNCHECKED_RE.search(body):
            return "A", f"{evidence}, but the note has an unchecked - [ ] item"
        owner = rec.scalar("owner")
        if owner and rollout[0] == "live":
            return "A", f"{evidence}, but owner: {owner} and its rollout [[{rollout[2]}]] is live"
        return "U", evidence

    def in_phase_scope(self, stem: str) -> bool:
        """A task candidate is `<slug>-p<N>-*` (so `chorus` never reaches `chorus-cmux-*`), N in --phases."""
        m = re.match(rf"^{re.escape(self.slug)}-p({PHASE_N})-", stem)
        return bool(m) and (self.phases is None or phase_key(m.group(1)) in self.phases)

    # -- the three detectors --

    def detect_tasks(self):
        for rec in self.t_recs:
            if not self.in_phase_scope(rec.stem):
                continue
            if rec.fm is not None and not (rec.is_task() and rec.status in ACTIVE):
                continue
            verdict, reason = self.eval_task(rec)
            action = LAND_ACTIONS[self.land_outcome(rec)[0]] if verdict == "U" else LAND_ACTIONS["done"]
            self.record("task", rec, verdict, reason, action)

    def detect_phases(self):
        for rec in self.p_recs:
            m = re.match(rf"^{re.escape(self.slug)}-p({PHASE_N})-", rec.stem)
            if not m or (self.phases is not None and phase_key(m.group(1)) not in self.phases):
                continue
            if rec.fm is None:
                self.Amb.append(self.item("phase", rec, f"the note does not parse: {rec.err}"))
                continue
            if "phase" not in rec.tags or rec.status != "open":
                continue
            prefix = f"{self.slug}-p{m.group(1)}-"
            tasks = [t for t in self.t_recs + self.a_recs
                     if t.stem.startswith(prefix) and (t.fm is None or t.is_task())]
            if not tasks:
                continue
            blockers, depends, quiet = [], [], False
            for t in tasks:
                if t.fm is None:
                    blockers.append(f"task {t.stem} does not parse")
                    continue
                st = t.status
                if st in LANDED:
                    continue
                if t.where == "A" or "archived" in t.tags:
                    blockers.append(f"task {t.stem} is archived but {st or 'has no status'}")
                elif st == "review" and self.carried_fix(t):
                    quiet = True  # landed, carried (ADR 0078 d1): prove proves it; the daily sweep closes the phase
                elif st == "review":
                    rkind, _, rstem = self.resolve_rollout(t)
                    if rkind == "live" or not rstem:
                        quiet = True  # a live rollout's review step, or a human review with no rollout
                    else:
                        blockers.append(f"task {t.stem} at review; run /thread:repair")
                elif st in ACTIVE:
                    verdict, reason = self.eval_task(t)
                    if verdict == "U":
                        depends.append(t)
                    elif verdict == "A":
                        blockers.append(f"task {t.stem} is ambiguous ({reason})")
                    elif verdict == "skip":
                        blockers.append(f"task {t.stem} skipped ({reason})")
                    else:
                        quiet = True
                else:
                    quiet = True  # a hold (parked, blocked, ...): deliberate, not drift
            if quiet:
                continue  # resolving the ambiguous tasks could never close this phase
            names = [d.stem for d in depends]
            if blockers:
                self.Amb.append(self.item("phase", rec, "; ".join(blockers)))
            elif depends and "task" not in self.kinds:
                self.Amb.append(self.item("phase", rec, f"needs task {', '.join(names)} closed first"))
            else:
                held = next((d.stem for d in depends if self.land_outcome(d)[0] == "carried"), None)
                if held:  # its fix lands carried (ADR 0078 d1): the daily sweep closes the phase once it is Proven
                    self.skipped.append(left_open(rec.stem, held))
                    continue
                noun = "task" if len(tasks) == 1 else "tasks"
                reason = f"all {len(tasks)} {noun} landed" + (f" once {', '.join(names)} closes" if depends else "")
                it = self.item("phase", rec, reason, action=f"status: done + completed: {self.today}",
                               depends_on=names)
                it["_tasks"] = [t.path for t in tasks]
                self.U.append(it)

    def detect_rollouts(self):
        for rec in self.t_recs + self.a_recs:
            if rec.fm is None or not rec.stem.startswith(f"{self.slug}-rollout") or "rollout" not in rec.tags:
                continue
            sup = (rec.fm or {}).get("superseded_by")
            sup = ", ".join(x for x in sup if x.strip()) if isinstance(sup, list) else (sup or "").strip()
            if not sup:
                continue
            dst = self.R / rec.path.name
            if dst.exists():
                self.Amb.append(self.item("rollout", rec, f"destination exists: {self.rel(dst)}"))
            else:
                self.U.append(self.item("rollout", rec, f"superseded_by: {sup}, but filed at {self.rel(rec.path)}",
                                        action=f"move to Archive/Rollouts/{rec.path.name}"))

    def item(self, kind, rec, reason, action=None, depends_on=None):
        it = {"kind": kind, "slug": rec.stem, "path": self.rel(rec.path), "reason": reason, "_path": rec.path}
        if action is not None:
            it["action"] = action
            it["depends_on"] = depends_on or []
        return it

    def record(self, kind, rec, verdict, reason, action):
        if verdict == "U":
            self.U.append(self.item(kind, rec, reason, action=action))
        elif verdict == "A":
            self.Amb.append(self.item(kind, rec, reason))
        elif verdict == "skip" and reason != "PR evidence (gh unavailable)":
            self.skipped.append(f"{kind} {rec.stem}: {reason}")

    def run(self):
        if "task" in self.kinds:
            self.detect_tasks()
        if "phase" in self.kinds:
            self.detect_phases()
        if "rollout" in self.kinds:
            self.detect_rollouts()
        for rec in self.t_recs:  # phase projection may have skipped tasks that are not listed as tasks
            v = self.task_memo.get(rec.path)
            if v and v[0] == "skip" and v[1] != "PR evidence (gh unavailable)" and "task" not in self.kinds:
                self.skipped.append(f"task {rec.stem}: {v[1]}")
        if self.gh_unavailable:
            self.skipped.insert(0, f"PR evidence (gh unavailable) for {', '.join(sorted(set(self.gh_unavailable)))}")


# ---- apply --------------------------------------------------------------------------------------------

def left_open(phase: str, task: str) -> str:
    """The one `skipped` line for a phase a carried landing leaves open (detect, and apply's write-time re-check)."""
    return f"phase {phase} left open: [[{task}]] lands carried (ADR 0078 d1)"


def apply(det: Detector, mod, items=None):
    """Write `items` (default: all of det.U) in order tasks, phases, rollout moves. `mod` is reconcile-rollout.py's
    module (load_engine): each task lands through its _land_outcome (done, carried or owed, ADR 0078 d1)."""
    items = det.U if items is None else items
    Note = mod.Note
    written, errors, done_tasks, carried_tasks = [], [], set(), set()
    tasks = [i for i in items if i["kind"] == "task"]
    live = det.live() if tasks else None
    now = datetime.now().astimezone()
    for it in tasks:
        try:
            note = Note(it["_path"])
            outcome, live_at_merge, why = mod._land_outcome(note, det.T, live)
            at = mod._parse_ts(det.merged_at.get(mod._pr(note)) or "")
            merged = mod._stamp(at if at is not None else now)
            if outcome == "done":
                note.set("status", "done")
                said = LAND_ACTIONS["done"]
            elif outcome == "carried":
                mod._carry_write(note, merged, None, live_at_merge, why, now)
                said = LAND_ACTIONS["carried"]
            else:
                mod._owed_write(note, merged, None, why, now)
                said = f"landed, carry-back owed (status: done; {why})"
            note.save()
            (carried_tasks if outcome == "carried" else done_tasks).add(it["slug"])
            written.append(f"task {it['slug']}: {said}")
        except Exception as e:  # noqa: BLE001 — a per-item failure never stops independent items
            errors.append(f"task {it['slug']} not written: {e}")
    for it in [i for i in items if i["kind"] == "phase"]:
        held = next((d for d in it["depends_on"] if d in carried_tasks), None)
        if held:  # it landed carried since detect read it: the phase stays open, as detect would have left it
            det.skipped.append(left_open(it["slug"], held))
            continue
        why = next((f"{d} not written" for d in it["depends_on"] if d not in done_tasks), None)
        if why is None:
            for p in it["_tasks"]:
                r = Rec(p, "")
                if r.fm is None or r.status not in LANDED:
                    why = f"{p.stem} reads {r.status or 'unparseable'} on disk"
                    break
        if why:
            errors.append(f"phase {it['slug']} skipped: dependency {why}")
            continue
        try:
            note = Note(it["_path"])
            note.set("status", "done")
            note.set("completed", det.today, after=("status",))
            note.save()
            written.append(f"phase {it['slug']}: status: done, completed: {det.today}")
        except Exception as e:  # noqa: BLE001
            errors.append(f"phase {it['slug']} not written: {e}")
    for it in [i for i in items if i["kind"] == "rollout"]:
        src = it["_path"]
        dst = det.R / src.name
        try:
            mod._move_no_clobber(src, dst)
            written.append(f"rollout {it['slug']}: moved to {det.rel(dst)}")
        except FileExistsError:
            errors.append(f"rollout {it['slug']} not moved: destination exists: {det.rel(dst)}")
            det.Amb.append({k: v for k, v in it.items() if k not in ("action", "depends_on")}
                           | {"reason": f"destination exists: {det.rel(dst)}"})
        except (OSError, mod.MoveError) as e:
            errors.append(f"rollout {it['slug']} not moved: {e}")
    return written, errors


# ---- bound apply ---------------------------------------------------------------------------------------

def load_reviewed(src: str, project: str, vault: Path) -> set:
    """The (kind, slug) set a reviewed dry run's --json listed as unambiguous. Exits 2 on a bad file."""
    where = "stdin" if src == "-" else src
    try:
        text = sys.stdin.read() if src == "-" else Path(os.path.expanduser(src)).read_text()
    except (OSError, UnicodeDecodeError) as e:
        die(f"--only: cannot read {where}: {e}")
    try:
        d = json.loads(text)
    except ValueError as e:
        die(f"--only: {where} is not JSON: {e}")
    if not isinstance(d, dict):
        die(f"--only: {where} is not a reconcile-project --json object")
    if d.get("project") != project:
        die(f"--only: {where} is a dry run of project {d.get('project')!r}, not {project!r}")
    rv = d.get("vault")
    if not (isinstance(rv, str) and rv.strip()
            and Path(os.path.expanduser(rv)).resolve() == vault.resolve()):
        die(f"--only: {where} is a dry run of vault {rv!r}, not {str(vault)!r}")
    if d.get("applied") is not False:
        die(f"--only: {where} is not a dry run (applied: {d.get('applied')!r}); pass the dry run's --json")
    u = d.get("unambiguous")
    if not isinstance(u, list):
        die(f"--only: {where} has no unambiguous list")
    reviewed = set()
    for i in u:
        if not (isinstance(i, dict) and i.get("kind") in KINDS and isinstance(i.get("slug"), str)
                and i["slug"].strip()):
            die(f"--only: {where}: unambiguous item {i!r} needs a kind in {', '.join(KINDS)} and a slug")
        reviewed.add((i["kind"], i["slug"]))
    return reviewed


NO_LONGER_DRIFT = "no longer drift (closed, moved or out of scope since review)"


def bind(U, Amb, reviewed: set):
    """(bound, new_since_review, reviewed_not_applied): the recomputed U split against the reviewed set.
    A reviewed item gone from U is `now ambiguous: <reason>` when it is in Amb, else NO_LONGER_DRIFT."""
    key = lambda i: (i["kind"], i["slug"])  # noqa: E731
    amb = {key(i): i["reason"] for i in Amb}
    new = [i for i in U if key(i) not in reviewed]
    bound = [i for i in U if key(i) in reviewed]
    bound_tasks = {i["slug"] for i in bound if i["kind"] == "task"}
    kept, not_applied = [], []
    for i in bound:
        miss = next((d for d in i.get("depends_on") or [] if d not in bound_tasks), None)
        if miss:
            not_applied.append({"kind": i["kind"], "slug": i["slug"],
                                "reason": f"depends on {miss}, not in the reviewed list"})
        else:
            kept.append(i)
    current = {key(i) for i in U}
    not_applied += [{"kind": k, "slug": s,
                     "reason": f"now ambiguous: {amb[(k, s)]}" if (k, s) in amb else NO_LONGER_DRIFT}
                    for k, s in reviewed if (k, s) not in current]
    return kept, new, not_applied


# ---- CLI ----------------------------------------------------------------------------------------------

def parse_args(argv):
    ap = argparse.ArgumentParser(prog="reconcile-project.py", description="Find and close project Drift.")
    ap.add_argument("--project", required=True, help="project slug, e.g. chorus")
    ap.add_argument("--vault", default="~/repos/obsidian")
    ap.add_argument("--phases", help="N[,M...], each whole or fractional (3,3.5): restrict phase and task candidates")
    ap.add_argument("--kinds", default=",".join(KINDS), help="phase,task,rollout (default all)")
    ap.add_argument("--apply", action="store_true", help="write the unambiguous list")
    ap.add_argument("--only", metavar="FILE", help="with --apply: write only the items this dry run's --json "
                    "listed as unambiguous (- reads stdin)")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--today", help="YYYY-MM-DD (default: the local date)")
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--gh-bin", default="gh")
    g.add_argument("--no-gh", action="store_true")
    return ap.parse_args(argv)


def main(argv=None) -> int:
    args = parse_args(argv)
    if args.only is not None and not args.apply:
        die("--only binds an apply to a reviewed dry run; it needs --apply")
    mod = load_engine()
    kinds = [k.strip() for k in args.kinds.split(",") if k.strip()]
    if not kinds or any(k not in KINDS for k in kinds):
        die(f"--kinds takes a comma list of {', '.join(KINDS)}, got {args.kinds!r}")
    phases = None
    if args.phases is not None:
        tokens = [x.strip() for x in args.phases.split(",") if x.strip()]
        if not tokens or not all(re.fullmatch(PHASE_N, x) for x in tokens):
            die(f"--phases takes N[,M...] (each whole or fractional, e.g. 3,3.5), got {args.phases!r}")
        phases = sorted({phase_key(x) for x in tokens}, key=phase_sort)
    today = args.today or date.today().isoformat()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", today):
        die(f"--today takes YYYY-MM-DD, got {today!r}")
    try:
        date.fromisoformat(today)
    except ValueError:
        die(f"--today is not a date: {today!r}")
    vault = Path(os.path.expanduser(args.vault))
    if not (vault / "Work").is_dir():
        die(f"no Work/ under --vault {vault}")
    reviewed = None if args.only is None else load_reviewed(args.only, args.project, vault)
    refuse_unknown_slug(vault, args.project)
    if args.no_gh:
        gh_mode, gh_path = "disabled", None
    else:
        gh_path = shutil.which(args.gh_bin)
        gh_mode = "ok" if gh_path else "missing"

    det = Detector(vault, args.project, kinds, phases, today, gh_mode, gh_path, engine=mod)
    det.run()
    items, new, not_applied = det.U, [], []
    if reviewed is not None:
        items, new, not_applied = bind(det.U, det.Amb, reviewed)
    written, errors = apply(det, mod, items) if args.apply else ([], [])
    order = lambda i: (KINDS.index(i["kind"]), i["slug"])  # noqa: E731
    u_keys = ("kind", "slug", "path", "action", "reason", "depends_on")
    public_u = [{k: i[k] for k in u_keys} for i in sorted(det.U, key=order)]
    public_a = [{k: i[k] for k in ("kind", "slug", "path", "reason")} for i in sorted(det.Amb, key=order)]
    public_new = [{k: i[k] for k in u_keys} for i in sorted(new, key=order)]
    public_na = sorted(not_applied, key=order)

    if args.json:
        # A fractional phase stays its canonical string: a float would merge `3.5` with `3.50` and print
        # `3.10` as `3.1`, forms the vault grammar keeps distinct.
        doc = {"project": args.project, "vault": str(vault), "today": today, "kinds": kinds,
               "phases": None if phases is None else [n if "." in n else int(n) for n in phases],
               "applied": bool(args.apply), "gh": gh_mode,
               "unambiguous": public_u, "ambiguous": public_a, "skipped": det.skipped}
        if reviewed is not None:
            doc |= {"new_since_review": public_new, "reviewed_not_applied": public_na}
        print(json.dumps(doc | {"written": written, "errors": errors}, indent=2, ensure_ascii=False))
    else:
        header = "applied" if args.apply else "dry run: nothing written; pass --apply"
        if reviewed is not None:
            header = f"applied (bound to the reviewed list: {'stdin' if args.only == '-' else args.only})"
        out = [f"reconcile-project: {args.project} (vault {vault}, today {today}, gh {gh_mode})",
               header, f"Unambiguous ({len(public_u)})"]
        out += [f"  - {i['kind']} {i['slug']}: {i['action']} ({i['reason']})" for i in public_u]
        out.append(f"Ambiguous ({len(public_a)})")
        out += [f"  - {i['kind']} {i['slug']}: {i['reason']}" for i in public_a]
        out.append(f"Skipped ({len(det.skipped)})")
        out += [f"  - {s}" for s in det.skipped]
        if reviewed is not None:
            out.append(f"New since review ({len(public_new)})")
            out += [f"  - {i['kind']} {i['slug']}: {i['action']} ({i['reason']})" for i in public_new]
            out.append(f"Reviewed, not applied ({len(public_na)})")
            out += [f"  - {i['kind']} {i['slug']}: {i['reason']}" for i in public_na]
        if args.apply:
            out.append(f"Written ({len(written)})")
            out += [f"  - {s}" for s in written]
            out.append(f"Errors ({len(errors)})")
            out += [f"  - {s}" for s in errors]
        print("\n".join(out))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
