# 0013 — only list items declare gates; prose is commentary

Date: 2026-09-01
Status: accepted
*(Amended 2026-12-03 by p59-2: a top-level list item is a gate only when it starts with its kind, `spend:`,
`credential:` or `irreversible:`; one that names no kind is commentary beside an exact `None`, else a `plan-blocked`
re-plan, never `gate-pending`. See the amendment below.)*

## Context

Observed live 2026-09-01 (chorus-rollout wave 2, runId `wf_e8fc58df-a9e`): the
planner restated two already-approved gates as bullets in `### Gated inputs`,
then added a parenthetical footnote — *(Both restated verbatim from the task
note's "## Approved gates" — no new gates.)*. `parseGatedInputs` treated every
non-blank, non-heading line in the section as a declaration ("bare prose lines
count as declarations — fail-closed in the ambiguous direction"), so the
footnote became a phantom gate with no approved counterpart and the task
returned `gate-pending` — a spurious human pause after every declared gate was
signed off. The workaround (resume with the footnote appended to
`approvedGates`) put non-gate prose into the durable sign-off record. The
original comment optimised for the wrong ambiguity: real plans put commentary,
not gates, in prose.

## Decision

`parseGatedInputs` reads only **top-level** markdown list items (`- ` / `* ` /
`+ ` / `1. ` / `1) ` at indent < 2); non-list prose and nested sub-bullets in
the section are commentary, never a gate (a clean-room review caught that
trimming before the match let an indented sub-bullet footnote reproduce the
live failure). An indented non-list line directly under a gate is a soft-wrap
continuation and is rejoined, so a wrapped spend gate never reaches sign-off
without its mandatory cap. "None" counts only when a line (or bullet) is
exactly `None` — an embellished "None yet, but the deploy step will need
PROD_API_KEY." was a silent fail-open under a prefix match, so anything beyond
the bare word is commentary. Numbered items count because the planner prompt
says "one line per authorisation" — accepting them only moves toward
fail-closed, and markers are stripped before storage so `normalizeGate` (and
its Python mirror `_norm_gate`) stay untouched, in lockstep.

A section with no top-level list items and no exact "None" is unparseable and
returns `null` —
the same fail-closed door as a missing section (`plan-blocked`, ADR 0008's
gate-D path): a gate written only as prose can never silently pass, and a
re-plan under the hardened prompt self-heals into bullets or an explicit
"None". Compensating controls: the planner and plan-reviser prompts demand
bullets-only in the section, and the plan-judge treats non-bullet prose there
as an automatic "changes". Sign-off text stays a durable verbatim-matched
contract — only clean bullet text ever reaches "## Approved gates".

## Rejected

- **Pure bullets-only (prose silently ignored everywhere).** A gate declared
  only as prose sails through unpaused — fail-open on exactly the
  spend/credential/irreversible decisions ADR 0008 exists to keep out of agent
  hands. The engine already refuses to trust the judge alone on this section
  (the missing-section null path), and this would abandon that stance.
- **Bullets-when-present with a prose fallback.** Keeps the spurious-pause bug
  alive for a commentary-only section (a narrower form of the live failure),
  carries the identical mixed-case residual, and adds a second parse mode to
  test.

## Consequences

- A prose-only declaration now costs a plan round (`plan-blocked` → re-plan)
  instead of a bogus human sign-off request; so does an embellished `None`
  ("None — the task is read-only.") that the old prefix match tolerated.
- A column-0 prose line after a bullet is always commentary, never a lazy
  continuation — the live footnote sat at column 0, so wraps must be indented
  to survive; the prompt's one-bullet-per-gate rule makes wrapping rare.
- The residual mixed case — bullets present plus a NEW gate written as prose —
  remains fail-open at the parser; the judge's automatic-"changes" rule on
  non-bullet prose is the control that closes it.
- The prompt-byte change invalidates in-flight rollouts' resume caches
  (planner/judge calls re-run cleanly — cost, not corruption); ship between
  rollouts.
- `reconcile-wave.py` (`cmd_approve_gates`, the pending section) is untouched:
  it parses the machine-written section reconcile itself emits from the
  engine's `gatedInputs` array, which is always bullets.

## Amendment (2026-12-03, p59-2: a list item that names no gate kind is never a gate)

**What happened.** Twice a retry plan's map of how it answered earlier feedback sat after `### Gated inputs`, and the
parser read its bullets as gates. On 2026-09-24 p4-1's plan wrote `None`, a `---` rule, then "How the feedback is
resolved:" with 23 bullets (`R1.1 → …`), and the task halted gate-pending on all of them. On 2026-11-28 p47-16's plan
wrote `None`, then a feedback map whose column-0 bullets were `**Round 1**` to `**Round 3**`; the plan judge approved it
at round 1, the engine stopped the task gate-pending, and it waited four days as a needs-you item with nothing to sign.
The section ends only at the next heading, a bullet beat the `None`, and a column-0 bullet needed no gate kind.

**The rule.** A top-level list item is a gate only when its text starts with one of the three kinds the engine's
`GATE_KIND` names (`spend:`, `credential:`, `irreversible:`): an allowlist. Any other top-level item is never a gate.
Beside an exact `None` it is commentary (the engine logs one line counting such items, its trace). With no exact
`None` the declaration is unparseable: `parseGatedInputs` returns null and the approve path fails closed to
`plan-blocked`, a re-plan, never `gate-pending`, with a diagnosis that names every remedy (a gate's kind, a spend's
split nested two or more spaces under its gate, an exact `None`, a list moved under the `Planned on:` line) and quotes
the items. A kinded item still declares its gate beside a `None`, as before. The plan judge's pricing and bounce read the
kinded items alone, so what it prices is unchanged for every plan.

**The approved-gate exception.** A kindless item that restates a line of the task note's `## Approved gates` (matched
as an approval matches, `normalizeGate`) is that signed gate, so "restate approved gates verbatim" never loops a task:
the vault holds one signed line with no listed kind (`credentials: …`). The planner, the plan reviser and the plan
judge are each told of it in one shared clause (`APPROVED_GATE_RESTATED`), static text that renders no approval: a
signed line keeps the wording it was signed in, and adding a kind to it would make a new gate that pauses a task he
already signed.

**The prompts.** The planner and the plan reviser are told that Gated inputs is the plan's last section with nothing
after its bullets or its `None`, that every top-level bullet in it names its kind (nested sub-bullets take none), and
that a feedback map or any other list goes directly under the `Planned on:` line. The plan judge reads the section to
its end, and a top-level bullet that names no kind, or any list beside an exact `None`, is an automatic `changes`.

**The lead's re-plan route.** `reconcile-rollout.py approve-gates --standing`, the lead's unattended pass over every
gate-pending set-aside (execute § 4.5 step 1.2) and the only door out of gate-pending, sends a note whose pending lines
all name no kind (`gated_inputs.names_kind`, the Python reading of `GATE_KIND`) back `plan-blocked`, its reason under
`## Plan-blocked feedback`, and prints a `re-plan:` line; it is never an `ASK:` line, so never a needs-you item. Four
guards keep today's path: a pending line that names a kind (a mixed list), a serial chain (a Leg declares its gates by
hand and has no planner to send it back to), a `pr:` (a reviser's or Integration's stop has no plan to redo) and a
`## Gate bounce (awaiting sign-off)` section. It drops no gate, because a line with no kind was never one; a real gate
among them is declared again with its kind on the re-plan. The lead drops the task's signed-gate handle and forgets the
slug's judged key, and the existing Automatic retry re-plans it on a fresh call.

