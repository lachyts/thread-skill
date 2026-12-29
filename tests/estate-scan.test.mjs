// skills/_shared/scripts/estate-scan.py — the estate pass's deterministic first pass (CONTEXT.md **Estate scan**).
// Every case runs the shipped script against fixture vaults, fixture repos and a fake HOME under one temp dir S,
// passing --vault and --today on every run, so nothing reads or writes the real vault, ~/.claude or a real remote.
//
// The remotes: every fixture origin is `git@github.com:fixture/<x>.git`, served by a fake `ssh` first on PATH
// (S/bin/ssh). It logs its argv to S/ssh.log and runs `git upload-pack` on the bare S/remotes/fixture/<x>.git, so
// `git ls-remote --symref` works with no network; `fixture/hang.git` writes its pid to S/hang.pid and sleeps instead.
// The landing register is S/register.md (LANDING_REGISTER), listing fixture/b. The plugin marketplace registry
// (S/home/.claude/plugins/known_marketplaces.json) names repos F and G as directory sources, so F has no usable
// rollout clone and G has G-rollout.
//
// The main vault V1 runs once online and once offline (shared across the cases), plus a second online run for
// determinism, a GIT_SSH_COMMAND run, a --deadline 0 run behind a `git` shim, and a run behind a shim whose
// `rev-parse --local-env-vars` fails. V2 holds a chmod-000 note under Work/Tasks/Archive/ (the vault-level case;
// skipped under root), and V2b a dangling symlink and an upper-case `Bar.MD` that does not parse, both directly in
// Work/Tasks (case 8b's unreadTasks). V3 declares one repo whose remote hangs. V4 holds the verifier repos (VV, VT,
// VI, VL, VJ, VR, VN, VH, VS, and the nested pair NP and NP/inner), the content-on-origin repos (Q, M), the clone
// repos (K, whose K-rollout is ahead on its own, and ST, whose ST-rollout is stale) and the phase-membership notes.
// Case 16 runs pushed-base.sh as schedule § 0 runs it, on copies of A, C, D, Q, M and K and fresh clones under
// S/parity (it fetches), never on the repos case 9 snapshots.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { root } from './lib/contract-text.mjs'

// The scripts dirs' __pycache__ as this file found them, before any run: each one's mtime, null when it is absent.
// Python writes a .pyc by renaming it into place, which moves its dir's mtime, so the read-only checks hold this
// file's runs to leaving them as they were. A stray that an earlier run outside the suite left (an agent's bare
// `python3` in the checkout) is no write of this file's and must not fail it (p58-4); run.sh's tree check holds
// every write of the whole run.
const PYCACHE = ['_shared', 'execute'].map((d) => path.join(root, 'skills', d, 'scripts', '__pycache__'))
const pycache = () => PYCACHE.map((d) => { try { return fs.statSync(d).mtimeMs } catch { return null } })
const PYCACHE_BEFORE = pycache()

const SCRIPT = path.join(root, 'skills', '_shared', 'scripts', 'estate-scan.py')
const TODAY = '2026-10-19'

// Scrub git's own repo-local names first, then pin the config, so a hook's GIT_DIR never reaches a fixture repo.
const drop = spawnSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean)
const base = { ...process.env }
for (const name of drop) delete base[name]
base.GIT_CONFIG_GLOBAL = '/dev/null'
base.GIT_CONFIG_NOSYSTEM = '1'
// A `pip install --user` PyYAML resolves under HOME, which every run swaps: pin the real user base as run.sh does.
base.PYTHONUSERBASE ??= spawnSync('python3', ['-c', 'import site; print(site.getuserbase())'], { encoding: 'utf8' }).stdout.trim()

const S = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'estate-scan-')))
const HOME = path.join(S, 'home')
const R = (name) => path.join(HOME, 'repos', name)
const LOCKED = path.join(S, 'v2', 'Work', 'Tasks', 'Archive', 'locked.md')
const HANG_PID = path.join(S, 'hang.pid')
const SSH_LOG = path.join(S, 'ssh.log')

function alive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
after(() => {
  // The hang case's sleep, by the pid the fake ssh recorded, if the scan left it alive (it must not).
  if (fs.existsSync(HANG_PID)) {
    const pid = Number(fs.readFileSync(HANG_PID, 'utf8').trim())
    if (pid > 0 && alive(pid)) process.kill(pid, 'SIGKILL')
  }
  if (fs.existsSync(LOCKED)) fs.chmodSync(LOCKED, 0o644)
  fs.rmSync(S, { recursive: true, force: true })
})

const mkdir = (p) => fs.mkdirSync(p, { recursive: true })
const write = (p, text) => { mkdir(path.dirname(p)); fs.writeFileSync(p, text) }
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

function git(args, cwd) {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false',
    '-c', 'init.defaultBranch=main', ...args], { env: base, encoding: 'utf8', cwd })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}

// ---- The fake remote side ------------------------------------------------------------------------------------
mkdir(path.join(S, 'bin'))
write(path.join(S, 'bin', 'ssh'), `#!/bin/sh
# Fake ssh: log the argv, then serve git@github.com:<owner>/<name>.git from S/remotes (no network).
printf '%s\\n' "$*" >> '${SSH_LOG}'
for a in "$@"; do cmd=$a; done
repo=$(printf '%s' "$cmd" | sed -n "s/^git-upload-pack '\\(.*\\)'$/\\1/p")
case "$repo" in
  */hang.git) echo $$ > '${HANG_PID}'; exec sleep 30 ;;
esac
exec git upload-pack '${S}/remotes/'"\${repo#/}"
`)
fs.chmodSync(path.join(S, 'bin', 'ssh'), 0o755)
// A `git` shim for the --deadline 0 run: it records that it ran, then runs the real git.
const realGit = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8', env: base }).stdout.trim()
write(path.join(S, 'shim', 'git'), `#!/bin/sh\n: > '${path.join(S, 'git-called')}'\nexec '${realGit}' "$@"\n`)
fs.chmodSync(path.join(S, 'shim', 'git'), 0o755)
// A `git` shim whose `rev-parse --local-env-vars` fails (the scrub probe), every other call the real git.
write(path.join(S, 'shim-noenv', 'git'),
  `#!/bin/sh\n[ "$1" = rev-parse ] && [ "$2" = --local-env-vars ] && exit 1\nexec '${realGit}' "$@"\n`)
fs.chmodSync(path.join(S, 'shim-noenv', 'git'), 0o755)

write(path.join(S, 'register.md'), '# Landing register\n\n- fixture/b — fixture listing\n')

