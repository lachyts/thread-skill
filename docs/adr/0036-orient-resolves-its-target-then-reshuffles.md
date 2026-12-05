# 0036 — orient resolves its target before it reads, then reshuffles without asking

Date: 2026-10-14
Status: accepted, shipped in 3.1.0 (d1–d4 implemented by p20-1, #120; d5 by p20-2, #131; d6 by p20-3,
#134). P20, orient's front door; amends ADR 0027's three-way question and ADR 0026's drift
authorisation; from the 2026-10-14 `/thread:orient Thread Skill` grill.
*(Amended 2026-10-27 by p30-6: orient § 3.5 asks a project's Priorities card after the audit and
before the reshuffle, and writes his answers into the project note at once (Chorus ADR 0110 d5). It
is no question about the reshuffle, which still follows the audit without one (d5). So d4's learned
directory is no longer the one write before the gate besides drift fixes: the card is another, and
so is a Note of his that corrects a card, written back at once, the grill's included.)*
*(Amended 2026-12-06 by p62-10: on a project with an ideas garden, orient § 1.5 has the idea pass tend it in a
helper, and § 3.6 puts his live ideas with no task on a Board after § 3.5 and before the reshuffle (ADR 0087). The
Board is no question about the reshuffle either, and a `Build it now` pick is loose work, so a shape that holds one is
not empty (d5). The helper's writes to the garden are the idea pass's own run, made before § 3.5 and the gate: no
orient write, so d4's count of the writes before the gate, as p30-6 amended it, is unchanged.)*

## Context

Lachy starts most orients from a project's own directory and then has to point the orient at the
Obsidian project anyway. Orient § 1 says a bare invocation "infers the area from CWD", but only in
prose: there is no resolver, so each session works it out by hand, and an area-level answer makes
§ 2 sweep the whole top-level vault folder (every project under `AI/`, not Thread Skill). 65
project notes already declare `repos:`; only `~/repos/workspaces` is claimed by more than one
project. Dated project directories under `~/Projects/<Area>/` are mostly declared nowhere.

He also picks **Reshuffle** at every orient, so the question costs a turn and buys nothing: the
reshuffle writes nothing before its gate and the grill can be stopped at any question. And Chorus
ADR 0088 d4 asks orient to run a check a project declares (its SDK watch).

## Decision

1. **Resolve first, then read.** A deterministic resolver runs before § 2's sweep and answers
   `resolved`, `candidates` or `none`. Order: an explicit argument (link, path, name or alias);
   else the session directory, matched longest-prefix against every live project note's `repos:`;
   else, for a workspace or launch folder, its area; else the directory's own name, matched as a
   typed name confined to that directory's area.
2. **A project target audits that project**, its tasks, phases and related projects, never its
   whole area. An area is the target only when Lachy names one or starts from a workspace or
   launch folder.
3. **When to go and when to ask.** An exact name, alias or folder hit goes ahead; so does a fuzzy
   match with a clear winner. Either names its pick in one line so Lachy can stop it. A close call,
   a directory several projects declare, or no match asks him with the top three, before any audit
   is spent.
4. **The answer is learned.** When he picks the project for an undeclared directory, orient adds
   that directory to the project note's `repos:`, so the next orient there resolves without
   asking. It is the one write before the gate besides drift fixes. A shared directory (declared by
   several projects) is never written back.
5. **Reshuffle is the default, not a question.** The audit flows into the reshuffle; `--steer`
   or `--look` (or saying so in the arguments) opts out, and an empty shape goes straight to
   steering. A default run authorises the unambiguous drift fixes as choosing Reshuffle did; the
   audit's Drift line is the notice. `--look` writes nothing.
6. **A declared check lives on the project note.** `orient_check: <command>`, run from the
   project's repo. A plain run prints the entries newer than its record and changes nothing (§ 2).
   Orient turns them into proposals, and runs the command with `--advance` only after the gate
   passes them. The check owns its record and how it lands; orient still runs no git. A failing or
   missing check is one audit line, never a blocker.

## Consequences

- A wrong confident pick costs one audit before Lachy stops it; the one-line naming is the guard.
  The clear-winner margin is fixed by tests with real names (`murmur` → Murmur over Murmur's cmux
  fork).
- `repos:` grows as a side effect of orients, and that frontmatter becomes the map from directories
  to projects.
- Steer only and Look only become flags: an orient that should change nothing has to say so.
- How p20-1 reads d1–d4 (`skills/_shared/scripts/resolve-target.py`): the directory rungs compare
  by depth, so a workspace holding the directory more deeply than any `repos:` entry gives its area,
  and a tie goes to the declaration (so every ops-workspace session resolves to Morning and Weekly
  Commands, which declares that workspace, rather than asking; the one-line naming is the guard).
  Dated directories, skills and repos inside umbrella repos (`~/Projects`, `~/repos/workspaces`,
  `~/.agents`) are named by their own directory, never the umbrella's, and an umbrella is never
  learned; a linked worktree reads as the same path in its main checkout. A project he types at
  the ask is learned like one he picks. A matched workspace root or area directory is never
  learned, even after a stop, so a project pick there asks every time; `_`-prefixed folders
  (`_archive`, `_sources`, `_shared`) are never learned either. A list-valued `area:` gives its
  first item.
- How p20-3 reads d6 (`skills/_shared/scripts/declared-check.py`): a project target only (an area
  sweep would run every project's check, and an advance is per project), run from the note's first
  `repos:` entry, never a later one, as `/bin/sh -c` with stdin closed and git's repo-local variables
  scrubbed, under a time limit that kills the check's whole process group. The declaration must be
  one simple command, because `--advance` is appended to it, and the guard reads it with sh's own
  quoting rules: an unquoted operator or `#` comment, a line break, a quote that does not start a
  word, and a backslash, backtick or `$` other than `$NAME` or `${NAME}` (so any `$(…)`), quoted or
  not, are refused unrun. Stdout is the entries, read whole; stderr only names a failure and never
  enters the output. The advance is bound to the digest of the output Lachy reviewed: it re-runs
  the plain command and runs `--advance` only on a byte-identical result, so an entry that lands
  during a long grill is held for the next orient instead of being passed unseen.