**The repeat.** The reason text is fixed but for the lines it quotes, with no stamp or count, so the same pending lines
always hash to the same run sha: a repeat appends no run, its fingerprint equals `auto_retry_sha`, and the lead takes
the task out (the same-feedback take-out, ADR 0070): listed, never asked. Forgetting the judged key is what lets step
1.2 judge the same lines again in the same session.

**The Run record.** The flip writes no event of its own. The stop reads as its earlier `set-aside` line with
`reasonClass: gate`, moved by the `auto-retry` line that follows (the ledger's class stalls, cause cool-down), or by
`take-out` on a repeat; a second `set-aside` line would be counted twice. No new reason class: a format slip in the
engine reads `plan-rejected`, as a missing section and a prose-only one do.

**The boundary.** The engine's agent-reported sites (an implementer's, a reviser's or an integrator's own `gatedInputs`)
keep pausing as today: that is a deliberate stop before a gated action, not a parse of plan text. `GATED_INPUTS_CHECK`
already tells every code-writing agent to name the kind, and the lead route covers the PR-less case where every line
it reported names none.

**Residuals.** (1) An exact `None` followed by a real gate written without a listed kind reads as commentary. Its
controls: the judge's automatic `changes` for any list beside a `None`, every code-writing agent's stop before a gated
action, and the engine's log line as its trace. It is the same class as this ADR's mixed-case residual. (2) A
gate-pending note whose pending lines all name no kind is still listed for sign-off until the lead's next step 1.2
pass, and that pass does not run under a pause, a pause request, a PR hold or a surface wait, nor for a halted rollout
until its reinstate. In that window it is asked in two places, orient-all's sign-off rows (estate-dispatch.py's
`signOffs[]` with `ask: true`) and repair's gate row (its § 2 table, the lines presented verbatim), and reported in
three more (execute § 6.5 (a), status's Needs-you block, and the weekly attention reading's needsYou row through
`unsigned_hold`). None of these readers mirrors this rule, and unfinished-rollout.py's needs-you reader mirrors the
standing verb's spend reading but not this one, on purpose: with the plan-text source closed, the only source left is an
agent's own kindless stop, and mirroring it would touch four more scripts and a Slow-tier suite for that case alone. If
he signs such a line there, bare `approve-gates` records it, and the exception above keeps the restart from pausing
again.