// ---- The repos -------------------------------------------------------------------------------------------------
// repo(name, files, {bare, origin}): main with one commit of `files`, pushed to the bare (by path), with
// refs/remotes/origin/main and the origin/HEAD symref set locally, and origin set to the GitHub-shaped URL.
function repo(name, files, { bare = `fixture/${name.toLowerCase()}.git`, origin } = {}) {
  const dir = R(name)
  mkdir(dir)
  git(['init', '-q', '-b', 'main', dir])
  for (const [f, text] of Object.entries(files)) write(path.join(dir, f), text)
  git(['-C', dir, 'add', '-A'])
  git(['-C', dir, 'commit', '-q', '-m', 'init'])
  const sha = git(['-C', dir, 'rev-parse', 'HEAD'])
  if (bare) {
    const b = path.join(S, 'remotes', bare)
    mkdir(b)
    git(['init', '-q', '--bare', '-b', 'main', b])
    git(['-C', dir, 'push', '-q', b, 'main:main'])
  }
  git(['-C', dir, 'remote', 'add', 'origin', origin ?? `git@github.com:${bare}`])
  git(['-C', dir, 'update-ref', 'refs/remotes/origin/main', sha])
  git(['-C', dir, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main'])
  return dir
}
function commit(dir, files, msg, extra = []) {
  for (const [f, text] of Object.entries(files)) write(path.join(dir, f), text)
  git(['-C', dir, 'add', '-A'])
  git(['-C', dir, 'commit', '-q', ...extra, '-m', msg])
}

// A: one local content commit ahead of origin, a Makefile `test:` target, a nested sub-directory.
repo('A', { Makefile: 'test:\n\techo ok\n', 'sub/x.txt': 'x\n' })
commit(R('A'), { 'a.txt': 'local only\n' }, 'feat: local only')
// B: in sync, no verifier, on the landing register, with core.sshCommand set (so the scan leaves ssh alone).
repo('B', { 'README.md': '# B\n' })
git(['-C', R('B'), 'config', 'core.sshCommand', 'ssh'])
// C: ahead only on THREAD.md, package.json scripts.test.
repo('C', { 'package.json': JSON.stringify({ name: 'c', scripts: { test: 'node -e 0' } }) + '\n' })
commit(R('C'), { 'THREAD.md': '# Thread\n' }, 'docs: thread')
// D: ahead by one empty commit (an ahead set touching no file blocks), pyproject [tool.poetry].
repo('D', { 'pyproject.toml': '[tool.poetry]\nname = "d"\n' })
commit(R('D'), {}, 'chore: empty', ['--allow-empty'])
// E: origin a local bare path (no GitHub origin), CLAUDE.md names its verifier.
repo('E', { 'CLAUDE.md': '# E\n\nVerifier: `make check`\n' }, { bare: 'local/e.git', origin: path.join(S, 'remotes', 'local', 'e.git') })
// F: a directory-source marketplace whose F-rollout is a plain directory, so no usable rollout clone (exit 3).
repo('F', { Makefile: 'test:\n\ttrue\n' })
mkdir(R('F-rollout'))
// G: a directory-source marketplace with a usable G-rollout clone, and the primary's main one content commit ahead:
// clone-rooted (ADR 0042), so the primary is a peer that never blocks without a cited path.
repo('G', { Makefile: 'test:\n\ttrue\n' })
git(['clone', '-q', path.join(S, 'remotes', 'fixture', 'g.git'), R('G-rollout')])
git(['-C', R('G-rollout'), 'remote', 'set-url', 'origin', 'git@github.com:fixture/g.git'])
commit(R('G'), { 'g.txt': 'primary only\n' }, 'feat: primary only')
// H: the hanging remote, with a cached origin/HEAD.
repo('H', { Makefile: 'test:\n\ttrue\n' }, { bare: null, origin: 'git@github.com:fixture/hang.git' })
mkdir(R('plain'))  // a plain directory, no git

// landOnOrigin(name, files): origin's main gains `files` as its own squash commit (through a scratch clone of the
// bare), and the repo fetches it by path, so the remote tip is local and refs/remotes/origin/main is that tip.
function landOnOrigin(name, files) {
  const bare = path.join(S, 'remotes', 'fixture', `${name.toLowerCase()}.git`)
  const work = path.join(S, 'squash', name)
  git(['clone', '-q', bare, work])
  commit(work, files, `squash: ${name}`)
  git(['-C', work, 'push', '-q', 'origin', 'main:main'])
  git(['-C', R(name), 'fetch', '-q', bare, '+refs/heads/main:refs/remotes/origin/main'])
}
// Q: local main one commit ahead whose content already landed on origin through a squash (contentOnOrigin).
repo('Q', { Makefile: 'test:\n\ttrue\n' })
commit(R('Q'), { 'q.txt': 'landed by squash\n' }, 'feat: q')
landOnOrigin('Q', { 'q.txt': 'landed by squash\n' })
// M: ahead by a commit touching THREAD.md and a file whose content landed by squash (only THREAD.md differs).
repo('M', { Makefile: 'test:\n\ttrue\n' })
commit(R('M'), { 'THREAD.md': '# Thread\n', 'm.txt': 'landed by squash\n' }, 'feat: m and the thread')
landOnOrigin('M', { 'm.txt': 'landed by squash\n' })
// cloneOf(name): <name>-rollout, a full clone of the bare with the GitHub-shaped origin, as --ensure makes it.
function cloneOf(name) {
  const c = R(`${name}-rollout`)
  git(['clone', '-q', path.join(S, 'remotes', 'fixture', `${name.toLowerCase()}.git`), c])
  git(['-C', c, 'remote', 'set-url', 'origin', `git@github.com:fixture/${name.toLowerCase()}.git`])
  return c
}
// K: a usable K-rollout clone whose own main is one empty commit ahead; the in-place K is level with origin. The
// clone's own ahead commits keep the strict rule: an ahead set touching no file blocks.
repo('K', { Makefile: 'test:\n\ttrue\n' })
commit(cloneOf('K'), {}, 'chore: empty in the clone', ['--allow-empty'])
// ST: a stale clone. ST-rollout was cloned before the seat newseat/ landed on origin from ST, so it lacks the seat ST
// declares: --resolve exits 0 with a note, never a refusal (schedule § 0's --ensure fast-forwards it).
repo('ST', { Makefile: 'test:\n\ttrue\n' })
cloneOf('ST')
commit(R('ST'), { 'newseat/README.md': '# seat\n' }, 'feat: newseat')
git(['-C', R('ST'), 'push', '-q', path.join(S, 'remotes', 'fixture', 'st.git'), 'main:main'])
git(['-C', R('ST'), 'update-ref', 'refs/remotes/origin/main', 'HEAD'])

// The verifier repos (schedule § 2.5 step 1's section, which only a model reads): none has a Makefile, a
// pyproject.toml or a package.json, so the agent docs (and VR's live rollout) decide.
repo('VV', { 'CLAUDE.md': '# VV\n\n## Verifier\n\n```bash\npython3 -m unittest discover tests\n```\n\nRun before every commit.\n' })
repo('VT', { 'CLAUDE.md': '# VT\n\n## Testing\n\nRun the suite before a commit.\n' })
repo('VI', { 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': '# VI\n\n## Common commands\n\n```bash\nuv sync\n' +
  'uv run python -m pytest tests/ -v    # the smoke suite\n```\n' })
repo('VL', { 'CLAUDE.md': '# VL\n\nTests: `python3 -m unittest discover -s tests -t tests` — deterministic.\n' })
repo('VJ', { 'CLAUDE.md': '# VJ\n\nSee @docs/agents.md for the rules.\n', 'docs/agents.md': '# Rules\n\nVerifier: `make verify`\n' })
repo('VR', { 'CLAUDE.md': '# VR\n\nTests: `python3 -m unittest discover -s tests`\n' })
// VN: nothing names a test, and its one import resolves outside the repo (never followed).
repo('VN', { 'CLAUDE.md': '# VN\n\n## Architecture\n\nPlain prose; the shared notes are @../shared-notes.md.\n' })
write(R('shared-notes.md'), '# Shared\n\n## Testing\n\n`pytest`\n')
// VH and VS: a `## Verifier` and a `### Tests` heading over prose alone, with no code and no `Tests:` line, so the
// heading is all that reads as the section (event-planner's live `## Verifier`).
repo('VH', { 'CLAUDE.md': '# VH\n\n## Verifier\n\nAsk before landing; the rig decides which suite runs.\n' })
repo('VS', { 'CLAUDE.md': '# VS\n\n### Tests\n\nThe suite lives with the hardware rig.\n' })
// NP and NP/inner: a parent repo with no verifier of its own, and a separate git repo nested inside it (no
// verifier either, so its live rollout decides). NP/docs is a plain directory of the parent, not a repo.
repo('NP', { 'CLAUDE.md': '# NP\n\n## Architecture\n\nThe parent; inner/ is its own repository.\n', 'docs/x.md': 'x\n' })
repo('NP/inner', { 'README.md': '# inner\n' }, { bare: 'fixture/np-inner.git' })

const marketplaces = { 'fx-f': { source: { source: 'directory', path: R('F') }, installLocation: R('F') },
  'fx-g': { source: { source: 'directory', path: R('G') }, installLocation: R('G') } }
write(path.join(HOME, '.claude', 'plugins', 'known_marketplaces.json'), JSON.stringify(marketplaces, null, 2) + '\n')

// ---- Vault V1 --------------------------------------------------------------------------------------------------
const V1 = path.join(S, 'v1')
const fm = (lines, body = '\n# Note\n') => `---\n${lines}\n---\n${body}`
const P = (rel, text) => write(path.join(V1, 'Work', 'Projects', rel), text)
const T = (rel, text) => write(path.join(V1, 'Work', 'Tasks', rel), text)
const project = (status, rest = '') => fm(`tags:\n  - project${status ? `\nstatus: ${status}` : ''}\ndone: false${rest}`)
const task = (status, projects, rest = '', body = '\n# Task\n') =>
  fm(`tags:\n  - task\nstatus: ${status}\nprojects:${projects.length ? projects.map((p) => `\n  - "[[${p}]]"`).join('') : ' []'}${rest}`, body)
const R1 = 'crowned-one-rollout-2026-10-19'
const R2 = 'queued-one-rollout-2026-10-18'

P('AI/AI.md', fm('tags:\n  - area'))
P('AI/Crowned One.md', project('crowned', '\ncrowned: 2026-10-06\nlane: Tools\narea:\n  - "[[AI]]"\naliases:\n  - c1\n' +
  'repos:\n  - ~/repos/A\n  - ~/repos/A/sub\nnext_task: "[[t-open-past]]"'))
P('AI/Active One.md', project('active', `\nrepos:\n  - ${R('D')}`))
P('AI/Queued One.md', project('queued', '\nrepos:\n  - ~/repos/B/'))
P('AI/Parked One.md', project('parked', `\nrepos:\n  - ~/repos/C\n  - ${R('C')}/`))
P('AI/Repo E.md', project('on-hold', '\nrepos:\n  - ~/repos/E'))
P('AI/Repo F.md', project('queued', '\nrepos: ~/repos/F'))  // a scalar, not a list
P('AI/Repo G.md', project('queued', '\nrepos:\n  - ~/repos/G'))
P('AI/Odd Repos.md', project('', '\nrepos:\n  - ~/repos/missing\n  - ~/repos/plain'))
P('AI/Twin.md', project('queued'))
P('Art/Twin.md', project('queued'))
P('AI/Done Flag.md', project('queued', '\nrepos:\n  - ~/repos/B').replace('done: false', 'done: true'))
P('AI/Done String.md', project('queued').replace('done: false', 'done: "true"'))
P('AI/Legacy Done.md', project('done'))
P('AI/Archived Tag.md', fm('tags:\n  - project\n  - archived\nstatus: queued'))
P('Archive/Old Project.md', project('queued'))
P('AI/Not Tagged.md', fm('tags:\n  - note'))
P('AI/Broken.md', '---\ntags: [project\n---\n')
write(path.join(V1, 'Work', 'Phases', 'crowned-one-p1-start.md'),
  fm('tags:\n  - phase\nphase: 1\nstatus: open\nprojects:\n  - "[[Crowned One]]"'))
write(path.join(V1, 'Work', 'Phases', 'crowned-one-p0-done.md'),
  fm('tags:\n  - phase\nphase: 0\nstatus: done\nprojects:\n  - "[[Crowned One]]"'))

T('t-open-past.md', task('open', ['Crowned One'], '\ndue: 2026-10-01\nphase: 1\npriority: high\nnext_action: "Ship the past task"',
  '\n# Past due task\n\nBody.\n'))
T('t-open-future.md', task('open', ['Crowned One'], '\ndue: 2026-11-01\nphase: 1'))
T('t-in-progress.md', task('in-progress', ['Active One']))
T('t-review.md', task('review', ['Queued One'], '\nfiled_by: lachy'))
T('t-parked.md', task('parked', ['Parked One']))
T('t-done.md', task('done', ['Crowned One']))
T('Archive/t-archived.md', task('open', ['Crowned One']))
T('t-archived-tag.md', task('open', ['Crowned One']).replace('  - task', '  - task\n  - archived'))
T('t-two-projects.md', task('open', ['Crowned One', 'Queued One'], '', '\nNo heading here.\n'))
T('t-live-and-dead.md', task('open', ['Crowned One', 'Done Flag']))
T('t-broken.md', '---\ntags: [task\n---\n')
// A value that scans but will not construct (a ValueError, no YAML mark), and a 0-byte note (Obsidian's empty Untitled.md).
T('t-bad-date.md', task('open', ['Crowned One'], '\ndue: 2026-02-30'))
T('empty.md', '')
const UNHOMED = {
  'u-missing': ['No Such Project', 'missing', 'no note'],
  'u-archived-dir': ['Old Project', 'project archived', 'archived'],
  'u-archived-tag': ['Archived Tag', 'project archived', 'archived'],
  'u-not-project': ['Not Tagged', 'not a project', 'not a project note (Work/Projects/AI/Not Tagged.md)'],
  'u-ambiguous': ['Twin', 'ambiguous', 'ambiguous (Work/Projects/AI/Twin.md, Work/Projects/Art/Twin.md)'],
  'u-area': ['AI', 'area note', 'area note (Work/Projects/AI/AI.md)'],
  'u-unreadable': ['Broken', 'project unreadable', 'frontmatter does not parse (Work/Projects/AI/Broken.md)'],
  'u-done-flag': ['Done Flag', 'project done', 'done (done: true)'],
  'u-done-legacy': ['Legacy Done', 'project done', 'done'],
}
for (const [slug, [link]] of Object.entries(UNHOMED)) T(`${slug}.md`, task('open', [link]))
T('u-no-projects.md', task('open', []))
// Rollout R1, linked to the crowned project, rooted at repo A: one gate-pending task, one open.
T(`${R1}.md`, fm(`tags:\n  - task\n  - rollout\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 2\nprojects:\n  - "[[Crowned One]]"`,
  '\n## Notes\n\nProject root: `~/repos/A`\n\n## Queue\n\n- [[r1-gate]]\n- [[r1-open]]\n'))
T('r1-gate.md', task('gate-pending', ['Crowned One'], `\nrollout: "[[${R1}]]"`,
  '\n# Gate\n\n## Gated inputs (awaiting sign-off)\n\n- spend: a fixture spend — cap $1\n'))
T('r1-open.md', task('open', ['Crowned One'], `\nrollout: "[[${R1}]]"`))
// Rollout R2: frontmatter closing at the end of the file with no trailing newline (status refuses it).
T(`${R2}.md`, '---\ntags:\n  - task\n  - rollout\nstatus: open\nprojects:\n  - "[[Queued One]]"\n---')
T('Archive/Rollouts/old-rollout-2026-01-01.md', fm('tags:\n  - task\n  - rollout\nstatus: done\nprojects:\n  - "[[Crowned One]]"'))

// ---- Vault V2: an unreadable note under Work/Tasks/Archive/ ---------------------------------------------------
const V2 = path.join(S, 'v2')
write(path.join(V2, 'Work', 'Projects', 'V2 Project.md'), project('queued', '\nrepos:\n  - ~/repos/C'))
write(path.join(V2, 'Work', 'Tasks', 'v2-rollout.md'), fm('tags:\n  - task\n  - rollout\nstatus: open\nprojects:\n  - "[[V2 Project]]"',
  '\nProject root: `~/repos/C`\n'))
write(path.join(V2, 'Work', 'Tasks', 'v2-task.md'), task('open', ['V2 Project'], '\nrollout: "[[v2-rollout]]"'))
write(LOCKED, task('done', ['V2 Project']))
const ROOT_USER = process.getuid?.() === 0
if (!ROOT_USER) fs.chmodSync(LOCKED, 0o000)

// ---- Vault V2b: task notes directly in Work/Tasks that cannot be read -----------------------------------------
// A dangling symlink (unreadable, under root too) and an upper-case `Bar.MD` whose frontmatter does not parse.
const V2B = path.join(S, 'v2b')
write(path.join(V2B, 'Work', 'Projects', 'V2b Project.md'), project('queued'))
write(path.join(V2B, 'Work', 'Tasks', 'v2b-task.md'), task('open', ['V2b Project']))
write(path.join(V2B, 'Work', 'Tasks', 'Bar.MD'), task('open', ['V2b Project'], '\nnext_action: Ring: the council'))
fs.symlinkSync(path.join(S, 'nowhere', 'gone.md'), path.join(V2B, 'Work', 'Tasks', 'gone.md'))

// ---- Vault V3: one project whose repo's remote hangs ----------------------------------------------------------
const V3 = path.join(S, 'v3')
write(path.join(V3, 'Work', 'Projects', 'Hang Project.md'), project('queued', '\nrepos:\n  - ~/repos/H'))
mkdir(path.join(V3, 'Work', 'Tasks'))

// ---- Vault V4: the verifier repos, the squash and mixed repos, and phase membership by filename prefix ----------
const V4 = path.join(S, 'v4')
const VERIFIER_REPOS = ['VV', 'VT', 'VI', 'VL', 'VJ', 'VR', 'VN', 'VH', 'VS']
const RV = 'vr-rollout-2026-10-19'
const RN = 'np-inner-rollout-2026-10-19'
const RD = 'np-docs-rollout-2026-10-19'
const P4 = (rel, text) => write(path.join(V4, 'Work', 'Projects', rel), text)
const T4 = (rel, text) => write(path.join(V4, 'Work', 'Tasks', rel), text)
const PH4 = (rel, text) => write(path.join(V4, 'Work', 'Phases', rel), text)
P4('Verifier Lab.md', project('queued', `\nrepos:${VERIFIER_REPOS.map((n) => `\n  - ~/repos/${n}`).join('')}`))
P4('Unpushed Lab.md', project('queued', '\nrepos:\n  - ~/repos/Q\n  - ~/repos/M'))
P4('Clone Lab.md', project('queued', '\nrepos:\n  - ~/repos/K\n  - ~/repos/ST/newseat'))
P4('Phase Lab.md', project('queued'))
// VR's live rollout carries the verifier its schedule confirmed.
T4(`${RV}.md`, fm('tags:\n  - task\n  - rollout\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 1\n' +
  'verifier: python3 -m unittest discover -s tests\nprojects:\n  - "[[Verifier Lab]]"', '\n## Notes\n\nProject root: `~/repos/VR`\n'))
// Nest Lab declares the parent and the repo nested inside it. One live rollout is rooted at the nested repo, one at
// the parent's plain docs/ directory: neither is the parent's toplevel, so the parent takes neither verifier:.
P4('Nest Lab.md', project('queued', '\nrepos:\n  - ~/repos/NP\n  - ~/repos/NP/inner'))
const nestRollout = (verifier, at) => fm('tags:\n  - task\n  - rollout\nstatus: open\nprotocol_version: 5\n' +
  `parallel_ceiling: 1\nverifier: ${verifier}\nprojects:\n  - "[[Nest Lab]]"`, `\n## Notes\n\nProject root: \`${at}\`\n`)
T4(`${RN}.md`, nestRollout('swift test', '~/repos/NP/inner'))
T4(`${RD}.md`, nestRollout('make docs', '~/repos/NP/docs'))
// Phase notes: `-p1-` and `-p10-`, `p3.5` and `p3.50`, and one whose name has no `-p<N>-` at all.
const phaseNote = (n) => fm(`tags:\n  - phase\nphase: ${n}\nstatus: open\nprojects:\n  - "[[Phase Lab]]"`)
PH4('phase-lab-p1-start.md', phaseNote('1'))
PH4('phase-lab-p10-later.md', phaseNote('10'))
PH4('phase-lab-p3.5-half.md', phaseNote('3.5'))
PH4('phase-lab-p3.50-other.md', phaseNote('"3.50"'))
PH4('phase-lab-odd.md', phaseNote('2'))
// Tasks: membership is the filename prefix, never the `phase:` key (b says 10, f says 3.5, the last two say 1).
const PHASE_TASKS = { 'phase-lab-p1-1-a': ['open', 1], 'phase-lab-p1-2-b': ['open', 10], 'phase-lab-p1-3-c': ['done', 1],
  'phase-lab-p10-1-d': ['open', 10], 'phase-lab-p3.5-1-e': ['open', 3.5], 'phase-lab-p3.50-1-f': ['open', 3.5],
  'phase-lab-plugin-p1-1-g': ['open', 1], 't-phase-key-only': ['open', 1] }
for (const [slug, [status, n]] of Object.entries(PHASE_TASKS)) T4(`${slug}.md`, task(status, ['Phase Lab'], `\nphase: ${n}`))

// ---- Vault V5: the big-project test (ADR 0061), each project's ownSession ----------------------------------------
// The design-record dirs are plain directories under HOME/repos (no git), made before case 9's snapshot. rel-design sits
// under the scan's cwd S, so a relative `repos:` entry would find it if the test ever read relative paths.
const V5 = path.join(S, 'v5')
const P5 = (name, rest) => write(path.join(V5, 'Work', 'Projects', `${name}.md`), project('active', rest))
const DESIGN = { 'design-full': ['CONTEXT.md', 'docs/adr/0001-x.md'], 'design-plain': ['README.md'],
  'design-ctx': ['CONTEXT.md'], 'design-emptyadr': ['CONTEXT.md', 'docs/adr/'], 'design-txtadr': ['CONTEXT.md', 'docs/adr/README.txt'],
  'design-ctxdir': ['CONTEXT.md/', 'docs/adr/0001-x.md'] }
for (const [name, files] of Object.entries(DESIGN)) {
  for (const f of files) f.endsWith('/') ? mkdir(path.join(R(name), f)) : write(path.join(R(name), f), '# x\n')
}
for (const f of ['CONTEXT.md', 'docs/adr/0001-x.md']) write(path.join(S, 'rel-design', f), '# x\n')
const repos5 = (...names) => `\nrepos:${names.map((n) => `\n  - ${n}`).join('')}`
P5('Key Own', '\norient: own')
P5('Key Upper', '\norient: " OWN "')
P5('Key Sweep', `\norient: sweep${repos5('~/repos/design-full')}`)
P5('Design Full', repos5('~/repos/design-full'))
P5('Two Repos', repos5('~/repos/design-plain', '~/repos/design-full'))
P5('Context Only', repos5('~/repos/design-ctx'))
P5('Empty Adr', repos5('~/repos/design-emptyadr'))
P5('Txt Adr', repos5('~/repos/design-txtadr'))
P5('Ctx Dir', repos5('~/repos/design-ctxdir'))
P5('Missing Repo', repos5('~/repos/design-missing'))
P5('Rel Repo', repos5('rel-design'))
P5('Key Maybe', `\norient: maybe${repos5('~/repos/design-full')}`)
P5('Key List', '\norient:\n  - own')
P5('Key Blank', '\norient: ""')
mkdir(path.join(V5, 'Work', 'Tasks'))

// ---- Vault V6: two projects' parallel rollouts on one repo, each in its own clone (ADR 0064, p33-4) ----------------
// Proj A and Proj B both declare TB, TB2, TB3 and TB4; Proj A's started rollout is rooted in each one's default clone
// D (<T>-rollout). TB: B has no clone yet (P absent). TB2: B's own clone TB2-proj-b-rollout exists. TB3: Proj C (no
// declarer) holds TB3-proj-b-rollout too, so B has no clone free. TB4: TB4-proj-b is an unrelated checkout, so P
// collides.
const V6 = path.join(S, 'v6')
for (const name of ['TB', 'TB2', 'TB3', 'TB4']) { repo(name, { Makefile: 'test:\n\ttrue\n' }); cloneOf(name) }
for (const name of ['TB2', 'TB3']) {
  const c = R(`${name}-proj-b-rollout`)
  git(['clone', '-q', path.join(S, 'remotes', 'fixture', `${name.toLowerCase()}.git`), c])
  git(['-C', c, 'remote', 'set-url', 'origin', `git@github.com:fixture/${name.toLowerCase()}.git`])
}
repo('TB4-proj-b', { 'README.md': '# elsewhere\n' }, { bare: 'fixture/elsewhere.git' })
const P6 = (name) => write(path.join(V6, 'Work', 'Projects', `${name}.md`),
  project('active', `\nrepos:${['TB', 'TB2', 'TB3', 'TB4'].map((n) => `\n  - ~/repos/${n}`).join('')}`))
P6('Proj A'); P6('Proj B')
const ro6 = (slug, proj, at) => {
  write(path.join(V6, 'Work', 'Tasks', `${slug}.md`), fm(`tags:\n  - task\n  - rollout\nstatus: open\nprotocol_version: 5\nparallel_ceiling: 2\nprojects:\n  - "[[${proj}]]"`,
    `\n## Notes\n\nProject root: \`${at}\`\n`))
  write(path.join(V6, 'Work', 'Tasks', `${slug}-t.md`), task('in_progress', [proj], `\nrollout: "[[${slug}]]"\nowner: lead-x`))
}
for (const name of ['TB', 'TB2', 'TB3', 'TB4']) ro6(`ra-${name.toLowerCase()}`, 'Proj A', `~/repos/${name}-rollout`)
ro6('rc-tb3', 'Proj C', '~/repos/TB3-proj-b-rollout')
// ADR 0078 d7: a live rollout's `## Waits on` lines, two still true (w-open, and w-stale whose rollout is closed but
// still in Work/Tasks) and three no longer (the dependency closed or held, or the dependant dropped).
fs.appendFileSync(path.join(V6, 'Work', 'Tasks', 'ra-tb.md'), '\n## Waits on\n\n' +
  '- [[ra-tb-t]] waits on [[w-open]] (Proj B, not scheduled)\n- [[ra-tb-t]] waits on [[w-stale]] (Proj B, not scheduled)\n' +
  '- [[ra-tb-t]] waits on [[w-done]] (Proj B, not scheduled)\n' +
  '- [[ra-tb-t]] waits on [[w-held]] (Proj B, not scheduled)\n- [[w-gone]] waits on [[w-open]] (Proj B, not scheduled)\n')
write(path.join(V6, 'Work', 'Tasks', 'w-gone.md'), task('dropped', ['Proj A'], `\nrollout: "[[ra-tb]]"`))
write(path.join(V6, 'Work', 'Tasks', 'w-open.md'), task('open', ['Proj B']))
write(path.join(V6, 'Work', 'Tasks', 'w-stale.md'), task('open', ['Proj B'], `\nrollout: "[[rc-closed]]"`))
write(path.join(V6, 'Work', 'Tasks', 'rc-closed.md'), fm('tags:\n  - task\n  - rollout\nstatus: dropped\nprotocol_version: 5', '\n## Notes\n'))
write(path.join(V6, 'Work', 'Tasks', 'w-done.md'), task('done', ['Proj B']))
write(path.join(V6, 'Work', 'Tasks', 'w-held.md'), task('open', ['Proj B'], `\nrollout: "[[rc-tb3]]"`))

// ---- Running the scan ------------------------------------------------------------------------------------------
const env = { ...base }
for (const name of ['GIT_SSH_COMMAND', 'GIT_SSH', 'CLAUDE_PLUGIN_ROOT', 'PYTHONDONTWRITEBYTECODE']) delete env[name]
Object.assign(env, {
  HOME,
  CLAUDE_CONFIG_DIR: path.join(HOME, '.claude'),
  LANDING_REGISTER: path.join(S, 'register.md'),
  THREAD_EVENTS_DIR: process.env.THREAD_TEST_EVENTS_DIR || path.join(S, 'events'),
  THREAD_VERIFY_SLOTS_DIR: path.join(S, 'verify-slots'),
  PATH: `${path.join(S, 'bin')}:${process.env.PATH}`,
})

// One run: {status, stdout, stderr, json, ms, ssh} — `ssh` is the fake's log lines from this run (then cleared).
function scan(vault, args = [], extra = {}) {
  fs.rmSync(SSH_LOG, { force: true })
  const t0 = Date.now()
  const r = spawnSync('python3', [SCRIPT, '--vault', vault, '--today', TODAY, ...args],
    { encoding: 'utf8', cwd: S, env: { ...env, ...extra }, timeout: 120000 })
  const ms = Date.now() - t0
  let json = null
  try { json = JSON.parse(r.stdout) } catch { /* left null: the case's own assertion names it */ }
  const ssh = fs.existsSync(SSH_LOG) ? fs.readFileSync(SSH_LOG, 'utf8').split('\n').filter(Boolean) : []
  fs.rmSync(SSH_LOG, { force: true })
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json, ms, ssh }
}
const once = (fn) => { let v; return () => (v ??= fn()) }
const ok = (run) => { assert.equal(run.status, 0, run.stderr); assert.ok(run.json, `no JSON on stdout: ${run.stdout.slice(0, 300)}`); return run.json }
const online = once(() => scan(V1))
const offline = once(() => scan(V1, ['--offline']))
const lab = once(() => scan(V4))

// The snapshot for case 9, taken before the first run: mtime and size of everything under HOME (the repos and
// their .git included) and the vault.
function snap(dir) {
  const out = {}
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      const st = fs.lstatSync(p)
      out[p] = `${e.isDirectory() ? 'd' : 'f'}:${st.mtimeMs}:${st.size}`
      if (e.isDirectory()) walk(p)
    }
  }
  walk(dir)
  return out
}
const BEFORE = [snap(HOME), snap(V1)]

