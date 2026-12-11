#!/usr/bin/env python3
"""plan-seed.py — the lead's plan seed: a resumed task call keeps the plan it had already passed (p65-2; execute
§ 4.5 *Lost call*, § 3.7 *Signed-gate resume*).

Why. The Workflow cache is positional. On a resume, the longest unchanged prefix of a call's agent() calls returns
cached results, and the first edited, new, failed or never-started call and everything after it runs live. A call's
key is `v2:<hash>` of its prompt, its opts and its occurrence count, so runAgent's in-run retry of a dead dispatch is a
call of its own, and a dispatch that died ends the replay there. A planner that died on Fable and was redone on Opus
(task.workflow.js fallbackOn) is a failed call at the head of the run: a plain resume plans the whole task again, its
plan judge included, and every later agent runs again. The engine reads no files, so the lead reads the run's journal
with this script and passes the plan that had passed back in as args.task.planSeed: the engine settles it as the
approval did (seededPlan), replays the plan stage's climb, and the call goes on at implement.

Usage: plan-seed.py --run-id <wf_…> --slug <slug> [--journals-root <abs>]

Output: one line of compact JSON on stdout, and exit 0:
  {"seed": {plan, planRoundsUsed, climbed, bounces, unreachable: {plan, judge}, from} | null, "why": "<one line>"}
A seed is set, whole as printed, as the call's task.planSeed; a null seed resumes with the args unchanged.

The root. --journals-root wins, and must be absolute. Otherwise reconcile-rollout.py's _journal_dir, its leaf swapped as
step-boundary.py swaps it: _journal_dir names <parent>/<sid>/workflows, while each call's journal is
<parent>/<sid>/subagents/workflows/<runId>/journal.jsonl. This script loads reconcile-rollout.py as step-boundary.py
does (writing no bytecode), so the runId rule (BIND_RUN_ID_RE, with no `..`) and the journal root have one source.

The journal: `launched`, `started`, `result` and `failed` lines. A cached replay writes none, and `result` and `failed`
lines may trail their `started` lines out of order. Every non-blank line must be one JSON object, else no seed.
- Call order: the `started` lines. A key already in the order that is started again means a later segment re-ran from
  there: the order is cut at that key's place, and the key appended. A new key is appended.
- Saved: a key that any `result` line carries. Only the order's keys count, so only the latest segment's path does: an
  approval a later segment cut away is never seeded.
- Labels: every `started` line's label has a slug (the text between `:` and the first space or `@`) equal to --slug,
  else it is another task's journal, and no seed.
- The approval: the last key in the order labelled `plan-judge:<slug> r<N>` (optionally ` on-rung`) whose result has
  verdict `approve`. None: no seed (an approval through a gates-only bounce's settle has none either).
- It seeds only when some key before the approval in the order is unsaved: otherwise a plain resume replays the plan.
- The walk up to the approval. A plan-stage result (`plan:<slug>`, optionally `@<rung>` and/or ` on-rung`, or
  `plan-revise:<slug> r<M>`, optionally ` on-rung`) with ready true, blocked not true and a non-empty plan is the
  current plan. A `plan:<slug>@…` label sets climbed (the first pass's climb). A judge `changes` whose gateBounce, its
  non-empty strings kept, is empty sets climbed; else {gateBounce, judged: the current plan} joins bounces. The engine
  decides each bounce with its own gateBounceOf, so one this call would not take climbs, as planLoop's does: no copy
  of the gate parser lives here.
- The seed: plan, the current plan at the approval (none: no seed); planRoundsUsed, N; unreachable, {plan: that plan
  result's unreachable is true, judge: the approval's is true}; from, the runId. More than BOUNCES_MAX bounces: no
  seed (the engine refuses more).

The journal's plan text is data: it is copied, never run, and the engine re-reads its gates fail-closed.

Exit codes: 0 with the JSON line, a null seed included (no journals root, no journal, an unreadable one, a line that
is not one JSON object, another task's journal, and any other failure: the script never raises, so the lead resumes
plain); 2 usage, with nothing on stdout (a runId that is not a Workflow runId, a relative --journals-root, an empty or
multi-line slug).
"""

