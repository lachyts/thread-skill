# tests/lib/arm-root.sh: a Project root that mark-started can arm a task window against (p77-2). mark-started refuses a
# start it cannot arm (ADR 0085's p77-2 amendment), so a suite that starts tasks gives each rollout note a root made here.
# Sourced after THREAD_GIT_ENV_DIR points into the suite's temp. bash 3.2-compatible (macOS).

# arm_root <rollout-stem> <dir> [branch]: make <dir> a git checkout when it is not one, and seed the canary's records with
# one closed window on it, so the arm reads its default branch (master, or [branch]) from the records and never asks an
# origin. The checkout gets no local origin on purpose: a script that reads an origin's owner/name takes a local path for
# one, which would switch the origin lane on. One THREAD_GIT_ENV_DIR per scene: a stem's records bind it to one root.
arm_root() {
  local d
  if [ ! -e "$2/.git" ]; then
    (unset $(git rev-parse --local-env-vars 2>/dev/null); git -c init.defaultBranch="${3:-master}" init -q "$2") || return 1
  fi
  d=$(cd "$2" && pwd -P) && mkdir -p "${THREAD_GIT_ENV_DIR:?arm_root: set it in the suite first}/$1" || return 1
  printf '{"v": 1, "slug": "seed", "kind": "task", "repo": "%s", "default": "%s", "ref": null, "bare": false, "state": "checked", "closed": true, "armedAt": null, "trip": null}\n' \
    "$d" "${3:-master}" > "$THREAD_GIT_ENV_DIR/$1/seed.task.json"
}