const byName = (j, name) => j.projects.filter((p) => p.name === name)
const proj = (j, name) => { const p = byName(j, name); assert.equal(p.length, 1, `one project ${name}`); return p[0] }
const taskRow = (j, slug) => j.tasks.find((t) => t.slug === slug)
const repoAt = (j, dir) => { const r = j.repos.find((x) => x.path === dir); assert.ok(r, `a repo row for ${dir}`); return r }
const checks = (rows) => rows.map((x) => x.check)
const CHECKS = ['git', 'clone', 'self-rollout', 'no-github-origin', 'landing-register', 'default-branch', 'unpushed-default',
  'unfinished-rollout', 'no-verifier']

// ---- 1. Projects ------------------------------------------------------------------------------------------------
test('1. projects: done, archived, area and untagged notes are absent; parked is marked; the order is by standing', () => {
  const j = ok(online())
  const names = j.projects.map((p) => p.name)
  for (const gone of ['Done Flag', 'Done String', 'Legacy Done', 'Archived Tag', 'Old Project', 'AI', 'Not Tagged', 'Broken']) {
    assert.ok(!names.includes(gone), `${gone} is not listed`)
  }
  assert.deepEqual(names, ['Crowned One', 'Active One', 'Queued One', 'Repo F', 'Repo G', 'Twin', 'Twin', 'Parked One',
    'Repo E', 'Odd Repos'])
  assert.deepEqual(j.projects.map((p) => p.standing), ['crowned', 'active', 'queued', 'queued', 'queued', 'queued', 'queued',
    'parked', 'other', 'none'])
  assert.deepEqual(byName(j, 'Twin').map((p) => p.note), ['Work/Projects/AI/Twin.md', 'Work/Projects/Art/Twin.md'])
  const parked = proj(j, 'Parked One')
  assert.equal(parked.parked, true)
  assert.equal(proj(j, 'Queued One').parked, false)
  assert.equal(proj(j, 'Repo E').status, 'on-hold')
  assert.equal(proj(j, 'Odd Repos').status, null)
  const c = proj(j, 'Crowned One')
  assert.equal(c.crowned, '2026-10-06')
  assert.equal(c.lane, 'Tools')
  assert.deepEqual(c.area, ['AI'])
  assert.deepEqual(c.aliases, ['c1'])
  assert.deepEqual(c.repos, ['~/repos/A', '~/repos/A/sub'])
  assert.deepEqual(proj(j, 'Repo F').repos, ['~/repos/F'], 'a scalar repos: is one declared repo')
  assert.deepEqual(c.nextTask, { result: 'live', task: 't-open-past', next_action: 'Ship the past task' })
  assert.deepEqual(proj(j, 'Queued One').nextTask, { result: 'blank', task: null, next_action: null })
  // t-open-past and t-open-future carry `phase: 1`, but membership is the filename prefix `crowned-one-p1-` (case 14).
  assert.deepEqual(c.phases, [{ slug: 'crowned-one-p1-start', note: 'Work/Phases/crowned-one-p1-start.md', status: 'open',
    phase: 1, openTasks: 0 }])
  assert.equal(j.counts.projects, 10)
  assert.equal(j.counts.parked, 1)
})