import argparse
import importlib.util
import json
import os
import re
import sys
from argparse import Namespace
from pathlib import Path

# task.workflow.js PLAN_SEED_BOUNCES_MAX: the most bounces a seed carries.
BOUNCES_MAX = 8
STEP_TYPES = ("started", "result", "failed")


def _load_reconcile():
    """reconcile-rollout.py, one source for the runId rule and the journal dir (step-boundary.py's _load_reconcile;
    importing it has no side effects and writes no bytecode)."""
    sys.dont_write_bytecode = True
    src = Path(__file__).resolve().parent / "reconcile-rollout.py"
    spec = importlib.util.spec_from_file_location("reconcile_rollout", src)
    if spec is None or spec.loader is None:
        raise ImportError(f"no loader for {src}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class NoSeed(Exception):
    """A reading that gives no seed; its message is the why."""


def _emit(seed, why):
    print(json.dumps({"seed": seed, "why": " ".join(str(why).split())}, separators=(",", ":")))
    return 0


def _usage(msg):
    print(f"ERROR: plan-seed: usage: {msg}", file=sys.stderr)
    return 2


def _root(rr, given):
    """The journals root: --journals-root, else the session's, or NoSeed."""
    if given is not None:
        return Path(os.path.expanduser(given))
    jdir, err = rr._journal_dir(Namespace(journal_dir=None))
    if err:
        raise NoSeed(f"no journals root: {err}")
    # _journal_dir names <parent>/<sid>/workflows, the run-file dir. Each call's journal lives under
    # <parent>/<sid>/subagents/workflows/<runId>/journal.jsonl (step-boundary.py's _root, verified on disk), so the
    # leaf differs on purpose: never "fix" it back to _journal_dir's.
    return Path(jdir).parent / "subagents" / "workflows"


def _lines(path):
    """[(line number, object)] of the journal's non-blank lines, or NoSeed."""
    try:
        text = path.read_text(encoding="utf-8")
    except (OSError, ValueError) as e:
        raise NoSeed(f"cannot read the journal {path}: {e}")
    out = []
    for n, raw in enumerate(text.splitlines(), 1):
        if not raw.strip():
            continue
        try:
            line = json.loads(raw)
        except ValueError:
            line = None
        if not isinstance(line, dict):
            raise NoSeed(f"line {n} of the journal {path} is not one JSON object")
        out.append((n, line))
    return out


def _label_slug(label):
    """The slug a label names: the text between `:` and the first space or `@`, or None with no `:`."""
    kind, sep, rest = label.partition(":")
    if not sep or not kind:
        return None
    return re.split(r"[ @]", rest, maxsplit=1)[0]


def seed_of(lines, slug, run):
    """The seed the journal's lines give for `slug`, read as run `run`, or NoSeed (the module docstring's rules)."""
    s = re.escape(slug)
    plan_re = re.compile(rf"plan:{s}(?P<at>@[^ ]+)?(?: on-rung)?")
    revise_re = re.compile(rf"plan-revise:{s} r[0-9]+(?: on-rung)?")
    judge_re = re.compile(rf"plan-judge:{s} r(?P<n>[1-9][0-9]*)(?: on-rung)?")
    order, labels, saved = [], {}, {}
    for n, line in lines:
        kind, key = line.get("type"), line.get("key")
        if kind not in STEP_TYPES:
            continue
        if not isinstance(key, str) or not key:
            raise NoSeed(f"line {n} of the journal carries no key")
        if kind == "result":
            saved[key] = line.get("result")
        elif kind == "started":
            label = line.get("label")
            if not isinstance(label, str) or not label:
                raise NoSeed(f"line {n} of the journal starts a dispatch with no label")
            if _label_slug(label) != slug:
                raise NoSeed(f"another task's journal: line {n} is labelled {label!r}, not one of {slug}'s")
            if key in order:
                del order[order.index(key):]
            order.append(key)
            labels[key] = label
    approval = None
    for i in range(len(order) - 1, -1, -1):
        m = judge_re.fullmatch(labels[order[i]])
        verdict = saved.get(order[i])
        if m and isinstance(verdict, dict) and verdict.get("verdict") == "approve":
            approval = (i, int(m.group("n")), verdict)
            break
    if approval is None:
        raise NoSeed("no plan judge approved a plan in the journal's last segment")
    at, rounds, verdict = approval
    if all(k in saved for k in order[:at]):
        raise NoSeed("a plain resume replays the plan: no dispatch before its approval died")
    plan, plan_unreachable, climbed, bounces = None, False, False, []
    for k in order[:at]:
        label, r = labels[k], saved.get(k)
        planned = plan_re.fullmatch(label)
        if planned or revise_re.fullmatch(label):
            if planned and planned.group("at"):
                climbed = True
            if (isinstance(r, dict) and r.get("ready") is True and r.get("blocked") is not True
                    and isinstance(r.get("plan"), str) and r["plan"].strip()):
                plan, plan_unreachable = r["plan"], r.get("unreachable") is True
        elif judge_re.fullmatch(label) and isinstance(r, dict) and r.get("verdict") == "changes":
            raw = r.get("gateBounce")
            gates = [g for g in raw if isinstance(g, str) and g.strip()] if isinstance(raw, list) else []
            if gates:
                bounces.append({"gateBounce": gates, "judged": plan or ""})
            else:
                climbed = True
    if plan is None:
        raise NoSeed(f"no approved plan: no plan-stage result precedes the approval at round {rounds}")
    if len(bounces) > BOUNCES_MAX:
        raise NoSeed(f"{len(bounces)} gate bounces, more than a seed carries ({BOUNCES_MAX})")
    return {"plan": plan, "planRoundsUsed": rounds, "climbed": climbed, "bounces": bounces,
            "unreachable": {"plan": plan_unreachable, "judge": verdict.get("unreachable") is True}, "from": run}


def main(argv=None):
    p = argparse.ArgumentParser(prog="plan-seed.py", description="Read a Workflow run's journal for the plan its task "
                                "call had passed before a dispatch died (execute § 4.5 *Lost call*, p65-2).")
    p.add_argument("--run-id", required=True)
    p.add_argument("--slug", required=True)
    p.add_argument("--journals-root")
    args = p.parse_args(argv)
    slug, run = args.slug, args.run_id
    if not slug.strip() or "\n" in slug or "\r" in slug:
        return _usage(f"--slug {slug!r} must be one non-empty line")
    if args.journals_root is not None and not Path(os.path.expanduser(args.journals_root)).is_absolute():
        return _usage(f"--journals-root {args.journals_root!r} is not an absolute path")
    try:
        rr = _load_reconcile()
    except Exception as e:  # fail safe: no seed, a plain resume
        return _emit(None, f"cannot load reconcile-rollout.py: {type(e).__name__}: {e}")
    if not rr.BIND_RUN_ID_RE.fullmatch(run) or ".." in run:
        return _usage(f"--run-id {run!r} is not a Workflow runId (wf_[A-Za-z0-9][A-Za-z0-9_.-]*, no ..)")
    try:
        path = _root(rr, args.journals_root) / run / "journal.jsonl"
        if not path.is_file():
            raise NoSeed(f"no journal at {path}")
        seed = seed_of(_lines(path), slug, run)
    except NoSeed as e:
        return _emit(None, str(e))
    except Exception as e:  # fail safe: no seed, a plain resume
        return _emit(None, f"plan-seed failed: {type(e).__name__}: {e}")
    return _emit(seed, f"the plan approved at round {seed['planRoundsUsed']} passed before a dispatch died: "
                       "set seed, whole, as the call's task.planSeed")


if __name__ == "__main__":
    sys.exit(main())
