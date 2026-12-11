#!/usr/bin/env python3
"""release-supervisor.py — owns one release run (ADR 0089 d2). Started only by `reconcile-rollout.py release --run`, as
`python3 -I release-supervisor.py '<spec JSON>'`, in the environment --run scrubbed, both locks on inherited
descriptors. Stdlib only, python >= 3.8; it loads background_job.py (kill_group, atomic_write) by path.

It forks once and the child takes its own session, so no stop of --run's group, session or process tree reaches a release
that has begun; the parent exits 0 once the child is ready (its signal handlers stand and its holder file is written) and
1 when it never got there. The child runs the spec's `bootstrap` (when set), then its `command`, each `bash -c` in the
release tree, stdin /dev/null, in a process group of its own, under ONE deadline of `timeout` seconds. The command's
stdout goes to `stdout`; its stderr, the bootstrap's output and this script's own lines go to `log`: files, never pipes,
so nothing here waits on a reader. The children inherit neither lock (close_fds), so nothing a command leaves behind can
hold one, and both locks free as this process ends, by any means.

The spec: {run, sha, default, rollout, tree, bootstrap, command, timeout, since, log, stdout, holder, outcome, originFd}. `holder`
gets {run, sha, default, pid, since}; the origin lock's file, written through `originFd`, {rollout, pid, since}.

`outcome`, written whole (a temp file, then a rename) as the last act: {v: 1, run, sha, ended, step, rc, signal,
startedAt, endedAt}. step is `command` once the command was started, `bootstrap` before that. ended is:
  done      the step `step` ended on its own with `rc` (a bootstrap only when its rc is not 0);
  deadline  `timeout` ran out, and a step still running had its group stopped (kill_group: TERM, a grace, KILL);
  signal    this process got TERM, INT or HUP (`signal`), and a step still running had its group stopped;
  error     the step could not be started.
Nothing is started once a signal landed or the bound passed (_over), not even as the bootstrap ends 0: the command would
be started only to be killed, a half-made release.
A step that ended before any signal keeps its rc. One exception, for a Mac shutting down, where the step can die of the
TERM a moment before this process gets its own: on a signal-shaped exit (a negative rc, 129, 130, 137 or 143) it waits up
to SIGNAL_WAIT seconds for a signal of its own, and one that comes makes the run `signal`. A KILL leaves no outcome."""
import importlib.util
import json
import os
import signal
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

BACKGROUND_JOB_PY = Path(__file__).resolve().parent.parent.parent / "_shared" / "scripts" / "background_job.py"
SIGNALS = (signal.SIGTERM, signal.SIGINT, signal.SIGHUP)
SIGNAL_SHAPED = (129, 130, 137, 143)
SIGNAL_WAIT = 2.0    # seconds a signal-shaped exit waits for this process's own signal
KILL_GRACE = 10      # seconds a stopped step's group has between TERM and KILL
POLL = 0.1
HOLDER_BYTES = 512   # the origin lock's holder, padded, so one write replaces the last holder's whole

_got = []            # the first signal, once one lands


def _background_job():
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location("thread_background_job", BACKGROUND_JOB_PY)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _utc():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _on_signal(signum, _frame):
    if not _got:
        _got.append(signum)


def _over(deadline):
    """(ended, rc, signal) once this process got its signal or the bound passed, else None."""
    if _got:
        return "signal", None, _got[0]
    if time.monotonic() >= deadline:
        return "deadline", None, None
    return None


def _step(bj, cmd, tree, out, log, deadline):
    """(ended, rc, signal) of one step."""
    try:
        p = subprocess.Popen(["bash", "-c", cmd], cwd=tree, stdin=subprocess.DEVNULL, stdout=out, stderr=log,
                             start_new_session=True, close_fds=True)
    except OSError as e:
        log.write(f"release-supervisor: the step would not start: {e}\n".encode())
        return "error", None, None
    while True:
        rc = p.poll()   # read first: a verdict reached before any signal stands
        if rc is not None:
            break
        over = _over(deadline)
        if over:
            bj.kill_group(p, KILL_GRACE, reap=5)
            return over
        time.sleep(POLL)
    if rc < 0 or rc in SIGNAL_SHAPED:
        end = time.monotonic() + SIGNAL_WAIT
        while not _got and time.monotonic() < end:
            time.sleep(0.05)
        if _got:
            return "signal", None, _got[0]
    return "done", rc, None


def supervise(bj, spec, ready):
    started, deadline = _utc(), time.monotonic() + spec["timeout"]
    holder = {"run": spec["run"], "sha": spec["sha"], "default": spec.get("default"), "pid": os.getpid(),
              "since": spec["since"]}
    bj.atomic_write(spec["holder"], json.dumps(holder))
    mine = json.dumps({"rollout": spec["rollout"], "pid": os.getpid(), "since": spec["since"]})
    os.pwrite(spec["originFd"], mine.encode().ljust(HOLDER_BYTES), 0)
    with open(spec["log"], "wb", buffering=0) as log, open(spec["stdout"], "wb", buffering=0) as out:
        os.dup2(log.fileno(), 1)
        os.dup2(log.fileno(), 2)   # --run's pipe closes here, and a traceback of this process lands in the log
        ready()
        step, end = "bootstrap", _over(deadline)
        if spec.get("bootstrap") and not end:
            log.write(f"== bootstrap: {spec['bootstrap']}\n".encode())
            end = _step(bj, spec["bootstrap"], spec["tree"], log, log, deadline)
            if end == ("done", 0, None):
                end = _over(deadline)
        if not end:
            step = "command"
            log.write(f"== release: {spec['command']}\n".encode())
            end = _step(bj, spec["command"], spec["tree"], out, log, deadline)
        ended, rc, sig = end
        log.write(f"== {step} ended: {ended}, rc {rc}\n".encode())
        bj.atomic_write(spec["outcome"], json.dumps(
            {"v": 1, "run": spec["run"], "sha": spec["sha"], "ended": ended, "step": step, "rc": rc, "signal": sig,
             "startedAt": started, "endedAt": _utc()}))


def main(argv):
    spec, bj = json.loads(argv[1]), _background_job()
    signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)   # none is lost between the fork and the child's handlers
    r, w = os.pipe()
    pid = os.fork()
    if pid:
        os.close(w)
        ok = os.read(r, 1) == b"1"
        return 0 if ok else 1
    os.close(r)
    os.setsid()
    for s in SIGNALS:
        signal.signal(s, _on_signal)
    signal.pthread_sigmask(signal.SIG_UNBLOCK, SIGNALS)

    def ready():
        try:
            os.write(w, b"1")
        except OSError:
            pass   # the parent was killed with --run: the release goes on
        os.close(w)
    supervise(bj, spec, ready)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