// ---- 2. Tasks and homing ----------------------------------------------------------------------------------------
test('2. tasks: status classes, homing under every live project, dead links, unhomed reasons, skipped notes, deadlines', () => {
  const j = ok(online())
  assert.deepEqual(j.tasks.map((t) => t.slug), [...j.tasks.map((t) => t.slug)].sort(), 'tasks sorted by slug')
  for (const gone of ['t-done', 't-archived', 't-archived-tag', 't-broken', 't-bad-date', 'empty', R1, R2]) {
    assert.equal(taskRow(j, gone), undefined, `${gone} absent`)
  }
  assert.equal(j.tasks.length, 19)
  assert.equal(taskRow(j, 't-in-progress').statusClass, 'active', 'in-progress reads as in_progress (OPEN_STATUSES)')
  assert.equal(taskRow(j, 't-review').statusClass, 'review')
  assert.equal(taskRow(j, 't-parked').statusClass, 'hold')
  assert.equal(taskRow(j, 'r1-gate').statusClass, 'hold')
  assert.equal(taskRow(j, 't-open-past').statusClass, 'active')
  assert.equal(taskRow(j, 't-open-past').title, 'Past due task')
  assert.equal(taskRow(j, 't-open-future').title, 'Task')
  assert.equal(taskRow(j, 't-two-projects').title, 't-two-projects', 'no H1: the slug')
  assert.equal(taskRow(j, 't-open-past').due, '2026-10-01')
  assert.equal(taskRow(j, 't-open-past').priority, 'high')
  assert.equal(taskRow(j, 't-review').filed_by, 'lachy', 'p83-1: who filed it, as written, for the ranker')
  assert.equal(taskRow(j, 't-open-past').filed_by, null)
  // in flight: a live rollout link, or in_progress / review
  assert.equal(taskRow(j, 'r1-gate').rollout, R1)
  assert.equal(taskRow(j, 'r1-gate').rolloutLive, true)
  assert.equal(taskRow(j, 'r1-gate').inFlight, true)
  assert.equal(taskRow(j, 't-in-progress').inFlight, true)
  assert.equal(taskRow(j, 't-review').inFlight, true)
  assert.equal(taskRow(j, 't-open-past').inFlight, false)

  const two = taskRow(j, 't-two-projects')
  assert.deepEqual(two.projects, ['Crowned One', 'Queued One'])
  assert.ok(proj(j, 'Crowned One').tasks.includes('t-two-projects'))
  assert.ok(proj(j, 'Queued One').tasks.includes('t-two-projects'))
  assert.equal(j.tasks.filter((t) => t.slug === 't-two-projects').length, 1)
  const mixed = taskRow(j, 't-live-and-dead')
  assert.deepEqual(mixed.projects, ['Crowned One'])
  assert.deepEqual(mixed.deadLinks, [{ link: 'Done Flag', why: 'project done', raw: 'done (done: true)' }])
  assert.ok(!j.unhomed.some((u) => u.slug === 't-live-and-dead'), 'a task with one live project is homed')
  assert.deepEqual(proj(j, 'Crowned One').tasks, ['r1-gate', 'r1-open', 't-live-and-dead', 't-open-future', 't-open-past', 't-two-projects'])
  assert.equal(proj(j, 'Crowned One').openTasks, 6)
  assert.deepEqual(proj(j, 'Parked One').tasks, ['t-parked'])

  const want = Object.entries(UNHOMED).map(([slug, [link, why, raw]]) => ({ slug, why, links: [{ link, why, raw }] }))
  want.push({ slug: 'u-no-projects', why: 'no projects', links: [] })
  want.sort((a, b) => (a.slug < b.slug ? -1 : 1))
  // next-action lists an ambiguous link's notes in the vault walk's order, which the filesystem decides.
  const amb = j.unhomed.find((u) => u.slug === 'u-ambiguous')
  assert.match(amb?.links[0].raw ?? '', /^ambiguous \(Work\/Projects\/(AI|Art)\/Twin\.md, Work\/Projects\/(AI|Art)\/Twin\.md\)$/)
  want.find((u) => u.slug === 'u-ambiguous').links[0].raw = amb.links[0].raw
  assert.deepEqual(j.unhomed, want)
  assert.equal(j.counts.unhomed, 10)

  // A broken note's why carries its line and key; one with no frontmatter (the empty note) is out of scope, never skipped.
  assert.deepEqual(j.skipped, [{ note: 'Work/Projects/AI/Broken.md', why: 'frontmatter does not parse (line 2, tags)' },
    { note: 'Work/Tasks/t-bad-date.md', why: 'frontmatter does not parse (line 7, due)' },
    { note: 'Work/Tasks/t-broken.md', why: 'frontmatter does not parse (line 2, tags)' }])
  assert.equal(j.counts.skipped, 3)
  // unreadTasks: the skipped notes directly in Work/Tasks, by note, each with its slug; never the project note.
  assert.deepEqual(j.unreadTasks, [
    { slug: 't-bad-date', note: 'Work/Tasks/t-bad-date.md', why: 'frontmatter does not parse (line 7, due)' },
    { slug: 't-broken', note: 'Work/Tasks/t-broken.md', why: 'frontmatter does not parse (line 2, tags)' }])
  assert.equal(j.counts.unreadTasks, 2)
  assert.deepEqual(j.deadlines, [
    { date: '2026-10-01', kind: 'due', task: 't-open-past', projects: ['Crowned One'] },
    { date: '2026-11-01', kind: 'due', task: 't-open-future', projects: ['Crowned One'] }])
  assert.equal(proj(j, 'Crowned One').overdue, 1, 'overdue against --today')
  assert.equal(proj(j, 'Crowned One').nextDue, '2026-11-01')
  assert.equal(proj(j, 'Queued One').overdue, 0)
  assert.equal(proj(j, 'Queued One').nextDue, null)
})

