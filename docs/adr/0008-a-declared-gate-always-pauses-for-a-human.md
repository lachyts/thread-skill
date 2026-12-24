# A declared gate always pauses for a human, even in continuous mode

*(Amended by ADR 0034, 2026-10-13: a gate sets its task aside, never the rollout, and a spend gate
within Lachy's standing approval passes without him.)*
*(Amended by ADR 0063, 2026-11-01: a credential gate that reads as its repo's declared test credential, present in its
declared file, passes without him too.)*
*(Amended 2026-11-05 by p37-4, ADR 0034's amendment of that date: a spend gate whose cap reads is priced from its cap when the full reading refuses it, and a credential gate naming only a declared test Login passes without him too.)*
*(Amended 2026-11-13 by p48-4, ADR 0034's amendment of that date: a spend gate neither the full nor the cap-only reading prices is read at its widest, and passes without him when that is within the limit and the month line.)*
*(Amended 2026-11-26 by p56-6, ADR 0063's amendment of that date: a credential gate naming only its repo's declared metered keys, present in their declared file, passes without him with the spend gate the standing approval signed on the same task that names each key's service.)*
*(Amended 2026-11-29 by p56-7, ADR 0034's amendment of that date: while the standing approval is on, a spend gate that names no amount, or none the pricer can read, is no longer this ADR's climbing automatic `changes` at the plan gate: it goes back to its planner once, then reaches him as gate-pending, never plan-blocked.)*
*(Amended 2026-12-03 by p59-2, ADR 0013's amendment of that date: only a top-level Gated inputs item that starts with its kind (`spend:`, `credential:` or `irreversible:`) is a declared gate; one that names no kind is commentary beside an exact "None", else a plan-blocked re-plan, never a pause, and a gate-pending note whose every pending line names no kind is re-planned by the standing approval, never asked.)*
*(Amended 2026-12-04 by p60-2, ADR 0034's amendment of that date: a gate whose effect can be undone, never a spend, may be signed by Chorus's Upkeep for him, answering repair's fixed sign-off question; its record says so.)*
*(Amended 2026-12-11 by p65-1, ADR 0089's *The gate reading*: the completion ceremony's release step is no task's gated input. It is the repo's own declared command, on that repo's own ruling, run by the engine once at a fixed place, so it asks nothing. A task's plan that declares a production release or merge still stops here as an irreversible action, and no plan of a red release's fix task carries one: that task never runs the command.)*
*(Amended 2026-12-20 by p72-3: a declared read key's read-only read signs at the standing approval. ADR 0063's amendment of that date: a credential gate that names one act, a read-only read made with one declared read key (`read_keys`) and its service, the key present in its declared file, passes without him, each signing a Cleared for you line.)*

Every implementer plan must carry a **Gated inputs** section declaring any human authorisation the
task will need — API spend with a cap, credentials, or an irreversible action — or an explicit
"None". A non-empty declaration always stops that task at the plan-gate for human sign-off,
**regardless of `plan_approval` config or continuous mode**. Approval is written durably into the
task note (the gate, the cap, the sign-off), so re-dispatches and resumes never re-ask. A light
schedule-time sweep complements it: tasks whose notes smell of spend get `plan_approval` forced on,
but the authoritative declaration is the plan's — only the implementer's plan reliably knows the task
needs $30 of Replicate credits.

Decided in the 2026-07-18 grill from the capture "check if there are any gated user inputs … and
approve them as part of the plan before the wave starts the execution". The reactive concept already
existed (input-gated block: the run hits a wall and waits); this makes it predictive without
weakening zero-touch autonomy where autonomy is safe.

## Considered Options

- **Schedule-time detection only** — regex the task notes at planning, approve everything up front in
  the rollout note, engine never pauses. Rejected: detection is guessy, and a gate the implementer
  discovers later still blocks — the feature would promise pre-approval it can't keep.
- **Plan-gate riding `plan_approval`** — gates surface in plans but auto-approve when
  `plan_approval: false`. Rejected: continuous mode could spend money without a human ever seeing a
  number. The whole point of the gate taxonomy is that spend/credentials/irreversibles are decisions
  no agent may make (the same line the harness itself draws).
- **Plan-gate with an unconditional human stop (chosen)** — continuous mode stays zero-touch for
  every task that declares "None", and pauses for exactly the tasks where zero-touch would mean
  unsupervised spending. The trade is a rare, legible interruption in exchange for a hard safety
  property.

## Consequences

- Continuous mode is no longer unconditionally zero-touch: a rollout containing a gated task pauses
  at that task's plan-gate. This is the designed behaviour, not a regression — surface it in the
  dispatch summary so the pause is expected.
- The plan prompt template gains a required section; a plan without it (or with an undeclared gate
  discovered mid-implementation) is a plan-judge `changes`, which on an opus task also triggers
  escalation (ADR 0006).
- Approved gates in the task note become part of the durable contract: `/thread:repair` treats a task
  blocked on an *undeclared* gate as input-gated, and a task re-blocked on an *approved* gate as
  agent-fixable evidence that the implementation ignored its contract.
- The cap in a spend gate is a ceiling the implementer must respect, not a target; blowing it is a
  verifier/review failure, not a re-ask.
