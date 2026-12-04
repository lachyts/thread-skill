# 0083 — Capacity backs off only for strain it can relieve, and by day it protects his Mac

Date: 2026-11-15
Status: accepted (2026-11-16: d2's and d12's reader built by p53-1: the restart hold and the suite stop's label follow Strain, a
fault is said and never obeyed; the `signals.fault`/`holder`/`shares`, `budget` and slot-peaks.json contract written in
execute away.md § Capacity; the writer is Chorus's, chorus-p109-2. d4's Run record built by p53-2: slot-taken's `cap`
carries the budget in force and the task's Weight (the built-in 3 GB and 2 cores, DfL 8, until p53-3 replaced it), and
slot-freed each Slot's peak from slot-peaks.json, read per task, and the contract's writer duty for slot-peaks.json
(rewritten at least once every 2 minutes while it holds an entry). d4's Weight and DfL 8 and 9 built by p53-3: the
repo's estimate as rollouts.toml's `weight_mem_gb` and `weight_cores` (schema 6, per repo, built-in 3 and 2); the
measure, the upper quartile of the per-task peaks of the project and `scope:` over 30 days once 3 tasks have one,
floored at 0.1; slot-taken's `cap.weight` records it, and status gives each queued row its Weight and its source. d4's
admission and DfL 11, 13 and 14 built by p53-4: while a fresh reading in force carries `budget`, `next` and a Leg's
claim admit a start only when the Weights running across the Mac plus its own fit the budget in memory and in cores
(compared to 2 places), behind `capacity_max` as the hard count (`trickle.limit`, `trickle.awayCap`, status and the
Leg gate read it); one task always fits on a Mac where nothing is counted and the fair share kept nothing for another
rollout; the fair share keeps room for the waiting rollout's next item; claims, waiting records and the Leg lease carry
the Weight they hold; hold lines name memory or cores short; and with no usable budget every count runs exactly as
before. "A full suite counts its own Weight" is read as a record-only `runningWeight` on suite-started and suite-ended
(an integration or race suite adds its task's latest slot-taken Weight, a completion suite the built-in), admission
unchanged. DfL 13's evidence: slot-taken's `cap` adds `max` (capacity_max) on a Slot the budget admitted, and
idle-slots a `bound` (`count`, `memory`, `cores` or `memory and cores`) and, on a count hold, `fits` (p57-5); `n`
stays C, and since p53-2 and p53-3 wrote `budget` on every slot-taken while C admitted, `max`, never `budget`, marks
budget admission. Technical calls made for
Lachy, each his to overturn: a head waiter that would fit only once a serial chain ends is passed over (it can starve
while chains keep cycling; one heavier than the whole budget is reachable once no other chain lives); a Leg claim whose
need beyond what its chain holds is 0 in both parts is never held by the weight; Legs keep p44-2's turns in the
weighted view (the Mac can run over the budget by a later chain's 3 GB session until its turn); a Leg counted for its
session alone holds 0 in the weighted share; and an idle Leg session weighs the built-in, never its last claim
(parallel throughput is kept, and a heavy chain's next claim waits for its reserved turn and a drain). p61-1
(2026-12-05) overturns the first of these calls for a parallel rollout holding nothing on the Mac, on the task's
Decided for you (ADR 0054: a rollout with nothing running gets a floor of one start), after a Live Visuals Lab rollout
weighed at 5.9 cores started nothing for six hours on 26 Nov 2026 while Strain had halved the budget to 6 cores beside a
Leg session's 2: such a rollout's first item contends at its floor, per part its Weight capped at the budget less the
chains' floors in the view (never clamped, so a part may read 0 or below), compared in every part, so where it caps the
Weight (a part of 0 or below included) it admits only while the Mac holds no more than the chains' floors there.
It is always reachable: a share grant takes its whole Weight (so two idle rollouts are never granted on one floor), a
reserve its floor, and the caller's own first item is admitted at its floor after its whole Weight and one task always
fits; once it holds a place its next items weigh their whole Weight, and a rollout holding a place, or a Leg, is still
passed over as above. Technical call made for Lachy, his to overturn: memory and cores are both capped so (the Mac runs
over the budget by the Weight less the floor until that one task ends), as one task always fits already runs memory
over the budget on an empty Mac (DfL 11), with Strain's memory freeze and suite stop the guard. Its finding on the
Weight: the 5.9 cores are the verifier's parallel `node --test` peak, the upper quartile of the per-task Slot peaks,
faithful to d4's "at its heaviest", and are kept; a sustained measure would be Chorus's writer's change, and the floor
makes the Weight harmless for a rollout's first start. Its third question, whether a rollout held this long should say so
on the Stage as a quiet line, needs no change: the wait is now bounded, and the hold line already names its reason. The Waiting
list's room (`unfinished-rollout.py waiting`) reads the budget since p57-6: capacity_max as its count, its room also
held to the budget less the Weights running (a place at the built-in each, one always on an empty Mac), and `next` the
first unheld chain whose next Leg's Weight fits; `cap.n` stays C. d4's reading and tuning, and DfL 13's, built by p53-5:
the weekly Reflection's score reads the budget (`budget`: the Mac-wide cap's held time split by idle-slots' `bound`, the
part held longest named `short`, and the Slots the budget admitted) and binds budget-bound when the budget's bounds held
at least as long as C or the Trickle did; it reads each kind's measured Weight beside the repo's estimate (`weights`).
A Tuning may raise `capacity_max` (into `[defaults]`) and move a repo's Weight estimate (into its repo table), raising the
file's `schema` line in the same edit. A capacity_max raise (budget-count-raise) carried a caution until p57-5: DfL
13's green Mac could not be read from the record, since `next` tests the count before the Weight. p57-5 built the
reading: at a count hold `next` tests the held row's Weight too, as a pure read, and stamps the marker's `fits` (it fit
the budget, by the budget and never by one task always fits); score.py splits the count's held time by it
(`budget.countHeldHours`: fits, full, not recorded, a line from before p57-5 being not recorded), and the raise drops
its caution when the record shows room, the Weight fitting for most of the count's held time; else it keeps the
caution, the split in its text, and Lachy decides it as a held trade on the weekly decision task. An uncautioned raise
lands through the weekly reading, and since capacity_max is one value for the Mac while agreement is per repo, it
lands once per Reflection across repos (span's land list and tune.py's check (4) alike). Technical calls made for
Lachy by p57-5, each his to overturn: (1) the record shows room when the Weight fit for strictly more than half of the
count's held time, not-recorded time counted against; (2) agreement counts only Reflections whose record showed room:
an earlier `budget-count-raise` line held on the caution or on a partial window does not count toward the three, so
the first landing rests on three records that show the count binding on a green Mac (DfL 13's words), never on weeks
from before p57-5; (3) his no to the cautioned trade at a (knob id, from) is a no to that trade: once three records
show room, the uncautioned proposal lands at the same `from` unasked (ADR 0037 d1: only a trade or a caution is his
call); (4) when two repos agree in one Reflection, the first in land order lands and the other waits; (5) a
capacity_max auto line is reverted on a breach at the raised value in any repo's later read rollouts (built by p61-2:
the weekly reading walks the landing repo's rollouts first, then every other repo's; the `--revert` call takes the
breaching run's own scores and root, and the revert line names that run's repo, its evidence naming the landing repo;
on a line that also moved a per-repo key, another repo's run undoes only capacity_max). A Weight
Tuning steps one whole unit (a GB, a core) toward its measure rounded up, never below 1, its ranAt the file's value now
(slot-taken's `cap.weight` carries no source), so a landing is never a jump and a fractional estimate is left to a hand
edit. The load hold that guards a Parallel ceiling raise (ADR 0051) also holds a capacity_max raise and a Weight lower,
the Tunings that admit more work, never a Weight raise; a revert is never held. capacity_max is one value for the whole
Mac, so the score's cause and agreement and tune.py's last move read it across repos. Chorus built its side in its
Phase 109 (chorus PRs 793 to 800): chorus-p109-1 the Stage's probe reads each process's memory footprint, splits
memory and cores three ways (the Rollouts' trees, his apps, the system) naming the top holder, and keeps one `signals`
line a minute, and one at a level change; chorus-p109-2 Capacity sorts memory, swap and load into Strain or a Mac fault
from those shares, a fault filling `signals.fault`, `holder` and `shares` and never halving, freezing or stopping
suites, and each capacity record carrying its cause; chorus-p109-3 the Lunch restart reads its admin rule fresh, from an
exact `NOPASSWD` entry in the `sudo -n -l` listing, before any app is asked to quit, holds with its why when it is not
armed, and says a refusal after a quit on the Stage; chorus-p109-4 the quiet line shows a standing Mac fault (what holds
what, since when) and, opened, its week of onsets, ends, resets and restarts, through the `fault`, `fault_reset` and
`fault_restart` record kinds, and a held restart leads him to it, never a notification; chorus-p109-5 the Companion
resets a faulted `fseventsd`, the approved list's one name, with `sudo -n /usr/bin/killall fseventsd` (the trial of
2026-11-16 freed about 98 GB, no app changed), at most once in six hours and never closing an app, and marks a fault
still standing 30 minutes later as having outlived it; chorus-p109-6 a fault that outlived its reset restarts the Mac
at 06:30 through the Lunch restart's own drain, polite quit, restart and resume, at most once a night, held by an app
that will not quit, by his input in the last 10 minutes or by a stale reading; chorus-p109-7 Capacity's controller
keeps a budget of memory and cores, one mid-weight task (3 GB and 2 cores) a step, halving on a Strain onset and frozen
while Strain stands, written to capacity.json as `budget` beside `capacity`; chorus-p109-8 the live Stage samples each
Rollout task's worktree at most every 30 seconds and writes slot-peaks.json, each tree's highest memory and cores, kept
24 hours after its last sample). Ruled with Lachy in grill (`/grill-with-docs`, 2026-11-15). Amends ADR 0067 d8
(Capacity is the limit, set automatically) and, through it, Chorus ADR 0104.

## Context

Lachy asked for an audit of why the three live rollouts (`thread-skill-rollout-2026-11-12`,
`chorus-rollout-2026-11-12`, `narcissus-avp-rollout-2026-11-13`) were slow, whether "the cap of 4" was too small, and
whether the number could scale with the nature of the tasks and the resources they use.

The audit (three read-only readers, 2026-11-15 09:10) found the cap of 4 was not the limit:

- **Capacity read 1 for 57.6 hours**, from 2026-11-13 04:14 to 11-15 13:50 (about 53 hours in at the audit). 59 of
  the three rollouts' 79 Slot starts ran under a cap of 1, and since all three overlapped the Mac ran exactly one task at a time for 34.5 of 37.8 hours. The
  hold cost about 120 rollout-hours (`hold-away-cap` 92.7 h, `hold-trickle` 26.6 h); 4 tasks at once happened for 3.4
  hours, all on the first day.
- **A memory warning froze it, and the rollouts did not cause the warning.** macOS's file-events daemon
  (`fseventsd`) held 86 GB of the Mac's 96 GB (68 GB of it compressed), with swap 46 of 47 GB used, after 11 days up.
  The three rollouts together held about 2.4 GB, his own apps 15 to 25 GB. Running fewer tasks never lifted the
  warning: it cleared only on 11-15 at 13:40, when Chorus's Lunch restart quit his apps, with `fseventsd` still at
  88 GB and swap still full, so it can return at any time. The likeliest cause is file churn from 12 rollout clones;
  it is not proven.
- **A restart of the Mac already exists and has never run.** Chorus's Lunch restart (Chorus ADR 0101,
  `src/stage/lunch_restart.py`) quiets the Stage, asks his apps to quit and restarts the Mac weekly, but its admin
  rule (`/etc/sudoers.d/chorus-restart`) was never installed, which is how the Mac reached 11 days up. On 11-15 it
  quit his apps at 13:40 and was then refused at 13:45 ("sudo: a password is required").
- **Nobody was told.** The freeze surfaced only because he noticed the rollouts were slow.
- **Before the freeze (11-05 to 11-12)** Capacity moved between 1 and 4 by day, halved 45 times, 39 of them by load,
  with nothing recording whose load it was. Away it sat at 6 for 90.8 hours and was seldom filled: about 149 hours
  had room nobody used. That week's Time-lost ledger put the cap's holds at about 28 of 252 hours lost, behind stalls
  (114.5 h) and the Integration lane (96.1 h).
- **A task's weight varies.** A notes or script task measured about 0.8 GB; a full suite and an Xcode build were
  estimated at 1 to 3 GB and 4 to 8 GB with several cores. Capacity counts each as one.

So the limit already scales with the Mac's signals (ADR 0067 d8). What it lacks: it cannot tell whose strain it reads,
nothing repairs or raises a limit that is stuck, and it counts tasks rather than their weight.

## Decision

1. **By day Capacity protects his use of the Mac; Away it protects only the Rollouts.** While he is not Away,
   Capacity backs off for strain whoever causes it, his own apps included, so the Mac stays responsive for him. While
   he is Away it backs off only for strain the Rollouts themselves cause. Ruled by Lachy 2026-11-15: "A by day, B
   while Away".

2. **Under both, Capacity backs off only for strain that fewer tasks can relieve.** Strain that running fewer tasks
   cannot lift (this week's 86 GB daemon) never lowers Capacity and never freezes it; it is a fault to repair, not a
   load to yield to. Put to him with decision 1 as "one rule under both" and not overturned.

3. **The Companion repairs a Mac fault itself: a system process at any hour, the whole Mac just before 7:00.**
   Ruled by Lachy 2026-11-15, choosing the widest reach offered ("Also restart the Mac while Away"), then, told that
   FileVault leaves a restarted Mac at the login screen until he types his password: "Yes to the restart just before
   morning but I would say that should happen at just before 7:00 rather than 9:00. There are times when I'll start
   work at 7:00 so let's make it at 7:00."
   - It may restart a misbehaving macOS background process from a short approved list at any time, Away or not.
   - A fault that outlives that reset gets a restart of the whole Mac just before 7:00, whatever the Morning's hour,
     so the Mac waits locked only briefly. No password of his is stored, and no restart happens at any other hour.
   - Outside that restart it never closes his apps; the restart asks them to quit politely, as the Lunch restart
     does. Anything else it shows on the Stage and leads him to when he is at the Mac.

4. **Capacity counts Weight, not tasks, from the first build.** A notes task and an Xcode build stop counting the
   same: each task carries a Weight, what it is expected to use at its heaviest, and Capacity is the room the
   Rollouts may fill with it. Ruled by Lachy 2026-11-15, offered "fix now, measure, then weigh" as the recommended
   path: "Build it all now": the fix and the Weights together, starting Weights estimated by kind and corrected as
   measurements arrive.

## Decided for Lachy

Technical calls made in his place, each his to overturn. Under decision 3:

1. **The process reset comes first, the restart only if the fault outlives it.** The restart costs him his open
   apps; the reset costs nothing he sees.
2. **The restart is the polite kind: an app holding unsaved work stops it, and it is never forced.** Unsaved work
   cannot be got back, and under decision 2 a fault no longer lowers Capacity, so a missed restart costs little. A
   stopped restart shows on the Stage and waits for him. It is the Lunch restart's own drain, polite quit, restart
   and resume, reused (Chorus ADR 0101), and it checks that it may restart before it asks any app to quit.
3. **The restart starts at 06:30, after the Rollouts have drained, at most once a night, and only while a fault
   stands.** Half an hour covers the drain and the boot before a 7:00 start.
4. **The approved list starts with `fseventsd` alone.** It is the one process the audit caught; a name joins the
   list only by a recorded decision.
5. **The admin permission is one narrow rule naming those restarts and nothing else**, set up once by him
   (`/etc/sudoers.d/chorus-restart`). Installing it also arms the weekly Lunch restart, as Chorus ADR 0101 designed.
6. **Every repair is logged and shows on the Stage's quiet line** (Chorus ADR 0122), never as a notification
   (ADR 0075).

Under decisions 1, 2 and 4:

7. **Weight has two parts, memory and cores.** By day Capacity was cut for load 39 times of 45, and this week for
   memory; one number would hide which of the two is short.
8. **A starting Weight comes from the task's repo**, as a setting, else a built-in middle value of 3 GB and 2
   cores. A task note has no field that says what it runs (`scope:` holds single-file, cross-cutting or read-only),
   and a repo's tasks share its verifier: about 1 GB and 1 core where it runs scripts, 8 GB and 4 cores for an Xcode
   or simulator build. These are the audit's measures and estimates.
9. **A measured Weight replaces the estimate once its project and `scope:` have three past runs**, the Last
   starts' threshold: each Slot's process tree is sampled while it runs, and a script writes its peak to the Run
   record, which is where the measure is read from (the Last starts read call journals, which hold no peak).
10. **Chorus measures and thread-skill decides**, as ADR 0067 d8 has it. The same samples say whose Strain a reading
    is (the Rollouts' trees, his apps, the rest), which decisions 1 and 2 need, and every cut records it.
11. **Capacity becomes a budget of memory and cores.** A start fits when the running Weights and its own are inside
    the budget. The controller keeps its shape: the budget grows while the Mac is green and is cut on Strain. One task
    always fits Mac-wide, as today's floor of 1 does; heat, quota and the fair share may still hold a rollout.
12. **A memory warning is Strain only as far as the Rollouts hold the memory.** Where stopping every Rollout task
    would not clear it, it is a Mac fault. The plan sets the line between the two. The same holds for a running
    suite and a restart: `stop_suites` and the restart hold follow Strain, never a fault.
13. **The day target of 4 becomes the budget's starting size** (four mid-weight tasks), and `capacity_max` stays 6 as
    a hard count behind it. Away, 6 was reached for only 10.6 hours in two weeks; a Reflection raises either when the
    Run record shows it binding on a green Mac.
14. **With no fresh reading the fallback still counts tasks**: the Trickle and the Away cap, as today, never open.
15. **`fseventsd`'s regrowth is measured before the clones change.** If it tracks Rollout activity after the Mac's next
    restart, cutting the clones' file churn is its own task.
16. **This ADR stays on the limit.** Stalls and the Integration lane cost more hours than the limit did, and the
    weekly Reflection's Time-lost ledger already ranks them (ADR 0051).

## Consequences

- Chorus records the matching change against Chorus ADR 0104, and builds the measuring, the repair and the quiet line.
- "Suites slowing against their median" (`chorus-capacity-reads-suites-slowing`) stays a separate, unbuilt signal.
- The Run record gains each Slot's measured peak and each cut's cause, so a reading of them holds only its window's
  rows (CLAUDE.md, Review rule).
- The first weeks run on estimated Weights, which may admit too many or too few tasks until measures replace them.