// ---- 3. Rollouts ------------------------------------------------------------------------------------------------
test("3. rollouts: R1 carries status's summary with its pending sign-off; R2's failing status is reported, not fatal", () => {
  const j = ok(online())
  assert.deepEqual(j.rollouts.map((r) => r.slug), [R1, R2], 'the archived rollout is absent')
  const r1 = j.rollouts[0]
  assert.equal(r1.note, `Work/Tasks/${R1}.md`)
  assert.equal(r1.shape, 'parallel')
  assert.equal(r1.protocolVersion, 5)
  assert.deepEqual(r1.projects, ['Crowned One'])
  assert.equal(r1.projectRoot, '~/repos/A')
  assert.equal(r1.error, null)
  assert.ok(r1.summary, 'R1 has a summary')
  assert.deepEqual(r1.summary.pendingSignOffs, ['r1-gate'])
  assert.deepEqual(r1.summary.setAside, [{ slug: 'r1-gate', status: 'gate-pending', setAsideAt: 'gate' }])
  assert.equal(r1.summary.awaitingSignOff, false)
  assert.equal(r1.summary.counts.total, 2)
  assert.equal(r1.summary.counts.setAside, 1)
  assert.equal(r1.summary.counts.queued, 1)
  assert.match(r1.summary.progress, /^progress: 0\/2 merged/)
  assert.equal(r1.summary.ceiling, 2)
  assert.equal(r1.summary.gitEnvHold, 0)
  assert.deepEqual(proj(j, 'Crowned One').rollouts, [R1])
  assert.deepEqual(proj(j, 'Queued One').rollouts, [R2])
  const r2 = j.rollouts[1]
  assert.equal(r2.summary, null)
  assert.match(r2.error, /no YAML frontmatter block found/)
})

// ---- 4. Repo blockers -------------------------------------------------------------------------------------------
test('4. repos: each dispatch blocker, the verifier, the nested path, the separate clone, missing and plain dirs', () => {
  const j = ok(online())
  assert.deepEqual(j.repos.map((r) => r.path), [...j.repos.map((r) => r.path)].sort(), 'repos sorted by path')

  const a = repoAt(j, R('A'))
  assert.equal(a.exists, true)
  assert.equal(a.git, true)
  assert.equal(a.nested, false)
  assert.equal(a.rolloutRoot, R('A'), 'no A-rollout yet (exit 4): the toplevel stands in')
  assert.equal(a.selfRollout.exit, 4)
  assert.match(a.selfRollout.stderr, /no rollout clone at .*\/A-rollout yet/)
  assert.equal(a.github, 'fixture/a')
  assert.equal(a.origin, 'git@github.com:fixture/a.git')
  assert.deepEqual(a.declaredBy, ['Crowned One'])
  // The stand-in for exit 4 is the peer it becomes: schedule § 0's --ensure clones A-rollout at origin/main, so the
  // in-place main ahead of it blocks only on a cited path (case 16 runs pushed-base.sh that way). The unfinished-rollout
  // refusal is the project's own (ADR 0064): it sits on the project row, never the repo row. R1 has never started, so
  // it is refused without --regenerate; only a rollout that has run is joined (ADR 0078 d6, E1).
  assert.deepEqual(checks(a.blockers), [])
  assert.deepEqual(a.projects.map((x) => [x.project, x.clone, checks(x.blockers)]),
    [['Crowned One', { exit: 0, line: 'default', slug: null }, ['unfinished-rollout']]])
  assert.deepEqual(a.unchecked, [])
  assert.equal(a.defaultBranch, 'main')
  assert.equal(a.defaultBranchSource, 'remote')
  assert.equal(a.unpushed.length, 1)
  assert.equal(a.unpushed[0].clone, R('A'))
  assert.equal(a.unpushed[0].ahead, 1)
  assert.equal(a.unpushed[0].basis, 'remote')
  assert.deepEqual(a.unpushed[0].touched, ['a.txt'])
  assert.equal(a.unpushed[0].cloneRooted, true)
  assert.equal(a.unpushed[0].blocks, false)
  assert.match(a.unpushed[0].commits[0], /feat: local only/)
  assert.deepEqual(a.verifier, { command: 'make test', source: 'Makefile' })
  assert.equal(a.unfinishedRollout.length, 1)
  assert.equal(a.unfinishedRollout[0].project, 'Crowned One')
  assert.equal(a.unfinishedRollout[0].verdict, 'refuse')
  assert.equal(a.unfinishedRollout[0].line, `refuse ${R1}`)
  assert.equal(a.unfinishedRollout[0].exit, 3)

  const sub = repoAt(j, R('A/sub'))
  assert.equal(sub.nested, true)
  assert.equal(sub.toplevel, R('A'))
  assert.equal(sub.rolloutRoot, R('A'), 'the self-rollout check runs on the declared path itself; with no clone yet the toplevel stands in')
  assert.equal(sub.selfRollout.exit, 4)
  for (const k of ['origin', 'github', 'landingRegister', 'defaultBranch', 'unpushed', 'verifier', 'unfinishedRollout', 'blockers']) {
    assert.deepEqual(sub[k], a[k], `A/sub shares A's ${k}`)
  }

  const b = repoAt(j, R('B'))
  assert.deepEqual(b.declared, ['~/repos/B/'])
  assert.equal(b.rolloutRoot, R('B'), 'a declared trailing slash: rolloutRoot is realpath\'d, as path is')
  assert.deepEqual(checks(b.blockers), ['landing-register', 'no-verifier'])
  assert.deepEqual(b.landingRegister, { exit: 3, line: 'listed fixture/b: fixture listing' })
  assert.equal(b.blockers[0].why, 'listed fixture/b: fixture listing')
  assert.equal(b.verifier, null)
  assert.ok(b.unpushed.every((u) => u.ahead === 0 && !u.blocks), 'B is in sync')

  const c = repoAt(j, R('C'))
  assert.deepEqual(c.declared, [`${R('C')}/`, '~/repos/C'], 'two spellings of one repo, deduped, both kept')
  assert.equal(c.rolloutRoot, R('C'))
  assert.deepEqual(c.blockers, [])
  assert.equal(c.unpushed[0].ahead, 1)
  assert.equal(c.unpushed[0].threadOnly, true)
  assert.equal(c.unpushed[0].contentOnOrigin, false, "THREAD.md's own content is not on origin")
  assert.equal(c.unpushed[0].blocks, false)
  assert.deepEqual(c.verifier, { command: 'npm test', source: 'package.json' })

  const d = repoAt(j, R('D'))
  assert.deepEqual(checks(d.blockers), [], 'a stand-in for exit 4 is a peer, so even an ahead set touching no file does not block')
  assert.equal(d.unpushed[0].ahead, 1)
  assert.deepEqual(d.unpushed[0].touched, [])
  assert.equal(d.unpushed[0].cloneRooted, true)
  assert.equal(d.unpushed[0].blocks, false)
  assert.deepEqual(d.verifier, { command: 'poetry run pytest', source: 'pyproject.toml' })

  const e = repoAt(j, R('E'))
  assert.deepEqual(checks(e.blockers), ['no-github-origin'], 'no GitHub origin: self-rollout exit 5 adds no blocker of its own')
  assert.equal(e.selfRollout.exit, 5)
  assert.equal(e.rolloutRoot, R('E'))
  assert.equal(e.github, null)
  assert.equal(e.landingRegister.exit, 4)
  assert.deepEqual(e.verifier, { command: 'make check', source: 'CLAUDE.md' })

  const f = repoAt(j, R('F'))
  assert.deepEqual(checks(f.blockers), ['self-rollout'])
  assert.equal(f.selfRollout.exit, 3)
  assert.match(f.selfRollout.stderr, /F-rollout is not a usable rollout clone/)
  assert.equal(f.rolloutRoot, R('F'), 'the later checks still run on the toplevel')
  assert.deepEqual(f.verifier, { command: 'make test', source: 'Makefile' })

  const g = repoAt(j, R('G'))
  assert.equal(g.selfRollout.exit, 0)
  assert.equal(g.rolloutRoot, R('G-rollout'))
  assert.deepEqual(checks(g.blockers), [], 'clone-rooted: the primary\'s ahead commit is a peer\'s, no blocker')
  assert.deepEqual(g.unpushed.map((u) => [u.clone, u.ahead, u.cloneRooted, u.blocks]),
    [[R('G-rollout'), 0, false, false], [R('G'), 1, true, false]])

  const missing = repoAt(j, R('missing'))
  assert.equal(missing.exists, false)
  assert.equal(missing.git, null)
  assert.deepEqual(missing.blockers, [])
  assert.deepEqual(missing.unchecked, CHECKS.map((check) => ({ check, why: 'missing' })))
  const plain = repoAt(j, R('plain'))
  assert.equal(plain.exists, true)
  assert.equal(plain.git, false)
  assert.deepEqual(plain.blockers, [])
  assert.deepEqual(plain.unchecked, CHECKS.map((check) => ({ check, why: 'not a git repo' })))
  assert.equal(j.counts.repos, 10)
})

