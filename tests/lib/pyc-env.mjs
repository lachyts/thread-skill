// The warmed bytecode cache for a python env built from scratch (p64-1). tests/run.sh exports PYTHONPYCACHEPREFIX at a
// prefix it warms before the suites run; an env that restates PATH instead of spreading process.env drops it, so each
// python start compiles its scripts and the stdlib again. Spread ...PYC_ENV after PYTHONDONTWRITEBYTECODE (and before
// a case's own extra, so the extra can still override it). An unset or empty prefix gives {}, so a bare
// `node --test <file>` outside tests/run.sh behaves as it would without it. tests/contracts/run-record-hermetic.test.mjs
// holds every from-scratch python env in the tree to it.

// The prefix key of `env` when it is set, else nothing.
export const pycEnv = (env = process.env) => (env.PYTHONPYCACHEPREFIX ? { PYTHONPYCACHEPREFIX: env.PYTHONPYCACHEPREFIX } : {})

// This process's prefix key, read once at import.
export const PYC_ENV = pycEnv()