// ---- 5. ssh BatchMode -------------------------------------------------------------------------------------------
test("5. ssh: BatchMode unless the caller or the repo names its own ssh command; a hook's GIT_DIR is scrubbed", () => {
  const run = online()
  ok(run)
  const lines = run.ssh
  assert.ok(lines.length >= 5, `the fake ssh served the online run: ${lines.join(' | ')}`)
  const forB = lines.filter((l) => l.includes("'fixture/b.git'"))
  assert.equal(forB.length, 1, 'one ls-remote for B')
  assert.ok(!forB[0].includes('-o BatchMode=yes'), "B's core.sshCommand is left alone")
  for (const l of lines.filter((x) => !forB.includes(x))) assert.ok(l.includes('-o BatchMode=yes'), `BatchMode: ${l}`)
  // The same run with a hook-exported GIT_DIR (repo B's, a throwaway fixture repo): every probe still reads its own repo.
  const own = scan(V1, [], { GIT_SSH_COMMAND: path.join(S, 'bin', 'ssh'), GIT_DIR: path.join(R('B'), '.git') })
  ok(own)
  assert.ok(own.ssh.length >= 5)
  for (const l of own.ssh) assert.ok(!l.includes('BatchMode'), `the caller's GIT_SSH_COMMAND is left alone: ${l}`)
  assert.deepEqual(own.json.repos, run.json.repos, 'GIT_DIR never reaches a probe')
})

// ---- 6. --offline -----------------------------------------------------------------------------------------------
test('6. --offline: no remote is asked; the cached origin/HEAD and the last fetch stand in', () => {
  const run = offline()
  const j = ok(run)
  assert.deepEqual(run.ssh, [])
  assert.equal(j.offline, true)
  const a = repoAt(j, R('A'))
  assert.equal(a.defaultBranch, 'main')
  assert.equal(a.defaultBranchSource, 'cached')
  assert.equal(a.unpushed[0].basis, 'last-fetch')
  assert.deepEqual(checks(a.blockers), [])
  assert.deepEqual(checks(a.projects[0].blockers), ['unfinished-rollout'])
  assert.equal(a.unpushed[0].cloneRooted, true)
})

// ---- 7. Timeout and deadline ------------------------------------------------------------------------------------
function gone(pid) {
  for (let i = 0; i < 40 && alive(pid); i++) sleep(50)
  return !alive(pid)
}
// The pid the fake ssh recorded, or 0 when it never started (or died before its write landed).
const hangPid = () => (fs.existsSync(HANG_PID) ? Number(fs.readFileSync(HANG_PID, 'utf8').trim()) || 0 : 0)
// One V3 scan per bound in `bounds` until the fake ssh has started within it: on a loaded machine (a full `make
// test` beside other verifiers) git can reach the bound before it has spawned ssh, and then there is no hung
// grandchild to kill. Returns the last run and the bound it ran under.
function hangScan(bounds, argsFor) {
  let run, bound
  for (bound of bounds) {
    fs.rmSync(HANG_PID, { force: true })
    run = scan(V3, argsFor(bound))
    if (hangPid()) break
  }
  return { run, bound }
}

test('7a. --timeout: a hung remote is killed with its whole group and the cached default branch stands in', () => {
  const { run, bound } = hangScan([1, 2, 4], (t) => ['--timeout', String(t)])
  const j = ok(run)
  // Well under the fake ssh's 30 s sleep, on the scan's own clock: the timeout ended the probe, not the sleep. The
  // other probes' time is load, so a tighter bound only measures the machine.
  assert.ok(j.elapsedMs < 20000, `elapsedMs ${j.elapsedMs} at --timeout ${bound}`)
  const h = repoAt(j, R('H'))
  assert.ok(h.errors.some((e) => e.check === 'default-branch' && /timeout/.test(e.error)), JSON.stringify(h.errors))
  assert.equal(h.defaultBranch, 'main')
  assert.equal(h.defaultBranchSource, 'cached')
  assert.equal(j.deadlineHit, false)
  assert.ok(hangPid() > 0, `the fake ssh ran within --timeout ${bound}`)
  assert.ok(gone(hangPid()), 'the ssh grandchild is gone')
})

test('7b. --deadline: probes in flight at the deadline are killed and the run still reports', () => {
  const { run, bound } = hangScan([2, 4, 8], (d) => ['--timeout', '30', '--deadline', String(d)])
  const j = ok(run)
  // The documented bound on the scan's own clock (from its START, so interpreter start-up stays out): the deadline,
  // the 1 s kill grace and the 2 s reap bound, plus 1 s of slack.
  assert.ok(j.elapsedMs < bound * 1000 + 4000, `elapsedMs ${j.elapsedMs} at --deadline ${bound}`)
  assert.equal(j.deadlineHit, true)
  const h = repoAt(j, R('H'))
  assert.ok(h.errors.some((e) => e.check === 'default-branch' && /deadline/.test(e.error)), JSON.stringify(h.errors))
  assert.ok(h.unchecked.some((u) => u.why === 'deadline'), JSON.stringify(h.unchecked))
  assert.ok(hangPid() > 0, `the fake ssh started before --deadline ${bound}`)
  assert.ok(gone(hangPid()), 'the ssh grandchild is gone')
})

test('7c. --deadline 0: no subprocess at all, and the vault sections stay complete', () => {
  fs.rmSync(path.join(S, 'git-called'), { force: true })
  const run = scan(V1, ['--deadline', '0'], { PATH: `${path.join(S, 'shim')}:${env.PATH}` })
  const j = ok(run)
  assert.ok(!fs.existsSync(path.join(S, 'git-called')), 'git never ran')
  assert.deepEqual(run.ssh, [])
  assert.equal(j.deadlineHit, true)
  for (const r of j.repos) {
    const why = r.exists ? 'deadline' : 'missing'
    assert.deepEqual(r.unchecked, CHECKS.map((check) => ({ check, why })), r.path)
    assert.deepEqual(r.blockers, [], r.path)
    for (const k of ['git', 'toplevel', 'rolloutRoot', 'github', 'defaultBranch', 'verifier']) assert.equal(r[k], null, `${r.path} ${k}`)
  }
  for (const r of j.rollouts) {
    assert.equal(r.summary, null)
    assert.equal(r.error, 'deadline')
  }
  const full = ok(online())
  for (const k of ['projects', 'tasks', 'unhomed', 'deadlines', 'skipped', 'unreadTasks']) assert.deepEqual(j[k], full[k], k)
  assert.deepEqual(j.rollouts.map(({ summary, error, ...rest }) => rest), full.rollouts.map(({ summary, error, ...rest }) => rest))
})

test('7d. SIGTERM: every live probe group is killed, then the scan exits 130', async () => {
  fs.rmSync(HANG_PID, { force: true })
  const child = spawn('python3', [SCRIPT, '--vault', V3, '--today', TODAY, '--timeout', '30', '--deadline', '30'],
    { cwd: S, env, stdio: 'ignore' })
  const exited = new Promise((resolve) => child.on('exit', (code, signal) => resolve({ code, signal })))
  for (let i = 0; i < 300 && !hangPid(); i++) await new Promise((r) => setTimeout(r, 50))
  const pid = hangPid()
  assert.ok(pid > 0, 'the fake ssh started')
  child.kill('SIGTERM')
  assert.deepEqual(await exited, { code: 130, signal: null })
  assert.ok(gone(pid), 'the ssh grandchild is gone')
})

// ---- 8. Vault-level unreadable ------------------------------------------------------------------------------------
test('8. an unreadable note under Work/Tasks is reported once, and status and unfinished-rollout are not run', { skip: ROOT_USER && 'root reads a chmod-000 file' }, () => {
  const run = scan(V2)
  const j = ok(run)
  assert.deepEqual(j.vaultErrors, [{ kind: 'unreadable-tasks-notes', notes: ['Work/Tasks/Archive/locked.md'],
    skips: ['rollout status', 'unfinished-rollout'] }])
  assert.deepEqual(j.rollouts.map((r) => [r.slug, r.summary, r.error]), [['v2-rollout', null, 'vault']])
  const c = repoAt(j, R('C'))
  assert.ok(c.unchecked.some((u) => u.check === 'unfinished-rollout' && u.why === 'vault'), JSON.stringify(c.unchecked))
  assert.deepEqual(c.unfinishedRollout, [])
  assert.deepEqual(j.skipped, [{ note: 'Work/Tasks/Archive/locked.md', why: 'unreadable' }])
  // An Archive/ note is never a task, so an unreadable one there is no unreadTasks row.
  assert.deepEqual([j.unreadTasks, j.counts.unreadTasks], [[], 0])
  assert.ok(!run.stdout.includes('Traceback'))
  assert.equal(j.tasks.length, 1)
})

test('8b. a task note directly in Work/Tasks that cannot be read is an unreadTasks row, an upper-case .MD included', () => {
  const run = scan(V2B)
  const j = ok(run)
  // The dangling symlink will not open: the Tasks-dir pre-check names it, and it is skipped as `unreadable`.
  assert.deepEqual(j.vaultErrors, [{ kind: 'unreadable-tasks-notes', notes: ['Work/Tasks/gone.md'],
    skips: ['rollout status', 'unfinished-rollout'] }])
  const bar = { note: 'Work/Tasks/Bar.MD', why: 'frontmatter does not parse (line 7, next_action)' }
  assert.deepEqual(j.skipped, [bar, { note: 'Work/Tasks/gone.md', why: 'unreadable' }])
  // Its slug is the basename less its extension, whatever the extension's case.
  assert.deepEqual(j.unreadTasks, [{ slug: 'Bar', ...bar }, { slug: 'gone', note: 'Work/Tasks/gone.md', why: 'unreadable' }])
  assert.deepEqual([j.counts.skipped, j.counts.unreadTasks], [2, 2])
  assert.deepEqual(j.tasks.map((t) => t.slug), ['v2b-task'])
  assert.ok(!run.stdout.includes('Traceback'))
})

// ---- 9. Read-only -------------------------------------------------------------------------------------------------
test('9. read-only: nothing under HOME (the repos and their refs included) or the vault changes; no bytecode', () => {
  ok(online())
  ok(offline())
  assert.ok(!('PYTHONDONTWRITEBYTECODE' in env), 'the runs leave bytecode to the script')
  const after = [snap(HOME), snap(V1)]
  assert.deepEqual(after, BEFORE)
  assert.deepEqual(pycache(), PYCACHE_BEFORE, 'no bytecode written beside the scripts')
})

// ---- 10. Determinism ----------------------------------------------------------------------------------------------
test('10. determinism: two online runs are byte-equal once elapsedMs is dropped', () => {
  const strip = (run) => { const j = ok(run); delete j.elapsedMs; return JSON.stringify(j) }
  assert.equal(strip(scan(V1)), strip(online()))
})

// ---- 11. Usage and defaults ---------------------------------------------------------------------------------------
test('11. usage: an unknown flag is exit 2 with one line, a missing vault exit 3; the defaults bound the minute', () => {
  const bad = scan(V1, ['--bogus'])
  assert.equal(bad.status, 2)
  assert.equal(bad.stdout, '')
  const lines = bad.stderr.split('\n').filter(Boolean)
  assert.equal(lines.length, 1, bad.stderr)
  assert.match(lines[0], /^estate-scan: /)
  const none = scan(path.join(S, 'no-vault'))
  assert.equal(none.status, 3)
  assert.match(none.stderr, /^estate-scan: /)
  const j = ok(online())
  assert.deepEqual(j.limits, { deadline: 40, timeout: 10, jobs: 8 })
  assert.equal(j.schema, 1)
  assert.equal(j.today, TODAY)
  assert.equal(j.vault, V1)
  assert.equal(j.deadlineHit, false)
  assert.deepEqual(j.vaultErrors, [])
})

// ---- 12. The verifier: § 2.5 step 1's section, the agent docs' imports, a live rollout's verifier ------------------
test("12. verifier: a section, an AGENTS.md import or a Tests: line is the model's to read; a rollout's verifier: is its own repo's", () => {
  const j = ok(lab())
  const SECTION = { command: null, source: 'CLAUDE.md section' }
  // VH and VS have nothing but the heading (`## Verifier`, `### Tests`): no code, no `Tests:` line.
  for (const name of ['VV', 'VT', 'VI', 'VL', 'VH', 'VS']) {
    const r = repoAt(j, R(name))
    assert.deepEqual(r.verifier, SECTION, `${name}: ${JSON.stringify(r.verifier)}`)
    assert.ok(!checks(r.blockers).includes('no-verifier'), `${name} has no no-verifier blocker`)
  }
  assert.deepEqual(repoAt(j, R('VJ')).verifier, { command: 'make verify', source: 'docs/agents.md' },
    "an imported file's Verifier: line names that file")
  const vr = repoAt(j, R('VR'))
  assert.deepEqual(vr.verifier, { command: 'python3 -m unittest discover -s tests', source: `rollout ${RV}` },
    "a live rollout on the same root gives its verifier: before the section reading")
  assert.ok(!checks(vr.blockers).includes('no-verifier'))
  const vn = repoAt(j, R('VN'))
  assert.equal(vn.verifier, null, 'an import outside the repo is never followed')
  assert.deepEqual(vn.blockers.filter((b) => b.check === 'no-verifier'),
    [{ check: 'no-verifier', why: 'no verifier detected (schedule § 2.5)' }])
  // A live rollout's verifier: belongs to the repo whose toplevel its Project root is, exactly: the nested repo
  // takes its own, and the parent takes neither the nested repo's nor the one rooted at its plain docs/ directory.
  const inner = repoAt(j, R('NP/inner'))
  assert.deepEqual(inner.verifier, { command: 'swift test', source: `rollout ${RN}` })
  assert.ok(!checks(inner.blockers).includes('no-verifier'))
  const parent = repoAt(j, R('NP'))
  assert.equal(parent.verifier, null, `a parent repo never takes a rollout rooted below its toplevel: ${JSON.stringify(parent.verifier)}`)
  assert.deepEqual(parent.blockers.filter((b) => b.check === 'no-verifier'),
    [{ check: 'no-verifier', why: 'no verifier detected (schedule § 2.5)' }])
})

// ---- 13. Unpushed: content already on origin -----------------------------------------------------------------------
test('13. unpushed: a commit landed by squash, and one beyond THREAD.md landed by squash, carry contentOnOrigin and do not block', () => {
  const j = ok(lab())
  const q = repoAt(j, R('Q'))
  assert.deepEqual(q.unpushed.map(({ commits, ...u }) => u), [{ clone: R('Q'), ahead: 1, basis: 'remote', touched: ['q.txt'],
    threadOnly: false, contentOnOrigin: true, cloneRooted: false, blocks: false }])
  assert.ok(!checks(q.blockers).includes('unpushed-default'))
  const m = repoAt(j, R('M'))
  assert.deepEqual(m.unpushed.map(({ commits, ...u }) => u), [{ clone: R('M'), ahead: 1, basis: 'remote',
    touched: ['THREAD.md', 'm.txt'], threadOnly: false, contentOnOrigin: true, cloneRooted: false, blocks: false }])
  assert.ok(!checks(m.blockers).includes('unpushed-default'))
  // Every non-blocking ahead row, here and in V1, carries the reason it does not block.
  for (const row of [...j.repos, ...ok(online()).repos].flatMap((r) => r.unpushed)) {
    if (row.ahead && !row.blocks) assert.ok(row.threadOnly || row.contentOnOrigin || row.cloneRooted, JSON.stringify(row))
  }
})

// ---- 14. Phase membership: the filename prefix, never the phase: key -----------------------------------------------
test('14. phases: openTasks counts the open tasks named <slug>-p<N>-, so -p1- never reaches -p10- and 3.5 and 3.50 stay apart', () => {
  const j = ok(lab())
  const counts = Object.fromEntries(proj(j, 'Phase Lab').phases.map((p) => [p.slug, p.openTasks]))
  assert.deepEqual(counts, {
    'phase-lab-odd': null, // no `-p<N>-` in its name: no members
    'phase-lab-p1-start': 2, // a and b (b's `phase: 10` is not membership); c is done; plugin-… and t-… never match
    'phase-lab-p10-later': 1,
    'phase-lab-p3.5-half': 1,
    'phase-lab-p3.50-other': 1,
  })
  assert.equal(proj(j, 'Phase Lab').phases.find((p) => p.slug === 'phase-lab-p3.50-other').phase, '3.50',
    'phase is the `phase:` key as written')
})

// ---- 15. The env scrub when its probe fails --------------------------------------------------------------------------
test("15. a failed `git rev-parse --local-env-vars` still scrubs a hook's GIT_DIR from every probe", () => {
  const run = scan(V1, [], { PATH: `${path.join(S, 'shim-noenv')}:${env.PATH}`, GIT_DIR: path.join(R('B'), '.git') })
  assert.deepEqual(ok(run).repos, ok(online()).repos, 'GIT_DIR never reaches a probe')
})

// ---- 16. Parity with pushed-base.sh ----------------------------------------------------------------------------------
// pushed-base.sh is the gate the scan restates: run it on copies of the fixtures (it fetches, so never on the repos
// the read-only case 9 snapshots) as schedule § 0 runs it, and hold every ahead row's blocks to its exit 3, and each
// non-blocking reason to its note. A, C, D, Q and M have no rollout clone (self-rollout exit 4), so it runs on a
// fresh clone of origin, the clone --ensure would make, with `--also` the copy of the ahead in-place checkout; K runs
// on copies of its clone and its twin, `--also` the twin.
test('16. parity: the scan blocks exactly where pushed-base.sh exits 3 as schedule § 0 runs it, and names the same reason where it does not', () => {
  const PUSHED_BASE = path.join(root, 'skills', '_shared', 'scripts', 'pushed-base.sh')
  const rows = Object.fromEntries([...ok(online()).repos, ...ok(lab()).repos].map((r) => [r.path, r]))
  // Each fixture's pushed-base exit, and for a non-blocking one the row's reason and pushed-base's note for it.
  const PEER = /is a peer of the clone-rooted Project root .*: not a blocker \(ADR 0042\)/
  const want = { A: [0, 'cloneRooted', PEER], D: [0, 'cloneRooted', PEER],
    C: [0, 'threadOnly', /touching only THREAD\.md: not a blocker/],
    Q: [0, 'contentOnOrigin', /, but their content is already on origin/],
    M: [0, 'contentOnOrigin', /beyond THREAD\.md their content is already on origin/], K: [3] }
  for (const [name, [exit, reason, note]] of Object.entries(want)) {
    const twin = path.join(S, 'parity', name)
    const clone = `${twin}-rollout`
    fs.cpSync(R(name), twin, { recursive: true })
    if (fs.existsSync(R(`${name}-rollout`))) {
      fs.cpSync(R(`${name}-rollout`), clone, { recursive: true })
    } else {
      assert.equal(rows[R(name)].selfRollout.exit, 4, `${name}: no rollout clone yet`)
      git(['clone', '-q', path.join(S, 'remotes', 'fixture', `${name.toLowerCase()}.git`), clone])
      git(['-C', clone, 'remote', 'set-url', 'origin', `git@github.com:fixture/${name.toLowerCase()}.git`])
    }
    const r = spawnSync('bash', [PUSHED_BASE, '--also', twin, clone, 'main'], { encoding: 'utf8', cwd: S, env, timeout: 60000 })
    assert.equal(r.status, exit, `${name}: pushed-base exit ${r.status}: ${r.stderr}`)
    const ahead = rows[R(name)].unpushed.filter((u) => u.ahead)
    assert.equal(ahead.length, 1, `${name} has one ahead row: ${JSON.stringify(rows[R(name)].unpushed)}`)
    const row = ahead[0]
    assert.equal(row.blocks, r.status === 3, `${name}: blocks ${row.blocks}, pushed-base exit ${r.status}`)
    assert.equal(checks(rows[R(name)].blockers).includes('unpushed-default'), r.status === 3, `${name}: the blocker`)
    if (row.blocks) continue
    assert.equal(row[reason], true, `${name}: the non-blocking row names its reason: ${JSON.stringify(row)}`)
    assert.match(r.stderr, note, name)
  }
})

// ---- 17. Clones: a clone's own ahead set, and a stale clone --------------------------------------------------------
test("17. clones: a clone's own ahead set keeps the strict rule; a stale clone lacking a declared seat is no refusal", () => {
  const j = ok(lab())
  const k = repoAt(j, R('K'))
  assert.equal(k.selfRollout.exit, 0)
  assert.equal(k.rolloutRoot, R('K-rollout'))
  assert.deepEqual(checks(k.blockers), ['unpushed-default'])
  assert.deepEqual(k.unpushed.map((u) => [u.clone, u.ahead, u.touched, u.cloneRooted, u.blocks]),
    [[R('K-rollout'), 1, [], false, true], [R('K'), 0, [], false, false]], 'an ahead set touching no file blocks')
  // The review's reproduction: --resolve never fetches, so a seat pushed since the clone was made is a note, and the
  // clone's toplevel is still the root every later check reads.
  const st = repoAt(j, R('ST/newseat'))
  assert.equal(st.selfRollout.exit, 0, st.selfRollout.stderr)
  assert.match(st.selfRollout.stderr, /note: .*\/ST-rollout has no newseat yet/)
  assert.equal(st.rolloutRoot, R('ST-rollout/newseat'))
  assert.deepEqual(st.blockers, [])
  assert.deepEqual(st.unchecked, [])
  assert.deepEqual(st.unpushed.map((u) => [u.clone, u.ahead]), [[R('ST-rollout'), 0], [R('ST'), 0]])
  assert.deepEqual(st.verifier, { command: 'make test', source: 'Makefile' })
})

// ---- 18. still_to_start: the Pre-flight's exception to § In flight -------------------------------------------------
// schedule § 1.5 (ADR 0047) grades a carried task still queued on a supersede: open, its `rollout:` naming the rollout
// being superseded. still_to_start reads the status as NA.status_of does and folds the link and the prior with
// _link_key, which must stay estate-rank's slug_key byte for byte: rank, slices and record read still_to_start, and
// preflight matches candidates by slug_key, so the two folds may never drift apart. Both are loaded by path; importing
// either script runs nothing and writes no bytecode.
test('18. still_to_start: open and linked to the rollout being superseded, under the slug fold; anything else is not', () => {
  const PY = `
import importlib.util, json, sys
sys.dont_write_bytecode = True
def load(name, path):
    s = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m
m, er = load("thread_estate_scan", sys.argv[1]), load("thread_estate_rank", sys.argv[2])
rows = json.loads(sys.argv[3])
folds = [v for _, link, sup in rows for v in (link, sup)] + json.loads(sys.argv[4])
print(json.dumps({"got": [m.still_to_start(st, link, sup) for st, link, sup in rows],
                  "drift": [[v, m._link_key(v), er.slug_key(v)] for v in folds if m._link_key(v) != er.slug_key(v)]}))
`
  const rows = [
    ['open', 'prior', 'prior', true],
    ['open', 'Work/Tasks/Prior.md', 'prior', true],
    ['open', '[[Work/Tasks/Prior.md|x]]', 'prior', true],
    ['open', 'PRIOR', 'prior', true],
    ['open', 'prior', '[[prior]]', true],
    ['open', 'prior', '~/repos/obsidian/Work/Tasks/prior.md', true],
    ['open', 'prior#Queue', 'Prior', true],
    ['in_progress', 'prior', 'prior', false],
    ['review', 'prior', 'prior', false],
    ['', 'prior', 'prior', false],
    [null, 'prior', 'prior', false],
    ['open', 'prior', '', false],
    ['open', 'prior', null, false],
    ['open', 'other', 'prior', false],
    ['open', 'prior-2', 'prior', false],
    ['open', '', 'prior', false],
    ['open', null, 'prior', false],
  ]
  // More values for the fold alone: a backslash path, padding, an empty link, a heading and alias together.
  const extra = ['Work\\Tasks\\Prior.MD', '  [[ prior ]]  ', '[[]]', '[[Prior#Queue|q]]', 'a/b/', '.md', 'x.md.md']
  const RANK = path.join(root, 'skills', '_shared', 'scripts', 'estate-rank.py')
  const r = spawnSync('python3', ['-c', PY, SCRIPT, RANK, JSON.stringify(rows.map((x) => x.slice(0, 3))), JSON.stringify(extra)],
    { encoding: 'utf8', env: { ...base, PYTHONDONTWRITEBYTECODE: '1' } })
  assert.equal(r.status, 0, r.stderr)
  const { got, drift } = JSON.parse(r.stdout)
  rows.forEach((row, i) => assert.equal(got[i], row[3], JSON.stringify(row)))
  assert.deepEqual(drift, [], "estate-scan's _link_key and estate-rank's slug_key fold every value alike")
})

// ---- 19. ownSession: the big-project test (ADR 0061) ----------------------------------------------------------------
// The key wins, read stripped and case-blind; else the first declared repo, in declared order, that is absolute after
// expanduser, a directory, and holds a CONTEXT.md file and a docs/adr/ directory with a `*.md` file. Pure reads, so the
// --deadline 0 run reads it too and the project rows stay equal (7c's form).
test('19. ownSession: the orient: key wins, else a declared repo with its own design record; reads, never a probe', () => {
  const j = ok(scan(V5))
  const own = (name) => proj(j, name).ownSession
  const SMALL = { own: false, by: null, repo: null }
  const want = {
    'Key Own': { own: true, by: 'key', repo: null },
    'Key Upper': { own: true, by: 'key', repo: null },
    'Key Sweep': { own: false, by: 'key', repo: null },
    'Design Full': { own: true, by: 'design record', repo: '~/repos/design-full' },
    'Two Repos': { own: true, by: 'design record', repo: '~/repos/design-full' },
    'Context Only': SMALL,
    'Empty Adr': SMALL,
    'Txt Adr': SMALL,
    'Ctx Dir': SMALL,
    'Missing Repo': SMALL,
    'Rel Repo': SMALL,
    'Key Maybe': { own: true, by: 'design record', repo: '~/repos/design-full', invalid: 'maybe' },
    'Key List': { ...SMALL, invalid: ['own'] },
    'Key Blank': SMALL,
  }
  for (const [name, o] of Object.entries(want)) assert.deepEqual(own(name), o, name)
  assert.equal(j.projects.length, Object.keys(want).length)
  assert.ok(fs.existsSync(path.join(S, 'rel-design', 'docs', 'adr', '0001-x.md')), 'the relative repo would qualify if read from the cwd')
  // --deadline 0 starts no subprocess, and the project rows (ownSession with them) are the online run's.
  fs.rmSync(path.join(S, 'git-called'), { force: true })
  const zero = ok(scan(V5, ['--deadline', '0'], { PATH: `${path.join(S, 'shim')}:${env.PATH}` }))
  assert.ok(!fs.existsSync(path.join(S, 'git-called')), 'git never ran')
  assert.deepEqual(zero.projects, j.projects)
  // Every V1 project is small by the derived test, so its rows gain only that field.
  for (const p of ok(online()).projects) assert.deepEqual(p.ownSession, SMALL, p.name)
})

// ---- E1-E5: two projects' parallel rollouts on one repo, each in its own clone (ADR 0064, D8) ----------------------
const twoClones = once(() => scan(V6))
const projOf = (row, name) => { const p = row.projects.find((x) => x.project === name); assert.ok(p, `${row.path}: a project row ${name}`); return p }
test('E1. B, beside A\'s rollout in D, reads clone project proj-b with the toplevel standing in; A joins its own running rollout', () => {
  const j = ok(twoClones())
  const tb = repoAt(j, R('TB'))
  const b = projOf(tb, 'Proj B')
  assert.deepEqual(b.clone, { exit: 0, line: 'project proj-b', slug: 'proj-b' })
  assert.equal(b.selfRollout.exit, 4, 'no TB-proj-b-rollout yet')
  assert.equal(b.rolloutRoot, R('TB'), 'the toplevel stands in for the would-be clone')
  assert.deepEqual(b.blockers, [], JSON.stringify(b))
  const a = projOf(tb, 'Proj A')
  assert.deepEqual(a.clone, { exit: 0, line: 'default', slug: null })
  assert.equal(a.rolloutRoot, R('TB-rollout'))
  assert.deepEqual(checks(a.blockers), [], 'its own started rollout in D is joined (ADR 0078 d6), no blocker')
})
test('E2. B\'s own clone exists: it is B\'s rolloutRoot and root', () => {
  const b = projOf(repoAt(ok(twoClones()), R('TB2')), 'Proj B')
  assert.deepEqual([b.clone.slug, b.selfRollout.exit, b.rolloutRoot, b.root], ['proj-b', 0, R('TB2-proj-b-rollout'), R('TB2-proj-b-rollout')])
  assert.deepEqual(b.blockers, [])
})
test('E3. D and P_B both taken by other projects: B carries a clone blocker', () => {
  const b = projOf(repoAt(ok(twoClones()), R('TB3')), 'Proj B')
  assert.equal(b.clone.exit, 3)
  assert.match(b.clone.line, /^refuse ra-tb3,rc-tb3$/)
  assert.deepEqual(checks(b.blockers), ['clone', 'unfinished-rollout'], 'with no clone of its own it reads D, where A runs')
  assert.match(b.blockers.find((x) => x.check === 'clone').why, /^\[\[ra-tb3\]\]/, 'its why is the taker, never the refusal\'s task list')
})
test('E4b. a live rollout\'s waitsOn holds only the lines still true (ADR 0078 d7)', () => {
  const rows = ok(twoClones()).rollouts
  assert.deepEqual(rows.find((r) => r.slug === 'ra-tb').waitsOn,
    [{ task: 'ra-tb-t', dependency: 'w-open', project: 'Proj B' }, { task: 'ra-tb-t', dependency: 'w-stale', project: 'Proj B' }])
  assert.deepEqual(rows.find((r) => r.slug === 'rc-tb3').waitsOn, [])
})
test('E4. the repo row keeps the default resolution and carries no project\'s unfinished-rollout refusal', () => {
  const tb = repoAt(ok(twoClones()), R('TB'))
  assert.equal(tb.rolloutRoot, R('TB-rollout'))
  assert.equal(tb.selfRollout.exit, 0)
  assert.deepEqual(checks(tb.blockers), [])
  assert.deepEqual(tb.unfinishedRollout.map((x) => [x.project, x.verdict]), [['Proj A', 'join'], ['Proj B', 'none']],
    'each project checked against its own root')
})
test('E5. <T>-proj-b an unrelated checkout: B\'s clone blocker carries the collision line', () => {
  const b = projOf(repoAt(ok(twoClones()), R('TB4')), 'Proj B')
  assert.deepEqual(checks(b.blockers), ['clone', 'unfinished-rollout'])
  assert.match(b.blockers[0].why, /TB4-proj-b is a checkout \(origin fixture\/elsewhere\)/)
})
