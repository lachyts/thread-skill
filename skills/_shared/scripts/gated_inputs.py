#!/usr/bin/env python3
"""gated_inputs.py — the gated-input sweep and the standing approval's readings (ADR 0008, ADR 0034, ADR 0038, ADR
0063).

    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py sweep <note>...
    python3 ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py hands-on <note>...
    python3 -I ${CLAUDE_PLUGIN_ROOT}/skills/_shared/scripts/gated_inputs.py exposure - <<'EOF'
    <one gate>
    EOF

The single home of the readings of free text (and the one env-file read) the gate path needs. Stdlib only; it writes
nothing and makes no network call; the sweep CLI, and declared_logins() for estate-rank.py rank, also read
`~/.config/thread/rollouts.toml`'s `[defaults] test_logins` through rollout-settings.py's resolve(repo=None), only when
a reading needs it (part 1), with no git and no bytecode; declared_classes() for estate-dispatch.py preflight reads its
four declared classes the same way (part 15), a `repo` adding resolve()'s one `git remote get-url origin`.

1. The sweep (schedule § 3.6; orient reshuffle R3 through it). `sweep(text)` finds every hit of the SPEND,
   CREDENTIAL and IRREVERSIBLE lists in a task note's body. A word matches case-insensitively where a word starts
   (the lookbehind `(?<![A-Za-z0-9_])`, so `max_budget_usd` never hits `budget`); `AUD` is a whole, case-sensitive
   word, so "audit" and "audio" never flag. The currency amount marker replaces the old literal `$` (which hit
   every shell variable):
     - `US$` at a word start, anywhere in the body (code spans included), with or without a number after it;
     - `A$`, `AU$`, `NZ$`, `C$` or `CA$` at a word start, then at most one space, then a digit, anywhere;
     - a bare `$` with no letter, digit, `_` or `$` before it, then at most one space, then a digit, in prose
       only: fenced code blocks and inline backtick spans are masked before this one pattern runs;
     - none of the three before a zero amount (ZERO: `0`, `0.00`, never `0.50` or `05`), so `$0`, `US$0` and `A$ 0`
       never flag (p63-3: a "$0" in a task's wording names a free thing, not spend to sign). A number then `USD` is
       never a marker, so `0 USD` never flags either.
   So `${CLAUDE_PLUGIN_ROOT}`, `$HOME`, `$WT`, `$?`, `$(…)` and a shell `"$1"` in code never flag, and `sub-$5` does.
   The marker reports as the word `$ amount`. OLD_SPEND is the list before ADR 0034 (literal `$` included), kept for
   the honest controls in tests/gated-inputs.test.mjs. The output is the RECALL FLOOR for schedule § 3.6, never its
   verdict: a hit whose context names nothing the task pays for or authorises is dismissed there, and listed.

   Every gate kind is read the same way (p51-3, ADR 0034's 2026-11-12 amendment): by what the gate is called and by
   the thing itself, as spend reads its words and an amount. A note names a credential by the account it signs in to
   and an irreversible act by what it does, seldom by the kind's own name: the three gates signed mid-run that p51-3
   traced (chorus p84-7's "Cartesia and ElevenLabs", smart-slider p8-1's "Stripe test mode … no live keys", thread-skill
   p33-4's "a scratch GitHub repo") hit no word of OLD_CREDENTIAL or OLD_IRREVERSIBLE, the lists before it, kept for
   the honest controls. So CREDENTIAL is OLD_CREDENTIAL plus CREDENTIAL_THINGS, each reported by its own word:
     - `env key`: an upper-snake env name ending `_KEY`, `_TOKEN`, `_SECRET`, `_PAT` or `_PASSWORD`, case-sensitive
       (`CARTESIA_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`; `FAL_KEY` too, whatever its prefix);
     - `key prefix`: `sk_`, `pk_` or `rk_` then `test_` or `live_`, case-sensitive;
     - `test mode`, `live mode` (a space or a `-`), `live key(s)` and `service role` (a space or a `-`), any case;
     - `.env` as a word (`.env.local` holds it; `.environment` does not), case-sensitive;
     - SERVICES: an outside service's name, whole and case-sensitive (`Stripe`, `Supabase`, `PostHog`, `Cartesia`,
       `ElevenLabs`, …), each reported as its name. Never Claude or Codex: the agents run on those Logins.
   IRREVERSIBLE is IRREVERSIBLE_WORDS (OLD_IRREVERSIBLE) plus IRREVERSIBLE_THINGS, any case, each an act on a live
   thing the run cannot take back: `scratch repo` (`scratch`, at most two words, then repo, repos or repository),
   `gh repo` (`gh repo create` or `delete`), `force-push` (`force push`, `force-push`, `push --force`), `drop table`,
   `to production` (deploy, push, publish, promote, release or migrate, in any form, at most two words, then `to
   production`), `live publish` (p56-1: publish, deploy or push, in any form, then at most eight words of one clause,
   then `live` as a word, not `live-`; or `live publish` or `live deploy`, in any form; a clause ends at `,`, `;`,
   `!`, `?`, a `.` or `:` before a space, a blank line, or a line that starts a list item (`-`, `*`, `+`, `1.` or
   `1)` then a space), a heading (`#`) or a table row (`|`), while a paragraph's own line breaks run on, so
   `publish animately.co live` and `publish the site live` hit, and `publish to staging`, `save as draft`, `push the
   branch, then check the live site` and a list item under `push the branch` that names the live site do not),
   `delete the` (delete in any form, an optional article, at most two words, then a repo, repository, user, account,
   bucket or database, plural allowed) and `contacts write` (p79-3: a write to his real Contacts, which syncs to his
   accounts: a write verb (write, add, set, update, edit, change, rename, merge, create, import, save, put, correct,
   modify, replace, overwrite, append, insert, store, fill, copy, sync, push, move, migrate, delete, remove or clear,
   in any form), then at most twelve words of one clause, `live publish`'s, then a contact card, an address book,
   `Contacts` with its capital, his, real or Google (iCloud, Apple; `iCloud-only` too) contacts, or a contact's
   nickname, name, number, phone, email, address, birthday or photo; or a write tool's name, `contacts_update`,
   `delete_contact` and their like). Reading them is no hit: `from` (but after delete, remove or clear) or a read verb
   (read, search, query, list, look up, fetch, find, export, show, print, count, use or match, in any form) straight
   before them, an article between or not (`the names from his contacts`, `a script that lists his contacts`). Two
   exceptions stay hits: `using Contacts.app`, the app that does the write, and `matching` or a past form with no
   `the`, `his` or the like after it, which describes the card (`write it to the matching contact card`). Nor is a
   test copy a hit: a test, fake, mock, mocked, in-memory, stub, dummy, sample, fixture, scratch, throwaway, temp or
   temporary one, or such a `copy of` them (`a test address book`, `a contact card in a scratch copy of the address
   book`); nor the vault's Contact notes, a contact sheet or a plain `a contact`. Accepted residuals: a read with
   words between still hits (`add a check that finds the birthday in Contacts`), for § 3.6 to dismiss, and a write
   that names the card only as `it` or `its` does not (`a script that finds the contact card and sets its nickname`).
   The credential, test-Login and metered-key readings' deny lists (parts 4, 5 and 7) read IRREVERSIBLE_WORDS alone,
   unchanged. Accepted residual: a gate whose note names neither (smart-slider p8-2's staging key, reached only
   through its dependency's hook) is still first seen at the plan gate; the Reflection counts each gate signed mid-run
   whose note the sweep does hit as a miss (reflect.py's `sweepMiss`).

   The `login` field (p39-3: schedule § 3.6 and orient reshuffle R3 (c) record a declared test Login ahead instead of
   asking it). `sweep(text, logins)`, with `logins` a list (possibly empty) of declared test Logins, gives each
   credential hit whose source line is a Login gate a `"login": login_reading(<that line>, logins)` field (part 5's
   {names, why}). The source line is the whole text line holding the hit's start. It is a Login gate when, its
   leading `>` blockquote markers (BLOCKQUOTE_RE) and its trailing `(approved …)` suffix (APPROVED_SUFFIX_RE, any case:
   reconcile-rollout.py's GATE_ANNOT_RE, copied, since reconcile-rollout loads this module) stripped and then its outer
   whitespace (a CR too), gate_kind() reads `credential` and has_login_phrase() holds. Every other hit carries no
   `login` key and keeps schedule's rule (fail closed): prose, a `- Planner:` line, a numbered `1. credential:` line,
   a gate with no Login word, and every spend and irreversible hit. So with a list, every Login-gate credential hit
   carries one; with None (the default), none does, and the output is the one-argument shape.

   CLI: `sweep <note>...` reads only the body below each note's frontmatter and prints one JSON line per note,
   {"slug", "spend": [{"word", "at"}], "credential": [{"word", "at"[, "login"]}], "irreversible": [...]}, hits in text
   order; `at` is the hit with up to 40 characters either side, newlines folded to spaces. Each note is swept first
   with `[]`: a Login reading that stops at steps 1-6 already holds its final why, since those steps never read
   `logins`. Only when one reading reaches step 7 (NO_LOGINS_WHY) does the CLI read the declared test Logins, at most
   once per process, reused for later notes: rollouts.toml's `[defaults] test_logins` through rollout-settings.py
   (loaded from beside this file) and its resolve(repo=None), in process, with no git, no subprocess and no bytecode
   written. A non-empty list re-sweeps that note with it; `[]` (the built-in, or no file) leaves the first sweep, its
   hits reading NO_LOGINS_WHY. A note that needs no declaration never triggers the read, and prints the same under any.
   A read that fails (a refused file, no tomllib, a loader failure) prints that note, and every later one that needs
   the declaration, in the one-argument shape with no `login` key, so every hit keeps the ask, and writes one
   `gated_inputs: test_logins: <why>` line on stderr, the first time only (the why in reconcile-rollout.py's
   _machine_settings words). A note it cannot read prints one `gated_inputs: <path>: <reason>` line on stderr and the
   run goes on. Stderr follows note order: the `test_logins` line is written while sweeping the first note that needs
   the declaration, after the lines of the notes before it and before those of the notes after it. The exit is 1 when
   any stderr line was written (an unreadable note, or test Logins a note needed and could not read), every readable
   note still printed; else 0; usage 2.

2. The exposure reading (execute's standing approval, `reconcile-rollout.py approve-gates --standing`).
   `exposure(gate)` returns {"usd": Decimal | None, "why": str}, the full reading; None means it cannot price the
   gate. It fails closed: the rules run in order and the first failure gives `why`. `covered(gate, limit)` reads the
   gate with the standing reading below and adds the limit: covered iff limit > 0 and usd <= limit (inclusive). The
   rules, in order:
     1. Kind: the text before the first `:`, case-insensitive. Only `spend` can be covered ("not a spend gate").
     2. USD amount tokens over the whole gate, code spans included: a marker (`US$`, `USD`, or a `$` with no
        letter, digit or `_` before it, so `A$` is never USD), at most one space, then a number; or a number, at
        most one space, then `USD`. A number is `\\d+` or `\\d{1,3}(,\\d{3})+` with an optional `.\\d+`, read whole.
        A token starts at a word boundary, so `max_budget_usd=5` and `total_cost_usd` are no tokens.
     3. The cap clause: the word-bounded `cap` or `capped`, an optional `at` or `of`, an optional `:`, then one USD
        token. Exactly one ("no cap clause", "<n> cap clauses").
     4. Each token's tail, the cap's first: a letter, digit, `_`, `.digit` or `,digit` straight after the number
        ("malformed amount"); a magnitude word after it ("magnitude word"); a dash, `to` or `or`, then another
        number ("range").
     5. The clause, from the cap amount's end to the first `,` `;` `:` `—` `–` ` and `, a `.` not followed by a
        digit, or the gate's end. The recognised phrases: totals (`total`, `in total`, `one-off`, `one off`,
        `once`, `overall`) and monthly periods (`per (calendar )?month`, `a`/`each`/`every (calendar )?month`,
        `/month`, `/mo`, `monthly`) count x1; one `per Login|account|seat|user` with exactly one count phrase
        (`across N <unit>s`, `for N <unit>s`, `× N`, `x N`, `xN`; N digits >= 1 or a number word one to ten) counts
        xN. A per-unit token with no count asks ("per-Login cap with no Login count"), two ask ("more than one
        per-unit token"), and a count whose noun is another unit asks ("count unit does not match the per-unit
        token"; Login and account are one unit, as p18-7's "per Login (per account)" reads). The leftover is read
        against a reject list, not a whitelist (LEFTOVER_RES): any digit, number word, MULTIPLIER_WORDS word, any
        `per`, `each` or `every` whatever follows it (PER_EACH_EVERY_RE: a word on the cap itself is a rate on the
        cap, `cap US$0.10 per GB`, `cap US$5 each for the images`), `/` + letter, unit noun, period adverb,
        currency, WIDENING word or `before` asks ("unrecognised clause: <leftover>"); any other word passes. An
        empty clause is a total.
     6. Currency, whole gate: a non-USD amount (`A$`, `AU$`, `NZ$`, `C$`, `CA$`, `€`, `£`, `¥`, `AUD`, `NZD`, `CAD`,
        `EUR`, `GBP`, `JPY` beside a number, or `minor units` after one), a currency word (dollar, bucks, euro,
        pound, cent), a number word beside a currency, a magnitude before a code, and (p48-4 round 2) a dollar
        marker after its number (DOLLAR_SUFFIX: `500$`, `500 US$`, `500 A$`, which rule 2 never reads) or an ISO 4217
        code off the table beside a number (OFF_TABLE_CODE_RE, upper case: `50 KWD`, `CHF 500`), and (round 3) a
        letters-`$` marker that is none of the known dollars, beside a number (UNKNOWN_DOLLAR: `S$500`, `HK$5`, `500
        HK$`) ("non-USD or ambiguous currency"). Rule 6 runs in the cap-only reading too, so neither signs at the cap
        alone.
     7. Multipliers, periods and widening words outside the clause (code spans included; `_` is a word
        character, so `per_call_cap` never matches): (i) a `per`/`each` rate (RATE_RE, below); (ii) a
        plural Logins/accounts/seats/users; (iii) `every`/`a`/`an` directly before a UNIT_NOUNS noun; (iv) `night(s)`
        or a PERIOD_ADVERBS word; (v) `/` + a unit noun; (vi) `×`, `x` + digit, digit + `x`, a MULTIPLIER_WORDS word
        (`times`, `twice`, `double`, `thrice`, `triple`, `quadruple`, `apiece`) or an `N-fold` (`3-fold`, `tenfold`;
        p48-4 round 3 adds `thrice`, `quadruple` and `N-fold`, each read x1 before); (vii) `%`; (viii) a WIDENING
        word; (ix), last, a per-unit word (PER_UNIT_OUTSIDE_RE, p37-4): `per`/`each`, up to three SEP-joined
        letter-words, then a singular Login, account, seat or user (an `'s` allowed: `per the dummy Login`, `each new
        Login`, `per-Login`), or `every`/`a`/`an` directly before one, or a `/` before one ("per-<unit> cap with no
        <unit> count", the unit as the gate writes it). It fires only where nothing earlier did, so relaxing per/each
        never lets a per-Login reading through; `every signed-in Claude Login` (p18-7) still passes, since `every`
        needs adjacency.
        The rate reading (RATE_RE, p37-4), 7(i)'s alone, never rule 5's: outside the clause `per` or `each` at a word
        start is a rate only before a unit, never in prose (`per the task note`, `per the brief`, `per ADR 0038`).
        `per` is a rate when SEP (whitespace, or a `-` or `/` with optional spaces) then a RATE_UNITS noun
        (UNIT_NOUNS plus month, time, image, token, invocation, iteration, attempt, probe, push, item, task, eval,
        case, commit, PR, file, page, prompt, query, message, step, batch, job, model, character, word, second,
        generation, render, video, clip and frame; each may be plural) or a digit follows (`per run`, `per-run`,
        `per-Login`, `Per day`, `per 1,000 tokens`, `per 1k`). `each` is a rate on the same terms, or before `of`,
        or before a non-letter, non-digit character or the gate's end after optional spaces (`one call each —`, `3
        each,`, `each --max-cost-usd 4`, `each $5`), or straight after a digit and one space (`US$5 each for the
        runs`). It reads the whole gate with only the clause blanked, so the lookbehind sees the digit before an
        `each`. The match is the word alone, so a why lists `per`/`each` as the gate writes it.
        WIDENING is one list for rules 5 and 7, so the two readings never disagree: words that say the cap is not
        the ceiling (`plus` or a bare `+` with no amount after it; `excluding`, `exclusive of`, `excl`, `ex`;
        `tax(es)`, `VAT`, `GST`; `fee(s)`; `overage(s)`; `soft`; `exceed`; `initially`, `to start`, `for now`; `or
        more`, `at least`, `minimum`; `approx(imately)`, `roughly`; and (p48-4) `±` and the UNCAPPED words that say
        part of the spend has no ceiling: `uncapped`, `unlimited`, `unbounded`, `no hard limit|cap`, `no
        cap|limit|max(imum)|budget|ceiling(s)`, `without a cap|limit|budget`, `not capped|limited`, and a
        `cap|limit|max|budget|ceiling` then TBD, TBC, unknown, unset, none or `to be`). `plus US$30` is an amount,
        summed by rule 9. `before` is rule 5's alone, since p18-7's probe reads "stopping before any Turn" outside its
        clause.
     8. A bare number outside the clause, code spans and amount tokens (no letter, digit, `_`, `.`, `,` or `-`
        before it): "a number outside the cap clause".
     9. The value: the cap amount × the clause multiplier, plus every other USD token (each once), in Decimal.

   The cap-only reading (p37-4, ADR 0034's 2026-11-05 amendment: unpriceable never means asked) prices a gate from
   its cap when the full reading refuses it: rules 1-4 and 6 run exactly as above (rule 4 over every token, the
   cap's first; currency over the whole gate); rule 5 reads the leftover against CAP_ONLY_LEFTOVER_RES, which is
   LEFTOVER_RES without a digit, a number word or a bare unit noun, its multiplier widened to `x 3`, `x3` and `3x`,
   its `/` unit to `/` before a digit (`/1k`), its widening word to any `plus` or `+` (an amount after it inside the
   clause is a second amount the clause cannot read), plus `%`, a recurring unit (`a`/`an` directly before a
   UNIT_NOUNS noun: `a day`) and a per-unit noun (Login, account, seat or user, singular or plural); any `per`, `each`
   or `every` asks there as in rule 5 (`per GB`, `per developer`, `each for the images`, `per big run`); the
   per-unit/count whitelist runs first, as in rule 5, and the why stays `unrecognised clause: <leftover>`; outside
   the clause only 7(ii) (plurals) and 7(ix) (per-unit words) ask; the rest of rule 7, and rule 8, are waived; the
   value is rule 9's (the cap times the clause's count, plus every other USD amount the gate names, so it never reads
   below the full reading: `US$500 — cap 1 USD` and `US$500 per run — cap 1 USD` both read 501).
   `standing_exposure(gate)` -> {"usd", "why", "capOnly", "widest"} is the standing reading covered() and the CLI
   apply: the full reading when it prices (capOnly and widest ""); else the cap-only reading when that prices (capOnly
   the full reading's why); else the widest reading below when that prices (widest: the cap-only reading's why); else
   {None, the cap-only reading's why, "", ""}, which for a rule 1-4 or 6 failure, and most rule 5 failures, is the full
   reading's why.

   Accepted residuals (pinned in the tests; the first two are named in ADR 0034 § Consequences, *A fail-closed
   reading*, the rest in its 2026-11-05 amendment): a number word outside the clause with no Login/account/seat/user
   noun ("seven Turns") is not counted; `every`/`a`/`an` before a noun not on UNIT_NOUNS (`every push`, `every image`)
   reads x1, safe because the cap is the task's total ceiling (the engine's GATED_INPUTS_CHECK, task.workflow.js) and
   the annotation records "total exposure"; digits inside code spans. In the cap-only reading, outside the clause,
   widening words, `%`, multipliers, periods, rates that are no per-unit word and bare numbers are waived (`soft
   probe`, `3 runs`, `plus 20%`, `×3`, `every push`, `each night`); inside it, digits, number words and bare unit nouns
   that are no per-unit noun are waived (`for 3 runs`, `10k tokens`, `for both probes` read as the cap): the cap is the
   implementer's ceiling all the same. Outside the clause, a `per`/`each` rate RATE_RE cannot see (a unit not straight
   after it, or one off RATE_UNITS: `per generated image`, `each such call`) reads x1 in the full reading, the value
   the cap-only reading gives anyway; inside the clause any `per`, `each` or `every` asks in both readings.

   The widest reading (p48-4, ADR 0034's 2026-11-13 amendment: a spend plainly under the limit never asks),
   `widest_exposure(gate)` -> {"usd": Decimal | None, "why"}, runs in the standing reading only when both earlier
   readings refuse. It reads every amount the gate's line names at its widest (a list marker stripped, code spans
   read) and fails closed, the first failure giving `why`:
     W1. Only `spend` prices ("not a spend gate").
     W2. Safety asks over the whole line, in order, each why `<label>: <its earliest match>`: (a) "a per-unit word"
         (7(ii)'s plurals or 7(ix)'s PER_UNIT_OUTSIDE_RE: a per-unit gate is the full reading's alone); (b) "a
         percentage" (`%`); (c) "a widening word" (WIDENING, its plus alternative read as a `plus` or `+` not
         followed, after optional spaces, by a W3 amount, plus `or so`, `give or take`, `estimate(s|d)`, `typically`,
         `usually`, `expected`, `as needed`, `if needed`, `as required`); (d) "an amount in words" (CURRENCY_RES[4],
         or a CURRENCY_NUMBER_WORDS word beside a currency word, `€`, `£` or a dollar marker); (e) "minor units"
         (CURRENCY_RES[2]); (f) "an unknown or ambiguous currency" (`¥`, any other Unicode currency symbol but `$ €
         £`, a letters-`$` marker but US$, A$, AU$, NZ$, C$ and CA$, or an ISO 4217 code off the table beside a
         number, OFF_TABLE_CODE_RE, upper case only, the why naming the code: `50 KWD`, `CHF 500`; codes are a closed
         list, unlike currency words, so `GPT 4` never asks); (g) "an approximate amount" (`≈` or `est.`
         anywhere; `~`, `about`, `around`, `circa`, `c.` or `ca.` before a W3 prefix marker or a digit, the why
         naming the marker alone).
     W3. Amounts (AMOUNT_RE), left to right without overlap, each with a currency at one end or both: a prefix marker
         (`US$`, `USD`, a `$` with no letter, digit or `_` before it, `A$`/`AU$`, `NZ$`, `C$`/`CA$`, `€`, `£`, or a
         word-start code `AUD NZD CAD EUR GBP JPY`) then at most one space; a number (with no prefix, not after a
         letter, digit, `_`, `.`, `,`, `-` or `$`); a magnitude (`k`, `thousand`, `grand` x1e3; `m`, `mn`, `million`
         x1e6; `bn`, `billion` x1e9); an optional range read at its top (RANGE_TO, the one joiner for amounts and
         counts: a `-` or `–` with optional spaces, an unspaced `—`, a spaced `to` or `or`; a spaced `—` is the clause
         separator, so it is two amounts), its far end allowed its own marker; a suffix after
         a digit or one space (a code, `dollars`, `bucks`, `euros`, `pounds`, `cents`, `yen`, `pence`, `€`, `£`, or a
         dollar marker, DOLLAR_SUFFIX: `$`, `US$`, `A$`, `AU$`, `NZ$`, `C$`, `CA$`, so `500$` and `500 A$` read as
         `$500` and `A$500` do; a marker followed by a letter, digit, `_`, `{`, `(` or a space and a digit is none,
         so `3 $5 runs` keeps its `$5` and `5 $HOME` holds no amount).
         Ends whose currencies differ read at the higher ceiling. A letter, digit or `_`, or `.`/`,` then a digit,
         straight after an amount asks ("malformed amount: <m>"); a number with no currency, or a currency word or
         marker with no number beside it, is no amount.
     W4. No amount asks ("it names no amount"). At least one amount must start exactly where a BOUND_RE match ends
         ("it states no cap"): a cap word (`cap`, `capped`, `max`, `maximum`, `at most`, `up to`, `no more than`,
         `limit`, `limited`, `ceiling`, `budget`) at a strict word start (no letter, digit, `_` or `-` before it, so
         `rate-limit`, `--max-cost-usd` and `hard-cap` never count), then at most two of `:`, `at`, `of` and `to`,
         and spaces. It mirrors rule 3 (a `cap` word straight before its amount), widened only to the bound
         synonyms. Every other amount on the line is summed too, since the reading is the widest.
     W5. The qualifier straight after each amount, the first form that matches: `before` asks ("a widening word:
         before"); a month (MONTH_RES) counts x1, as the full reading counts it; a rate (`per` + SEP + a word, `/` + a
         word, `every` or `a`/`an` + a word, its unit that word; a PERIOD_ADVERBS word, its own unit; `each`/
         `apiece`, no unit), and `per` or `/` before a digit asks ("a rate per a count: <m>"); a multiplier (`x N`,
         `× N`, `N x`, `N ×`, `N times`, or a WORD_N word: `twice`, `double`, `thrice`, `triple`, `quadruple`)
         multiplies that amount; anything else is a total, x1. A multiplier's N (_COUNT_N) is digits >= 1, their
         thousands grouped by commas or not (`x 1,000`), or one to twelve in words; it may be a range read at its top,
         joined by RANGE_TO as an amount's is (`x 3 to 4`, `2-3x`, `x3—4`), and a marked form's far end may repeat its
         marker (`x3-x4`, `3x-4x`, `3×–4×`).
     W5d. With the amounts and their qualifiers blanked, a `per`, `each` or `every` (with its next word), `apiece`, a
         PERIOD_ADVERBS word, `night(s)`, a MONTH_RES phrase, `a`/`an` + a UNIT_NOUNS noun, or `/` + a letter or
         digit left on the line asks ("a rate beyond the amounts: <m>").
     Count phrases, read on that blanked line: a multiplier form as in W5, at a word start (`3-4 times`, `x3-4`,
     `3x-4x`, `run 1,000 times`; its unit "times"); or a noun count, N as a multiplier's (not inside a token; a range
     read at its top), whitespace, then the adjacent letter word, its unit. Two units are one when they match ignoring
     case, `'s` and a plural ending.
     W5e. The multiplier backstop (p48-4 round 3), on every line once its multiplier phrases are read: a multiplier
         marker left on the line asks ("a multiplier the reading cannot place: <m>", the marker's whole token),
         whether one the cap-only reading's rule 5 asks on (`×`, `x` before a digit, a digit then `x`, a
         MULTIPLIER_WORDS word such as `times`, an `N-fold`, a `*` beside a digit), an `x` before a number word or a
         bracketed number (`x thirteen`, `x(3-4)`), or an `x` or `×` after a number word, a number with a magnitude or
         a bracketed number (`twenty x`, `2kx`, `(3-4)x`). So does a number, a digit run or a CURRENCY_NUMBER_WORDS
         word, touching a multiplier read in W5 or above, after it or before it, across a range joiner (RANGE_TO), a
         `,` or `.`, or whitespace (`3x-4`, `3x or 4`, `x 1.5`, `x 1,0000`, `3 × 4 runs`, `x three hundred`,
         `4 x3`). So a multiplier the grammar reads only in part asks; it never reads at its bottom.
     W5c. A line with a rate amount: (i) a count in words asks ("a count in words: <m>": CURRENCY_NUMBER_WORDS beyond
         twelve, `dozens`, `hundreds`, `thousands`, `millions`, `both`, `all`, `several`, `multiple`, `many`, `few`,
         `numerous`, `various`); (ii) every count phrase's unit must be some rate's, an `each`/`apiece` rate taking
         the one unit the phrases left over share ("a count in another unit: <phrase>"); (iii) any other digit run
         asks unless its token starts with a letter ("a number the rate cannot place: <token>": `--runs 3` and
         `Haiku 4.5` ask, `gpt-4.1` does not); (iv) each rate takes the sum of its unit's count phrases, each at its
         top, since each counts its own share (`at most 150 calls; and 150 calls for the retry pass` reads 300 calls),
         with none asking ("a rate with no stated most: <amount and rate words>") and two or more multiplier phrases
         asking, since they may compound ("more than one multiplier on a rate: <phrases>").
     W6. A line with no rate amount: noun counts are waived (r1); the product of the multiplier phrases left
         unattached multiplies every amount (W5e has asked on any multiplier they do not read whole).
     W7. The sum, each amount at its widest times its count, rounded up to the cent (ROUND_CEILING); an integral
         result keeps no fractional digits.
   The ceiling rule (CEILING_USD): each currency reads at a rate at least 5% above its highest daily USD value since
   2000, rounded up: USD 1; AUD 1.17 (high 1.1081, 27 Jul 2011); NZD 0.93 (0.8843, 1 Aug 2011); CAD 1.16 (1.1042,
   USD/CAD 0.9056, 7 Nov 2007); EUR 1.69 (1.6038, 15 Jul 2008); GBP 2.23 (2.1162, 9 Nov 2007); JPY 0.0140 (0.013277,
   USD/JPY 75.32, 31 Oct 2011). The currency words name only the table's currencies: `dollars`/`bucks` the four listed
   dollars (USD, AUD, NZD, CAD), at the widest of them, 1.17; `euros` 1.69; `pounds` 2.23; `yen` 0.0140; `cents` a cent
   of the four dollars or the euro, 0.0169; `pence` 0.0223.
   Accepted residuals (pinned), each safe because the gate's total is the implementer's ceiling (GATED_INPUTS_CHECK)
   and the annotation records the total exposure: (r1) a count beside a total amount, on a line with no rate, reads
   once (`cap 30 AUD for 3 runs` reads 35.10); (r2) an unknown currency word on a line with no rate is not read (`1000
   rupees`, and an ISO 4217 code written in lower case, `50 kwd`, which is a word; on a rate line it is a count in
   another unit and asks; an upper-case code off the table asks in every reading, W2(f) and rule 6); (r3) a rate
   idiom off the lists, and not straight after its amount, reads x1, as does a multiplier word off MULTIPLIER_WORDS
   (`quintuple`), in every reading; (r4) the ceilings under-read a currency that rises more than 5% past its post-2000
   high, or a currency word meant as a currency off the table worth more than its word's ceiling (today only a
   `dollars` meant as the Cayman Islands dollar, pegged at US$1.20); (r5) a bare `$` is USD, before its number or
   after it (`500$`). Named over-asks (fail closed, pinned): prose `per`/`each`/`every`; a
   widening or uncapped word in the description (`soft launch`); stray numbers on a rate line; `¥`; a count noun not
   adjacent to its number; a bound word with any other word, or a parenthesis, between it and its amount (`the cap is
   US$10`, `cap (US$10)`); a hyphenated bound word (`hard-cap US$10`); a line whose only bound word bounds a count
   (`US$0.50 per call, at most 40 calls`); an upper-case word that is an ISO 4217 code, beside a number in another
   sense (`PHP 8`, `ALL 3`); a count restated on a rate line, summed twice (`at most 40 calls (40 calls in all)` reads
   80 calls); two multipliers on a rate line; and, from W5e, a decimal multiplier (`x 1.5`, `1.5x`), a number beside
   a multiplier in another sense (`3 × 4 runs`, `x3 2 models`), a `×` or an `x` beside a digit that is no multiplier,
   a `times` in prose (`response times`), a `*` beside a digit (`US$0.25 * 1000`, a cron line's `0 5 * * *`), and an
   `N-fold` or `x 0`, each of which asks rather than reads. No multiplier the grammar knows reads at its bottom: it
   reads whole or asks (W5e).

   CLI (ADR 0038): `exposure -` reads ONE gate on stdin and prints standing_exposure()'s {usd, why} as one JSON line,
   {"usd": "<amount>" | null, "why": "<reason>"}, the amount as format_usd writes it, never its capOnly or widest, then
   exits 0: a gate whose cap reads prints its cap-only amount with why "", and a gate neither earlier reading prices
   prints its widest amount with why "" (p48-4), so the plan judge, which bounces only a null "usd", never bounces it
   on wording alone (p37-4). The plan judge runs
   it on each top-level spend gate the engine parsed, the gate on stdin through a quoted heredoc (`<<'EOF'`), never as
   a shell argument, where `$` and backticks would expand. stdin is decoded as UTF-8 whatever the locale (bad UTF-8:
   exit 1) and split on newlines, a trailing CR dropped; exactly one non-blank line is a gate. Two or more print
   {"usd": null, "why": "stdin holds <n> lines: pass one gate"} and exit 0; none exits 2 ("no gate on stdin"). A gate
   passed as an argument, or `exposure` with no `-`, is a usage error (exit 2). The output is UTF-8, never
   ASCII-escaped.

3. `annotation(date, usd, limit, source)` is the `## Approved gates` suffix a standing approval writes:
   `(approved <date> under the standing approval: total exposure US$<x>, limit US$<t> from <source>)`. It begins
   `(approved `, holds no `)` and goes last on the line, so the engine's normalizeGate and reconcile-rollout.py's
   GATE_ANNOT_RE strip it and the gate still matches its declaration.

4. The test-credential reading (ADR 0063): a credential gate the standing approval may sign, because it names only
   keys of the repo's declared test-credential class (rollout-settings.py's `test_credentials`, `cls` below: {file,
   keys: [{name, prefix | supabase_project}]}, or None) and each is present, with its declared form, in the declared
   file, which the rollout's `env_bootstrap` copies into the task tree with a plain `cp`. Every why is fixed text that
   names a key, a token of the gate, a prefix, a ref or the file, never a value from the file or an exception's text.
   - `gate_kind(gate)`: a list marker stripped, the text before the first `:`, lower-cased ("" with no colon).
     exposure()'s rule 1 reads it.
   - `credential_reading(gate, cls)` -> {"names": [...] | None, "why"}: fail closed, the first failure wins, the rules
     reading only the text after the first `:`. The class-independent steps run first, so a gate no class could ever
     sign says why:
       1. The kind is `credential` ("not a credential gate").
       2. The deny rules, case-insensitive; the first match in text order (the longest at one place) gives `deny word:
          <the match through the end of its letters, a leading _ dropped>`: (a) `live` or `prod` at a word start or
          after `_` (DENY_LIVE_PROD_RE: `sk_live_`, `STRIPE_LIVE_KEY`, `SUPABASE_PROD_KEY`, `Production`, `livemode`);
          (b) IRREVERSIBLE_WORDS (never the things the sweep reads); (c) DENY_NOUNS at a word start (password,
          passphrase, private key, ssh, oauth, api key, access key, access, token, secret, 1password, keychain,
          cookie).
       3. A mode word (MODE_RE): `test`, `test-mode`, `testmode`, `staging` or `sandbox` at a word start, not followed
          by a letter or digit ("no test-mode, staging or sandbox word").
       4. The class is set ("no test-credential class for this repo (set test_credentials in its
          [repo."owner/name"] table in ~/.config/thread/rollouts.toml)").
       5. Every upper-snake env token (ENV_TOKEN_RE) is a declared name ("<TOKEN> is not a declared test
          credential"), and there is at least one ("it names no declared test credential").
       6. Every prefix token (PREFIX_TOKEN_RE: lower-case word characters ending `_`, e.g. `sk_test_`) is the declared
          prefix of a key it names ("<token> is not the declared prefix of a key it names").
       7. Every bare token of exactly 20 lowercase letters (REF_TOKEN_RE) is the declared `supabase_project` of a key
          it names ("<token> is not the declared Supabase project of a key it names").
     names are the env tokens in text order, each once. The deny list is a reject list, not a whitelist (as
     exposure()'s leftover is): a second credential named in prose with no env token or deny word (`the GitHub PAT`)
     passes; the annotation names only the proved keys and the file, and any other use is a review failure (ADR 0063
     residual i). Known false asks, pinned: Stripe's own "API keys" and "secret key", `STRIPE_PRODUCT_ID`, "lives".
   - `read_env(path)` -> ({name: value}, None) or (None, why): `~` expanded; os.path.isfile, else "<path> is not a
     regular file" and it is never opened; os.open with O_RDONLY|O_NONBLOCK|O_NOCTTY|O_CLOEXEC (each flag through
     getattr(os, ..., 0), so a FIFO swapped in after the check never blocks); fstat S_ISREG, else the same why; at
     most MAX_ENV_BYTES + 1 bytes read in a loop, and above MAX_ENV_BYTES (1 MiB) "<path> is over 1 MiB"; the fd
     closed in `finally`; not UTF-8 "<path> is not UTF-8"; any OSError "cannot read <path>". The dotenv parse: CR
     dropped; blank and `#` lines skipped; an optional `export `, then `NAME\\s*=\\s*VALUE`; a quoted value is its
     inside (an unclosed quote reads as absent); an unquoted value has ` #…` dropped and is stripped; the last
     assignment wins; an empty value reads as absent.
   - `env_proof(cls, names)` -> {"ok", "why"}: every missing name listed ("<NAME> is not set in <file>", joined by
     `; `); then each key in turn: a prefix key's value starts with its prefix ("<NAME> in <file> does not start with
     <prefix>"); a supabase key's value is a three-part JWT whose base64url payload is a JSON object ("<NAME> in
     <file> is not a legacy JWT service key, so its project cannot be proved": Supabase's newer `sb_secret_` keys
     carry no project ref, so a project on them always asks) whose `ref` is the declared project ("<NAME> in <file>
     is not a key for Supabase project <ref>"). <file> is the class's file as declared.
   - `bootstrap_refreshes(cmd, file)` -> {"ok", "why"}: the rollout's `env_bootstrap` copies `file` into the task tree
     with a plain, unconditional `cp`, so the implementer's re-run after a sign-off brings in the file's current keys.
     Tokenised by _shell_tokens as the shell reads it (an unclosed quote or a trailing backslash: "the rollout's
     env_bootstrap is not one shell command"): quotes and backslashes removed; an unquoted operator is its own token
     whatever touches it (`)&&cp` is `)`, `&&`, `cp`), longest first, and a newline separates as `;` does; a `#`
     that starts a word comments to the line's end. Simple commands split at operators made only of `&|;()`; any
     other operator is a redirection, and its target and a bare fd digit before it are no operands. A word counts as
     what the shell passes: a `~` that starts it unquoted (before `/` or its end) and a `$HOME` or `${HOME}` outside
     single quotes read as HOME, and nothing else expands. A command names the file when one of its words equals the
     file's `~`-expanded path exactly (`.env.local.bak` never counts), so `cp ~/x` serves a class that declares
     `/Users/<me>/x`, and the reverse. A quoted `~` or a single-quoted `$HOME` never names it: the shell copies a
     path that does not exist and, under `|| true`, the stale copy stays. With no command naming it, a word that
     spells the file so (`"~/…"`, `'$HOME/…'`) gives "the rollout's env_bootstrap may not refresh <file> into the
     task tree: it names the file with a quoted ~ or a single-quoted $HOME, which the shell never expands", and
     otherwise "the rollout's env_bootstrap does not provide <file>". Every command that names it
     must pass, each failure prefixed "the rollout's env_bootstrap may not refresh <file> into the task tree: ": its
     first word is `cp` ("it names the file outside a plain cp"); no option before `--` is `--no-clobber`,
     `--interactive`, `--update[=…]` or a single-dash cluster holding n, u or i ("its cp skips an existing copy (-n,
     -u or -i)"); the file is not its last operand ("its cp writes the file instead of reading it"); and when `&&` or
     `||` (through any `(` or `)`) join it to the command before, that command, and each one before it along the
     same `&&`/`||` chain, does not start with `[`, `[[` or `test` ("its copy runs only after a test").
   - `credential_covered(gate, cls, bootstrap)` -> {"covered", "names", "why"}: credential_reading, then
     bootstrap_refreshes, then env_proof.
   - `credential_annotation(date, names, file, source)`: the `## Approved gates` suffix, `(approved <date> under the
     standing approval: test credential K1, K2 present in <file>, class from <source>)`, the file as declared; it
     raises ValueError on a `)` in any part, as annotation() does.

5. The test-Login reading (p37-4, ADR 0034's 2026-11-05 amendment): a credential gate the standing approval may sign
   because it names only Claude Logins the operator declared as test Logins (rollout-settings.py's `[defaults]
   test_logins`, schema 5, declared on his ruling only: `logins` below, a list of names, or None). Machine-wide, so a
   Leg's serial note signs one too. It reads no limit, ledger, month line or file.
   - `has_login_phrase(gate)`: true when the text after the first `:` holds a `Login` or `Logins` word (any case) and
     no upper-snake env token (ENV_TOKEN_RE). Such a gate takes this reading, never the class one of 4; a gate with
     an env token keeps 4's path, which needs one, so no gate routed here could have signed there.
   - `login_reading(gate, logins)` -> {"names": [...] | None, "why"}: fail closed, the first failure wins, reading only
     the text after the first `:`. In order:
       1. The kind is `credential` ("not a credential gate").
       2. The deny rules, each why `deny word: <match>`, the first in text order: DENY_LIVE_PROD_RE, except a `live`
          directly followed (whitespace or `-`) by probe, run or test, plural allowed (`a live probe on the dummy
          Login`; `livemode` and `live Stripe` still deny); IRREVERSIBLE_WORDS; DENY_NOUNS, unchanged.
       3. No upper-snake env token ("an env key beside a Login: <TOKEN>").
       4. No other credential noun: `account(s)`, `key(s)`, `credential(s)`, `API` (any case), `PAT(s)` (case
          sensitive), `.env` ("another credential beside the Login: <match>").
       5. Nothing joined beside the Login, the first in text order: no `@` (ADDRESS_RE: an address or handle, another
          account to sign in as; "an address beside the Login: <the token holding it>"), and no conjunction that
          joins a second thing (CONJUNCTION_RE: `and`, `or`, `plus`, `as well as`, `along with`, `together with`, any
          case, or `&`, `+`, `;`; "something joined to the Login: <match>"), whatever the second thing is.
       6. No plural `Logins` ("more than one Login: Logins"); every `Login` word ends a `<name> (Claude )?Login('s)?`
          phrase, the name `[A-Za-z0-9][A-Za-z0-9_-]{0,39}` and the leftmost one winning, so `the Claude Login` names
          `the` ("a Login it cannot name"); at least one phrase ("it names no Login").
       7. `logins` is set and non-empty (NO_LOGINS_WHY: "no test Logins declared (set [defaults] test_logins in
          ~/.config/thread/rollouts.toml)").
       8. Each named Login is declared, ignoring case ("<name> is not a declared test Login").
     Steps 1-6 need no `logins`, so a gate no declaration could sign says why without the settings being read. names
     are the named Logins in text order, each once, in their declared spelling. Known false asks, pinned (fail
     closed): `access to the dummy Claude Login` (`deny word: access`), `the dummy Claude Login's session token`
     (`deny word: token`), any API, account, key, PAT or `.env` on the gate's line, a `live` before anything but a
     probe, run or test, and any conjunction or `+` (two declared Logins joined by `and` ask: list them with a comma or
     `then`). The accepted residual (as ADR 0063's residual i is for the class): the deny list and steps 3-5 are a
     reject list, not a whitelist, so a second thing named in plain prose with no deny word, env key, credential noun,
     `@` or conjunction (`the dummy Login, to push to the npm registry`, `the dummy Login, then Lachy's Gmail`) passes;
     the annotation names only the Login, and any other use is a review failure.
   - `login_annotation(date, names, source)`: the `## Approved gates` suffix, `(approved <date> under the standing
     approval: test Login <n1, n2>, from <source>)`; it raises ValueError on a `)` in any part, as annotation() does.
   The sweep (part 1's `login` field, p39-3) is the second reader of login_reading, beside the standing approval:
   schedule § 3.6 and orient reshuffle R3 (c) record ahead a credential hit whose reading names only declared Logins.
   A record ahead is only a hint, never a grant: the stop re-reads the plan's declared gate in full and asks then.

6. The unsigned hold (p56-3, ADR 0034's 2026-11-25 amendment): a serial row that a credential or irreversible gate
   holds out of every chain until he signs it. serial-chains.py plan leaves such a row out (its header's Unsigned gates
   paragraph) and unfinished-rollout.py needs-you lists it; both read it here, the one copy. Spend is never held: it is
   recorded, never asked (Chorus ADR 0108 d4), and the Leg's `approve-gates --standing` reads it at its claim.
   - HOLD_KINDS ("credential", "irreversible"): the kinds no standing approval signs ahead.
   - `hold_kind(gate)`: gate_kind(gate) when it reads `spend`, `credential` or `irreversible`, else `irreversible`
     (fail closed, as needs-you already reads a pending gate).
   - `names_kind(gate)` (p59-2): whether gate_kind(gate) is one of those three; the Python reading of the engine's
     GATE_KIND, on a pending line with its marker stripped. approve-gates --standing re-plans a gate-pending note whose
     every pending line names none (ADR 0013's 2026-12-03 amendment).
   - The `## Left out at schedule` line forms, built and read here only, `<gate>` the gate as written (`<kind>: <act>`,
     execute § 3.7's grammar, but for a pipe standing alone in its words, written with one backslash more, `\\|`, so it
     is never read as the separator). The direct line (gate_line): `<slug>: unsigned gate: <gate>[ | <gate>]…;
     /thread:schedule --tasks <slug> asks you to approve it, and chains it once approved`, which serial-chains.py may
     follow with a sign-in's `; also needs …` clause. A dependant's remedy (gate_remedy): `approve [[<row>]]'s unsigned
     gate (/thread:schedule --tasks <row> asks)`, which holds no kind word, so it puts no sweep hit into a note that has
     no gate. GATE_TOKEN (`unsigned gate`) marks a line of either form. The direct line's fixed frame and the whole
     dependant line give no sweep hit, no schedule § 3.5 phrase and no plain-ask phrase (pinned in
     tests/gated-inputs.test.mjs): a direct line's only hits are its gate's own words.
   - `read_gate_line(entry)` -> {date, gates, clause} for a direct line (a list marker and a leading `YYYY-MM-DD`
     allowed, date None without one; clause the text after the frame's `; `, or None), else None. Each gate reads back
     as gate_line was given it. `dependant_row(entry)`: the `<row>` a dependant's remedy names, else None. A gate holding
     the frame's own words, or a ` | ` in a line written before p79-1, reads back cut short: equal-text signing then
     fails, and the date rule still signs it.
   - `approved_date(line)`: the `YYYY-MM-DD` after `(approved ` in the line's closing annotation, else None.
   - `unsigned_hold(pending_text, approved_text, left_out_text, norm)` -> [{kind, gate, from, pending}], `norm` the
     gate normaliser (reconcile-rollout.py's _norm_gate: the claim's compare). The approved lines are every non-empty
     line of `## Approved gates`, as leg.py claim and approve-gates read them.
       Left-out gates (`from: left-out`): every gate of every direct-form entry of `## Left out at schedule` (each list
       item with its continuation lines), each entry by its own date, never only the latest; a sign-in or dependant
       entry hides nothing and holds nothing. A gate is signed when an approved line equals it by norm, or when an
       approved line of the same hold_kind carries an approved_date on or after the entry's date and is not a standing
       approval's (`under the standing approval` in its annotation: an agent's signing, no sign-off of his). An entry
       or a bullet with no readable date signs by equal text only. The accepted residual: a bullet carries no link to
       its act, so a later bullet of his of the same kind that names another act reads the entry signed; schedule S4's
       by-act check is the guard for that case.
       Pending gates (`from: set-aside`): every non-empty line of `## Gated inputs (awaiting sign-off)`, its list
       marker stripped. One holds unless an approved line equals it by norm (exact, as the claim compares): the date
       rule never signs a pending gate.
       A `spend` gate is skipped wherever it is read. Rows are deduped by norm(gate), the first kept: the left-out rows
       in entry order, then the pending rows. `pending` is true on any row whose gate is also an unsigned pending gate,
       so schedule S2.5's sign-off removes that bullet, whatever the row's `from`.

7. The metered-key reading (p56-6, ADR 0063's 2026-11-26 amendment): a credential gate the standing approval may sign
   because it names only the repo's declared metered keys (rollout-settings.py's `metered_keys`, schema 9, `cls`
   below: {file, keys: [{name, service}]}, or None), keys whose only risk is metered spend (a paid voice API with no
   test mode), each present in the declared file, and because a spend gate the standing approval signed on the same
   task names each key's service. It reads no limit of its own: it signs only with a spend gate the standing approval
   signed on this task, earlier or in this pass, so with `spend_approval_usd` at 0 it signs only on an earlier
   signing. Every why is fixed text that names a key, a token, a service or the file, never a value from the file.
   - `metered_reading(gate, cls)` -> {"names": [...] | None, "why"}: fail closed, the first failure wins, reading only
     the text after the first `:`. Steps 1-3 need no class:
       1. The kind is `credential` ("not a credential gate").
       2. No METERED_DENY_RES match, the first in text order giving `deny word: <match>` as part 4's does:
          DENY_LIVE_PROD_RE, IRREVERSIBLE_WORDS and METERED_DENY_NOUNS (password, passphrase, private key, ssh, oauth,
          1password, keychain, cookie). "API key", "token", "secret" and "access" pass here (a metered key is an API
          key) and stay deny words for parts 4 and 5, whose DENY_NOUNS and DENY_RES are untouched.
       3. At least one upper-snake env token, ENV_TOKEN_RE ("it names no env key").
       4. The class is set (NO_METERED_WHY: "no metered keys for this repo (set metered_keys in its
          [repo."owner/name"] table in ~/.config/thread/rollouts.toml)").
       5. Every env token is a declared name ("<TOKEN> is not a declared metered key").
       6. The service guard: every SERVICES name in the text (matched as the sweep spells it, whole word, its inner
          whitespace free, in any case), in text order, holds the declared service of a key the gate names, matched
          as metered_spend matches it (_service_re: a whole word inside the name, ignoring case and inner spaces or
          hyphens, so `OpenAI API` is a declared `OpenAI`'s own name) ("<Service> is not the declared service of a
          key it names", the name as the gate spells it). So another service's key never rides along.
     names are the env tokens in text order, each once. A residual, as part 4's (i): a service off SERVICES, or a
     second credential named in plain prose with no env token or deny word, is not seen.
   - `metered_names(gate, cls)`: the gate's env tokens that are declared metered keys, in text order, each once ([]
     with no class): the standing approval's routing predicate. A gate naming one takes this reading, never part 4's.
   - `metered_proof(cls, names)` -> {"ok", "why"}: read_env(cls["file"]) (part 4's read and its whys), then every
     missing name ("<NAME> is not set in <file>", joined by `; `). No value is ever in a why.
   - `approved_spend_gates(approved_text)` -> {"standing": [...], "other": [...]}: each `## Approved gates` line
     whose kind is `spend`, its list marker and closing annotation stripped, by whether that annotation holds
     STANDING_MARK (an agent's signing under the standing approval) or not (his sign-off, an asked-ahead line).
   - `metered_spend(cls, names, signed, others=())` -> {"gates", "why"}: each named key's declared service, once each
     in names order, rides the first gate in `signed` whose text after `:` names it (_service_re: the declared service
     as a whole word, ignoring case and inner spaces or hyphens, so `Eleven Labs`, `eleven-labs` and `ELEVENLABS`
     name a declared `ElevenLabs`, and `Cartesian` never names `Cartesia`). `gates` holds each carrying gate once, in
     first-carry order: one gate that names two services is named once. A service no signed gate names is `unsigned`
     when a gate in `others` names it, else `unnamed`; the whys, `unnamed` first, joined by `; `: "no spend gate on
     this task names <S1>[, <S2>] (a metered key signs only with its spend gate: name <S1>[, <S2>] in the task's spend
     gate)" and "the spend gate naming <S1>[, <S2>] is not signed under the standing approval (a metered key signs
     only with a spend gate it signed)". why is "" when every service rides.
   - `metered_annotation(date, names, file, source, spend_gates)`: the `## Approved gates` suffix, `(approved <date>
     under the standing approval: metered key K1, K2 present in <file>, class from <source>, with its spend gate:
     <g1>[ | <g2>])`, each spend gate named by metered_spend_part(): its text after `spend:`, stripped, `(` and `)`
     swapped for `[` and `]`, cut to its first SPEND_GATE_CUT (80) characters, right-stripped, plus ` …` when longer.
     It raises ValueError on a `)` in any part, as annotation() does. It keeps `under the standing approval`, so
     unsigned_hold and reflect.py's STANDING_GATE_RE read it as an agent's signing, never his.

8. The month line ahead (p60-3, ADR 0034's 2026-12-03 amendment): what a queued task could sign this month, read at
   schedule § 1.5 before any note is written, and the record of his answer. unfinished-rollout.py spend-ahead is the one
   caller; this part is the one copy of these rules.
   - `spend_ahead(text)` -> {"usd": Decimal, "unpriced": int, "malformed": int, "how": "named" | "gates" | "amounts" |
     "none", "exact": bool, "gates": int}:
     SA1. What is read: body_of(text) outside fenced blocks (fence lines dropped), less every `## Approved gates`
          section (its heading to the next line starting `## `: a sign-off already given is no spend to come) and
          less the engine's own record bullets (RECORD_BULLET_RE: a list item that, after an optional `[[<member>]]: `
          prefix, opens `Planner:` or `Month line:`) and the named-ceiling lines of SA2.
     SA2. His named ceiling (NAMED_CEILING_RE): a list item, with the same optional prefix, opening `Spend: Lachy
          approved up to <N> USD total exposure for this task` (schedule step 7's line, and orient reshuffle R5.2's,
          which names `/thread:orient`). The last such line per prefix (case-folded) counts and the prefixes are
          summed (a § 4.5 combined note's). It wins over SA3 and SA4, since the Cap is the task's whole ceiling: how
          `named`, unpriced 0, exact false.
     SA3. Gate lines: each remaining line whose gate_kind() is `spend`, once its `>` markers (BLOCKQUOTE_RE), its list
          marker and its `(approved …)` suffix (APPROVED_SUFFIX_RE) are stripped (a pending section's bullet, or a
          gate the note words). Each is priced by standing_exposure(); when that gives None, by the sum of the line's
          own _widest_amounts() (W3); a line naming no amount, or a malformed one, adds 1 to `unpriced` and nothing to
          usd. With at least one such line the prose is not read: how `gates`, `gates` the lines read, exact true only
          when every line priced through standing_exposure().
     SA4. Otherwise, the prose, line by line: _widest_amounts() runs on each remaining line on its own, code masked
          (_mask_code), and each distinct value across the note counts once, summed (how `amounts`, the same amount
          restated is counted once). A line whose amount is malformed adds nothing and 1 to `malformed`; the other
          lines still count. No line giving an amount: unpriced 1, how `none`. exact is false: prose is an estimate.
     SA5. usd is rounded up to the cent (_ceil_cents).
   - `month_line_bullet(by, month_label, signed, limit, source, add, usd, how_words, stamp)`: the record bullet,
     `- Month line: Lachy answered "Go past the line for these tasks" at /thread:<by> (<Month YYYY>: US$<signed>
     signed of the US$<L> line, <source>; this run set to add US$<add>). This task was counted at US$<usd> (<how
     words>). Its spend gates sign on its own month line up to <stamp> USD a gate and a month (spend_approval_usd):
     that is the sign-off ceiling, never this task's budget, so the plan's Cap stays what the work needs.`, the amounts
     as format_usd writes them. Its gate_kind() is `month line`, never `spend`, and its fixed words hold no credential
     or irreversible sweep hit (pinned in tests/gated-inputs.test.mjs). The answer it quotes is always the label:
     schedule § 1.5 takes only the label as a yes (a typed answer writes nothing), so it never quotes words he did
     not say.
   - `month_line_record(text)` -> {"usd": int, "asked": "<YYYY-MM-DD>" | None} or None: the last `- Month line:`
     bullet outside fences (the same optional prefix) whose `up to <stamp> USD a gate and a month
     (spend_approval_usd)` clause reads (MONTH_LINE_RE), its stamp, and `asked` the date of the `## Decisions (asked
     ahead <date>)` heading above it (None under any other heading). A `spend_approval_usd:` stamp equal to its usd is
     the month-line answer's record, never a limit Lachy named (schedule § 3.6).

9. The live publish's system (p60-4; serial-chains.py's Each member's surfaces). `live_publish_systems(text)` ->
   {name: at}, each EXT_SYSTEMS system an irreversible gate in the text publishes live, in EXT_SYSTEMS order. It reads
   whole gate lines, one text line each, as reconcile-rollout.py reads `## Approved gates`: a line is a gate line when
   it reads `irreversible` to gate_kind() once its `>` markers (BLOCKQUOTE_RE) and its list marker (`-`, `*`, `+`, `1.`
   or `1)`) are stripped, as an `## Approved gates` or `## Gated inputs (awaiting sign-off)` bullet, or a gate the brief
   lists, reads. A line inside a fenced block (FENCE_RE, toggled as _mask_code() toggles it) is never one: a note's
   fixture shows a gate, it signs none. Inline code is read, so a system named in backticks still counts. A gate line
   publishes a system live when it holds, anywhere and in any order, a publish word (publish, deploy or push, in any
   form, at a word start), `live` as a word (not `live-`) and one of that system's words, whole (a word start, then no
   letter, digit or `_` after it), each in any case. The words are the sweep's `live publish` words (part 1) without
   its one-clause rule, since a gate's own commas and brackets (`publish the /x fix (step 2, the FAQ, …) live to
   animately.co via Webflow`) end that clause before `live`. So `irreversible: publish animately.co live`,
   `irreversible: … and publish the site live` on a line naming animately.co and that bracketed gate each name
   `webflow`, while prose that only describes a live publish (a brief, a decision log, a note about the gates), a
   system named only on another line, a gate in a fenced block, `animately.com` and a gate that never says live
   (`publish to staging`) name nothing. A brief's live publish reaches a chain as a gate line before it runs: an
   unsigned one leaves its row out (part 6) until a bullet signs it. `at` is the first gate line naming that system,
   its outer whitespace stripped. EXT_SYSTEMS is the small map of each system's `ext:` name and the words that name
   it, (`webflow`: animately.co, Webflow) to start: a system that ships everything staged on each publish, so two
   chains that publish it take turns. A brief that only stages in one is part 14's reading, kept apart because this one
   is also a publish fence (unfinished-rollout.py and reconcile-rollout.py read a gate with it).

10. What a rollback cannot undo (p71-3, ADR 0090 § p71-3; his ruling of 9 Dec 2026). unfinished-rollout.py needs-you
   reads a gate as his own only when its act cannot be undone by a rollback (a payment, a sign-in change, stored user
   data), never by its `irreversible` label: a publish inside a concept he has settled is the system's to sign.
   `cannot_undo(gate)` -> the first class (CANNOT_UNDO, in this order) whose entry the gate's text names, else None.
   - What is read: the text after the first `:` (the whole text when there is none), once its list marker and any
     `(approved …)` suffix (APPROVED_SUFFIX_RE) are stripped. Inline code is read. The kind label is never read, so a
     gate called `billing:` names nothing by its label.
   - The match (_whole): each entry case-insensitively as a whole word or phrase, WS, its words joined by any run of
     whitespace, then WE_; an entry ending `*` runs on in letters before WE_ (`refund*` reads `refunds`). So
     `authorise` is no `auth`, `discharge` no `charge` and `schematic` no `schema`.
   - payment: payment*, billing, billed, invoice*, refund*, subscription*, paywall, charge, charges, charged, charging,
     credit card*, card details, checkout session*, checkout page*, checkout flow*, Stripe, PayPal, Paddle, money
     path*, money-ok.
   - sign-in: sign-in*, sign in, signin, sign-up*, sign up, signup, auth, authentication, OAuth, SSO, password*,
     passkey*, 2FA, MFA, magic link*.
   - stored user data: user data, users' data, customer data, personal data, user record*, user account*, user table*,
     users table*, production data, database*, data migration*, schema migration*, drop table*, truncate*, backfill*,
     purge*, Supabase; and the sweep's `delete the` pattern (IRREVERSIBLE_THINGS) narrowed to a user, an account, a
     bucket or a database, never a repo or a repository.
   - says it cannot be undone: cannot be undone, can't be undone, no rollback, delete production, wipe*. A gate whose
     own text says its act cannot be undone states exactly the rule's head; it fails closed to his. No real line held
     one on 16 Dec.
   - Narrowed for this estate, each read as nothing: a bare `checkout` (a git checkout), a bare `schema` (a Webflow
     collection schema), `migrate*` (files and docs migrate), `login` and `log in` (a Claude Login, as
     part 5's LOGIN_WORD_RE reads one), `price`, `prices` and `pricing` (a pricing page's copy is a
     publish).
   - The replay (16 Dec 2026): every `irreversible:` line of the vault's tasks (`grep -rh --include='*.md' -E
     '^\\s*(>\\s*)*[-*+]\\s+irreversible:'` over Work/Tasks), its list marker and suffix stripped, `sort -u`: 29 lines.
     Two read a class (the Stripe checkout leg's `Money path` line, payment; the staging Supabase user's `signup`,
     sign-in) and 27 read None: 16 Webflow and animately.co live publishes, 2 optimizer releases, 2 branch deletes, a
     scratch GitHub repo, an audio-archive push, a Chorus live-state move, 2 Mac restarts and 2 skill-description
     trims. tests/gated-inputs.test.mjs holds the 29 verbatim.
   `entry_date(entry)`: a log entry's leading `YYYY-MM-DD` (part 6's _entry_parts), else None: needs-you's `since` for
   a row left out at schedule.

11. The hands-on step (p67-2, ADR 0034's 2026-12-16 amendment): a step only his hands can do (create an account, add
   his card, plug in or wear a headset, turn on Developer Mode, pair a device) that a task needs before an agent can
   finish it, wherever it falls in the work. It is a hold of its own, never a gate kind: the spend, credential and
   irreversible grammar and ADR 0008's sign-off are unchanged, and a signed gate is no done step. schedule § 1.5 and
   § Serial path S2.5 read it here (the session judges each hit as § 3.6 judges one, and words the step plainly);
   serial-chains.py plan and estate-dispatch.py preflight hold the row (`--hands-on <slug>=<step>`), and
   unfinished-rollout.py needs-you lists it, his, the day the line is written.
   - HANDS_ON, the recall floor, each (word, regex, prose_only) read on code-masked text, case-insensitive, whole
     words: `hands-on` or `hands on`, an optional `step`; `Lachy` then creates, adds, plugs, wears, puts on, signs up,
     buys, installs, pairs or connects; create(s) or sign(s) up for, at most 3 words, then `account`; add(s) a, the,
     his or your `card`; plug(s|ged) in; wear(s) or put(s) on the `headset`; `Developer Mode`; pair(s) the or a
     headset, device or phone. A floor, never a verdict: an over-hold costs one needs-you row and a Done.
   - `hands_on_hits(text)` -> [{word, at}], hits()'s shape: code masked first (_mask_code), and the `## Left out at
     schedule` and `## Hands-on steps done` sections blanked, offsets kept, so the record's own words are no hit.
   - The `## Left out at schedule` line forms, built and read here only. The direct line (step_line):
     `<slug>: hands-on step: <step>[ | <step>]…; say when it is done, and it is scheduled again with what waits on it`
     (STEP_FRAME), which serial-chains.py may follow with a sign-in's `; also needs …` clause. A row a gate holds too
     gets one line, gate_line(...) + step_clause(...): `…; also hands-on step: <step>[ | <step>]…`, then any sign-in
     clause. A dependant's remedy (step_remedy): `do [[<row>]]'s hands-on step`. STEP_TOKEN (`hands-on step`) marks a
     line of any form. The frame and the remedy give no sweep hit, no GATE_TOKEN, no schedule § 3.5 phrase and no
     plain-ask phrase (pinned in tests/gated-inputs.test.mjs). A step holds no ` | ` and no `;` (the flags refuse
     one).
   - `read_step_line(entry)` -> {date, steps} for a direct line, or for a gate line whose clause (read_gate_line's)
     starts `also hands-on step: `, its steps up to the next `; `; else None. `step_dependant_row(entry)`: the `<row>`
     of `do [[<row>]]'s hands-on step` anywhere in the entry, else None.
   - The done record, `## Hands-on steps done` (DONE_SECTION): one bullet per step, `- <step>[; <his Note>] (done
     <YYYY-MM-DD>, his word)`, written by orient § 3.7's `step-done` land. `done_bullets(done_text)` -> [{text, date}],
     each entry's list marker and trailing `(done YYYY-MM-DD…)` stripped (date None without one).
   - `step_norm(s)`: case-folded, whitespace collapsed, one trailing `.` stripped. `step_done(step, done)`: the first
     bullet whose step_norm text equals the step's, or starts with it and then `;`, else None. This is the one
     clearing rule, bound to the step by its text, with no date rule: a bullet carries no link to another act, so a
     date rule would let an old or same-day bullet clear a new step. The accepted residual: a reworded step holds once
     more, for one more Done.
   - `hands_on_hold(left_out_text, done_text)` -> [{step, date, from: "left-out"}]: every step of every step-bearing
     entry (each list item with its continuation lines), each with its own entry's date, deduped by step_norm (the
     first kept), less each step step_done names. So a row held once stays held on every later read, with no flag,
     until a bullet names each of its steps.
   CLI: `hands-on <note>...` reads only the body below each note's frontmatter and prints one JSON line per note,
   {"slug", "handsOn": [{"word", "at"}], "held": [{"step", "date"}], "done": [{"text", "date"}]}: read-only, no
   verdict and no `settled` key; the session judges each hit. A note it cannot read prints one `gated_inputs: <path>:
   <reason>` line on stderr and the run goes on; the exit is 1 when any was written, else 0; usage 2 (the sweep's).

12. The changes a live publish names (p72-2, ADR 0090 § p72-2): a Webflow publish ships everything staged, so the
   Stops pass and a Leg sign one for him only when every change its gate names is settled on his record
   (reconcile-rollout.py's _settled_publish reads the record; this part reads the words). Pure, no file read.
   - `publish_hits(gate)` -> [(start, end)]: each IRREVERSIBLE_THINGS `live publish` hit (_found with that one entry),
     less a hit lying wholly inside a PUBLISH_FACT_RE fact (`any|every publish(es) is|are|goes|go live`, any case), on
     the gate with its `>` and list markers and any `(approved …)` suffix stripped. `publish_verb(gate)` -> (start,
     end) of the one ACT_RE word inside the gate's only hit, else None (no hit, two hits, or a hit holding two act
     words: `publish animately.co copy and push the iOS app live`).
   - `publish_changes(gate)` -> [{text, raw, words, ids, links, open, act, hit, systems}], one per change, or []. The
     text after the first `:` is cut into pieces on `;` `,` `(` `)` `&`, a sentence end, `: ` and the whole words and,
     plus, also and then, once its references are lifted: Webflow ids (WEBFLOW_ID_RE, 24 hex, never a 40-hex sha) and
     `[[links]]` (TASK_LINK_RE). A piece of only references and REF_LABELS words gives them to the change before it.
     Each word, lower-cased, split on hyphen and slash, one plural `s` folded, is PUBLISH_FRAME (articles and
     determiners, prepositions, joiners, auxiliaries, the forms of publish, ship, live and go, animately.co, webflow,
     site, same, dates and month names), PUBLISH_VAGUE (change, staged, edit, update, chain, task, another, version,
     unpublished, work) or content (`words`). A piece of frame words only, `no staging` or a PUBLISH_FACT_RE fact is
     dropped. `text` is the piece, references lifted, its leading frame tokens dropped; `raw` the piece as written;
     `open` whether PUBLISH_OPEN_RE reads it open-ended (whatever, anything, everything, else, the rest, remaining,
     any|all|every other|pending|staged|unpublished, `other … changes`, `and more`, `etc`); `act` the first ACT_RE word
     (publish, deploy, push, release, promote, migrate, launch, ship, any form) in it, read with only publish_verb's
     span blanked, so with no publish verb the publish word itself is an act; `hit` whether the piece overlaps a
     publish_hits hit (the object of the live act: `the iOS app live` in `publish animately.co and the iOS app live`);
     `systems` the EXT_SYSTEMS names, in EXT_SYSTEMS order, whose words (part 9's, whole) the piece holds, or, for a
     piece a hit overlaps, the hit's destination holds: the words after its `live` up to the end of the piece that
     holds it (`publish the rewrite (/app/speed) live to animately.co via Webflow`), never the words before `live`
     (`publish the iOS app and animately.co live` names no site for the iOS app).
   - `publish_words(text)`: its content words, deduped in order; `unit_words(text)`: every word as written and folded,
     the set a settling unit is read as. QUANTIFIERS are content words a reference's label or slug never covers.
   - `approving_units(answer, question=None, done=None)`: the units of one `→` answer that may settle a change. Its
     text (answer_text: the ` (asked at …` suffix and any parenthesis naming `recommend` cut, `**` and a leading
     `Lachy:` stripped) wholly a BARE_YES form gives the question, when it opens with Publish or Ship, ends at its only
     `?`, holds no `or` and is not held; else, when its first sentence (publish_sentences: split at `.` `!` `?` outside
     parentheses) opens with an APPROVING_OPENERS form (yes, go, go ahead, ship, ship it, publish, publish it, approve,
     approved, do it, fix now, now), each sentence that opens with one; else none.
   - `held_unit(sentence, next_sentence, done)`: a sentence holding a HOLD_WORDS word or any form of a HOLD_VERBS verb,
     in parentheses too, is held, but for `after <word>ing`, `no staging` and `once|when|after [[task]] is live|is
     merged|has landed|lands|ships|merges` with `done(task)` true; so is one whose next sentence opens with one, but
     for a `Now …` sentence followed by a `Later …` one.

13. The read-key reading (p72-3, ADR 0063's 2026-12-20 amendment; his ruling on the stops Board of 18 Dec 2026, "Yes,
   never ask for read-only reads"): a credential gate the standing approval may sign because it names one act, a
   read-only read, made with one key the operator declared as a read key (rollout-settings.py's `read_keys`, schema
   11, `cls` below: {file, keys: [{name, service}]}, or None), the key present in the declared file. It reads no limit,
   ledger or month line: with nothing to price it signs whatever `spend_approval_usd` is, and each signing is a
   Cleared for you line (reconcile-rollout.py's _approve_standing). Every why is fixed text that names a key, a token,
   a service or the file, never a value from the file.
   - `read_only_why(gate, mac=True)` -> None when a `credential:` gate reads as a read-only read, else why not: p72-1's
     fence (the Stops pass's route `read-only`; reconcile-rollout.py's _read_only_read delegates here), its one copy.
     On the text after its first colon, case-insensitive, the first failure wins: the kind is `credential` ("not a
     credential gate"); it opens with `read` ("it does not open with read"); it holds `read-only` or `read only` ("it
     does not say read-only"); with `mac`, it holds `already on this Mac` or `the Mac` ("it does not say the key is
     already on this Mac"); no second act (READ_ONLY_JOIN_RE: no `then` or `;`, and every `and`, `plus`, `also` or `&`
     followed by a read verb, READ_ONLY_VERBS: read, query, list, count or fetch; "it names a second act (<the
     join>)"); no deny word (READ_ONLY_DENY_RE: READ_ONLY_DENY's whole words in their present-tense forms, _deny_forms,
     and `new key`; "it names a write (<word>)"), so a write verb, `create`, `delete`, `update` and `send` keep the ask;
     no SPEND or MARKER hit ("it names a spend"); at most one env token ("it names more than one key"). `mac=False`,
     the read-key reading's, skips only the Mac step: a declared key is proved present in its file instead.
   - `read_key_reading(gate, cls)` -> {"names": [...] | None, "why"}: fail closed, the first failure wins, reading only
     the text after the first `:`. Steps 1-4 need no `cls`, so a gate no declaration could sign says why without the
     settings being read:
       1. The kind is `credential` ("not a credential gate").
       2. read_only_why(gate, mac=False) is None (its why).
       3. No READ_KEY_DENY_RES match, the first in text order giving `deny word: <match>` as part 7's does: part 7's
          METERED_DENY_RES less DENY_LIVE_PROD_RE, so IRREVERSIBLE_WORDS and METERED_DENY_NOUNS (a password, an OAuth
          or SSH key, a keychain, a cookie: a second credential) stay, and `live` and `prod` pass, since reading
          production analytics is the point.
       4. Exactly one upper-snake env token, ENV_TOKEN_RE ("it names no env key"; two are step 2's refusal).
       5. `cls` is set (NO_READ_KEYS_WHY: "no read keys declared (set read_keys in [defaults] or a
          [repo."owner/name"] table of ~/.config/thread/rollouts.toml, on his ruling)").
       6. The token is a declared name ("<T> is not a declared read key").
       7. The service guard, as part 7's: every SERVICES name in the text, in text order, is the key's declared service
          (_service_re: a whole word, ignoring case and inner spaces or hyphens) ("<S> is not the declared service of
          <NAME>", the name as the gate spells it), and the declared service is named ("it does not name <S>, the
          declared service of <NAME>").
     names is [the token]. A key that would have to be fetched or made (`new key`), a second key, a write, a spend and
     another credential keep the ask. The accepted residual: a words-only reading cannot see a key's scope (a PostHog
     personal key can write); the declaration is his ruling that the key is used to read, and the task's plan gate and
     review still catch a write.
   - `read_key_names(gate, cls)`: the reading's names when it passes, else None: the standing approval's routing
     predicate, read after metered_names (a declared metered key takes part 7).
   - `read_key_proof(gate, cls)` -> {"ok", "why"}: the reading's names each set in the declared file (_keys_proof,
     metered_proof's read and whys, their one copy); the reading's why when it names none. No value is ever in a why.
   - `read_key_annotation(date, names, file, source)`: the `## Approved gates` suffix, `(approved <date> under the
     standing approval: read key <NAME> present in <file>, read-only, from <source>)`, which holds READ_KEY_MARK
     (`under the standing approval: read key `), so unsigned_hold and reflect.py's STANDING_GATE_RE read it as an
     agent's signing, never his; it raises ValueError on a `)` in any part, as annotation() does.

14. The system a brief stages in (p72-14; serial-chains.py's Each member's surfaces). `staging_systems(text)` ->
   {name: at}, each EXT_SYSTEMS system a sentence of the brief stages work in, in EXT_SYSTEMS order. A publish of such a
   system ships everything staged there, so a chain that only stages in it takes turns with one that publishes it. It
   only claims: it signs and refuses nothing. One sentence must hold both a staging act and one of the system's words
   (part 9's, whole, any case).
   - An act is `stage`, `stages` or `staging`; `to`, `must`, `should`, `shall` or `will be staged`; `leave` or `keep`
     (with -s or -ing too), 1 to 6 words, none of them nothing, no, is or are, then `staged` (`leave the copy staged`);
     `get` or `have`, `it` or `them`, then `staged`; or the `Stage` step straight after `Verify` in a listed loop, the
     loop's last step included. After an arrow (`→`, `->` or `>`: `Propose → Verify → Stage.`) it is the step whatever
     follows it. After a comma, `and` or `then` it is the step only before punctuation, the sentence's end, `and`,
     `then` or `but` (`Propose, Verify, Stage (no publish)`): in `verify, stage the note` it is a bare act.
   - The near form: the act, 0 to 6 words with no `,` `;` `:` bracket or dash, then `in`, `on`, `into`, `to`, `via`,
     `through`, `with` or `using`, an optional `the`, up to 2 words more, then the system, in a page's URL too (`Stage
     meta edits on the live Webflow site`, `… on https://www.animately.co/faq`). Any object counts.
   - The far form: the system anywhere else in the sentence, before the act or after it. A bare act then needs an
     object word straight after it (it, the, its, a number, the system's own word, …; _STAGE_OBJECT_RE), and its own
     clause names no checkout word (git, commit, index, repo, repository, diff, branch, worktree); an act that ends in
     `staged` needs only the second, the loop's step neither.
   - Never an act: any other `staged`, a state (`the items staged in Webflow`); a negated act (`never stage`, `without
     staging`) or one whose object is nothing, no, none or neither; the noun, which is the word after a determiner
     (`the Stage`; `stages` only after the, next, first or last), `staging` after on, to, from, in, at or via, and a
     numbered label (`Stage 2:`, `Stage two of`); and an act in inline code. A system in inline code still counts.
   - Where it reads: a fenced block only under `## Resume prompt`, since that fence holds the brief itself; nothing
     under `## Approved plan`, `## Plan-blocked feedback` or `## Review-blocked feedback`. A paragraph's lines are
     joined, and a blank line, list item, heading, table row or fence ends it. A `.`, `!`, `?` or `;` before a space
     ends a sentence.
   - `at` is the first such act and its system, with their context, for the WARN.
   It is a word reading with two limits. It claims a sentence that describes someone else's staging (`whether the other
   chain stages its change in Webflow`, `Leave the items staged in Webflow alone`), one that names the system and stages
   something else (`Read the Webflow page, stage the note`), and a label with a verb (`Stage 1 reads the Webflow list`):
   the WARN shows each, and a declared `surfaces:` replaces it.
   It misses, with no WARN:
   - an edit in other words (`Set each destination in Webflow`);
   - `staged` as a result, past the forms above (`Done when the FAQ item is staged in Webflow`, `Update two CMS items in
     Webflow (staged only, no publish)`, `Get the copy staged in Webflow`), and `stage-only`;
   - an act and its system in different sentences or list items;
   - an act whose object is off the short list, outside the near form: the system first (`In Webflow, stage copy
     edits`), none of its prepositions (`Stage corrected Webflow copy`, `Stage copy for the Webflow FAQ`), a comma,
     colon, bracket or dash on the way (`Stage title, meta and FAQ edits in Webflow`), or more words than it allows;
   - a far form whose own clause names a checkout word;
   - a loop whose `Stage` does not follow `Verify` (`Propose → Stage → Review`);
   - an act in bold, or one the negation, noun or place reading takes wrongly (`Do not forget to stage it in Webflow`,
     `Work on staging it in Webflow`).
   `--surface <slug>=ext:webflow` or a declaration claims those. The added token replaces the project-place and own-note
   claim of a member that derived nothing else, so pass that claim's tokens beside it (schedule § S2).

15. The credential gates a note declares (p79-1, ADR 0034's 2026-12-27 amendment): schedule's Pre-flight
   (estate-dispatch.py preflight) asks each open one before the run, so none is first met mid-run where nobody is
   asked. Pure readings of the note's body, but for the settings read below.
   - `declared_credentials(text)` -> [{gate, pending}], in text order: a closed allowlist, read outside fences and
     blockquotes, a list item or paragraph with its soft-wrapped lines joined by a space (a blank line, list item,
     heading, table row, quote, fence or gate label ends it), only when it starts at column 0 or 1:
       (1) a list item opening `credential:` or `credentials:` in any case, the kind or the whole line bold or not;
       (2) a list item or paragraph opening with a bold gate label (`**Gate…**`, `**Gates…**`, `**Gated input(s)…**`),
           an optional parenthetical, then a colon, inside the bold or after it: the rest is split at ` · `, and each
           part opening `credential:` is a gate, a part that opens with a code span (`` `credential: x`. More ``) read
           inside it.
     `gate` is canonical (_credential_gate): `credential: ` and the note's own words, a closing `(approved …)` cut. No
     words, or a plain negative before punctuation or the end (`none`, `no`, `n/a`, `none` or `not` with `needed` or
     `required`, `not applicable`, a dash alone), is no gate; `none of the keys`, `no-reply mailbox password` and
     `no (live) key` are. Repeats (_norm_gate) are one. `## Approved gates` and `## Left out at schedule` are never
     read, and a gate with a copy under `## Gated inputs (awaiting sign-off)` is `pending`: the claim met it mid-run.
     Never read, so still first met mid-run: prose under a gate label, a bare `credential:` paragraph, and nested,
     quoted, fenced or backticked lines.
   - `open_credentials(text, classes)` -> {open: [{gate, pending}], signed: [gate], recorded: [{gate, class}], why},
     each declared gate in exactly one list. The lines of `## Approved gates` (the first outside a fence) that open with
     the kind are the bullets, read through _credential_gate as a declaration is, so a bold or plural one counts, and
     each signs at most one gate:
       (1) Equal text under _norm_gate, whoever signed it. A pending gate is signed by this alone, on the line as it is
           written: the claim's own compare, so a bold or plural bullet never signs one.
       (2) `<gate>; <Note>`: the bullet opens with the whole gate then `; `, the longest such gate winning, and closes
           with his signature (HIS_SIGNATURE_RE). A bullet that equals or extends a declared gate is spent on it,
           signed already or pending too, and never read as another's paraphrase.
       (3) Paraphrase, once the recorded gates are out: exactly one gate is left and it is not pending; exactly one
           unspent bullet closes with his signature; the two share their first four words, articles dropped (every word
           of the shorter when it has two or three; one word never does); and their scopes are equal sets (_scope).
     `_scope(gate)` is what its words name and what they do with it, one function for both sides so the check is never
     one-way. The things: env keys, services, Logins (one with no name counts by its number), key prefixes, Supabase
     refs, `@` addresses, mode words (test, staging, sandbox, live, prod) and, outside parentheses, credential nouns,
     each counted. The acts: each verb of READ_ONLY_VERBS and READ_ONLY_DENY in a present-tense form (so `read-only` is
     a read, and `reads it from <a place>`, the credential itself read, is none), and each `to …` clause whole, to its
     punctuation, articles dropped. So a sign-off to read never signs a delete, nor one delete another. Its accepted
     residuals: a second credential named only inside a parenthesis, in no recognised word, reads as signed (the first
     incident's gate describes its one account that way), and so does another act named by neither a listed verb nor a
     `to` clause, or another object of the same listed verb outside one (`deleting the rows`, `deleting the table`).
     A gate is recorded when it is not pending and its class reader passes it, by approve-gates --standing's own route
     (a Login phrase takes part 5; else parts 7, 13 and 4, which never pass one gate twice); its class is `test-login`,
     `metered-key`, `read-key` or `test-credential`. A `- Planner:` line records nothing: the standing approval signs
     from the plan's declaration and the live class. `classes` is a callable giving declared_classes()'s pair, called at
     most once, and only when a gate that is not pending is left after (1) and (2) and its reading stops for want of a
     declaration alone. When it gives no classes nothing is recorded, and `why` is its why while such a gate stays open,
     else None.
   - `declared_classes(repo=None)` -> ({logins, test, metered, read}, None) or (None, why): rollouts.toml's declared
     classes through rollout-settings.py's resolve(repo), in process, with no bytecode written; with no `repo` it reads
     `[defaults]` alone and runs no git, as a serial Leg does. `declared_logins()` is its `logins`.

Importable (reconcile-rollout.py loads it with importlib, beside rollout-settings.py): sweep, hits, body_of, SPEND,
OLD_SPEND, CREDENTIAL, IRREVERSIBLE, OLD_CREDENTIAL, OLD_IRREVERSIBLE, IRREVERSIBLE_WORDS, CREDENTIAL_THINGS,
IRREVERSIBLE_THINGS, SERVICES, UNIT_NOUNS, PERIOD_ADVERBS, RATE_UNITS, RATE_RE, CAP_ONLY_LEFTOVER_RES,
PER_UNIT_OUTSIDE_RE, exposure, standing_exposure, widest_exposure, CEILING_USD, UNCAPPED, covered, annotation,
format_usd, gate_kind, credential_reading, read_env, env_proof, bootstrap_refreshes, credential_covered,
credential_annotation, MAX_ENV_BYTES, DENY_NOUNS, has_login_phrase, login_reading, login_annotation, NO_LOGINS_WHY,
APPROVED_SUFFIX_RE, declared_logins, HOLD_KINDS, GATE_TOKEN, hold_kind, names_kind, gate_line, gate_remedy,
read_gate_line, dependant_row, approved_date, unsigned_hold, METERED_DENY_NOUNS, NO_METERED_WHY, metered_reading,
metered_names, metered_proof, approved_spend_gates, metered_spend, metered_spend_part, metered_annotation,
MONTH_LINE_YES, spend_ahead, month_line_bullet, month_line_record, EXT_SYSTEMS, live_publish_systems, staging_systems,
cannot_undo, entry_date, STEP_TOKEN, STEP_FRAME, DONE_SECTION, HANDS_ON, hands_on_hits, step_norm, step_line,
step_clause, step_remedy, read_step_line, step_dependant_row, done_bullets, step_done, hands_on_hold, publish_hits,
publish_verb, publish_changes, publish_words, unit_words, publish_sentences, answer_text, approving_units, held_unit,
APPROVING_OPENERS, BARE_YES, HOLD_WORDS, HOLD_VERBS, QUANTIFIERS, WEBFLOW_ID_RE, TASK_LINK_RE, REF_LABELS,
PUBLISH_FRAME, PUBLISH_VAGUE, PUBLISH_OPEN_RE, PUBLISH_FACT_RE, ACT_RE, READ_ONLY_DENY, READ_ONLY_VERBS,
READ_ONLY_DENY_RE, READ_ONLY_RE, READ_ONLY_MAC_RE, READ_ONLY_JOIN_RE, READ_KEY_DENY_RES, NO_READ_KEYS_WHY,
READ_KEY_MARK, read_only_why, read_key_reading, read_key_names, read_key_proof, read_key_annotation, HIS_SIGNATURE_RE,
declared_credentials, open_credentials, declared_classes.
"""
import base64
import binascii
import importlib.util
import json
import os
import re
import stat
import sys
import unicodedata
from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP

# ---- the sweep -------------------------------------------------------------------------------------------------

WS = r"(?<![A-Za-z0-9_])"          # a word start
CONTEXT = 40                        # characters of context either side of a hit
MARKER_WORD = "$ amount"            # how the currency amount marker reports


def _word(phrase):
    """A list entry matched case-insensitively at a word start; its spaces match any run of whitespace."""
    return (phrase, re.compile(WS + r"\s+".join(re.escape(p) for p in phrase.split(" ")), re.I), False)


# A zero amount (p63-3): `0`, `00`, `0.0`, `0.00`, never followed by a digit or a `.`/`,` and a digit, so `$0.50` and
# `$05` are amounts. A marker before one is no spend: "$0" in a note names a free thing, never a cost to sign.
ZERO = r"0+(?:\.0+)?(?![0-9]|[.,][0-9])"
# The currency amount marker: (word, regex, prose_only). The bare `$` runs on prose only (code masked).
MARKER = (
    (MARKER_WORD, re.compile(WS + r"US\$(?! ?" + ZERO + ")"), False),
    (MARKER_WORD, re.compile(WS + r"(?:AU|NZ|CA|A|C)\$ ?(?!" + ZERO + r")\d"), False),
    (MARKER_WORD, re.compile(r"(?<![A-Za-z0-9_$])\$ ?(?!" + ZERO + r")\d"), True),
)
SPEND = (
    _word("credits"), _word("paid API"), *MARKER, _word("budget"), _word("billable"), _word("API cost"),
    _word("credit"), _word("usage credits"), _word("extra usage"), _word("fast mode"), _word("per month"),
    ("AUD", re.compile(WS + r"AUD(?![A-Za-z0-9_])"), False), _word("max_budget"),
)
# The spend list before ADR 0034, its literal `$` included: the honest controls' baseline.
OLD_SPEND = (
    _word("credits"), _word("paid API"), ("$", re.compile(r"\$"), False), _word("budget"), _word("billable"),
    _word("API cost"),
)
# The credential and irreversible lists before p51-3: each kind's own names alone. IRREVERSIBLE_WORDS is also the
# credential, test-Login, metered-key and read-key readings' deny lists (parts 4, 5, 7 and 13), which the things below
# never widen.
OLD_CREDENTIAL = (_word("API key"), _word("token"), _word("secret"), _word("credential"), _word("prod access"))
IRREVERSIBLE_WORDS = (_word("irreversible"), _word("cannot be undone"), _word("delete production"), _word("wipe"))
OLD_IRREVERSIBLE = IRREVERSIBLE_WORDS


def _case(word, pattern):
    """A list entry matched case-sensitively, as `pattern` spells it (a service's name, an env key, a key prefix)."""
    return (word, re.compile(pattern), False)


def _anycase(word, pattern):
    """A list entry matched in any case, as `pattern` spells it."""
    return (word, re.compile(pattern, re.I), False)


WE_ = r"(?![A-Za-z0-9_])"           # a word end (the sweep's; the exposure reading's WE is the same pattern)
_NB = r"(?<![A-Za-z0-9_-])"         # parts 12 and 14's word start: a hyphen joins, so `pre-publish` holds no `publish`
_NE = r"(?![A-Za-z0-9_-])"          # their word end
# The outside services a task's run signs in to (p51-3), each a whole, case-sensitive name: the account the credential
# gate is for. Never a model provider's own Login (Claude, Codex): the agents run on those.
SERVICES = ("Stripe", "Supabase", "PostHog", "Cartesia", "ElevenLabs", "Eleven Labs", "Replicate", "fal.ai", "Twilio",
            "SendGrid", "Mailgun", "Cloudflare", "Vercel", "Netlify", "Firebase", "AWS", "Sentry", "Ahrefs", "Apify",
            "Deepgram", "AssemblyAI", "Google Ads", "Shopify", "PayPal", "Paddle", "OpenAI API", "Gemini API")
CREDENTIAL_THINGS = (
    _case("env key", WS + r"[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*_(?:KEY|TOKEN|SECRET|PAT|PASSWORD)" + WE_),
    _case("key prefix", WS + r"(?:sk|pk|rk)_(?:test|live)_"),
    _anycase("test mode", WS + r"test[- ]mode" + WE_),
    _anycase("live mode", WS + r"live[- ]mode" + WE_),
    _anycase("live keys", WS + r"live\s+keys?" + WE_),
    _anycase("service role", WS + r"service[- ]role" + WE_),
    _case(".env", r"(?<![A-Za-z0-9_.])\.env(?![A-Za-z0-9_])"),
    *(_case(s, WS + r"\s+".join(re.escape(p) for p in s.split(" ")) + WE_) for s in SERVICES),
)
# The live publish's clause (p56-1): its words are joined by spaces or a line break, any gap between two words. A blank
# line ends it, and so does a line that starts a list item, a heading or a table row. Each word is free of clause
# punctuation, a `.` or `:` inside one (`animately.co`) kept.
_SEP = r"(?:[ \t]+|[ \t]*\n[ \t]*(?!(?:[-*+]|\d+[.)])[ \t]|[#|]))"
_CLAUSE_WORD = r"(?:[^\s.,;:!?]|[.:](?=\S))+"
# The contacts write (p79-3): a write verb, then the object, his real Contacts, in the live publish's clause. A read of
# the object (`from his contacts`, `reads the address book`) and a test copy of it (`a test address book`) are each one
# unit of the clause, so neither is ever the object, and the clause runs on past them.
_CONTACTS_ART = r"a|an|the|this|that|these|those|each|every|any|all|his|her|their|my|its"
_CONTACTS_DET = r"(?:(?:" + _CONTACTS_ART + r"|real|live|own|Lachy['’]s)" + _SEP + r")*"
_CONTACTS = (r"[\"'`*(]{0,2}(?:contact(?:['’]s)?\s+cards?" + WE_ + r"|address\s+books?" + WE_
             + r"|(?-i:Contacts)(?:\.app)?" + WE_ + r"(?!/|\.md|\s+(?:admin|notes?|history|folder|base)" + WE_ + r")"
             r"|(?:real|live|his|her|their|my|(?:Google|iCloud|Apple)(?:-only)?)\s+contacts?" + WE_
             + r"(?!/|['’]s?\s+notes?" + WE_ + r"|\s+(?:notes?|sheets?|sync|vault)" + WE_ + r")"
             r"|contacts?['’]s?\s+(?:nicknames?|names?|numbers?|phones?|emails?|address(?:es)?|birthdays?|photos?)"
             + WE_ + r")")
_CONTACTS_TEST = (r"[\"'`*(]{0,2}(?:test|fake|mock(?:ed)?|in-memory|stub|dummy|sample|fixture|scratch|throwaway|temp"
                  r"|temporary)" + WE_ + _SEP + r"(?:cop(?:y|ies)" + _SEP + r"of" + _SEP + _CONTACTS_DET
                  + r"|(?!(?:to|on|in|into|onto)" + WE_ + r")" + _CLAUSE_WORD + _SEP + r")?" + _CONTACTS)
_CONTACTS_COPY = (r"(?!" + _SEP + r"(?:in|inside|of|on|from|within|against)" + _SEP + _CONTACTS_DET + _CONTACTS_TEST
                  + r")")   # after the object: `a contact card in a test address book`


def _contacts_verb(verbs, reads):
    """One verb group's contacts write: the verb, at most twelve units of the clause, the object. `reads` are the words
    that make the object after them a read for these verbs."""
    other = _CONTACTS_TEST + r"|(?:" + reads + r")" + WE_ + _SEP + _CONTACTS_DET + _CONTACTS
    unit = r"(?:" + other + r"|(?!" + other + r")" + _CLAUSE_WORD + r")" + _SEP
    return (r"(?:" + verbs + r")" + WE_ + r"(?!\s+of" + WE_ + r")" + _SEP + r"(?:" + unit + r"){0,12}?"
            + _CONTACTS_DET + r"(?!" + other + r")" + _CONTACTS + _CONTACTS_COPY)


_CONTACTS_READS = (
    r"read(?:s|ing)?|search(?:es|ing)?|quer(?:y|ies|ying)|list(?:s|ing)?|look(?:s|ing)?\s+up|fetch(?:es|ing)?"
    r"|find(?:s|ing)?|export(?:s|ing)?|show(?:s|ing)?|print(?:s|ing)?|count(?:s|ing)?|match(?:es)?"
    # `set it using Contacts.app` names the app that does the write, so the app stays the object
    r"|us(?:e|es|ing)(?!" + _SEP + r"[\"'`*(]{0,2}Contacts\.app)"
    # bare, these describe the object (`write it to the matching contact card`): a read only before an article
    r"|(?:matching|matched|searched|queried|listed|looked\s+up|fetched|found|exported|showed|shown|printed|counted|used)"
    r"(?=" + _SEP + r"(?:" + _CONTACTS_ART + r")" + WE_ + r")")
_CONTACTS_WRITE = (
    WS + r"(?:" + _contacts_verb(
        r"writ(?:e|es|ing|ten)|wrote|add(?:s|ed|ing)?|set(?:s|ting)?|updat(?:e|es|ed|ing)|edit(?:s|ed|ing)?"
        r"|chang(?:e|es|ed|ing)|renam(?:e|es|ed|ing)|merg(?:e|es|ed|ing)|creat(?:e|es|ed|ing)|import(?:s|ed|ing)?"
        r"|sav(?:e|es|ed|ing)|put(?:s|ting)?|correct(?:s|ed|ing)?|modif(?:y|ies|ied|ying)|replac(?:e|es|ed|ing)"
        r"|overwrit(?:e|es|ing|ten)|overwrote|append(?:s|ed|ing)?|insert(?:s|ed|ing)?|stor(?:e|es|ed|ing)"
        r"|fill(?:s|ed|ing)?|cop(?:y|ies|ied|ying)|sync(?:s|ed|ing)?|push(?:es|ed|ing)?|mov(?:e|es|ed|ing)"
        r"|migrat(?:e|es|ed|ing)", r"from|" + _CONTACTS_READS)
    # `delete the number from the contact card` is a write, so `from` reads nothing for the removing verbs
    + r"|" + _contacts_verb(r"delet(?:e|es|ed|ing)|remov(?:e|es|ed|ing)|clear(?:s|ed|ing)?", _CONTACTS_READS) + r")"
    # the write tools, by name: the Mac's contacts server and Google's
    r"|(?:" + WS + r"|__)(?:contacts_(?:create|update|delete)|(?:create|update|delete)_contact(?:_[a-z_]+)?"
    r"|(?:add|remove)_contacts_[a-z_]+)" + WE_
    + r"(?!`?(?:" + _SEP + _CLAUSE_WORD + r"){0,3}" + _SEP + _CONTACTS_TEST + r")")
IRREVERSIBLE_THINGS = (
    _anycase("scratch repo", WS + r"scratch\s+(?:[A-Za-z0-9-]+\s+){0,2}repo(?:s|sitory|sitories)?" + WE_),
    _anycase("gh repo", WS + r"gh\s+repo\s+(?:create|delete)" + WE_),
    _anycase("force-push", WS + r"(?:force[- ]push|push\s+--force)"),
    _anycase("drop table", WS + r"drop\s+table" + WE_),
    _anycase("to production", WS + r"(?:deploy|push|publish|promot|releas|migrat)[a-z]*\s+(?:[A-Za-z0-9-]+\s+){0,2}"
             r"to\s+production" + WE_),
    _anycase("live publish", WS + r"(?:(?:publish|deploy|push)[a-z]*" + _SEP + r"(?:" + _CLAUSE_WORD + _SEP + r"){0,8}"
             r"live(?![A-Za-z0-9_-])|live" + _SEP + r"(?:publish|deploy)[a-z]*" + WE_ + r")"),
    _anycase("delete the", WS + r"delet(?:e|es|ed|ing)\s+(?:(?:a|an|the|its|that)\s+)?(?:[A-Za-z0-9-]+\s+){0,2}"
             r"(?:repo|repository|user|account|bucket|database)s?" + WE_),
    _anycase("contacts write", _CONTACTS_WRITE),
)
# Every gate kind is read the same way (p51-3): by what the gate is called and by the thing itself, as spend reads
# its words and the currency amount marker.
CREDENTIAL = OLD_CREDENTIAL + CREDENTIAL_THINGS
IRREVERSIBLE = IRREVERSIBLE_WORDS + IRREVERSIBLE_THINGS

FENCE_RE = re.compile(r"^\s*(?:```|~~~)")
INLINE_CODE_RE = re.compile(r"(`+)(?:(?!\1).)+?\1")


def _mask_code(text):
    """The text with fenced blocks (fence lines included) and inline backtick spans blanked to spaces, so every
    offset still points at the same character of the original."""
    out, fenced = [], False
    for line in text.split("\n"):
        if FENCE_RE.match(line):
            fenced = not fenced
            out.append(" " * len(line))
        elif fenced:
            out.append(" " * len(line))
        else:
            out.append(INLINE_CODE_RE.sub(lambda m: " " * len(m.group(0)), line))
    return "\n".join(out)


def _context(text, a, b):
    return re.sub(r"\s*\n\s*", " ", text[max(0, a - CONTEXT):b + CONTEXT]).strip()


def _found(text, words):
    """Every hit of a word list in the text, sorted: [(start, word, end)]. One hit per position per word: the marker's
    three patterns share the word `$ amount`, so a position two of them match reports once."""
    masked = None
    found = {}
    for word, regex, prose_only in words:
        hay = text
        if prose_only:
            if masked is None:
                masked = _mask_code(text)
            hay = masked
        for m in regex.finditer(hay):
            found.setdefault((m.start(), word), m.end())
    return [(a, w, b) for (a, w), b in sorted(found.items())]


def hits(text, words):
    """Every hit of a word list in the text, in text order: [{"word", "at"}] (_found())."""
    return [{"word": w, "at": _context(text, a, b)} for a, w, b in _found(text, words)]


# A `## Approved gates` suffix, `(approved …)` in any case, last on the line: reconcile-rollout.py's GATE_ANNOT_RE,
# copied (same pattern and flags, pinned in tests/gated-inputs.test.mjs), since reconcile-rollout loads this module.
APPROVED_SUFFIX_RE = re.compile(r"\s*\(approved [^)]*\)\s*$", re.I)
BLOCKQUOTE_RE = re.compile(r"^(?:\s*>)+\s*")


# The external systems a live publish (part 9) or a staging sentence (part 14) can name: each one's `ext:` name and the
# words that name it, whole, in any case. Each ships everything staged on a publish, so two chains that publish or stage
# in one take turns on its token.
EXT_SYSTEMS = (("webflow", ("animately.co", "Webflow")),)
_EXT_SYSTEM_RES = tuple((name, re.compile(WS + "(?:" + "|".join(re.escape(w) for w in words) + ")" + WE_, re.I))
                        for name, words in EXT_SYSTEMS)
_GATE_LINE_MARK_RE = re.compile(r"^\s*(?:[-*+]|\d+[.)])\s+")   # a gate line's list marker (part 9)
# A live publish gate's two words (part 9), anywhere on its line: publish, deploy or push in any form, and `live` as a
# word, not `live-` (the sweep's `live publish` words, part 1, without its one-clause rule).
_PUBLISH_WORD_RE = re.compile(WS + r"(?:publish|deploy|push)[a-z]*", re.I)
_LIVE_WORD_RE = re.compile(WS + r"live(?![A-Za-z0-9_-])", re.I)


def live_publish_systems(text):
    """{name: at}: each EXT_SYSTEMS system an irreversible gate in the text publishes live, in EXT_SYSTEMS order (part
    9). A line outside a fenced block is a gate line when, its `>` and list markers stripped, gate_kind() reads
    `irreversible`; it publishes a system live when it holds a publish word, a whole-word `live` and one of the
    system's words, whole and in any case; `at` is the first such line naming the system, its outer whitespace
    stripped."""
    found, fenced = {}, False
    for line in text.split("\n"):
        if FENCE_RE.match(line):
            fenced = not fenced
            continue
        if fenced or gate_kind(_GATE_LINE_MARK_RE.sub("", BLOCKQUOTE_RE.sub("", line))) != "irreversible":
            continue
        if not (_PUBLISH_WORD_RE.search(line) and _LIVE_WORD_RE.search(line)):
            continue
        for name, regex in _EXT_SYSTEM_RES:
            if name not in found and regex.search(line):
                found[name] = line.strip()
    return {name: found[name] for name, _words in EXT_SYSTEMS if name in found}


# A staging act (part 14): stage, stages or staging; `to|must|should|shall|will be staged`; `leave|keep … staged` and
# `get|have it|them staged`; or `Stage` straight after `Verify` in a listed loop (`step`): after an arrow whatever
# follows it, else only with no object after it (`verify, stage the note` holds a bare act). Any other `staged` is a
# state.
_STAGE_RE = re.compile(_NB + r"(?:(?P<act>stages?|staging)|(?:to|must|should|shall|will)\s+be\s+staged"
                       r"|(?:(?:leav(?:e|es|ing)|keep(?:s|ing)?)(?:\s+(?!(?:nothing|no|is|are)\s)[^\s,;:()—–]+){1,6}?"
                       r"|(?:get|have)\s+(?:it|them))\s+staged"
                       r"|verify\s*(?P<step>(?:→|-?>)\s*stage|(?:,|,?\s*(?:and|then)\s)\s*stage"
                       r"(?=\s*(?:[^\w\s]|$|(?:and|then|but)\s))))" + _NE, re.I)
_COUNT = r"(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)"
# The object word straight after an act that the far form asks for
_STAGE_OBJECT_RE = re.compile(r"\s+(?:it|them|this|these|those|that|the|an?|its|their|his|each|every|all|both|only|new|"
                              + _COUNT + "|" + "|".join(re.escape(w) for _n, ws in EXT_SYSTEMS for w in ws) + r")"
                              + _NE, re.I)
# The near form, from the act's end to the system's start: 0 to 6 words of one clause, a preposition, an optional `the`,
# up to two words more, and the opening of a page URL
_STAGE_NEAR_RE = re.compile(r"(?:\s+[^\s,;:()—–]+){0,6}?\s+(?:in|on|into|to|via|through|with|using)\s+(?:the\s+)?"
                            r"(?:[^\s,;:()—–]+\s+){0,2}[^\w\s]{0,4}(?:https?://)?(?:www\.)?", re.I)
# After the act: an object that says nothing is staged, or a numbered label's number (`Stage 2:`, `Stage two of`)
_STAGE_NO_RE = re.compile(r"\s+(?:(?:nothing|no|none|neither)" + _NE + "|" + _COUNT
                          + r"(?:\s+of" + _NE + r"|\s*(?:[:.,;)—–]|$)))", re.I)
# Before the act: what makes the word a noun. `stages` takes the short list, since "a task that stages" holds a verb.
_STAGE_NOUN_RE = re.compile(_NB + r"(?:an?|the|this|that|each|every|next|first|last|chorus)\s+$", re.I)
_STAGES_NOUN_RE = re.compile(_NB + r"(?:the|next|first|last)\s+$", re.I)
_STAGING_PLACE_RE = re.compile(_NB + r"(?:on|to|from|in|at|via)\s+$", re.I)   # "push to staging": a place
# Before the act: a negation, at most three words back, none of them one that turns the sentence (`but`, `only`)
_STAGE_NOT_RE = re.compile(_NB + r"(?:never|not|cannot|without|no|nothing|neither|nor|instead\s+of|rather\s+than"
                           r"|[a-z]+n['’]t)(?:\s+(?!(?:but|and|then|only|just)\s)[A-Za-z'’-]+){0,3}\s+$", re.I)
# A checkout's words in the act's own clause: that work is staged in git, not in the system
_LOCAL_RE = re.compile(r"[^,;:()—–]*?" + _NB + r"(?:git|commits?|index|repo|repository|diff|branch|worktree)" + _NE,
                       re.I)
_PARA_START_RE = re.compile(r"^\s*(?:(?:[-*+]|\d+[.)])\s|#|\|)")   # a list item, a heading or a table row
_SENTENCE_RE = re.compile(r"[^\s].*?(?:[.!?;](?=\s)|$)")
_PROMPT_SECTION = "## Resume prompt"
_PLAN_SECTIONS = ("## Approved plan", "## Plan-blocked feedback", "## Review-blocked feedback")


def _brief_paragraphs(text):
    """The paragraphs of a note's brief (part 14), each one line: a fence is read only under `## Resume prompt`, and a
    _PLAN_SECTIONS section is not read. A `## ` line inside a fence starts no section."""
    out, cur, fenced, section = [], [], False, ""
    for line in text.split("\n"):
        fence = bool(FENCE_RE.match(line))
        if fence:
            fenced = not fenced
        elif not fenced and line.startswith("## "):
            section = line.strip()
        line = BLOCKQUOTE_RE.sub("", line).strip()
        skip = (fence or not line or section in _PLAN_SECTIONS
                or (fenced and not section.startswith(_PROMPT_SECTION)))
        if cur and (skip or _PARA_START_RE.match(line)):
            out.append(" ".join(cur))
            cur = []
        if not skip:
            cur.append(line)
    return out + ([" ".join(cur)] if cur else [])


def _stage_noun(word, before):
    """Whether a stage, stages or staging is the noun (part 14), by the words before it."""
    w = word.lower()
    return bool((_STAGES_NOUN_RE if w == "stages" else _STAGE_NOUN_RE).search(before)
                or (w == "staging" and _STAGING_PLACE_RE.search(before)))


def staging_systems(text):
    """{name: at}: each EXT_SYSTEMS system a sentence of the text's brief stages work in, in EXT_SYSTEMS order (part
    14); `at` is the first such sentence's act and system with their context."""
    found = {}
    for para in _brief_paragraphs(text):
        prose = INLINE_CODE_RE.sub(lambda m: " " * len(m.group(0)), para)   # an act in code is none; a system counts
        for s in _SENTENCE_RE.finditer(prose):
            raw, said = para[s.start():s.end()], s.group(0)
            for m in _STAGE_RE.finditer(said):
                act, a, b = m.group("act"), m.start(), m.end()
                before = said[max(0, a - 80):a]
                if _STAGE_NOT_RE.search(before):
                    continue
                if act and (_stage_noun(act, before) or _STAGE_NO_RE.match(said, b)):
                    continue
                named = not act or _STAGE_OBJECT_RE.match(said, b)
                far = m.group("step") or (named and not _LOCAL_RE.match(said, a))
                for name, regex in _EXT_SYSTEM_RES:
                    if name in found:
                        continue
                    near = (h for h in regex.finditer(raw, b) if _STAGE_NEAR_RE.fullmatch(raw, b, h.start()))
                    hit = next(near, None)
                    if hit is None and far:
                        hit = regex.search(raw, b) or regex.search(raw, 0, a)
                    if hit is not None:
                        found[name] = _context(raw, min(a, hit.start()), max(b, hit.end()))
    return {name: found[name] for name, _words in EXT_SYSTEMS if name in found}


def _login_gate(line):
    """The line as a Login gate (module docstring, 1: its `>` markers, its `(approved …)` suffix and its outer
    whitespace stripped), or None when it is none: gate_kind() must read `credential` and has_login_phrase() hold."""
    gate = APPROVED_SUFFIX_RE.sub("", BLOCKQUOTE_RE.sub("", line)).strip()
    return gate if gate_kind(gate) == "credential" and has_login_phrase(gate) else None


def sweep(text, logins=None):
    """{spend, credential, irreversible}: each list's hits in the text (hits()). With `logins` a list (possibly empty:
    the declared test Logins), each credential hit whose source line, the whole text line holding its start, is a
    Login gate (_login_gate()) also carries "login": login_reading(<that line, stripped>, logins); with None (the
    default), none does, and the output is the one-argument shape."""
    credential = []
    for a, w, b in _found(text, CREDENTIAL):
        hit = {"word": w, "at": _context(text, a, b)}
        if logins is not None:
            start, end = text.rfind("\n", 0, a) + 1, text.find("\n", a)
            gate = _login_gate(text[start:] if end < 0 else text[start:end])
            if gate is not None:
                hit["login"] = login_reading(gate, logins)
        credential.append(hit)
    return {"spend": hits(text, SPEND), "credential": credential, "irreversible": hits(text, IRREVERSIBLE)}


def body_of(text):
    """A note's body: the text below its YAML frontmatter (the whole text when it has none)."""
    m = re.match(r"^---\n.*?\n---\n", text, re.S)
    return text[m.end():] if m else text


# ---- the exposure reading --------------------------------------------------------------------------------------

UNIT_NOUNS = ("Login", "account", "seat", "user", "run", "turn", "call", "request", "session", "minute", "hour",
              "day", "night", "week", "fortnight", "quarter", "year")
PERIOD_ADVERBS = ("daily", "nightly", "weekly", "fortnightly", "hourly", "quarterly", "yearly", "annually")
PER_UNITS = ("Login", "account", "seat", "user")
COUNT_WORDS = ("one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten")
NUMBER_WORDS = COUNT_WORDS + ("eleven", "twelve", "twenty", "hundred", "thousand", "dozen", "both", "all", "several",
                              "multiple")
CURRENCY_NUMBER_WORDS = COUNT_WORDS + ("eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
                                       "eighteen", "nineteen", "twenty", "thirty", "forty", "fifty", "sixty", "seventy",
                                       "eighty", "ninety", "hundred", "thousand", "million", "billion", "dozen")
NON_USD_CODES = ("AUD", "NZD", "CAD", "EUR", "GBP", "JPY")
# ISO 4217's codes (its active list, and ANG, HRK, SLL and ZWL, replaced since 2023): a closed list, unlike currency
# words, so a number beside one of them that is not USD or a NON_USD_CODES code asks in every reading (p48-4 round 2:
# `50 KWD` is about US$163). Upper case only, as ISO writes them: `try 3`, `top 5` and `all 4` are words.
ISO_4217_CODES = tuple("""
    AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BOV BRL BSD BTN BWP BYN BZD CAD CDF CHE
    CHF CHW CLF CLP CNY COP COU CRC CUC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ
    GYD HKD HNL HRK HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL
    LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MXV MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN
    PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SLL SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD
    TWD TZS UAH UGX USD USN UYI UYU UYW UZS VED VES VND VUV WST XAF XAG XAU XBA XBB XBC XBD XCD XCG XDR XOF XPD XPF XPT
    XSU XTS XUA XXX YER ZAR ZMW ZWG ZWL""".split())
OFF_TABLE_CODES = tuple(c for c in ISO_4217_CODES if c not in ("USD",) + NON_USD_CODES)
MAGNITUDES = ("k", "m", "bn", "mn", "thousand", "million", "billion", "grand")
MULTIPLIER_WORDS = ("times", "twice", "double", "thrice", "triple", "quadruple", "apiece")   # rules 5 and 7 share it
# Login and account are one unit (p18-7's "per Login (per account)"), so a per-account cap counts across N Logins.
SAME_UNIT = {"login": "login", "account": "login", "seat": "seat", "user": "user"}

WE = r"(?![A-Za-z0-9_])"            # a word end


def _alt(words):
    return "(?:" + "|".join(re.escape(w) for w in words) + ")"


NUM = r"(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)"
TOKEN_RES = (
    re.compile(WS + r"(?:US\$|USD|\$) ?(?P<num>" + NUM + ")", re.I),
    re.compile(WS + r"(?P<num>" + NUM + r") ?USD" + WE, re.I),
)
CAP_RE = re.compile(WS + r"cap(?:ped)?" + WE + r"\s*(?:(?:at|of)" + WE + r"\s*)?(?::\s*)?", re.I)
CODE_SPAN_RE = re.compile(r"`[^`]*`")
CLAUSE_END_RE = re.compile(r"[,;:—–]| and |\.(?!\d)")
TAIL_MALFORMED_RE = re.compile(r"[A-Za-z0-9_]|[.,]\d")
TAIL_MAGNITUDE_RE = re.compile(r"\s*" + _alt(MAGNITUDES) + WE, re.I)
TAIL_RANGE_RE = re.compile(r"\s*(?:[-–—]|(?:to|or)" + WE + r")\s*(?:US\$|USD|\$)?\s?\d[\d,.]*", re.I)

UNIT_RE = _alt(UNIT_NOUNS) + r"s?"
TOTAL_RES = [re.compile(WS + p + WE, re.I) for p in (r"in\s+total", r"total", r"one[- ]off", r"once", r"overall")]
MONTH_RES = [re.compile(p, re.I) for p in (
    WS + r"per\s+(?:calendar\s+)?month" + WE, WS + r"(?:a|each|every)\s+(?:calendar\s+)?month" + WE,
    r"/month" + WE, r"/mo" + WE, WS + r"monthly" + WE)]
PER_UNIT_RE = re.compile(WS + r"per\s+(?P<unit>" + _alt(PER_UNITS) + ")" + WE, re.I)
COUNT_N = r"(?P<n>[1-9]\d*|" + _alt(COUNT_WORDS) + ")"
COUNT_RES = [re.compile(p, re.I) for p in (
    WS + r"(?:across|for)\s+" + COUNT_N + r"\s+(?P<unit>" + _alt(PER_UNITS) + r")s?" + WE,
    r"×\s*" + COUNT_N + WE,
    WS + r"x ?" + COUNT_N + WE)]
# Words that say part of the spend has no ceiling, p48-4: `uncapped`, `unlimited`, `unbounded`, `no hard limit|cap`, a
# negated cap (`no cap(s)|limit(s)|max(imum)|budget(s)|ceiling(s)`, `without a/an cap|limit|budget`, `not
# capped|limited`) and an undecided one (`cap|limit|max(imum)|budget|ceiling`, then an optional `is` or `:`, then TBD,
# TBC, unknown, unset, none or `to be`). Each starts and ends at a word bound, so `no capacity` and `piano cap` hold
# none, and `no more than US$5` is a bound word (the widest reading's BOUND_RE), never a negation.
UNCAPPED = WS + r"(?:" + "|".join((
    r"uncapped", r"unlimited", r"unbounded", r"no\s+hard\s+(?:limit|cap)",
    r"no\s+(?:caps?|limits?|max(?:imum)?|budgets?|ceilings?)", r"without\s+(?:an?\s+)?(?:caps?|limits?|budgets?)",
    r"not\s+(?:capped|limited)",
    r"(?:cap|limit|max(?:imum)?|budget|ceiling)" + WE + r"\s*(?:is\s+|:\s*)?(?:TBD|TBC|unknown|unset|none|to\s+be)",
)) + r")" + WE
# `plus` or a bare `+` widens only with no amount after it: `plus US$30` is an amount, summed by rule 9, and `plus 20%`
# or `plus 30 more` keep their own rule's why. The widest reading keeps its own plus alternative (WIDEST_WIDENING_RE).
PLUS_ALT = r"(?:" + WS + r"plus" + WE + r"|\+)(?!\s*(?:US\$|USD|\$)?\s?\d)"
WIDENING_WORDS = WS + r"(?:" + "|".join((
    r"excluding", r"exclusive\s+of", r"excl", r"ex", r"tax(?:es)?", r"VAT", r"GST", r"fees?", r"overages?", r"soft",
    r"exceed(?:s|ed|ing)?", r"initially", r"to\s+start", r"for\s+now", r"or\s+more", r"at\s+least", r"minimum",
    r"approx(?:imately)?", r"roughly")) + r")" + WE
# Words that say the cap is not the ceiling: a soft or open-ended cap, a cap before tax, fees or overage, an opening
# amount (ADR 0034: anything it cannot price asks). One list for rule 5 (inside the clause) and rule 7 (outside it),
# so the two fail-closed readings never disagree. p48-4 adds UNCAPPED (a negated or undecided cap) and `±` (an amount
# give or take), each of which a reading once signed at its cap: `cap US$10 (no limit on retries)`, `cap US$10 ± 2`.
WIDENING = UNCAPPED + r"|±|" + PLUS_ALT + r"|" + WIDENING_WORDS
# p48-4 round 3: `thrice`, `quadruple` and an `N-fold` (`3-fold`, `tenfold`) join it, which every reading read as x1.
MULTIPLIER = (r"×|" + WS + r"x\d|" + WS + _alt(MULTIPLIER_WORDS) + WE + r"|(?:\d|" + WS + _alt(CURRENCY_NUMBER_WORDS)
              + r")[\s-]?fold" + WE)
# Do 2 (p37-4): outside the cap clause, `per` or `each` is a rate only before a unit, never in prose ("per the task
# note", "per ADR 0038"); on the cap itself any per/each/every still asks (PER_EACH_EVERY_RE).
# RATE_UNITS is UNIT_NOUNS plus the nouns spend is counted in; each may be plural (`s`, `es`, `queries`). SEP joins a
# rate word to its unit: whitespace, or a `-` or `/` with optional spaces around it (`per run`, `per-run`, `per/run`).
RATE_UNITS = UNIT_NOUNS + ("month", "time", "image", "token", "invocation", "iteration", "attempt", "probe", "push",
                           "item", "task", "eval", "case", "commit", "PR", "file", "page", "prompt", "query", "message",
                           "step", "batch", "job", "model", "character", "word", "second", "generation", "render",
                           "video", "clip", "frame")
RATE_UNIT = ("(?:" + "|".join("quer(?:y|ies)" if u == "query" else re.escape(u) + "(?:e?s)?" for u in RATE_UNITS)
             + ")" + WE)
SEP = r"(?:\s+|\s*[-/]\s*)"
# The match is the word alone (lookarounds hold the rest), so a why lists `per`/`each` as the gate writes it. `each` is
# a rate before a unit or a digit, before `of`, before a non-letter, non-digit character or the gate's end (`one call
# each —`, `3 each,`, `each --max-cost-usd 4`), or straight after a digit and one space (`US$5 each for the runs`).
# RATE_RE is rule 7(i)'s alone, read over the whole gate with only the clause blanked, so its `(?<=\d\s)` lookbehind
# sees the digit before it. Inside the clause any `per`/`each`/`every` asks (PER_EACH_EVERY_RE, below): a word on the
# cap itself is a rate on the cap whatever follows it (`cap US$0.10 per GB`, `cap US$5 each for the images`).
RATE_RE = re.compile(
    WS + r"per" + WE + r"(?=" + SEP + r"(?:" + RATE_UNIT + r"|\d))"
    + r"|" + WS + r"each" + WE + r"(?=" + SEP + r"(?:" + RATE_UNIT + r"|\d)|\s+of" + WE + r"|\s*(?:[^\sA-Za-z0-9]|\Z))"
    + r"|(?<=\d\s)each" + WE, re.I)
# Rule 5's per/each/every, in both clause readings: any of the three words on the cap asks (the reading before p37-4,
# kept: only the prose `per` outside the clause needed relaxing, and the Steer gate's clause is empty).
PER_EACH_EVERY_RE = re.compile(WS + _alt(("per", "each", "every")) + WE, re.I)
LEFTOVER_RES = (
    ("a digit", re.compile(r"\d")),
    ("a number word", re.compile(WS + _alt(NUMBER_WORDS) + WE, re.I)),
    ("a multiplier", re.compile(MULTIPLIER, re.I)),
    ("per/each/every", PER_EACH_EVERY_RE),
    ("a / unit", re.compile(r"/\s?[A-Za-z]")),
    ("a unit noun", re.compile(WS + UNIT_RE + WE, re.I)),
    ("a period adverb", re.compile(WS + _alt(PERIOD_ADVERBS) + WE, re.I)),
    ("a currency", re.compile(r"[$€£¥]|" + WS + _alt(("USD",) + NON_USD_CODES) + WE, re.I)),
    # `before` is the clause's alone: p18-7's probe reads "stopping before any Turn" outside its clause.
    ("a widening word", re.compile(WIDENING + "|" + WS + r"before" + WE, re.I)),
)
# The cap-only reading's rule 5 (p37-4): LEFTOVER_RES without a digit, a number word or a bare unit noun, so prose
# beside a readable cap (`(Haiku 4.5)`, `for the 3 probes`) reads as the cap. What still asks is a word that changes
# what the cap is: a multiplier (`x 3`, `3x` too), `%`, any `per`, `each` or `every` (`per day`, `per GB`, `each`,
# `every run`), a recurring unit (`a day`, `an hour`), a `/` unit (`/1k` too), a per-unit noun (Login, account, seat,
# user), a period adverb, a currency (a second amount the clause cannot read) or a widening word (any `plus` or `+`
# too: an amount after it inside the clause is a second amount).
CAP_ONLY_LEFTOVER_RES = (
    # p48-4 round 3: a `*` beside a digit is a multiplication (`cap US$1 * 3` signed at 1).
    ("a multiplier", re.compile(MULTIPLIER + r"|" + WS + r"x ?\d|\d ?x" + WE + r"|\d\s?\*|\*\s?\d", re.I)),
    ("a percentage", re.compile(r"%")),
    ("per/each/every", PER_EACH_EVERY_RE),
    ("a / unit", re.compile(r"/\s?[A-Za-z0-9]")),
    ("a recurring unit", re.compile(WS + r"(?:a|an)\s+" + UNIT_RE + WE, re.I)),
    ("a per-unit noun", re.compile(WS + _alt(PER_UNITS) + r"s?" + WE, re.I)),
    ("a period adverb", re.compile(WS + _alt(PERIOD_ADVERBS) + WE, re.I)),
    ("a currency", re.compile(r"[$€£¥]|" + WS + _alt(("USD",) + NON_USD_CODES) + WE, re.I)),
    ("a widening word", re.compile(WIDENING + r"|" + WS + r"plus" + WE + r"|\+|" + WS + r"before" + WE, re.I)),
)
CURRENCY_MARK = r"(?:US\$|USD" + WE + r"|\$|" + WS + _alt(NON_USD_CODES) + WE + ")"
# A dollar marker after its number (`500$`, `500 US$`, `500 A$`): one not followed by a letter, digit, `_`, `{` or `(`,
# nor by a space and a digit, so `3 $5 runs` keeps its `$5` and `5 $HOME` holds none. Its letters in any case.
DOLLAR_SUFFIX = r"(?:(?i:US|AU|NZ|CA|A|C))?\$(?![A-Za-z0-9_{(]|\s\d)"
# An ISO 4217 code off the table beside a number (`50 KWD`, `50KWD`, `CHF 500`), the match the code alone, in upper
# case only.
OFF_TABLE_CODE_RE = re.compile(r"(?:(?<=\d)|(?<=\d\s))" + _alt(OFF_TABLE_CODES) + WE
                               + r"|" + WS + _alt(OFF_TABLE_CODES) + r"(?=\s?\d)")
# A letters-`$` marker that is none of the known dollars (US$, A$, AU$, NZ$, C$, CA$), in any case: `S$`, `HK$`.
UNKNOWN_DOLLAR = r"(?!(?:US|AU|NZ|CA|A|C)\$)[A-Za-z]+\$"
CURRENCY_RES = (
    re.compile(WS + r"(?:AU|NZ|CA|A|C)\$\s?\d|[€£¥]\s?\d|\d\s?[€£¥]"),
    re.compile(WS + _alt(NON_USD_CODES) + r"\s?\d|\d\s?" + _alt(NON_USD_CODES) + WE, re.I),
    re.compile(r"\d[\d,.]*\s*minor\s+units" + WE, re.I),
    re.compile(WS + r"(?:dollars?|bucks|euros?|pounds?|cents?)" + WE, re.I),
    re.compile(WS + _alt(CURRENCY_NUMBER_WORDS) + r"\s?" + CURRENCY_MARK + "|"
               + r"(?:US\$|" + WS + r"USD|" + WS + _alt(NON_USD_CODES) + r"|\$)\s?" + _alt(CURRENCY_NUMBER_WORDS) + WE, re.I),
    re.compile(r"\d[\d,.]*\s?" + _alt(MAGNITUDES) + r"\s?" + WS + _alt(("USD",) + NON_USD_CODES) + WE, re.I),
    # p48-4 round 2: a dollar marker after its number, which rule 2 never reads (the widest reading does: W3), and an
    # ISO 4217 code off the table beside a number, which no reading prices. Last, so an earlier entry keeps its why.
    re.compile(r"\d[\d,.]*\s?" + DOLLAR_SUFFIX),
    OFF_TABLE_CODE_RE,
    # p48-4 round 3: an unknown letters-`$` marker beside a number (`S$500`, `HK$5`, `500 HK$`), which no reading
    # prices (the widest reading's W2(f) asks on it): rule 2 reads none, so `cap US$10 and S$500` signed at 10.
    re.compile(WS + UNKNOWN_DOLLAR + r"\s?\d|\d[\d,.]*\s?" + UNKNOWN_DOLLAR + r"(?![A-Za-z0-9_{(]|\s\d)", re.I),
)
# 7(ix) (p37-4): a per-unit word outside the clause, last, so relaxing per/each never lets a per-Login reading through:
# `per`/`each`, up to three SEP-joined words, then a singular Login, account, seat or user (`per the dummy Login`, `each
# new Login`, `per-Login`); `every`/`a`/`an` directly before one; a `/` before one. Its why names the unit as written.
PER_UNIT_OUTSIDE_RE = re.compile(
    r"(?:" + WS + r"(?:per|each)(?:" + SEP + r"[A-Za-z]+){0,3}" + SEP + r"|" + WS + r"(?:every|a|an)\s+|/\s?)"
    + r"(?P<unit>" + _alt(PER_UNITS) + r")(?:'s)?" + WE, re.I)
OUTSIDE_RES = (
    ("per/each outside the cap clause", RATE_RE),
    ("plural unit outside the cap clause", re.compile(WS + _alt(("Logins", "accounts", "seats", "users")) + WE, re.I)),
    # (iii) stays a list, never a blanket `every`: p18-7's probe reads "every signed-in Claude Login" and must pass
    # (ADR 0034 decision 1). Accepted residual: `every`/`a`/`an` before a noun NOT on UNIT_NOUNS (`every push`, `every
    # image`) reads x1. That is safe because the cap is the task's total ceiling, never a target (the engine's
    # GATED_INPUTS_CHECK, task.workflow.js), and the annotation records "total exposure", so per-item spend above it
    # is a review failure, never an approved spend. tests/gated-inputs.test.mjs pins it as accepted.
    ("recurring unit outside the cap clause", re.compile(WS + r"(?:every|a|an)\s+" + UNIT_RE + WE, re.I)),
    ("period outside the cap clause", re.compile(WS + r"(?:nights?|" + _alt(PERIOD_ADVERBS) + ")" + WE, re.I)),
    ("per-unit slash outside the cap clause", re.compile(r"/\s?" + UNIT_RE + WE, re.I)),
    ("multiplier outside the cap clause", re.compile(MULTIPLIER + r"|\dx" + WE, re.I)),
    ("percentage outside the cap clause", re.compile(r"%")),
    ("widening word outside the cap clause", re.compile(WIDENING, re.I)),
    (None, PER_UNIT_OUTSIDE_RE),   # 7(ix): `per-<unit> cap with no <unit> count`
)
# The cap-only reading runs only these outside the clause: a plural unit (ii) and a per-unit word (ix).
CAP_ONLY_OUTSIDE = (OUTSIDE_RES[1], OUTSIDE_RES[-1])
BARE_NUMBER_RE = re.compile(r"(?<![A-Za-z0-9_.,\-])\d+")


def _dec(num):
    return Decimal(num.replace(",", ""))


def _tokens(gate):
    """Every USD amount token, sorted, overlaps dropped: [(start, end, num_end, Decimal)]."""
    found = []
    for regex in TOKEN_RES:
        for m in regex.finditer(gate):
            found.append((m.start(), m.end(), m.end("num"), _dec(m.group("num"))))
    out, last = [], -1
    for t in sorted(found):
        if t[0] >= last:
            out.append(t)
            last = t[1]
    return out


def _blank(text, spans, fill=" "):
    """The text with each (a, b) span blanked to `fill`, spaces by default (offsets kept)."""
    chars = list(text)
    for a, b in spans:
        for i in range(max(0, a), min(len(chars), b)):
            chars[i] = fill
    return "".join(chars)


def _none(why):
    return {"usd": None, "why": why}


def _clause(clause, cap_only=False):
    """(multiplier, why): the clause read against the whitelist (rule 5); multiplier None when it asks. The leftover is
    read against LEFTOVER_RES, or CAP_ONLY_LEFTOVER_RES for the cap-only reading."""
    spans = []
    for regex in TOTAL_RES + MONTH_RES:
        spans += [m.span() for m in regex.finditer(_blank(clause, spans))]
    rest = _blank(clause, spans)
    per = list(PER_UNIT_RE.finditer(rest))
    mult = 1
    if per:
        counts = [m for regex in COUNT_RES for m in regex.finditer(rest)]
        if not counts:
            unit = per[0].group("unit")
            return None, f"per-{unit} cap with no {unit} count"
        if len(per) > 1:
            return None, "more than one per-unit token"
        if len(counts) > 1:
            return None, "more than one count phrase"
        noun = counts[0].groupdict().get("unit")
        if noun and SAME_UNIT[noun.lower()] != SAME_UNIT[per[0].group("unit").lower()]:
            return None, "count unit does not match the per-unit token"
        n = counts[0].group("n")
        mult = int(n) if n.isdigit() else COUNT_WORDS.index(n.lower()) + 1
        rest = _blank(rest, [per[0].span(), counts[0].span()])
    left = re.sub(r"\s+", " ", rest).strip()
    for _label, regex in (CAP_ONLY_LEFTOVER_RES if cap_only else LEFTOVER_RES):
        if regex.search(rest):
            return None, f"unrecognised clause: {left}"
    return mult, ""


def exposure(gate):
    """{"usd": Decimal | None, "why": str} for one declared gate: the full reading (module docstring, 2: rules 1-9)."""
    return _reading(gate, False)


def _reading(gate, cap_only):
    """The full reading (rules 1-9), or with `cap_only` the cap-only one: rules 1-4 and 6 unchanged, rule 5 against
    CAP_ONLY_LEFTOVER_RES, rule 7 only (ii) and (ix), rule 8 skipped, rule 9 unchanged (module docstring, 2)."""
    gate = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).strip()
    if gate_kind(gate) != "spend":
        return _none("not a spend gate")
    tokens = _tokens(gate)
    by_start = {t[0]: t for t in tokens}
    caps = []
    for m in CAP_RE.finditer(gate):
        if m.end() in by_start:
            caps.append(by_start[m.end()])
    if not caps:
        return _none("no cap clause")
    if len(caps) > 1:
        return _none(f"{len(caps)} cap clauses")
    cap = caps[0]
    for t in [cap] + [t for t in tokens if t is not cap]:
        tail = gate[t[2]:]
        if TAIL_MALFORMED_RE.match(tail):
            return _none(f"malformed amount: {gate[t[0]:t[2] + 1].strip()}")
        if TAIL_MAGNITUDE_RE.match(tail):
            return _none(f"magnitude word: {gate[t[0]:t[2]]}{TAIL_MAGNITUDE_RE.match(tail).group(0)}")
        if TAIL_RANGE_RE.match(tail):
            return _none(f"range: {gate[t[0]:t[2]]}{TAIL_RANGE_RE.match(tail).group(0)}")
    end = CLAUSE_END_RE.search(gate, cap[1])
    clause_end = end.start() if end else len(gate)
    mult, why = _clause(gate[cap[1]:clause_end], cap_only)
    if mult is None:
        return _none(why)
    for regex in CURRENCY_RES:
        m = regex.search(gate)
        if m:
            return _none(f"non-USD or ambiguous currency: {m.group(0).strip()}")
    outside = _blank(gate, [(cap[1], clause_end)])
    for entry in OUTSIDE_RES:
        if cap_only and entry not in CAP_ONLY_OUTSIDE:
            continue
        label, regex = entry
        found = list(regex.finditer(outside))
        if found:
            if label is None:   # 7(ix): the unit as the gate writes it
                unit = found[0].group("unit")
                return _none(f"per-{unit} cap with no {unit} count")
            return _none(f"{label}: {', '.join(m.group(0).strip() for m in found)}")
    if not cap_only:
        plain = _blank(outside, [m.span() for m in CODE_SPAN_RE.finditer(outside)] + [(t[0], t[1]) for t in tokens])
        bare = BARE_NUMBER_RE.search(plain)
        if bare:
            return _none(f"a number outside the cap clause: {bare.group(0)}")
    usd = cap[3] * mult + sum((t[3] for t in tokens if t is not cap), Decimal(0))
    return {"usd": usd, "why": ""}


# ---- the widest reading (p48-4) ---------------------------------------------------------------------------------

# The ceiling rate of each currency the widest reading reads, in USD per unit: at least 5% above that currency's
# highest daily USD value since 2000, rounded up (module docstring, 2: the widest reading). A changed high is a
# one-constant edit plus its pin in tests/gated-inputs.test.mjs.
CEILING_USD = {
    "USD": Decimal("1"),
    "AUD": Decimal("1.17"),     # high 1.1081 (27 Jul 2011); x1.05 = 1.1635
    "NZD": Decimal("0.93"),     # high 0.8843 (1 Aug 2011); x1.05 = 0.9285
    "CAD": Decimal("1.16"),     # high 1.1042 (USD/CAD 0.9056, 7 Nov 2007); x1.05 = 1.1594
    "EUR": Decimal("1.69"),     # high 1.6038 (15 Jul 2008); x1.05 = 1.6840
    "GBP": Decimal("2.23"),     # high 2.1162 (9 Nov 2007); x1.05 = 2.2220
    "JPY": Decimal("0.0140"),   # high 0.013277 (USD/JPY 75.32, 31 Oct 2011); x1.05 = 0.013941
}
# The currency words name only the table's currencies: `dollars`/`bucks` the four listed dollars (USD, AUD, NZD, CAD),
# read at the widest of them; `euros` EUR; `pounds` and `pence` GBP; `yen` JPY; `cents` a cent of the four dollars or
# the euro. A word meant as a currency off the table reads at its word's ceiling: today only a `dollars` meant as the
# Cayman Islands dollar (pegged at US$1.20) reads below its value (residual r4). A bare `$` is USD (r5).
_DOLLAR_CEILING = max(CEILING_USD[c] for c in ("USD", "AUD", "NZD", "CAD"))
WORD_CEILING_USD = {"dollar": _DOLLAR_CEILING, "buck": _DOLLAR_CEILING, "euro": CEILING_USD["EUR"],
                    "pound": CEILING_USD["GBP"], "yen": CEILING_USD["JPY"],
                    "cent": max(_DOLLAR_CEILING, CEILING_USD["EUR"]) / 100, "pence": CEILING_USD["GBP"] / 100}
MARKER_CURRENCY = {"us$": "USD", "usd": "USD", "$": "USD", "a$": "AUD", "au$": "AUD", "aud": "AUD", "nz$": "NZD",
                   "nzd": "NZD", "c$": "CAD", "ca$": "CAD", "cad": "CAD", "€": "EUR", "eur": "EUR", "£": "GBP",
                   "gbp": "GBP", "jpy": "JPY"}
MAGNITUDE = {"k": 10 ** 3, "thousand": 10 ** 3, "grand": 10 ** 3, "m": 10 ** 6, "mn": 10 ** 6, "million": 10 ** 6,
             "bn": 10 ** 9, "billion": 10 ** 9}
# W3: an amount, a currency at one end or both. A prefix marker then at most one space; a number (with no prefix, not
# after a letter, digit, `_`, `.`, `,`, `-` or `$`); a magnitude; a range read at its top (`-`, `–`, an unspaced `—`,
# `to`, `or`: a spaced `—` is the clause separator, so it is two amounts), its far end with its own marker allowed; a
# suffix after a digit or one space (a code, a currency word, `€`, `£`, or a dollar marker, DOLLAR_SUFFIX: `$`, `US$`,
# `A$`, `AU$`, `NZ$`, `C$`, `CA$`).
WIDEST_PREFIX = (r"(?:" + WS + r"(?:US\$|AU\$|NZ\$|CA\$|A\$|C\$|USD|AUD|NZD|CAD|EUR|GBP|JPY)|" + WS + r"\$|€|£)")
WIDEST_SUFFIX = (r"(?:(?:USD|AUD|NZD|CAD|EUR|GBP|JPY|dollars?|bucks|euros?|pounds?|cents?|yen|pence)" + WE + r"|€|£|"
                 + DOLLAR_SUFFIX + r")")
_MAG = r"(?:k|mn|m|bn|thousand|million|billion|grand)"
WIDEST_MAG = _MAG + WE
# The one range joiner of the widest reading, for an amount and for a count alike (p48-4 round 3): a `-` or `–` with
# optional spaces, an unspaced `—`, or a spaced `to` or `or`. A spaced `—` is the clause separator, never a range.
RANGE_TO = r"(?:\s*[-–]\s*|—|\s+(?:to|or)\s+)"
AMOUNT_RE = re.compile(
    r"(?:(?P<pre>" + WIDEST_PREFIX + r") ?|(?<![A-Za-z0-9_.,\-$]))(?P<num>" + NUM + r")"
    + r"(?:\s?(?P<mag>" + WIDEST_MAG + r"))?"
    + r"(?:" + RANGE_TO + r"(?:(?P<pre2>" + WIDEST_PREFIX + r") ?)?(?P<num2>" + NUM + r")"
    + r"(?:\s?(?P<mag2>" + WIDEST_MAG + r"))?)?"
    + r"(?:\s?(?P<suf>" + WIDEST_SUFFIX + r"))?", re.I)
# W4: a cap word, at a strict word start (so `rate-limit`, `--max-cost-usd` and `hard-cap` never count), then at most
# two connectors (`:`, `at`, `of`, `to`) and spaces; an amount must start exactly where one ends. It mirrors the full
# reading's rule 3 (a `cap` word straight before its amount), widened only to the bound synonyms.
BOUND_RE = re.compile(
    r"(?<![A-Za-z0-9_-])(?:cap|capped|max|maximum|at\s+most|up\s+to|no\s+more\s+than|limit|limited|ceiling|budget)" + WE
    + r"(?:\s*(?::|(?:at|of|to)" + WE + r")){0,2}\s*", re.I)
# W2 (c): WIDENING with its plus alternative read in code (a `plus` or `+` followed by an amount is a split), plus the
# widest reading's own words (an estimate is no ceiling).
WIDEST_WIDENING_RE = re.compile(
    UNCAPPED + r"|±|(?P<plus>" + WS + r"plus" + WE + r"|\+)|" + WIDENING_WORDS + r"|" + WS + r"(?:" + "|".join((
        r"or\s+so", r"give\s+or\s+take", r"estimate[sd]?", r"typically", r"usually", r"expected", r"as\s+needed",
        r"if\s+needed", r"as\s+required")) + r")" + WE, re.I)
_NUMBER_WORD = _alt(CURRENCY_NUMBER_WORDS)
_CURRENCY_WORD = r"(?:dollars?|bucks|euros?|pounds?|cents?|yen|pence)" + WE
AMOUNT_IN_WORDS_RES = (
    CURRENCY_RES[4],
    re.compile(WS + _NUMBER_WORD + r"\s?(?:" + _CURRENCY_WORD + r"|€|£|(?:AU|NZ|CA|A|C)\$)", re.I),
    re.compile(r"(?:€|£|" + WS + r"(?:AU|NZ|CA|A|C)\$)\s?" + _NUMBER_WORD + WE, re.I),
)
LETTERS_DOLLAR_RE = re.compile(WS + r"([A-Za-z]+)\$")
KNOWN_DOLLARS = ("US", "A", "AU", "NZ", "C", "CA")
APPROX_RE = re.compile(r"≈|" + WS + r"est\.|(?:~|" + WS + r"(?:about|around|circa)" + WE + r"|" + WS + r"ca?\.)"
                       + r"(?=\s*(?:" + WIDEST_PREFIX + r"|\d))", re.I)
# W5: the qualifier straight after an amount. A rate's unit is the word after `per`, `/`, `every`, `a` or `an`, an
# adverb's own unit, or none for `each`/`apiece` (it takes the unit its counts share).
ADVERB_UNIT = {"daily": "day", "nightly": "night", "weekly": "week", "fortnightly": "fortnight", "hourly": "hour",
               "quarterly": "quarter", "yearly": "year", "annually": "year"}
Q_BEFORE_RE = re.compile(r"before" + WE, re.I)
Q_RATE_COUNT_RE = re.compile(r"(?:per" + WE + SEP + r"|/\s?)\d", re.I)
Q_RATE_RE = re.compile(r"(?:per" + WE + SEP + r"|/\s?|every\s+|an?\s+)(?P<unit>[A-Za-z]+)" + WE
                       + r"|(?P<adv>" + _alt(PERIOD_ADVERBS) + r")" + WE + r"|(?P<each>each|apiece)" + WE, re.I)
_COUNT_WORD = _alt(COUNT_WORDS + ("eleven", "twelve"))
# A count's N, one grammar for a multiplier and a noun count (p48-4 round 3): digits >= 1, their thousands grouped by
# commas (`1,000`) or not, or one to twelve in words.
_COUNT_N = r"(?:[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*|" + _COUNT_WORD + r")"
_NUM_START = r"(?<![A-Za-z0-9_.,\-])"
WORD_N = {"twice": 2, "double": 2, "thrice": 3, "triple": 3, "quadruple": 4}   # the multiplier words the reading reads
MULT_GROUPS = ("a", "a2", "b", "b2", "c", "c2", "c3", "d", "d2")   # _mult_forms's N groups


def _mult_forms(start):
    """The multiplier forms (`x N`, `× N`, `N x`, `N ×`, `N times`), each N a range read at its top (RANGE_TO: `x3-4`,
    `×3 to 4`, `2-3x`, `3–4 times`), the far end of a marked form allowed its own marker (`x3-x4`, `3x-4x`, `3×–4×`).
    Its N groups are MULT_GROUPS. `start` guards a digit-led form (_NUM_START in the count phrases, nothing straight
    after an amount)."""
    def n(k):
        return r"(?P<" + k + r">" + _COUNT_N + r")"
    return (r"(?:x\s?" + n("a") + r"(?:" + RANGE_TO + r"(?:[x×]\s?)?" + n("a2") + r")?"
            + r"|×\s?" + n("b") + r"(?:" + RANGE_TO + r"(?:[x×]\s?)?" + n("b2") + r")?"
            + r"|" + start + n("c") + r"(?:" + RANGE_TO + n("c2") + r"\s?[x×]|\s?[x×](?:" + RANGE_TO + n("c3")
            + r"\s?[x×])?)"
            + r"|" + start + n("d") + r"(?:" + RANGE_TO + n("d2") + r")?\s+times)")


Q_MULT_RE = re.compile(r"(?:" + _mult_forms("") + r"|(?P<w>" + _alt(WORD_N) + r"))" + WE, re.I)
# Count phrases, read with the amounts and qualifiers blanked: a multiplier (unit "times"), or N (_COUNT_N, not inside
# a token) then whitespace then a letter word; either's N may be a range (RANGE_TO), read at its top.
MULT_PHRASE_RE = re.compile(WS + r"(?:" + _mult_forms(_NUM_START) + r"|(?P<w>" + _alt(WORD_N) + r"))" + WE, re.I)
NOUN_COUNT_RE = re.compile(_NUM_START + r"(?P<lo>" + _COUNT_N + r")(?:" + RANGE_TO + r"(?P<hi>" + _COUNT_N
                           + r"))?\s+(?P<unit>[A-Za-z]+(?:'s)?)" + WE, re.I)
# W5e, the multiplier backstop (p48-4 round 3): once the multiplier phrases are read, a multiplier marker left on the
# line asks: one the cap-only reading's rule 5 asks on (CAP_ONLY_LEFTOVER_RES's first: `×`, `x` before a digit, a
# digit then `x`, a MULTIPLIER_WORDS word, `N-fold`, a `*` beside a digit), an `x` before a number word or a bracketed
# number (`x thirteen`, `x(3-4)`), or an `x` or `×` after a number word, a number with a magnitude or a bracketed one
# (`twenty x`, `2kx`, `(3-4)x`). So does a number touching a read multiplier, after it or before it: a digit run or a
# CURRENCY_NUMBER_WORDS word across a range joiner (RANGE_TO), a `,` or `.`, or whitespace (`3x-4`, `3x or 4`, `x 1.5`,
# `x 1,0000`, `3 × 4`, `x three hundred`, `4 x3`).
_NUMBER_OR_WORD = r"(?:\d|" + _alt(CURRENCY_NUMBER_WORDS) + WE + r")"
LOOSE_MULT_RE = re.compile(
    CAP_ONLY_LEFTOVER_RES[0][1].pattern + r"|" + WS + r"x\s?(?:[(\[]\s?)?" + _NUMBER_OR_WORD
    + r"|(?:\d|" + WS + _alt(CURRENCY_NUMBER_WORDS) + WE + r")\s?(?:" + _MAG + r"\s?)?(?:[)\]]\s?)?[x×]" + WE, re.I)
LOOSE_TOKEN_RE = re.compile(r"[A-Za-z0-9_.,\-()\[\]]")
_TOUCH = r"(?:" + RANGE_TO + r"|[,.]|\s+)"
TOUCH_AFTER_RE = re.compile(_TOUCH + r"(?:\d[\d,.]*|" + _alt(CURRENCY_NUMBER_WORDS) + WE + r")", re.I)
TOUCH_BEFORE_RE = re.compile(r"(?:\d|" + WS + _alt(CURRENCY_NUMBER_WORDS) + WE + r")" + _TOUCH + r"\Z", re.I)
# W5d: a rate left on the line once the amounts and their qualifiers are blanked.
BEYOND_RES = (
    re.compile(WS + r"(?:per|each|every)" + WE + r"(?:" + SEP + r"[A-Za-z0-9]+)?", re.I),
    re.compile(WS + r"apiece" + WE, re.I),
    re.compile(WS + _alt(PERIOD_ADVERBS) + WE, re.I),
    re.compile(WS + r"nights?" + WE, re.I),
    *MONTH_RES,
    re.compile(WS + r"(?:a|an)" + SEP + UNIT_RE + WE, re.I),   # SEP, so a hyphenated `US$5-a-day` asks too
    re.compile(r"/\s?[A-Za-z0-9]+"),
)
# W5c (i): a count in words the rate cannot read.
QUANTITY_WORDS = tuple(w for w in CURRENCY_NUMBER_WORDS if w not in COUNT_WORDS + ("eleven", "twelve")) + (
    "dozens", "hundreds", "thousands", "millions", "both", "all", "several", "multiple", "many", "few", "numerous",
    "various")
QUANTITY_RE = re.compile(WS + _alt(QUANTITY_WORDS) + WE, re.I)
TOKEN_CHAR_RE = re.compile(r"[A-Za-z0-9_.\-]")


def _collapse(text):
    return re.sub(r"\s+", " ", text).strip()


def _earliest(regexes, text):
    """The earliest match of any regex in the text, its text collapsed, or None (a tie goes to the earlier regex)."""
    found = [m for m in (r.search(text) for r in regexes) if m]
    return _collapse(min(found, key=lambda m: m.start()).group(0)) if found else None


def _currency_ceiling(mark):
    """The ceiling rate of one currency marker, code or word (CEILING_USD, WORD_CEILING_USD)."""
    m = mark.strip().lower()
    if m in MARKER_CURRENCY:
        return CEILING_USD[MARKER_CURRENCY[m]]
    return WORD_CEILING_USD.get(m) or WORD_CEILING_USD[m[:-1]]   # a plural word: `dollars`, `bucks`, `cents`


def _amount_at(gate, pos):
    """The W3 amount match starting at `pos`, after optional spaces, when it holds a currency; else None."""
    m = AMOUNT_RE.match(gate, pos + len(gate[pos:]) - len(gate[pos:].lstrip()))
    return m if m and (m.group("pre") or m.group("pre2") or m.group("suf")) else None


def _widest_widening(gate):
    """W2 (c): the earliest widening word, a `plus` or `+` followed by an amount skipped (a split, summed)."""
    for m in WIDEST_WIDENING_RE.finditer(gate):
        if m.group("plus") is not None and _amount_at(gate, m.end()):
            continue
        return _collapse(m.group(0))
    return None


def _unknown_currency(gate):
    """W2 (f): the earliest `¥` or other currency symbol but `$ € £`, a letters-`$` marker but the known dollars, or an
    ISO 4217 code off the table beside a number (OFF_TABLE_CODE_RE)."""
    found = [(m.start(), m.group(0)) for m in LETTERS_DOLLAR_RE.finditer(gate)
             if m.group(1).upper() not in KNOWN_DOLLARS]
    found += [(i, ch) for i, ch in enumerate(gate) if ch not in "$€£" and unicodedata.category(ch) == "Sc"]
    found += [(m.start(), m.group(0)) for m in OFF_TABLE_CODE_RE.finditer(gate)]
    return min(found)[1] if found else None


WIDEST_SAFETY = (
    ("a per-unit word", lambda g: _earliest((OUTSIDE_RES[1][1], PER_UNIT_OUTSIDE_RE), g)),
    ("a percentage", lambda g: "%" if "%" in g else None),
    ("a widening word", _widest_widening),
    ("an amount in words", lambda g: _earliest(AMOUNT_IN_WORDS_RES, g)),
    ("minor units", lambda g: _earliest((CURRENCY_RES[2],), g)),
    ("an unknown or ambiguous currency", _unknown_currency),
    ("an approximate amount", lambda g: _earliest((APPROX_RE,), g)),
)


def _widest_amounts(gate):
    """W3: [(start, end, Decimal USD at its widest)] in text order, without overlap, or a malformed amount's why."""
    out, pos = [], 0
    while True:
        m = AMOUNT_RE.search(gate, pos)
        if not m:
            return out
        marks = [g for g in (m.group("pre"), m.group("pre2"), m.group("suf")) if g]
        if not marks:   # a number with no currency is no amount
            pos = m.start() + 1
            continue
        if TAIL_MALFORMED_RE.match(gate, m.end()):
            return f"malformed amount: {gate[m.start():m.end() + 1].strip()}"
        top = _dec(m.group("num")) * MAGNITUDE.get((m.group("mag") or "").lower(), 1)
        if m.group("num2"):
            top = max(top, _dec(m.group("num2")) * MAGNITUDE.get((m.group("mag2") or "").lower(), 1))
        out.append((m.start(), m.end(), top * max(_currency_ceiling(g) for g in marks)))
        pos = m.end()


def _unit_forms(word):
    """A unit's forms, its case, `'s` and plural endings dropped: two units are one when their forms meet."""
    w = re.sub(r"'s$", "", word.lower())
    forms = {w}
    if w.endswith("ies"):
        forms.add(w[:-3] + "y")
    if w.endswith("es"):
        forms.add(w[:-2])
    if w.endswith("s"):
        forms.add(w[:-1])
    return forms


def _same_unit(a, b):
    return bool(_unit_forms(a) & _unit_forms(b))


def _count_n(text):
    """A count's N: digits (commas allowed), or a number word one to twelve."""
    if text[0].isdigit():
        return int(text.replace(",", ""))
    return (COUNT_WORDS + ("eleven", "twelve")).index(text.lower()) + 1


def _mult_n(m):
    """A multiplier's N: its word's, or its count's, a range read at its top."""
    word = m.group("w")
    if word:
        return WORD_N[word.lower()]
    return max(_count_n(m.group(k)) for k in MULT_GROUPS if m.group(k))


def _loose_multiplier(gate, held, phrases, after_only):
    """W5e: the earliest multiplier the reading cannot place, its text as the gate writes it, or None. `held` is the
    gate with its amounts, their qualifiers and its multiplier phrases blanked to NUL, so no match runs into one;
    `phrases` the read multipliers' spans, `after_only` those whose start is an amount's (a qualifier)."""
    found = []
    for m in LOOSE_MULT_RE.finditer(held):   # the marker's whole token: `1.5x`, `x(3-4)`
        i, j = m.start(), m.end()
        while i > 0 and LOOSE_TOKEN_RE.match(held[i - 1]):
            i -= 1
        while j < len(held) and LOOSE_TOKEN_RE.match(held[j]):
            j += 1
        tok = gate[i:j].rstrip(".,-")
        while tok and tok[-1] in ")]" and sum(map(tok.count, ")]")) > sum(map(tok.count, "([")):
            tok = tok[:-1]
        while tok and tok[0] in "([" and sum(map(tok.count, "([")) > sum(map(tok.count, ")]")):
            i, tok = i + 1, tok[1:]
        found.append((i, tok))
    for a, b in phrases + after_only:
        m = TOUCH_AFTER_RE.match(held, b)
        if m:
            found.append((a, gate[a:m.end()]))
        m = None if (a, b) in after_only else TOUCH_BEFORE_RE.search(held, 0, a)
        if m:
            found.append((m.start(), gate[m.start():b]))
    return _collapse(min(found)[1]) if found else None


def _qualifier(gate, start, end):
    """W5: the qualifier straight after one amount: (kind, n_or_unit, qualifier end), or a refusal's why. kind is
    "total" (n 1), "month" (n 1), "mult" (n), or "rate" (its unit, None for each/apiece)."""
    k = end + len(gate[end:]) - len(gate[end:].lstrip())
    if Q_BEFORE_RE.match(gate, k):
        return "a widening word: before"
    for regex in MONTH_RES:
        m = regex.match(gate, k)
        if m:
            return ("month", 1, m.end())
    m = Q_RATE_COUNT_RE.match(gate, k)
    if m:
        return f"a rate per a count: {_collapse(m.group(0))}"
    m = Q_RATE_RE.match(gate, k)
    if m:
        if m.group("adv"):
            return ("rate", ADVERB_UNIT[m.group("adv").lower()], m.end())
        return ("rate", m.group("unit"), m.end())   # None for each/apiece
    m = Q_MULT_RE.match(gate, k)
    if m:
        return ("mult", _mult_n(m), m.end())
    return ("total", 1, end)


def widest_exposure(gate):
    """{"usd": Decimal | None, "why": str}: the widest reading of one gate (module docstring, 2: W1-W7), every amount
    its line names at its widest, so long as one comes straight after a cap word. It fails closed: the first failure
    gives `why`."""
    gate = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).strip()
    if gate_kind(gate) != "spend":   # W1
        return _none("not a spend gate")
    for label, find in WIDEST_SAFETY:   # W2
        hit = find(gate)
        if hit:
            return _none(f"{label}: {hit}")
    amounts = _widest_amounts(gate)   # W3
    if isinstance(amounts, str):
        return _none(amounts)
    if not amounts:   # W4
        return _none("it names no amount")
    ends = {m.end() for m in (BOUND_RE.match(gate, i) for i in range(len(gate))) if m}
    if not any(a[0] in ends for a in amounts):
        return _none("it states no cap")
    read, spans, mult_spans = [], [], []   # W5: [(kind, value, n_or_unit, its text)]
    for a_start, a_end, value in amounts:
        q = _qualifier(gate, a_start, a_end)
        if isinstance(q, str):
            return _none(q)
        kind, n_or_unit, q_end = q
        read.append((kind, value, n_or_unit, _collapse(gate[a_start:q_end])))
        spans.append((a_start, q_end))
        if kind == "mult":
            mult_spans.append((a_end + len(gate[a_end:]) - len(gate[a_end:].lstrip()), q_end))
    rest = _blank(gate, spans)
    beyond = _earliest(BEYOND_RES, rest)   # W5d
    if beyond:
        return _none(f"a rate beyond the amounts: {beyond}")
    found = list(MULT_PHRASE_RE.finditer(rest))
    phrases = [(_collapse(m.group(0)), _mult_n(m), "times", True) for m in found]   # [(its text, N, unit, a mult)]
    rest = _blank(rest, [m.span() for m in found])
    loose = _loose_multiplier(gate, _blank(gate, spans + [m.span() for m in found], "\0"),
                              [m.span() for m in found], mult_spans)   # W5e
    if loose:
        return _none(f"a multiplier the reading cannot place: {loose}")
    rates = [r for r in read if r[0] == "rate"]
    if not rates:   # W6: noun counts waived (r1); the unattached multipliers multiply every amount
        product = 1
        for _text, n, _unit, _mult in phrases:
            product *= n
        total = sum((value * (n if kind == "mult" else 1) for kind, value, n, _t in read), Decimal(0)) * product
        return {"usd": _ceil_cents(total), "why": ""}
    quantity = _earliest((QUANTITY_RE,), rest)   # W5c (i)
    if quantity:
        return _none(f"a count in words: {quantity}")
    nouns = list(NOUN_COUNT_RE.finditer(rest))
    phrases += [(_collapse(m.group(0)), max(_count_n(m.group("lo")), _count_n(m.group("hi") or m.group("lo"))),
                 m.group("unit"), False) for m in nouns]
    rest = _blank(rest, [m.span() for m in nouns])
    units = [r[2] for r in rates if r[2]]
    leftover = [p for p in phrases if not any(_same_unit(p[2], u) for u in units)]   # W5c (ii)
    each_unit = None
    if leftover:
        odd = next((p for p in leftover if not _same_unit(p[2], leftover[0][2])), None)
        if any(r[2] is None for r in rates) and odd is None:
            each_unit = leftover[0][2]
        else:
            return _none(f"a count in another unit: {(odd or leftover[0])[0]}")
    for m in re.finditer(r"\d+", rest):   # W5c (iii)
        i, j = m.start(), m.end()
        while i > 0 and TOKEN_CHAR_RE.match(rest[i - 1]):
            i -= 1
        while j < len(rest) and TOKEN_CHAR_RE.match(rest[j]):
            j += 1
        if not rest[i].isalpha():
            return _none(f"a number the rate cannot place: {rest[i:j].rstrip('.-')}")
    total = Decimal(0)
    for kind, value, n_or_unit, text in read:   # W5c (iv)
        if kind != "rate":
            total += value * (n_or_unit if kind == "mult" else 1)
            continue
        unit = n_or_unit or each_unit
        counts = [p for p in phrases if unit and _same_unit(p[2], unit)]
        if not counts:
            return _none(f"a rate with no stated most: {text}")
        if len(counts) > 1 and any(p[3] for p in counts):   # multipliers may compound: their sum is no most
            return _none(f"more than one multiplier on a rate: {', '.join(p[0] for p in counts)}")
        total += value * sum(p[1] for p in counts)   # each count phrase its own share: their sum is the most
    return {"usd": _ceil_cents(total), "why": ""}


def _ceil_cents(value):
    """W7: rounded up to the cent; an integral result keeps no fractional digits."""
    cents = value.quantize(Decimal("0.01"), rounding=ROUND_CEILING)
    return cents.to_integral_value() if cents == cents.to_integral_value() else cents


def standing_exposure(gate):
    """{"usd": Decimal | None, "why": str, "capOnly": str, "widest": str}: the standing reading (module docstring, 2).
    The full reading when it prices (capOnly and widest ""); else the cap-only reading when that prices, capOnly then
    the full reading's why; else the widest reading when that prices (p48-4), widest then the cap-only reading's why;
    else None with the cap-only reading's why (for a rule 1-4 or 6 failure, and most rule 5 failures, the full
    reading's why too)."""
    full = exposure(gate)
    if full["usd"] is not None:
        return {"usd": full["usd"], "why": "", "capOnly": "", "widest": ""}
    cap = _reading(gate, True)
    if cap["usd"] is not None:
        return {"usd": cap["usd"], "why": "", "capOnly": full["why"], "widest": ""}
    wide = widest_exposure(gate)
    if wide["usd"] is not None:
        return {"usd": wide["usd"], "why": "", "capOnly": "", "widest": cap["why"]}
    return {"usd": None, "why": cap["why"], "capOnly": "", "widest": ""}


def covered(gate, limit):
    """{"covered": bool, "usd": Decimal | None, "why": str, "capOnly": str, "widest": str}: standing_exposure(gate)
    against the standing approval's limit (an int >= 0; 0 is off). Covered iff limit > 0 and usd <= limit, inclusive.
    capOnly is the full reading's why when the gate was priced from its cap alone, widest the cap-only reading's why
    when it was priced at its widest (p48-4), else each is ""."""
    out = standing_exposure(gate)
    ok = out["usd"] is not None and limit > 0 and out["usd"] <= Decimal(limit)
    return {"covered": ok, "usd": out["usd"], "why": out["why"], "capOnly": out["capOnly"], "widest": out["widest"]}


def format_usd(value):
    """An amount as the annotation writes it: whole when integral, else to 2 dp."""
    d = Decimal(value)
    if d == d.to_integral_value():
        return str(int(d))
    return str(d.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def annotation(date, usd, limit, source):
    """The standing approval's `## Approved gates` suffix (module docstring, 3). Raises ValueError on a `)` in any
    part: the engine's normalizeGate strips only an annotation with none."""
    text = (f"(approved {date} under the standing approval: total exposure US${format_usd(usd)}, "
            f"limit US${format_usd(limit)} from {source})")
    if text.count(")") != 1:
        raise ValueError(f"an annotation part holds a ')': {date!r}, {source!r}")
    return text


# ---- the test-credential reading (ADR 0063) ---------------------------------------------------------------------

def gate_kind(gate):
    """The gate's kind: a list marker stripped, the text before the first `:`, lower-cased ("" with no colon)."""
    gate = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).strip()
    return gate.split(":", 1)[0].strip().lower() if ":" in gate else ""


DENY_LIVE_PROD_RE = re.compile(r"(?:(?<![A-Za-z0-9_])|_)(?:live|prod)[A-Za-z]*", re.I)
DENY_NOUNS = ("password", "passphrase", "private key", "ssh", "oauth", "api key", "access key", "access", "token",
              "secret", "1password", "keychain", "cookie")
DENY_RES = (DENY_LIVE_PROD_RE,) + tuple(
    re.compile(WS + r"\s+".join(re.escape(p) for p in phrase.split(" ")) + r"[A-Za-z]*", re.I)
    for phrase in tuple(w for w, _r, _p in IRREVERSIBLE_WORDS) + DENY_NOUNS)
MODE_RE = re.compile(WS + r"(?:test-mode|testmode|test|staging|sandbox)(?![A-Za-z0-9])", re.I)
ENV_TOKEN_RE = re.compile(r"(?<![A-Za-z0-9_])[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+(?![A-Za-z0-9_])")
PREFIX_TOKEN_RE = re.compile(r"(?<![A-Za-z0-9_])[a-z][a-z0-9]*(?:_[a-z0-9]+)*_(?![A-Za-z0-9_])")
REF_TOKEN_RE = re.compile(r"(?<![A-Za-z0-9_])[a-z]{20}(?![A-Za-z0-9_])")
NO_CLASS_WHY = ("no test-credential class for this repo (set test_credentials in its [repo.\"owner/name\"] table in "
                "~/.config/thread/rollouts.toml)")
MAX_ENV_BYTES = 1 << 20
ENV_LINE_RE = re.compile(r"(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\Z")


def _cred_none(why):
    return {"names": None, "why": why}


def credential_reading(gate, cls):
    """{"names": [...] | None, "why"}: the test-credential reading of one gate (module docstring, 4)."""
    gate = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).strip()
    if gate_kind(gate) != "credential":
        return _cred_none("not a credential gate")
    text = gate.split(":", 1)[1]
    found = []
    for regex in DENY_RES:
        found += [(m.start(), -len(m.group(0)), m.group(0)) for m in regex.finditer(text)]
    if found:
        word = re.sub(r"\s+", " ", min(found)[2]).lstrip("_")
        return _cred_none(f"deny word: {word}")
    if not MODE_RE.search(text):
        return _cred_none("no test-mode, staging or sandbox word")
    if not cls:
        return _cred_none(NO_CLASS_WHY)
    declared = {k["name"]: k for k in cls["keys"]}
    names = []
    for m in ENV_TOKEN_RE.finditer(text):
        if m.group(0) not in declared:
            return _cred_none(f"{m.group(0)} is not a declared test credential")
        if m.group(0) not in names:
            names.append(m.group(0))
    if not names:
        return _cred_none("it names no declared test credential")
    prefixes = {declared[n]["prefix"] for n in names if "prefix" in declared[n]}
    for m in PREFIX_TOKEN_RE.finditer(text):
        if m.group(0) not in prefixes:
            return _cred_none(f"{m.group(0)} is not the declared prefix of a key it names")
    refs = {declared[n]["supabase_project"] for n in names if "supabase_project" in declared[n]}
    for m in REF_TOKEN_RE.finditer(text):
        if m.group(0) not in refs:
            return _cred_none(f"{m.group(0)} is not the declared Supabase project of a key it names")
    return {"names": names, "why": ""}


def _parse_env(text):
    """{name: value} from a dotenv text (module docstring, 4: read_env)."""
    out = {}
    for line in text.replace("\r", "").split("\n"):
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        m = ENV_LINE_RE.match(s)
        if not m:
            continue
        raw = m.group(2)
        if raw[:1] in ("'", '"'):
            end = raw.find(raw[0], 1)
            out[m.group(1)] = None if end < 0 else raw[1:end]
        else:
            out[m.group(1)] = re.split(r"\s#", raw, maxsplit=1)[0].strip()
    return {k: v for k, v in out.items() if v}


def read_env(path):
    """({name: value}, None) or (None, why): the declared env file, read safely (module docstring, 4)."""
    real = os.path.expanduser(path)
    if not os.path.isfile(real):
        return None, f"{path} is not a regular file"
    flags = os.O_RDONLY
    for flag in ("O_NONBLOCK", "O_NOCTTY", "O_CLOEXEC"):
        flags |= getattr(os, flag, 0)
    fd, chunks, size = None, [], 0
    try:
        fd = os.open(real, flags)
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            return None, f"{path} is not a regular file"
        while size <= MAX_ENV_BYTES:
            chunk = os.read(fd, MAX_ENV_BYTES + 1 - size)
            if not chunk:
                break
            chunks.append(chunk)
            size += len(chunk)
    except OSError:
        return None, f"cannot read {path}"
    finally:
        if fd is not None:
            os.close(fd)
    if size > MAX_ENV_BYTES:
        return None, f"{path} is over 1 MiB"
    try:
        text = b"".join(chunks).decode("utf-8")
    except UnicodeDecodeError:
        return None, f"{path} is not UTF-8"
    return _parse_env(text), None


def _jwt_payload(value):
    """A three-part JWT's payload as a dict, or None (no JWT, bad base64url, or a payload that is no JSON object)."""
    parts = value.split(".")
    if len(parts) != 3 or not all(re.fullmatch(r"[A-Za-z0-9_-]+", p) for p in parts):
        return None
    try:
        payload = json.loads(base64.urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4)).decode("utf-8"))
    except (binascii.Error, ValueError):
        return None
    return payload if isinstance(payload, dict) else None


def env_proof(cls, names):
    """{"ok", "why"}: each named key present in the class's file with its declared form (module docstring, 4)."""
    env, why = read_env(cls["file"])
    if why:
        return {"ok": False, "why": why}
    path = cls["file"]
    declared = {k["name"]: k for k in cls["keys"]}
    missing = [n for n in names if n not in env]
    if missing:
        return {"ok": False, "why": "; ".join(f"{n} is not set in {path}" for n in missing)}
    for n in names:
        key = declared.get(n)
        if key is None:
            return {"ok": False, "why": f"{n} is not a declared test credential"}
        if "prefix" in key:
            if not env[n].startswith(key["prefix"]):
                return {"ok": False, "why": f"{n} in {path} does not start with {key['prefix']}"}
            continue
        payload = _jwt_payload(env[n])
        if payload is None:
            return {"ok": False, "why": f"{n} in {path} is not a legacy JWT service key, so its project cannot be proved"}
        if payload.get("ref") != key["supabase_project"]:
            return {"ok": False, "why": f"{n} in {path} is not a key for Supabase project {key['supabase_project']}"}
    return {"ok": True, "why": ""}


def _no(why):
    return {"ok": False, "why": why}


SHELL_OPS = ("&>>", "<<-", "&&", "||", ";;", "<<", ">>", "<&", ">&", "<>", ">|", "&>", "&", "|", ";", "(", ")", "<", ">")
SHELL_NAME_CHARS = frozenset("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_")


def _shell_tokens(cmd):
    """The env_bootstrap's tokens as the shell reads them (module docstring, 4: bootstrap_refreshes): [(kind, text,
    value)], kind "op" for an unquoted operator (SHELL_OPS, longest first; a newline reads as `;`) and "word" for a
    word. A word's text is its quotes removed; its value is what the shell passes for it: also a `~` that starts it
    unquoted, before `/`, a blank, an operator or the end, and a `$HOME` or `${HOME}` outside single quotes, each
    expanded to HOME. A `#` that starts a word comments to the line's end. Raises ValueError on an unclosed quote or a
    trailing backslash."""
    home, toks, n, i = os.path.expanduser("~"), [], len(cmd), 0
    text, value, started = [], [], False

    def home_len(j):   # the length of a `$HOME` or `${HOME}` at j, else 0
        if cmd.startswith("${HOME}", j):
            return 7
        return 5 if cmd.startswith("$HOME", j) and (j + 5 >= n or cmd[j + 5] not in SHELL_NAME_CHARS) else 0

    def put(t, v=None):
        text.append(t)
        value.append(t if v is None else v)

    while i < n:
        c = cmd[i]
        if c == "\\":
            if i + 1 >= n:
                raise ValueError("a trailing backslash")
            if cmd[i + 1] != "\n":   # a backslash-newline joins the lines
                put(cmd[i + 1])
                started = True
            i += 2
        elif c == "'":
            j = cmd.find("'", i + 1)
            if j < 0:
                raise ValueError("no closing quotation")
            put(cmd[i + 1:j])
            started, i = True, j + 1
        elif c == '"':
            started, i = True, i + 1
            while True:
                if i >= n:
                    raise ValueError("no closing quotation")
                c = cmd[i]
                if c == '"':
                    i += 1
                    break
                if c == "\\" and i + 1 < n and cmd[i + 1] in '$`"\\\n':
                    if cmd[i + 1] != "\n":
                        put(cmd[i + 1])
                    i += 2
                elif c == "$" and home_len(i):
                    put(cmd[i:i + home_len(i)], home)
                    i += home_len(i)
                else:
                    put(c)
                    i += 1
        elif c == "$" and home_len(i):
            put(cmd[i:i + home_len(i)], home)
            started, i = True, i + home_len(i)
        elif c == "~" and not started and (i + 1 >= n or cmd[i + 1] == "/" or cmd[i + 1].isspace()
                                           or cmd[i + 1] in "&|;()<>"):
            put("~", home)
            started, i = True, i + 1
        elif c == "#" and not started:
            j = cmd.find("\n", i)
            i = n if j < 0 else j
        elif c.isspace() or c in "&|;()<>":
            if started:
                toks.append(("word", "".join(text), "".join(value)))
                text, value, started = [], [], False
            if c == "\n":
                toks.append(("op", ";", ";"))
                i += 1
            elif c.isspace():
                i += 1
            else:
                op = next(o for o in SHELL_OPS if cmd.startswith(o, i))
                toks.append(("op", op, op))
                i += len(op)
        else:
            put(c)
            started, i = True, i + 1
    if started:
        toks.append(("word", "".join(text), "".join(value)))
    return toks


def bootstrap_refreshes(cmd, file):
    """{"ok", "why"}: the rollout's env_bootstrap copies `file` with a plain, unconditional cp (module docstring, 4)."""
    if not cmd:
        return _no(f"the rollout's env_bootstrap does not provide {file}")
    try:
        tokens = _shell_tokens(cmd)
    except ValueError:
        return _no("the rollout's env_bootstrap is not one shell command")
    path = os.path.expanduser(file)
    home = os.path.expanduser("~").rstrip("/")
    spellings = {path}
    if home and path.startswith(home + "/"):
        rest = path[len(home) + 1:]
        spellings |= {"~/" + rest, "$HOME/" + rest, "${HOME}/" + rest}
    # Simple commands: (words, the separator operators before it), each redirection, its target and a bare fd digit
    # before it dropped (none of them is an operand). A word is its value: what the shell passes.
    commands, words, seps, target, quoted = [], [], [], False, False
    for kind, text, value in tokens:
        if kind == "op" and all(c in "&|;()" for c in value):
            if words:
                commands.append((words, seps))
                words, seps = [], []
            seps.append(value)
            target = False
            continue
        if target:
            target = False
            continue
        if kind == "op":   # a redirection: its target is the next word
            if words and words[-1].isdigit():
                words.pop()
            target = True
            continue
        quoted = quoted or (value != path and text in spellings)
        words.append(value)
    if words:
        commands.append((words, seps))
    pre = f"the rollout's env_bootstrap may not refresh {file} into the task tree: "
    named = [n for n, (w, _s) in enumerate(commands) if path in w]
    if not named:
        if quoted:
            return _no(pre + "it names the file with a quoted ~ or a single-quoted $HOME, which the shell never expands")
        return _no(f"the rollout's env_bootstrap does not provide {file}")
    for n in named:
        w, seps = commands[n]
        if w[0] != "cp":
            return _no(pre + "it names the file outside a plain cp")
        operands, opts_done = [], False
        for word in w[1:]:
            if not opts_done and word == "--":
                opts_done = True
            elif not opts_done and word.startswith("-") and word != "-":
                if (word in ("--no-clobber", "--interactive", "--update") or word.startswith("--update=")
                        or (not word.startswith("--") and set(word[1:]) & set("nui"))):
                    return _no(pre + "its cp skips an existing copy (-n, -u or -i)")
            else:
                operands.append(word)
        if operands and operands[-1] == path:
            return _no(pre + "its cp writes the file instead of reading it")
        # Joined by && or || (through any parenthesis) to a test, directly or along the chain before it.
        k = n
        while k > 0 and any(sep in ("&&", "||") for sep in commands[k][1]):
            k -= 1
            if commands[k][0][0] in ("[", "[[", "test"):
                return _no(pre + "its copy runs only after a test")
    return {"ok": True, "why": ""}


def credential_covered(gate, cls, bootstrap):
    """{"covered", "names", "why"}: credential_reading, then bootstrap_refreshes, then env_proof (module docstring,
    4); covered only when all three pass."""
    reading = credential_reading(gate, cls)
    if reading["names"] is None:
        return {"covered": False, "names": None, "why": reading["why"]}
    for check in (lambda: bootstrap_refreshes(bootstrap, cls["file"]), lambda: env_proof(cls, reading["names"])):
        r = check()
        if not r["ok"]:
            return {"covered": False, "names": reading["names"], "why": r["why"]}
    return {"covered": True, "names": reading["names"], "why": ""}


def credential_annotation(date, names, file, source):
    """The standing approval's `## Approved gates` suffix for a declared test credential (module docstring, 4). Raises
    ValueError on a `)` in any part: the engine's normalizeGate strips only an annotation with none."""
    text = (f"(approved {date} under the standing approval: test credential {', '.join(names)} present in {file}, "
            f"class from {source})")
    if text.count(")") != 1:
        raise ValueError(f"an annotation part holds a ')': {date!r}, {file!r}, {source!r}")
    return text


# ---- the test-Login reading (p37-4, ADR 0034's 2026-11-05 amendment) ---------------------------------------------

NO_LOGINS_WHY = "no test Logins declared (set [defaults] test_logins in ~/.config/thread/rollouts.toml)"
LOGIN_WORD_RE = re.compile(WS + r"Logins?(?:'s)?" + WE, re.I)
LOGIN_NAME = r"[A-Za-z0-9][A-Za-z0-9_-]{0,39}"
# A `<name> (Claude )?Login('s)?` phrase; the leftmost name wins, so `the Claude Login` names `the`.
LOGIN_PHRASE_RE = re.compile(r"(?<![A-Za-z0-9_-])(?P<name>" + LOGIN_NAME + r")\s+(?:Claude\s+)?(?P<login>Login(?:'s)?)"
                             + WE, re.I)
# A `live` directly before a probe, run or test (`a live probe on the dummy Login`) is no deny word here.
LIVE_USE_RE = re.compile(r"(?:\s+|-)(?:probe|run|test)s?" + WE, re.I)
OTHER_CREDENTIAL_RES = (re.compile(WS + r"(?:accounts?|keys?|credentials?|API)" + WE, re.I),
                        re.compile(WS + r"PATs?" + WE), re.compile(r"\.env" + WE))
# Step 5: nothing joined beside the Login. An `@` (an address or handle: another account to sign in as) or a
# conjunction that joins a second thing to the Login asks, whatever the second thing is (`the dummy Login and Lachy's
# Gmail`), so a gate signed here grants the Login alone. A second thing in plain prose with neither (`the dummy Login,
# to push to the npm registry`) still passes: an accepted residual (module docstring, 5).
ADDRESS_RE = re.compile(r"[^\s,;()\[\]<>'\"`]*@[^\s,;()\[\]<>'\"`]*")
CONJUNCTION_RE = re.compile(WS + r"(?:and|or|plus|as\s+well\s+as|along\s+with|together\s+with)" + WE + r"|[&+;]",
                            re.I)


def has_login_phrase(gate):
    """True when the text after the gate's first `:` holds a `Login` or `Logins` word (any case) and no upper-snake env
    token (module docstring, 5): the gate takes the test-Login reading, never the class one."""
    gate = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).strip()
    if ":" not in gate:
        return False
    text = gate.split(":", 1)[1]
    return bool(LOGIN_WORD_RE.search(text)) and not ENV_TOKEN_RE.search(text)


def login_reading(gate, logins):
    """{"names": [...] | None, "why"}: the test-Login reading of one gate (module docstring, 5). Fail closed, the first
    failure wins, reading only the text after the first `:`; steps 1-6 need no `logins` (None or a list of declared
    names). names are the declared spellings of the Logins it names, in text order, each once."""
    gate = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).strip()
    if gate_kind(gate) != "credential":
        return _cred_none("not a credential gate")
    text = gate.split(":", 1)[1]
    found = []
    for i, regex in enumerate(DENY_RES):
        for m in regex.finditer(text):
            if i == 0 and m.group(0).lstrip("_").lower() == "live" and LIVE_USE_RE.match(text, m.end()):
                continue   # `live probe`, `live-run`, `live tests`
            found.append((m.start(), -len(m.group(0)), m.group(0)))
    if found:
        word = re.sub(r"\s+", " ", min(found)[2]).lstrip("_")
        return _cred_none(f"deny word: {word}")
    env = ENV_TOKEN_RE.search(text)
    if env:
        return _cred_none(f"an env key beside a Login: {env.group(0)}")
    other = [m for regex in OTHER_CREDENTIAL_RES for m in regex.finditer(text)]
    if other:
        return _cred_none(f"another credential beside the Login: {min(other, key=lambda m: m.start()).group(0)}")
    joined = [(m.start(), "an address beside the Login: " + m.group(0).rstrip(".")) for m in ADDRESS_RE.finditer(text)]
    joined += [(m.start(), "something joined to the Login: " + re.sub(r"\s+", " ", m.group(0)))
               for m in CONJUNCTION_RE.finditer(text)]
    if joined:
        return _cred_none(min(joined)[1])
    words = list(LOGIN_WORD_RE.finditer(text))
    plural = next((m for m in words if re.match(r"Logins" + WE, m.group(0), re.I)), None)
    if plural:
        return _cred_none(f"more than one Login: {plural.group(0)}")
    phrases = list(LOGIN_PHRASE_RE.finditer(text))
    ends = {m.end("login") for m in phrases}
    if any(m.end() not in ends for m in words):
        return _cred_none("a Login it cannot name")
    if not phrases:
        return _cred_none("it names no Login")
    named = []
    for m in phrases:
        if m.group("name").lower() not in [n.lower() for n in named]:
            named.append(m.group("name"))
    if not logins:
        return _cred_none(NO_LOGINS_WHY)
    declared = {n.lower(): n for n in logins}
    names = []
    for n in named:
        if n.lower() not in declared:
            return _cred_none(f"{n} is not a declared test Login")
        names.append(declared[n.lower()])
    return {"names": names, "why": ""}


def login_annotation(date, names, source):
    """The standing approval's `## Approved gates` suffix for a declared test Login (module docstring, 5): `(approved
    <date> under the standing approval: test Login <n1, n2>, from <source>)`. Raises ValueError on a `)` in any part,
    as annotation() does."""
    text = f"(approved {date} under the standing approval: test Login {', '.join(names)}, from {source})"
    if text.count(")") != 1:
        raise ValueError(f"an annotation part holds a ')': {date!r}, {names!r}, {source!r}")
    return text


# ---- the unsigned hold (p56-3, ADR 0034's 2026-11-25 amendment) ---------------------------------------------------

HOLD_KINDS = ("credential", "irreversible")    # the kinds no standing approval signs ahead; spend is never one
GATE_TOKEN = "unsigned gate"                   # marks a `## Left out at schedule` gate line of either form
GATE_FRAME = "; /thread:schedule --tasks {slug} asks you to approve it, and chains it once approved"
STANDING_MARK = "under the standing approval"  # annotation() and its kin: an agent's signing, never his sign-off
_ENTRY_RE = re.compile(r"^\s*(?:[-*+]|\d+[.)])\s+")
_ENTRY_DATE_RE = re.compile(r"(\d{4}-\d{2}-\d{2})\s+")
_APPROVED_DATE_RE = re.compile(r"\(approved (\d{4}-\d{2}-\d{2})(?![0-9])[^)]*\)\s*$", re.I)
_GATE_LINE_RE = re.compile(r"(?P<slug>[^\s:]+): " + re.escape(GATE_TOKEN) + r": (?P<gates>.*?)"
                           + re.escape(GATE_FRAME).replace(re.escape("{slug}"), r"(?P=slug)") + r"(?:; (?P<clause>.*))?\Z",
                           re.S)
# A pipe standing alone in a gate's own words is written with one backslash more (`|` as `\|`), so a ` | ` in the line
# is always the separator.
_PIPE_RE = re.compile(r"(?<!\S)(\\*\|)(?!\S)")
_PIPE_WRITTEN_RE = re.compile(r"(?<!\S)\\(\\*\|)(?!\S)")
_DEPENDANT_RE = re.compile(r"\bleft out: approve \[\[(?P<row>[^\]]+)\]\]'s " + re.escape(GATE_TOKEN) + r" \(")


def hold_kind(gate):
    """The gate's kind as the hold reads it (module docstring, 6): spend, credential or irreversible; any other kind,
    or none, reads irreversible (fail closed)."""
    kind = gate_kind(gate)
    return kind if kind in ("spend",) + HOLD_KINDS else "irreversible"


def names_kind(gate):
    """Whether the gate names a gate kind (module docstring, 6; p59-2): its gate_kind is `spend`, `credential` or
    `irreversible`. The unit is a pending line as production hands it over, its list marker already stripped
    (reconcile-rollout.py's `re.sub(r"^[-*]\\s+", "", …)`): on that unit it agrees with task.workflow.js's GATE_KIND,
    the engine's reading (tests/gated-inputs.test.mjs holds them in lockstep). The one difference: text that still
    starts with a marker after that strip (`- spend: x`) names a kind here, since gate_kind strips a marker itself, and
    none in the engine; this side then keeps the ASK, so neither signs or drops anything."""
    return gate_kind(gate) in ("spend",) + HOLD_KINDS


def gate_line(slug, gates):
    """The direct `## Left out at schedule` line of a row its unsigned gates hold (module docstring, 6)."""
    gates = [_PIPE_RE.sub(r"\\\1", g) for g in gates]
    return f"{slug}: {GATE_TOKEN}: {' | '.join(gates)}" + GATE_FRAME.format(slug=slug)


def gate_remedy(row):
    """A dependant's remedy for a row its unsigned gates hold: no kind word, so it puts no sweep hit in its note."""
    return f"approve [[{row}]]'s {GATE_TOKEN} (/thread:schedule --tasks {row} asks)"


def _entry_parts(entry):
    """(date | None, the line): an entry with its list marker and a leading `YYYY-MM-DD` stripped."""
    s = _ENTRY_RE.sub("", str(entry or "").strip(), count=1)
    m = _ENTRY_DATE_RE.match(s)
    return (m.group(1), s[m.end():]) if m else (None, s)


def read_gate_line(entry):
    """{date, gates, clause} for a direct gate line (module docstring, 6), else None."""
    date, line = _entry_parts(entry)
    m = _GATE_LINE_RE.match(line)
    if m is None:
        return None
    gates = [_PIPE_WRITTEN_RE.sub(r"\1", g.strip()) for g in m.group("gates").split(" | ") if g.strip()]
    return {"date": date, "gates": gates, "clause": m.group("clause")}


def dependant_row(entry):
    """The row a dependant's gate remedy names (module docstring, 6), else None; a direct line is no dependant's."""
    _date, line = _entry_parts(entry)
    if _GATE_LINE_RE.match(line):
        return None
    m = _DEPENDANT_RE.search(line)
    return m.group("row") if m else None


def approved_date(line):
    """The `YYYY-MM-DD` after `(approved ` in the line's closing annotation, else None."""
    m = _APPROVED_DATE_RE.search(str(line or "").rstrip())
    return m.group(1) if m else None


def _standing(line):
    m = APPROVED_SUFFIX_RE.search(str(line or ""))
    return bool(m) and STANDING_MARK in m.group(0).lower()


def _entries(text):
    """A section's list entries, each with its continuation lines joined by one space (reconcile-rollout.py's
    _log_entries)."""
    out = []
    for line in str(text or "").split("\n"):
        if _ENTRY_RE.match(line) or not out:
            out.append(line.strip())
        elif line.strip():
            out[-1] = f"{out[-1]} {line.strip()}".strip()
    return [e for e in out if e]


def unsigned_hold(pending_text, approved_text, left_out_text, norm):
    """[{kind, gate, from, pending}]: the gates that still hold a task's row (module docstring, 6), read from its
    `## Gated inputs (awaiting sign-off)`, `## Approved gates` and `## Left out at schedule` texts; `norm` normalises a
    gate as the claim compares it."""
    approved = [line.strip() for line in str(approved_text or "").split("\n") if line.strip()]
    exact = {norm(line) for line in approved}
    dated = [(hold_kind(line), approved_date(line)) for line in approved if not _standing(line)]
    pending = []
    for line in str(pending_text or "").split("\n"):
        gate = re.sub(r"^[-*]\s+", "", line.strip())
        if gate and hold_kind(gate) != "spend" and norm(gate) not in exact:
            pending.append(gate)
    still = {norm(g) for g in pending}
    rows, seen = [], set()

    def add(gate, src):
        key = norm(gate)
        if key not in seen:
            seen.add(key)
            rows.append({"kind": hold_kind(gate), "gate": gate, "from": src, "pending": key in still})

    for entry in _entries(left_out_text):
        read = read_gate_line(entry)
        for gate in (read or {}).get("gates", []):
            kind = hold_kind(gate)
            if kind == "spend" or norm(gate) in exact:
                continue
            if read["date"] and any(k == kind and d is not None and d >= read["date"] for k, d in dated):
                continue
            add(gate, "left-out")
    for gate in pending:
        add(gate, "set-aside")
    return rows


# ---- the metered-key reading (p56-6, ADR 0063's 2026-11-26 amendment) -----------------------------------------------

# A metered key's deny list (module docstring, 7): DENY_LIVE_PROD_RE, IRREVERSIBLE_WORDS and the nouns that name another
# kind of credential. "API key", "token", "secret" and "access" are no deny words here (a metered key is an API key),
# and DENY_NOUNS and DENY_RES, the class and Login readings' lists, are untouched.
METERED_DENY_NOUNS = ("password", "passphrase", "private key", "ssh", "oauth", "1password", "keychain", "cookie")
METERED_DENY_RES = (DENY_LIVE_PROD_RE,) + tuple(
    re.compile(WS + r"\s+".join(re.escape(p) for p in phrase.split(" ")) + r"[A-Za-z]*", re.I)
    for phrase in tuple(w for w, _r, _p in IRREVERSIBLE_WORDS) + METERED_DENY_NOUNS)
NO_METERED_WHY = ('no metered keys for this repo (set metered_keys in its [repo."owner/name"] table in '
                  '~/.config/thread/rollouts.toml)')
# The service guard reads SERVICES as the sweep spells them, whole words with any inner whitespace, in any case.
SERVICE_RES = tuple((s, re.compile(WS + r"\s+".join(re.escape(p) for p in s.split(" ")) + WE, re.I)) for s in SERVICES)
SPEND_GATE_CUT = 80   # the characters of a spend gate the metered annotation names


def _service_key(service):
    """A service in its comparison form: lower-cased, its spaces, tabs and hyphens removed (`Eleven Labs` and
    `ElevenLabs` are one service)."""
    return re.sub(r"[ \t-]", "", str(service)).lower()


def _service_re(service):
    """The declared service as a whole word, ignoring case and inner spaces or hyphens: `Eleven Labs`, `eleven-labs`
    and `ELEVENLABS` match a declared `ElevenLabs`; `Cartesian` and `CARTESIA_API_KEY` never match `Cartesia`."""
    chars = re.sub(r"[ \t-]", "", str(service))
    return re.compile(WS + r"[ \t-]*".join(re.escape(c) for c in chars) + WE, re.I)


def _after_colon(gate):
    gate = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).strip()
    return gate.split(":", 1)[1] if ":" in gate else ""


def metered_reading(gate, cls):
    """{"names": [...] | None, "why"}: the metered-key reading of one credential gate (module docstring, 7). Fail
    closed, the first failure wins, reading only the text after the first `:`; steps 1-3 need no class."""
    gate = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).strip()
    if gate_kind(gate) != "credential":
        return _cred_none("not a credential gate")
    text = gate.split(":", 1)[1]
    found = []
    for regex in METERED_DENY_RES:
        found += [(m.start(), -len(m.group(0)), m.group(0)) for m in regex.finditer(text)]
    if found:
        word = re.sub(r"\s+", " ", min(found)[2]).lstrip("_")
        return _cred_none(f"deny word: {word}")
    tokens = [m.group(0) for m in ENV_TOKEN_RE.finditer(text)]
    if not tokens:
        return _cred_none("it names no env key")
    if not cls:
        return _cred_none(NO_METERED_WHY)
    declared = {k["name"]: k["service"] for k in cls["keys"]}
    names = []
    for t in tokens:
        if t not in declared:
            return _cred_none(f"{t} is not a declared metered key")
        if t not in names:
            names.append(t)
    own = [_service_re(declared[n]) for n in names]   # metered_spend's match, so the two readings agree
    named = sorted((m.start(), m.group(0)) for _s, regex in SERVICE_RES for m in regex.finditer(text))
    for _at, spelled in named:
        if not any(regex.search(spelled) for regex in own):
            spelled = re.sub(r"\s+", " ", spelled)
            return _cred_none(f"{spelled} is not the declared service of a key it names")
    return {"names": names, "why": ""}


def metered_names(gate, cls):
    """The gate's env tokens that are declared metered keys, in text order, each once ([] with no class): the
    standing approval's routing predicate (module docstring, 7)."""
    if not cls:
        return []
    declared = {k["name"] for k in cls["keys"]}
    names = []
    for m in ENV_TOKEN_RE.finditer(_after_colon(gate)):
        if m.group(0) in declared and m.group(0) not in names:
            names.append(m.group(0))
    return names


def _keys_proof(cls, names):
    """{"ok", "why"}: each named key is set in the declared file (metered_proof's and read_key_proof's one copy, module
    docstring, 7 and 13). No value ever in a why."""
    env, why = read_env(cls["file"])
    if why:
        return {"ok": False, "why": why}
    missing = [n for n in names if n not in env]
    if missing:
        return {"ok": False, "why": "; ".join(f"{n} is not set in {cls['file']}" for n in missing)}
    return {"ok": True, "why": ""}


def metered_proof(cls, names):
    """{"ok", "why"}: each named key is set in the class's file (module docstring, 7). No value ever in a why."""
    return _keys_proof(cls, names)


def approved_spend_gates(approved_text):
    """{"standing": [...], "other": [...]}: each `## Approved gates` line whose kind is `spend`, its list marker and
    closing annotation stripped, by whether that annotation is a standing approval's (module docstring, 7)."""
    out = {"standing": [], "other": []}
    for line in str(approved_text or "").split("\n"):
        gate = APPROVED_SUFFIX_RE.sub("", re.sub(r"^\s*[-*]\s+", "", line.strip())).strip()
        if gate and gate_kind(gate) == "spend":
            out["standing" if _standing(line) else "other"].append(gate)
    return out


def _join(words):
    return ", ".join(words)


def metered_spend(cls, names, signed, others=()):
    """{"gates", "why"}: the spend gates the standing approval signed that carry the named metered keys (module
    docstring, 7). Each named key's declared service, once each in names order, rides the first gate in `signed` whose
    text after `:` names it; `gates` holds each carrying gate once, in first-carry order. A service no signed gate
    names is `unsigned` when a gate in `others` names it, else `unnamed`; why is "" when every service is carried."""
    declared = {k["name"]: k["service"] for k in cls["keys"]}
    services, seen = [], set()
    for n in names:
        s = declared[n]
        if _service_key(s) not in seen:
            seen.add(_service_key(s))
            services.append(s)
    gates, unnamed, unsigned = [], [], []
    for s in services:
        regex = _service_re(s)
        carry = next((g for g in signed if regex.search(_after_colon(g))), None)
        if carry is not None:
            if carry not in gates:
                gates.append(carry)
        elif any(regex.search(_after_colon(g)) for g in others):
            unsigned.append(s)
        else:
            unnamed.append(s)
    whys = []
    if unnamed:
        whys.append(f"no spend gate on this task names {_join(unnamed)} (a metered key signs only with its spend gate: "
                    f"name {_join(unnamed)} in the task's spend gate)")
    if unsigned:
        whys.append(f"the spend gate naming {_join(unsigned)} is not signed under the standing approval (a metered key "
                    "signs only with a spend gate it signed)")
    return {"gates": gates, "why": "; ".join(whys)}


def metered_spend_part(spend_gates):
    """The spend gates a metered key rode on, as its annotation and approval line name them (module docstring, 7):
    each its text after `spend:`, stripped, `(` and `)` swapped for `[` and `]`, cut to SPEND_GATE_CUT characters
    (right-stripped) plus ` …` when longer, joined by ` | `."""
    parts = []
    for g in spend_gates:
        text = _after_colon(g).strip().replace("(", "[").replace(")", "]")
        parts.append(text[:SPEND_GATE_CUT].rstrip() + " …" if len(text) > SPEND_GATE_CUT else text)
    return " | ".join(parts)


def metered_annotation(date, names, file, source, spend_gates):
    """The standing approval's `## Approved gates` suffix for a declared metered key (module docstring, 7): `(approved
    <date> under the standing approval: metered key K1, K2 present in <file>, class from <source>, with its spend gate:
    <g1>[ | <g2>])`. Raises ValueError on a `)` in any part, as annotation() does."""
    text = (f"(approved {date} under the standing approval: metered key {', '.join(names)} present in {file}, "
            f"class from {source}, with its spend gate: {metered_spend_part(spend_gates)})")
    if text.count(")") != 1:
        raise ValueError(f"an annotation part holds a ')': {date!r}, {names!r}, {file!r}, {source!r}")
    return text


# ---- the read-only fence and the read-key reading (p72-1, p72-3) -----------------------------------------------------

# p72-1 (ADR 0090 § p72-1): the read-only fence of a credential gate (route `read-only`), his 18 Dec ruling's class (a
# read-only read with a key already on this Mac is never asked), moved here whole by p72-3 so the read-key reading
# (module docstring, 13) reads the same words. It fails closed on a second act: a gate that names one more act than its
# read is never signed on that ruling. The deny words are whole words, their present-tense forms only (base, -s/-es,
# -ing, a doubled final consonant's -ing): a past participle (`created`, `sent`) describes the data read and is no
# write. A joined clause (READ_ONLY_JOIN_RE) is a second act unless it opens with a read verb.
READ_ONLY_DENY = ("write", "create", "delete", "update", "send", "insert", "upsert", "modify", "publish", "deploy",
                  "rotate", "grant", "post", "remove", "edit", "change", "reset", "archive", "add", "set", "upload",
                  "enable", "disable", "drop", "revoke", "push", "trigger", "toggle", "patch", "save", "store", "invite",
                  "merge", "import", "migrate", "purge", "truncate", "overwrite", "replace", "rename", "move", "restore",
                  "submit", "approve", "commit", "apply", "assign")
READ_ONLY_VERBS = ("read", "query", "list", "count", "fetch")   # the acts a joined clause may open with


def _deny_forms(verb):
    forms = {verb, verb + "s", verb + "es", verb + "ing"}
    if verb.endswith("e"):
        forms.add(verb[:-1] + "ing")
    if verb.endswith("y"):
        forms.add(verb[:-1] + "ies")
    if len(verb) > 2 and verb[-1] not in "aeiouwxy" and verb[-2] in "aeiou" and verb[-3] not in "aeiou":
        forms.add(verb + verb[-1] + "ing")   # set -> setting, drop -> dropping
    return forms


READ_ONLY_DENY_RE = re.compile(r"\b(?:" + "|".join(sorted({f for v in READ_ONLY_DENY for f in _deny_forms(v)},
                                                          key=len, reverse=True)) + r"|new\s+key)\b", re.I)
READ_ONLY_RE = re.compile(r"\bread[- ]only\b", re.I)
READ_ONLY_MAC_RE = re.compile(r"\balready on (?:this|the) Mac\b", re.I)
# a joined clause: `then`, `;`, `&`, or `and`, `plus` or `also`, and the word after it (none when the text ends there)
READ_ONLY_JOIN_RE = re.compile(r"(\bthen\b|;|&|\b(?:and|plus|also)\b)\s*([A-Za-z]*)", re.I)
# p72-3: the read-key reading's deny list, METERED_DENY_RES less DENY_LIVE_PROD_RE (module docstring, 13, step 3):
# reading production analytics is the point of a read key, so `live` and `prod` pass; IRREVERSIBLE_WORDS and
# METERED_DENY_NOUNS (another kind of credential) stay.
READ_KEY_DENY_RES = METERED_DENY_RES[1:]
NO_READ_KEYS_WHY = ('no read keys declared (set read_keys in [defaults] or a [repo."owner/name"] table of '
                    '~/.config/thread/rollouts.toml, on his ruling)')
READ_KEY_MARK = "under the standing approval: read key "   # a read key's `## Approved gates` line carries it


def read_only_why(gate, mac=True):
    """None when a `credential:` gate reads as a read-only read (p72-1's fence, module docstring, 13), else why not. On
    the text after its first colon, case-insensitive: it opens with `read`; it holds `read-only` or `read only`; with
    `mac`, it holds `already on this Mac` (or `the Mac`); no second act (READ_ONLY_JOIN_RE: no `then` or `;`, and every
    `and`, `plus`, `also` or `&` is followed by a read verb, READ_ONLY_VERBS, so an `and` the fence cannot tell from a
    second act is read as one); no deny word (READ_ONLY_DENY_RE: whole words, present-tense forms, and `new key`); no
    SPEND or MARKER hit; at most one env token (ENV_TOKEN_RE). It reads the gate's words only: it cannot show the key
    is there. `mac=False` (the read-key reading's) skips only the Mac step: a declared key is proved in its file."""
    if gate_kind(gate) != "credential":
        return "not a credential gate"
    text = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).split(":", 1)[1].strip() if ":" in str(gate or "") else ""
    if not re.match(r"read\b", text, re.I):
        return "it does not open with read"
    if not READ_ONLY_RE.search(text):
        return "it does not say read-only"
    if mac and not READ_ONLY_MAC_RE.search(text):
        return "it does not say the key is already on this Mac"
    for m in READ_ONLY_JOIN_RE.finditer(text):
        if m.group(1).lower() in ("then", ";") or m.group(2).lower() not in READ_ONLY_VERBS:
            return f"it names a second act ({m.group(0).strip()})"
    m = READ_ONLY_DENY_RE.search(text)
    if m:
        return f"it names a write ({m.group(0)})"
    if hits(text, SPEND):   # SPEND holds MARKER, the currency amount marker
        return "it names a spend"
    if len(ENV_TOKEN_RE.findall(text)) > 1:
        return "it names more than one key"
    return None


def read_key_reading(gate, cls):
    """{"names": [...] | None, "why"}: the read-key reading of one credential gate (module docstring, 13). Fail closed,
    the first failure wins; steps 1-4 need no `cls`."""
    gate = re.sub(r"^\s*[-*]\s+", "", str(gate or "")).strip()
    if gate_kind(gate) != "credential":
        return _cred_none("not a credential gate")
    why = read_only_why(gate, mac=False)
    if why is not None:
        return _cred_none(why)
    text = gate.split(":", 1)[1]
    found = []
    for regex in READ_KEY_DENY_RES:
        found += [(m.start(), -len(m.group(0)), m.group(0)) for m in regex.finditer(text)]
    if found:
        word = re.sub(r"\s+", " ", min(found)[2]).lstrip("_")
        return _cred_none(f"deny word: {word}")
    tokens = [m.group(0) for m in ENV_TOKEN_RE.finditer(text)]
    if len(tokens) != 1:   # two are read_only_why's refusal, so none is left here
        return _cred_none("it names no env key")
    if not cls:
        return _cred_none(NO_READ_KEYS_WHY)
    name = tokens[0]
    declared = {k["name"]: k["service"] for k in cls["keys"]}
    if name not in declared:
        return _cred_none(f"{name} is not a declared read key")
    own = _service_re(declared[name])   # part 7's match, so the two readings read a service alike
    named = sorted((m.start(), m.group(0)) for _s, regex in SERVICE_RES for m in regex.finditer(text))
    for _at, spelled in named:
        if not own.search(spelled):
            spelled = re.sub(r"\s+", " ", spelled)
            return _cred_none(f"{spelled} is not the declared service of {name}")
    if not own.search(text):
        return _cred_none(f"it does not name {declared[name]}, the declared service of {name}")
    return {"names": [name], "why": ""}


def read_key_names(gate, cls):
    """The read-key reading's names when it passes, else None: the standing approval's routing predicate (module
    docstring, 13)."""
    return read_key_reading(gate, cls)["names"]


def read_key_proof(gate, cls):
    """{"ok", "why"}: the read key the gate names is set in the declared file (module docstring, 13: _keys_proof,
    metered_proof's read and whys); the reading's why when it names none. No value ever in a why."""
    reading = read_key_reading(gate, cls)
    if reading["names"] is None:
        return {"ok": False, "why": reading["why"]}
    return _keys_proof(cls, reading["names"])


def read_key_annotation(date, names, file, source):
    """The standing approval's `## Approved gates` suffix for a declared read key (module docstring, 13): `(approved
    <date> under the standing approval: read key <NAME> present in <file>, read-only, from <source>)`. Raises
    ValueError on a `)` in any part, as annotation() does."""
    text = (f"(approved {date} {READ_KEY_MARK}{', '.join(names)} present in {file}, read-only, from {source})")
    if text.count(")") != 1:
        raise ValueError(f"an annotation part holds a ')': {date!r}, {names!r}, {file!r}, {source!r}")
    return text


# ---- the month line ahead (p60-3) --------------------------------------------------------------------------------

MONTH_LINE_LABEL = "Month line"
MONTH_LINE_YES = "Go past the line for these tasks"   # unfinished-rollout.py spend-ahead's MONTH_OPTIONS[0]
_RECORD_PREFIX = r"^\s*[-*+]\s+(?:\[\[(?P<member>[^\]]+)\]\]:\s+)?"
RECORD_BULLET_RE = re.compile(_RECORD_PREFIX + r"(?:Planner|Month line):")
NAMED_CEILING_RE = re.compile(_RECORD_PREFIX + r"Spend: Lachy approved up to (?P<n>(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?) USD "
                              r"total exposure for this task(?![A-Za-z0-9_])")
MONTH_LINE_RE = re.compile(_RECORD_PREFIX + r"Month line:.*?\bup to (?P<stamp>\d+) USD a gate and a month "
                           r"\(spend_approval_usd\)")
_ASKED_AHEAD_RE = re.compile(r"^## Decisions \(asked ahead (\d{4}-\d{2}-\d{2})\)\s*$")
_LIST_MARKER_RE = re.compile(r"^\s*[-*+]\s+")


def _unfenced(lines):
    """The lines outside fenced blocks (fence lines dropped), in order."""
    out, fenced = [], False
    for line in lines:
        if FENCE_RE.match(line):
            fenced = not fenced
        elif not fenced:
            out.append(line)
    return out


def _without_approved(lines):
    """The lines less every `## Approved gates` section (its heading to the next line starting `## `)."""
    out, on = [], False
    for line in lines:
        if line.strip() == "## Approved gates":
            on = True
            continue
        if line.startswith("## "):
            on = False
        if not on:
            out.append(line)
    return out


def spend_ahead(text):
    """What one task could sign this month, read ahead of its run (module docstring, 8): {"usd": Decimal, "unpriced":
    int, "malformed": int, "how": "named" | "gates" | "amounts" | "none", "exact": bool, "gates": int}. SA1-SA5."""
    lines = _without_approved(_unfenced(body_of(text).split("\n")))
    ceilings = {}
    for line in lines:   # SA2: his named ceiling, the last line per prefix
        m = NAMED_CEILING_RE.match(line)
        if m:
            ceilings[(m.group("member") or "").strip().casefold()] = _dec(m.group("n"))
    if ceilings:
        return {"usd": _ceil_cents(sum(ceilings.values(), Decimal(0))), "unpriced": 0, "malformed": 0, "how": "named",
                "exact": False, "gates": 0}
    lines = [l for l in lines if not RECORD_BULLET_RE.match(l)]
    usd, unpriced, exact, gates = Decimal(0), 0, True, 0
    for line in lines:   # SA3: the spend gate lines
        gate = APPROVED_SUFFIX_RE.sub("", _LIST_MARKER_RE.sub("", BLOCKQUOTE_RE.sub("", line))).strip()
        if gate_kind(gate) != "spend":
            continue
        gates += 1
        priced = standing_exposure(gate)["usd"]
        if priced is not None:
            usd += priced
            continue
        exact = False
        amounts = _widest_amounts(gate)
        if isinstance(amounts, str) or not amounts:
            unpriced += 1
        else:
            usd += sum((a[2] for a in amounts), Decimal(0))
    if gates:
        return {"usd": _ceil_cents(usd), "unpriced": unpriced, "malformed": 0, "how": "gates",
                "exact": exact and unpriced == 0, "gates": gates}
    values, malformed = set(), 0   # SA4: the prose, line by line, code masked; each distinct value once
    for line in _mask_code("\n".join(lines)).split("\n"):
        amounts = _widest_amounts(line)
        if isinstance(amounts, str):
            malformed += 1
            continue
        values.update(a[2] for a in amounts)
    if not values:
        return {"usd": Decimal(0), "unpriced": 1, "malformed": malformed, "how": "none", "exact": False, "gates": 0}
    return {"usd": _ceil_cents(sum(values, Decimal(0))), "unpriced": 0, "malformed": malformed, "how": "amounts",
            "exact": False, "gates": 0}


def month_line_bullet(by, month_label, signed, limit, source, add, usd, how_words, stamp):
    """The `- Month line:` record bullet the month-line answer writes on one counted task (module docstring, 8). It
    quotes MONTH_LINE_YES as his answer: schedule § 1.5 takes only that label as a yes, and a typed answer writes no
    bullet."""
    f = format_usd
    return (f'- {MONTH_LINE_LABEL}: Lachy answered "{MONTH_LINE_YES}" at /thread:{by} ({month_label}: US${f(signed)} '
            f"signed of the US${f(limit)} line, {source}; this run set to add US${f(add)}). This task was counted at "
            f"US${f(usd)} ({how_words}). Its spend gates sign on its own month line up to {int(stamp)} USD a gate and a "
            "month (spend_approval_usd): that is the sign-off ceiling, never this task's budget, so the plan's Cap "
            "stays what the work needs.")


def month_line_record(text):
    """{"usd": int, "asked": "<YYYY-MM-DD>" | None} from the last `- Month line:` bullet outside fences whose stamp
    clause reads (an optional `[[<member>]]: ` prefix), `asked` the date of the `## Decisions (asked ahead <date>)`
    heading above it (None under any other heading); None with no such bullet (module docstring, 8)."""
    found, heading = None, None
    for line in _unfenced(body_of(text).split("\n")):
        if line.startswith("## "):
            m = _ASKED_AHEAD_RE.match(line.rstrip())
            heading = m.group(1) if m else None
            continue
        m = MONTH_LINE_RE.match(line)
        if m:
            found = {"usd": int(m.group("stamp")), "asked": heading}
    return found


# ---- what a rollback cannot undo (p71-3) -------------------------------------------------------------------------

def _whole(entries):
    """Each entry as one regex (module docstring, 10): a whole word or phrase in any case, its words joined by any run
    of whitespace, and an entry ending `*` running on in letters before its word end."""
    out = []
    for entry in entries:
        words = entry.rstrip("*").split(" ")
        out.append(re.compile(WS + r"\s+".join(re.escape(w) for w in words) + (r"[A-Za-z]*" if entry.endswith("*") else "")
                              + WE_, re.I))
    return tuple(out)


# The sweep's `delete the` pattern (IRREVERSIBLE_THINGS), narrowed to stored data: a repo or a repository is never one.
_DELETE_STORED_RE = re.compile(WS + r"delet(?:e|es|ed|ing)\s+(?:(?:a|an|the|its|that)\s+)?(?:[A-Za-z0-9-]+\s+){0,2}"
                               r"(?:user|account|bucket|database)s?" + WE_, re.I)
# The classes of an act a rollback cannot undo (module docstring, 10), in the order cannot_undo reads them.
CANNOT_UNDO = (
    ("payment", _whole(("payment*", "billing", "billed", "invoice*", "refund*", "subscription*", "paywall", "charge",
                        "charges", "charged", "charging", "credit card*", "card details", "checkout session*",
                        "checkout page*", "checkout flow*", "Stripe", "PayPal", "Paddle", "money path*", "money-ok"))),
    ("sign-in", _whole(("sign-in*", "sign in", "signin", "sign-up*", "sign up", "signup", "auth", "authentication",
                        "OAuth", "SSO", "password*", "passkey*", "2FA", "MFA", "magic link*"))),
    ("stored user data", _whole(("user data", "users' data", "customer data", "personal data", "user record*",
                                 "user account*", "user table*", "users table*", "production data", "database*",
                                 "data migration*", "schema migration*", "drop table*", "truncate*", "backfill*",
                                 "purge*", "Supabase")) + (_DELETE_STORED_RE,)),
    ("says it cannot be undone", _whole(("cannot be undone", "can't be undone", "no rollback", "delete production",
                                         "wipe*"))),
)


def cannot_undo(gate):
    """The class of act a rollback cannot undo that the gate names (module docstring, 10), else None: its text after
    the first `:` (the whole text with none), its list marker and any `(approved …)` suffix stripped, inline code read,
    each class in CANNOT_UNDO order. The kind label is never read."""
    text = APPROVED_SUFFIX_RE.sub("", _GATE_LINE_MARK_RE.sub("", str(gate or ""), count=1))
    text = text.split(":", 1)[1] if ":" in text else text
    return next((cls for cls, regexes in CANNOT_UNDO if any(r.search(text) for r in regexes)), None)


def entry_date(entry):
    """A log entry's leading `YYYY-MM-DD` (its list marker stripped), else None: _entry_parts' date."""
    return _entry_parts(entry)[0]


# ---- the hands-on step (p67-2, ADR 0034's 2026-12-16 amendment) ------------------------------------------------

STEP_TOKEN = "hands-on step"   # marks a `## Left out at schedule` step line of either form
STEP_FRAME = "; say when it is done, and it is scheduled again with what waits on it"
DONE_SECTION = "## Hands-on steps done"
LEFT_OUT_SECTION = "## Left out at schedule"   # unfinished-rollout.py's, copied (serial-chains.py copies it too)
# The recall floor (module docstring, 11): (word, regex, prose_only), read on text whose code is already masked.
HANDS_ON = (
    ("hands-on", re.compile(WS + r"hands[- ]on(?:\s+steps?)?" + WE_, re.I), False),
    ("Lachy does it", re.compile(WS + r"Lachy\s+(?:creates|adds|plugs|wears|puts\s+on|signs\s+up|buys|installs|pairs"
                                 r"|connects)" + WE_, re.I), False),
    ("an account", re.compile(WS + r"(?:creates?|signs?\s+up\s+for)\s+(?:[A-Za-z0-9-]+\s+){0,3}accounts?" + WE_, re.I),
     False),
    ("a card", re.compile(WS + r"adds?\s+(?:a|the|his|your)\s+card" + WE_, re.I), False),
    ("plug in", re.compile(WS + r"plug(?:s|ged)?\s+in" + WE_, re.I), False),
    ("the headset", re.compile(WS + r"(?:wears?|puts?\s+on)\s+the\s+headset" + WE_, re.I), False),
    ("Developer Mode", re.compile(WS + r"Developer\s+Mode" + WE_, re.I), False),
    ("pair a device", re.compile(WS + r"pairs?\s+(?:the|a)\s+(?:headset|device|phone)" + WE_, re.I), False),
)
_STEP_LINE_RE = re.compile(r"(?P<slug>[^\s:]+): " + re.escape(STEP_TOKEN) + r": (?P<steps>.*?)" + re.escape(STEP_FRAME)
                           + r"(?:; (?P<clause>.*))?\Z", re.S)
_STEP_CLAUSE = "also " + STEP_TOKEN + ": "
_STEP_DEPENDANT_RE = re.compile(r"\bdo \[\[(?P<row>[^\]]+)\]\]'s " + re.escape(STEP_TOKEN))
_DONE_ANNOT_RE = re.compile(r"\s*\(done (?P<date>\d{4}-\d{2}-\d{2})(?![0-9])[^)]*\)\s*$", re.I)


def _section_text(body, heading):
    """The body text under `## heading`, up to the next `## ` heading or EOF, stripped: reconcile-rollout.py's
    Note.section_text, copied (that module loads this one)."""
    out, capturing = [], False
    for line in str(body or "").split("\n"):
        if line.strip() == heading:
            capturing = True
            continue
        if capturing and line.startswith("## "):
            break
        if capturing:
            out.append(line)
    return "\n".join(out).strip()


def _blank_sections(text, headings):
    """The text with each `## heading` line and its section, up to the next `## ` heading, blanked to spaces: every
    offset still points at the same character of the original."""
    out, blank = [], False
    for line in text.split("\n"):
        if line.startswith("## ") or line.strip() in headings:
            blank = line.strip() in headings
        out.append(" " * len(line) if blank else line)
    return "\n".join(out)


def hands_on_hits(text):
    """[{word, at}]: each HANDS_ON hit in the text, in text order, as hits() gives them (module docstring, 11): code
    masked, and the `## Left out at schedule` and `## Hands-on steps done` sections blanked, so a record's own words
    are never a hit."""
    hay = _blank_sections(_mask_code(str(text or "")), (LEFT_OUT_SECTION, DONE_SECTION))
    return [{"word": w, "at": _context(text, a, b)} for a, w, b in _found(hay, HANDS_ON)]


def step_norm(step):
    """A step as the done record compares it: case-folded, whitespace collapsed, one trailing `.` stripped."""
    s = re.sub(r"\s+", " ", str(step or "")).strip().casefold()
    return s[:-1].rstrip() if s.endswith(".") else s


def step_line(slug, steps):
    """The direct `## Left out at schedule` line of a row a hands-on step holds (module docstring, 11)."""
    return f"{slug}: {STEP_TOKEN}: {' | '.join(steps)}" + STEP_FRAME


def step_clause(steps):
    """A held row's step, written after its gate line's frame (gate_line(...) + step_clause(...))."""
    return "; " + _STEP_CLAUSE + " | ".join(steps)


def step_remedy(row):
    """A dependant's remedy for a row a hands-on step holds."""
    return f"do [[{row}]]'s {STEP_TOKEN}"


def read_step_line(entry):
    """{date, steps} for a direct step line, or for a gate line whose clause carries the step (module docstring, 11),
    else None."""
    date, line = _entry_parts(entry)
    m = _STEP_LINE_RE.match(line)
    if m is not None:
        raw = m.group("steps")
    else:
        gate = read_gate_line(entry)
        clause = (gate or {}).get("clause") or ""
        if not clause.startswith(_STEP_CLAUSE):
            return None
        raw = clause[len(_STEP_CLAUSE):].split("; ")[0]
    return {"date": date, "steps": [s.strip() for s in raw.split(" | ") if s.strip()]}


def step_dependant_row(entry):
    """The row a dependant's step remedy names anywhere in the entry, else None."""
    m = _STEP_DEPENDANT_RE.search(_entry_parts(entry)[1])
    return m.group("row") if m else None


def done_bullets(done_text):
    """[{text, date}]: each entry of `## Hands-on steps done`, its list marker and its trailing `(done YYYY-MM-DD…)`
    stripped; date None without one."""
    out = []
    for entry in _entries(done_text):
        s = _ENTRY_RE.sub("", entry, count=1).strip()
        m = _DONE_ANNOT_RE.search(s)
        out.append({"text": s[:m.start()].strip() if m else s, "date": m.group("date") if m else None})
    return out


def step_done(step, done):
    """The first done bullet (done_bullets()) that names the step, else None: its step_norm text equals the step's, or
    starts with it and then `;` (his Note after the step). The one clearing rule: no date rule."""
    key = step_norm(step)
    for bullet in done:
        text = step_norm(bullet["text"])
        if text == key or text.startswith(key + ";"):
            return bullet
    return None


def hands_on_hold(left_out_text, done_text):
    """[{step, date, from}]: the hands-on steps that still hold a task's row (module docstring, 11), read from its
    `## Left out at schedule` and `## Hands-on steps done` texts: every step of every step-bearing entry, each with its
    own entry's date, deduped by step_norm (the first kept), less each step a done bullet names by text."""
    done = done_bullets(done_text)
    rows, seen = [], set()
    for entry in _entries(left_out_text):
        read = read_step_line(entry)
        for step in (read or {}).get("steps", []):
            key = step_norm(step)
            if key in seen or step_done(step, done) is not None:
                continue
            seen.add(key)
            rows.append({"step": step, "date": read["date"], "from": "left-out"})
    return rows


# ---- the changes a live publish names (p72-2, ADR 0090 § p72-2) ------------------------------------------------------

_LIVE_PUBLISH = next(t for t in IRREVERSIBLE_THINGS if t[0] == "live publish")   # the sweep's own entry (part 1)
# A fact about the site, never a change: `any publish is live`, `every publish goes live` (any case)
PUBLISH_FACT_RE = re.compile(_NB + r"(?:any|every)\s+publish(?:es)?\s+(?:is|are|goes|go)\s+live" + _NE, re.I)
# A second act a change may name: publish, deploy, push, release, promote, migrate, launch or ship, in any form
ACT_RE = re.compile(_NB + r"(?:publish|deploy|push|releas|promot|migrat|launch|ship)[a-z]*" + _NE, re.I)
WEBFLOW_ID_RE = re.compile(r"(?<![0-9a-f])[0-9a-f]{24}(?![0-9a-f])", re.I)   # a Webflow item id (a sha is 40)
TASK_LINK_RE = re.compile(r"\[\[([^\]|#\n]+)(?:[|#][^\]\n]*)?\]\]")
REF_LABELS = ("item", "items", "faq", "faqs", "tool", "tools", "cms", "collection", "page", "field")
_MONTHS = ("january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
           "november", "december", "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec")
# The words that frame a change and name none: articles and determiners, prepositions and joiners, auxiliaries, the
# forms of publish, ship, live and go, the site and its words, dates and month names (a date is read by _DATEISH_RE).
PUBLISH_FRAME = frozenset((
    "a", "an", "the", "this", "that", "these", "those", "its", "one", "any", "it", "both", "their", "our", "your",
    "with", "in", "on", "at", "to", "of", "for", "from", "by", "after", "before", "into", "onto", "via", "through",
    "as", "per", "under", "over", "below", "above", "about", "across", "within", "without", "during", "until",
    "and", "or", "plus", "also", "then", "so",
    "is", "are", "was", "were", "be", "been", "being", "has", "have", "had", "do", "does", "did", "will", "would",
    "can", "could", "should", "may", "might", "must", "shall",
    "publish", "publishes", "published", "publishing", "ship", "ships", "shipped", "shipping", "live", "go", "goes",
    "going", "gone", "went",
    "animately.co", "webflow", "site", "same") + _MONTHS)
# The words that name a change too loosely to trace it (never frame: a piece of only these is a change, unsettled)
PUBLISH_VAGUE = frozenset(("change", "staged", "edit", "update", "chain", "task", "another", "version", "unpublished",
                           "work"))
# Words of quantity: a content word, but Rule B covers one only from the settling unit (never an id label or a slug)
QUANTIFIERS = frozenset(("all", "every", "each", "most", "many", "some", "few", "several", "majority", "usually",
                         "always", "rarely", "often"))
_DATEISH_RE = re.compile(r"\d{4}-\d{2}-\d{2}|\d{1,2}|(?:19|20)\d{2}|\d{1,2}(?:st|nd|rd|th)")
# An open-ended set of changes: a rider no record can settle
PUBLISH_OPEN_RE = re.compile(_NB + r"(?:whatever|anything|everything|else|the\s+rest|remaining|(?:any|all|every)\s+"
                             r"(?:other|pending|staged|unpublished)|other(?:\s+[A-Za-z-]+){0,3}\s+changes?|and\s+more|"
                             r"etc)" + _NE, re.I)
# Where a gate's text is cut into pieces: `;` `,` `(` `)` `&`, a sentence end, `: `, and the words and, plus, also, then
_PIECE_CUT_RE = re.compile(r"[;,()&]|[.!?](?=\s|$)|:\s|" + _NB + r"(?:and|plus|also|then)" + _NE, re.I)
_TOKEN_STRIP = "\"'`*_[]{}()<>.,;:!?“”‘’"
_NO_STAGING = ["no", "staging"]


def _fold(w):
    """A word with one plural `s` folded (part 12): `gifs` -> `gif`, never `this`, `less` or `its`."""
    return w[:-1] if len(w) > 3 and w.endswith("s") and not w.endswith(("ss", "us", "is")) else w


def _word_parts(token):
    """A whitespace token's lower-cased parts, split on hyphen and slash, each stripped of punctuation, a part with no
    letter or digit (an arrow, a dash) left out; an ISO date is one part."""
    t = token.strip(_TOKEN_STRIP).lower()
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", t):
        return [t]
    return [p for p in (x.strip(_TOKEN_STRIP) for x in re.split(r"[-/]", t)) if any(ch.isalnum() for ch in p)]


def _classify(part):
    """(kind, word) of one part: `frame`, `vague` or `content`, the word plural-folded."""
    if part in PUBLISH_FRAME or _DATEISH_RE.fullmatch(part):
        return "frame", part
    w = _fold(part)
    if w in PUBLISH_FRAME:
        return "frame", w
    return ("vague" if w in PUBLISH_VAGUE else "content"), w


def _lift_refs(text):
    """(text with every Webflow id and `[[link]]` blanked to spaces, offsets kept, [ids], [links]) (part 12)."""
    ids, links, spans = [], [], []
    for m in TASK_LINK_RE.finditer(text):
        links.append((m.start(), m.group(1).strip()))
        spans.append((m.start(), m.end()))
    masked = _blank(text, spans)
    for m in WEBFLOW_ID_RE.finditer(masked):
        ids.append((m.start(), m.group(0).lower()))
        spans.append((m.start(), m.end()))
    return _blank(text, spans), ids, links


def publish_words(text):
    """The content words of a text (part 12), its references lifted: each whitespace token's parts, lower-cased,
    plural-folded, less PUBLISH_FRAME and PUBLISH_VAGUE, deduped in order."""
    out = []
    for token in _lift_refs(str(text or ""))[0].split():
        for part in _word_parts(token):
            kind, w = _classify(part)
            if kind == "content" and w not in out:
                out.append(w)
    return out


def unit_words(text):
    """Every word of a text (part 12), frame and vague words too, each plural-folded and as written: the set a
    settling unit is read as."""
    out = set()
    for token in _lift_refs(str(text or ""))[0].split():
        for part in _word_parts(token):
            out.update((part, _classify(part)[1]))
    return out


def _publish_gate(gate):
    """A gate as part 12 reads it: its `>` and list markers and any `(approved …)` suffix stripped."""
    return APPROVED_SUFFIX_RE.sub("", _GATE_LINE_MARK_RE.sub("", BLOCKQUOTE_RE.sub("", str(gate or "")), count=1))


def publish_hits(gate):
    """[(start, end)] of each IRREVERSIBLE_THINGS `live publish` hit in the gate (_found with that one entry; part 12),
    less a hit lying wholly inside a PUBLISH_FACT_RE fact (`any publish is live`). Offsets are into _publish_gate's
    text."""
    g = _publish_gate(gate)
    facts = [(m.start(), m.end()) for m in PUBLISH_FACT_RE.finditer(g)]
    return [(a, b) for a, _w, b in _found(g, (_LIVE_PUBLISH,)) if not any(fa <= a and b <= fb for fa, fb in facts)]


def publish_verb(gate):
    """(start, end) of the gate's one publish verb (part 12): the one ACT_RE word inside its only publish_hits hit;
    None with no hit, two or more, or a hit whose span holds two or more ACT_RE words."""
    hits_ = publish_hits(gate)
    if len(hits_) != 1:
        return None
    a, b = hits_[0]
    words = list(ACT_RE.finditer(_publish_gate(gate), a, b))
    return (words[0].start(), words[0].end()) if len(words) == 1 else None


def _frame_token(token):
    parts = _word_parts(token)
    return bool(parts) and all(_classify(p)[0] == "frame" for p in parts)


def publish_changes(gate):
    """[{text, raw, words, ids, links, open, act, hit, systems}]: the changes a live publish gate names (part 12), or
    []. Pure. `raw` is the whole piece as written, its references kept: the clause a record's held reading reads."""
    g = _publish_gate(gate)
    start = g.index(":") + 1 if ":" in g else 0
    lifted, ids, links = _lift_refs(g)
    verb = publish_verb(gate)
    acted = _blank(lifted, [verb] if verb else [])
    live = publish_hits(gate)
    opens = [(m.start(), m.end()) for m in PUBLISH_OPEN_RE.finditer(g)]
    cuts = [m for m in _PIECE_CUT_RE.finditer(lifted, start)]
    bounds, at = [], start
    for m in cuts:
        bounds.append((at, m.start()))
        at = m.end()
    bounds.append((at, len(g)))

    def named(a, b):
        return {name for name, regex in _EXT_SYSTEM_RES if regex.search(g, a, b)}

    # each hit's destination: the systems named after its `live`, up to the end of the piece that holds it
    dest = {(ha, hb): named(hb, next((b for a, b in bounds if a < hb <= b), hb)) for ha, hb in live}
    out = []
    for a, b in bounds:
        raw = lifted[a:b]
        mine_ids = [i for p, i in ids if a <= p < b]
        mine_links = [s for p, s in links if a <= p < b]
        if not raw.strip() and not mine_ids and not mine_links:
            continue
        parts = [p for t in raw.split() for p in _word_parts(t)]
        if (mine_ids or mine_links) and all(p in REF_LABELS or _classify(p)[0] == "frame" for p in parts):
            if out:   # references alone, with their labels: they name the change before them
                out[-1]["ids"] += [i for i in mine_ids if i not in out[-1]["ids"]]
                out[-1]["links"] += [s for s in mine_links if s not in out[-1]["links"]]
                continue
        facts = PUBLISH_FACT_RE.sub(lambda m: " " * len(m.group(0)), raw)
        rest = [w for t in facts.split() for k, w in (_classify(p) for p in _word_parts(t)) if k != "frame"]
        if not rest or rest == _NO_STAGING:
            continue   # all frame, or a fact about the site (`no staging`, `any publish is live`): no change
        tokens = raw.split()
        while tokens and _frame_token(tokens[0]):
            tokens.pop(0)
        act = ACT_RE.search(acted, a, b)
        mine_hits = [h for h in live if h[0] < b and a < h[1]]
        names = named(a, b).union(*(dest[h] for h in mine_hits))
        out.append({"text": " ".join(tokens), "raw": " ".join(g[a:b].split()),
                    "words": [w for w in publish_words(raw)], "ids": mine_ids, "links": mine_links,
                    "open": any(oa < b and a < ob for oa, ob in opens), "act": act.group(0).lower() if act else None,
                    "hit": bool(mine_hits), "systems": [name for name, _w in EXT_SYSTEMS if name in names]})
    return out


# The answer forms that approve (part 12): an answer's first sentence opens with one of these, and each sentence that
# opens with one is a settling unit; a bare yes settles through its question.
APPROVING_OPENERS = ("go ahead", "ship it", "publish it", "fix now", "do it", "approved", "approve", "publish", "ship",
                     "yes", "go", "now")
BARE_YES = ("yes", "yes please", "yep", "ok", "okay", "go", "go ahead", "approved", "do it", "ship it", "publish it",
            "yes ship it", "yes publish it", "yes do it", "yes go ahead")   # read with its punctuation dropped
# The words that hold a sentence back: a condition, a negation, a limit, a deferral
HOLD_WORDS = frozenset(("if", "once", "when", "whenever", "until", "unless", "only", "except", "excluding", "without",
                        "not", "no", "never", "but", "before", "pending", "after", "don't", "won't", "can't", "cannot",
                        "later", "none", "nothing", "neither", "nor", "instead", "rather", "yet", "separate",
                        "undecided"))
# The verbs that hold a change back, read in any form (_HOLD_FORMS)
HOLD_VERBS = ("hold", "wait", "defer", "drop", "leave", "skip", "park", "stop", "keep", "remove", "retire", "revert",
              "reject", "cut", "scrap", "redo", "rework", "postpone", "pause", "delete", "undo", "replace", "hide",
              "pull", "withdraw", "cancel", "abandon")
_HOLD_IRREGULAR = {"hold": ("held",), "leave": ("left",), "keep": ("kept",), "cut": ("cut",),
                   "redo": ("redid", "redone"), "undo": ("undid", "undone"), "hide": ("hid", "hidden"),
                   "withdraw": ("withdrew", "withdrawn")}


def _verb_forms(v):
    stem = v[:-1] if v.endswith("e") else v
    double = v + v[-1] if re.fullmatch(r"[^aeiou]*[aeiou][bdgmnprt]", v) else v
    forms = {v, v + "s", v + "es", stem + "ed", stem + "ing", double + "ed", double + "ing", v + "d"}
    return forms | set(_HOLD_IRREGULAR.get(v, ()))


_HOLD_FORMS = frozenset(f for v in HOLD_VERBS for f in _verb_forms(v))
_HOLD_EXEMPT_RE = re.compile(_NB + r"after\s+[A-Za-z]+ing" + _NE + r"|" + _NB + r"no\s+staging" + _NE, re.I)
_HOLD_DONE_RE = re.compile(_NB + r"(?:once|when|after)\s+\[\[([^\]|#\n]+)(?:[|#][^\]\n]*)?\]\]\s+"
                           r"(?:is\s+live|is\s+merged|has\s+landed|lands|ships|merges)" + _NE, re.I)
_SENTENCE_WORD_RE = re.compile(r"[A-Za-z][A-Za-z']*")


def _hold_words(text):
    return [w.lower() for w in _SENTENCE_WORD_RE.findall(str(text or "").replace("’", "'"))]


def _is_hold(w):
    return w in HOLD_WORDS or w in _HOLD_FORMS or w.endswith("n't")


def publish_sentences(text):
    """The sentences of a record's answer or question (part 12), each one line: split at a `.`, `!` or `?` before
    whitespace or the end, never inside parentheses."""
    s = " ".join(str(text or "").split())
    out, depth, at = [], 0, 0
    for i, ch in enumerate(s):
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth = max(0, depth - 1)
        elif ch in ".!?" and depth == 0 and (i + 1 == len(s) or s[i + 1] == " "):
            out.append(s[at:i + 1].strip())
            at = i + 1
    if s[at:].strip():
        out.append(s[at:].strip())
    return [x for x in out if x]


def answer_text(answer):
    """An answer as part 12 reads it: its ` (asked at …` suffix and any parenthesis holding `recommend` cut, `**`
    stripped, and a leading `Lachy:` stripped."""
    a = re.sub(r"\s*\(asked at .*$", "", str(answer or ""), flags=re.S)
    a = re.sub(r"\([^()]*recommend[^()]*\)", "", a, flags=re.I).replace("**", "")
    return re.sub(r"^\s*Lachy:\s*", "", " ".join(a.split()), flags=re.I).strip()


def _opens_with(sentence, words):
    s = sentence.lstrip(" \"'“‘*_-").lower()
    return next((w for w in words if s.startswith(w) and not re.match(r"[a-z0-9]", s[len(w):len(w) + 1])), None)


def approving_units(answer, question=None, done=None):
    """The settling units of one `→` answer (part 12): when the whole answer (answer_text, its punctuation dropped) is a
    BARE_YES form, the question, when it opens with Publish or Ship, ends at its only `?`, holds no `or` and is not
    held (held_unit, `done` its task reading); else, when its first sentence (publish_sentences) opens with an
    APPROVING_OPENERS form, each sentence that opens with one; else none."""
    text = answer_text(answer)
    sentences = publish_sentences(text)
    if not sentences:
        return []
    if " ".join(re.sub(r"[^a-z' ]", " ", text.lower()).split()) in BARE_YES:
        q = " ".join(str(question or "").replace("**", "").split())
        if re.match(r"(?:publish|ship)\b", q, re.I) and q.count("?") == 1 and q.endswith("?") and \
                "or" not in _hold_words(q) and not held_unit(q, text, done or (lambda _s: False)):
            return [q]
        return []
    if _opens_with(sentences[0], APPROVING_OPENERS) is None:
        return []
    return [s for s in sentences if _opens_with(s, APPROVING_OPENERS) is not None]


def held_unit(sentence, next_sentence, done):
    """Whether a sentence is held (part 12): it holds a HOLD_WORDS word or any form of a HOLD_VERBS verb, in
    parentheses too, but for `after <word>ing`, `no staging` and `once|when|after [[task]] is live|is merged|has
    landed|lands|ships|merges` where `done(task)` holds; or the next sentence opens with one, but for a `Now …` sentence
    followed by a `Later …` one."""
    s = str(sentence or "")
    spans = [(m.start(), m.end()) for m in _HOLD_EXEMPT_RE.finditer(s)]
    spans += [(m.start(), m.end()) for m in _HOLD_DONE_RE.finditer(s) if done(m.group(1).strip())]
    if any(_is_hold(w) for w in _hold_words(_blank(s, spans))):
        return True
    nxt = _hold_words(next_sentence)
    if nxt and _is_hold(nxt[0]):
        mine = _hold_words(s)
        return not (mine[:1] == ["now"] and nxt[0] == "later")
    return False


# ---- the credential gates a note declares (p79-1, ADR 0034's 2026-12-27 amendment) ----------------------------------

APPROVED_SECTION = "## Approved gates"
AWAITING_SECTION = "## Gated inputs (awaiting sign-off)"
# His own signature on an `## Approved gates` line: reconcile-rollout.py's HIS_SIGNATURE_RE, copied (that module loads
# this one; tests/gated-inputs.test.mjs holds the two equal).
HIS_SIGNATURE_RE = re.compile(r"\(approved (\d{4}-\d{2}-\d{2})(?:, asked ahead at (?:orient|schedule)|"
                              r", Lachy['’]s \"[^\"]*\"(?:, relayed by [^)]*)?)?\)\s*$")
_BLOCK_ITEM_RE = re.compile(r"\s*(?:[-*+]|\d+[.)])\s+(?P<text>.*)\Z")
_BLOCK_END_RE = re.compile(r"\s*(?:\Z|[>|]|#{1,6}\s)")
_CREDENTIAL_ITEM_RE = re.compile(r"(?P<bold>\*\*)?\s*credentials?\s*(?P<closed>\*\*)?\s*:\s*(?P<words>.*)\Z", re.I)
# A plain negative, up to the end or punctuation; `no-reply mailbox` and `No. 2 mailbox` name a thing. After a space, only
# a dash or a closing parenthesis ends a bare `no`: ``no `live` key`` and `no (live) key` say more.
_NO_CREDENTIAL_RE = re.compile(r"[\"'`*_(]*(?:none(?:\s+(?:needed|required))?|not\s+(?:needed|required|applicable)|n/a|"
                               r"no(?=\S|\s*\Z|\s+(?:[-–—]|\([^()]*\)(?!\s*\w))))"
                               r"\s*(?:\Z|(?!-\w|\.\s*\d)[^\sA-Za-z0-9])|[-–—]\Z", re.I)
_GATE_LABEL_RE = re.compile(r"\*\*Gate(?:s|d\s+inputs?)?\b[^*]*?(?P<within>:)?\s*\*\*\s*(?:\([^()]*\))?\s*(?P<after>:)?"
                            r"(?P<parts>.*)\Z", re.I)
_CODE_SPAN_RE = re.compile(r"`([^`]+)`")
_SCOPE_PREFIX_RE = re.compile(WS + r"(?:sk|pk|rk)_(?:test|live)_")   # a key's prefix with its value after it
_SCOPE_MODE_RE = re.compile(WS + r"(test|staging|sandbox|live|prod)(?:[- ]?mode|uction)?" + WE, re.I)
_SCOPE_NOUN_RE = re.compile(WS + r"(?:accounts?|passwords?|passphrases?|keys?|tokens?|secrets?|cookies?|credentials?|"
                            r"certificates?|sessions?|PATs?|oauth|ssh|keychain|1password)" + WE, re.I)
# What a gate does with its credential: each read or write verb (READ_ONLY_VERBS, READ_ONLY_DENY) in a present-tense form,
# but for `reads it from`, which reads the credential itself (the read verb alone: `deletes them from` is an act); and
# each `to …` clause whole.
_ACT_FORMS = {form: verb for verb in READ_ONLY_VERBS + READ_ONLY_DENY for form in _deny_forms(verb)}
_SCOPE_VERB_RE = re.compile(WS + "(?!(?:" + "|".join(sorted(_deny_forms("read"))) + r")\s+(?:it|them)\s+from\b)"
                            + "(?:" + "|".join(sorted(_ACT_FORMS, key=len, reverse=True)) + ")" + WE, re.I)
_SCOPE_CLAUSE_RE = re.compile(WS + r"to\s+([^.,;:()—–]+)", re.I)
_ARTICLES = ("a", "an", "the")
# The words LOGIN_PHRASE_RE takes for a name in `the Claude Login`, `his Login` and `Claude Login`.
_NAMELESS_LOGIN = {"the", "a", "an", "his", "my", "your", "our", "their", "this", "that", "one", "claude"}
_NO_CLASSES = {"logins": [], "test": None, "metered": None, "read": None}
_UNDECLARED_WHYS = (NO_LOGINS_WHY, NO_METERED_WHY, NO_READ_KEYS_WHY, NO_CLASS_WHY)


def _norm_gate(line):
    """reconcile-rollout.py's _norm_gate, copied (that module loads this one; tests/gated-inputs.test.mjs holds the two
    equal): the claim's compare of a declared gate with an `## Approved gates` line."""
    s = re.sub(r"^[-*]\s+", "", str(line or "").strip())
    return re.sub(r"\s+", " ", APPROVED_SUFFIX_RE.sub("", s)).strip().lower()


def _top_blocks(body):
    """[[section, item, text]]: each list item (item true, its marker cut) and paragraph that starts at column 0 or 1,
    outside fences and blockquotes, its soft-wrapped lines joined by a space (a line opening with a gate label starts
    its own); section is the `## ` heading it stands under, or None."""
    out, section, fenced, block = [], None, False, None
    for line in str(body or "").split("\n"):
        if FENCE_RE.match(line):
            fenced, block = not fenced, None
            continue
        if fenced:
            continue
        if line.startswith("## "):
            section = line.strip()
        item = _BLOCK_ITEM_RE.match(line)
        if item is None and _BLOCK_END_RE.match(line):
            block = None
        elif item is None and block is not None and not _GATE_LABEL_RE.match(line.strip()):
            block[2] += " " + line.strip()
        else:
            block = [section, item is not None, (item.group("text") if item else line).strip()]
            if len(line) - len(line.lstrip()) <= 1:   # a deeper one is commentary: joined up, never listed
                out.append(block)
    return out


def _credential_gate(text):
    """`credential: <words>` for a text that opens with the kind, else None (module docstring, 15)."""
    m = _CREDENTIAL_ITEM_RE.match(text)
    if m is None:
        return None
    words = m.group("words")
    if m.group("bold") and not m.group("closed"):   # `**credential:** x` or `**credential: x**`: its bold ends here
        words = words.replace("**", "", 1)
    words = APPROVED_SUFFIX_RE.sub("", words).strip()
    return f"credential: {words}" if words and not _NO_CREDENTIAL_RE.match(words) else None


def declared_credentials(text):
    """[{gate, pending}]: the credential gates a note's body declares (module docstring, 15)."""
    out = {}
    for section, item, block in _top_blocks(text):
        if section in (APPROVED_SECTION, LEFT_OUT_SECTION):
            continue
        parts, label = [block] if item else [], _GATE_LABEL_RE.match(block)
        if label and (label.group("within") or label.group("after")):
            parts = [part.strip() for part in label.group("parts").split(" · ")]
            spans = [_CODE_SPAN_RE.match(part) for part in parts]
            parts = [span.group(1).strip() if span else part for span, part in zip(spans, parts)]
        for gate in filter(None, map(_credential_gate, parts)):
            row = out.setdefault(_norm_gate(gate), {"gate": gate, "pending": False})
            row["pending"] = row["pending"] or section == AWAITING_SECTION
    return list(out.values())


def _scope(gate):
    """The set of things a credential gate's words name, and of acts (module docstring, 15): a paraphrase signs a gate
    only when the two sets are equal, so neither side may name one more, or another."""
    text = _after_colon(APPROVED_SUFFIX_RE.sub("", str(gate or "")))
    out = {("service", _service_key(s)) for s, regex in SERVICE_RES if regex.search(text)}
    for kind, regex in (("key", ENV_TOKEN_RE), ("prefix", PREFIX_TOKEN_RE), ("prefix", _SCOPE_PREFIX_RE),
                        ("ref", REF_TOKEN_RE), ("address", ADDRESS_RE)):
        out |= {(kind, m.group(0).rstrip(".")) for m in regex.finditer(text)}
    out |= {("mode", m.group(1).lower()) for m in _SCOPE_MODE_RE.finditer(text)}
    out |= {("act", _ACT_FORMS[m.group(0).lower()]) for m in _SCOPE_VERB_RE.finditer(text)}
    out |= {("to", " ".join(w for w in m.group(1).lower().split() if w not in _ARTICLES))
            for m in _SCOPE_CLAUSE_RE.finditer(text)}
    named = {m.end("login"): m.group("name").lower() for m in LOGIN_PHRASE_RE.finditer(text)}
    counted = [m.group(0).lower() for m in _SCOPE_NOUN_RE.finditer(re.sub(r"\([^()]*\)", " ", text))]
    for m in LOGIN_WORD_RE.finditer(text):
        if named.get(m.end(), "claude") in _NAMELESS_LOGIN:
            counted.append(m.group(0).lower().replace("'s", ""))
        else:
            out.add(("login", named[m.end()]))
    return out | {("noun", w, n) for w in set(counted) for n in range(counted.count(w))}


def _paraphrases(bullet, gate):
    """Whether a bullet of his names a gate in other words (module docstring, 15, rung 3): one opening, one scope."""
    a, b = ([w for w in (raw.strip(".,;:()\"'—–-") for raw in _after_colon(_norm_gate(g)).split())
             if w and w not in _ARTICLES] for g in (bullet, gate))
    n = min(4, len(a), len(b))
    return n > 1 and a[:n] == b[:n] and _scope(bullet) == _scope(gate)


def _class_readings(gate, classes):
    """[(class, reading)] of one gate, by approve-gates --standing's route (module docstring, 15)."""
    if has_login_phrase(gate):
        return [("test-login", login_reading(gate, classes["logins"]))]
    return [("metered-key", metered_reading(gate, classes["metered"])),
            ("read-key", read_key_reading(gate, classes["read"])),
            ("test-credential", credential_reading(gate, classes["test"]))]


def open_credentials(text, classes):
    """{open, signed, recorded, why}: each credential gate a note's body declares, by what gives it (module docstring,
    15). `classes` is a callable giving declared_classes()'s pair, called only when a gate needs one."""
    declared = {_norm_gate(d["gate"]): d for d in declared_credentials(text)}
    signed, recorded, unspent, why = set(), {}, [], None
    lines = _section_text("\n".join(_unfenced(str(text or "").split("\n"))), APPROVED_SECTION).split("\n")
    for line in lines:
        item = _BLOCK_ITEM_RE.match(line)
        bullet = _credential_gate((item.group("text") if item else line).strip())
        if bullet is None:
            continue
        said, his = _norm_gate(bullet), HIS_SIGNATURE_RE.search(line)
        key = said if said in declared else max((k for k in declared if said.startswith(k + "; ")), key=len,
                                                default=None)
        if key is None:
            unspent += [bullet] if his else []
        elif declared[key]["pending"]:   # the claim's own compare, on the line as it is written
            signed |= {key} if _norm_gate(line) == key else set()
        elif key == said or his:
            signed.add(key)
    asks = [k for k, d in declared.items() if k not in signed and not d["pending"]
            and any(r["why"] in _UNDECLARED_WHYS for _c, r in _class_readings(d["gate"], _NO_CLASSES))]
    if asks:
        live, why = classes()
        for k in asks if live else ():
            name = next((c for c, r in _class_readings(declared[k]["gate"], live) if r["names"] is not None), None)
            if name:
                recorded[k] = name
    left = [k for k in declared if k not in signed and k not in recorded]
    if len(left) == 1 and len(unspent) == 1 and not declared[left[0]]["pending"] \
            and _paraphrases(unspent[0], declared[left[0]]["gate"]):
        signed.add(left.pop())
    return {"open": [declared[k] for k in left], "signed": [d["gate"] for k, d in declared.items() if k in signed],
            "recorded": [{"gate": declared[k]["gate"], "class": c} for k, c in recorded.items()],
            "why": why if any(k in left for k in asks) else None}


# ---- CLI --------------------------------------------------------------------------------------------------------

USAGE = ("usage: gated_inputs.py sweep <note>...\n"
         "       gated_inputs.py hands-on <note>...\n"
         "       gated_inputs.py exposure - <<'EOF'   (one gate on stdin, then EOF on its own line)\n")


def _exposure_cli():
    """`exposure -` (module docstring, 2: CLI): one gate on stdin, one JSON line on stdout."""
    try:
        text = sys.stdin.buffer.read().decode("utf-8")
    except UnicodeDecodeError as e:
        sys.stderr.write(f"gated_inputs: exposure: stdin is not UTF-8: {e}\n")
        return 1
    lines = [l[:-1] if l.endswith("\r") else l for l in text.split("\n")]
    gates = [l for l in lines if l.strip()]
    if not gates:
        sys.stderr.write("gated_inputs: exposure: no gate on stdin\n" + USAGE)
        return 2
    if len(gates) > 1:
        out = {"usd": None, "why": f"stdin holds {len(gates)} lines: pass one gate"}
    else:
        # The standing reading's {usd, why}, never capOnly: a gate whose cap reads prints its amount, so the plan judge
        # never bounces it on wording alone (p37-4).
        r = standing_exposure(gates[0])
        out = {"usd": None if r["usd"] is None else format_usd(r["usd"]), "why": r["why"]}
    sys.stdout.buffer.write((json.dumps(out, ensure_ascii=False) + "\n").encode("utf-8"))
    sys.stdout.buffer.flush()
    return 0


def declared_classes(repo=None):
    """({logins, test, metered, read}, None) or (None, why): the declared classes a credential gate can read against,
    rollouts.toml's `test_logins`, `test_credentials`, `metered_keys` and `read_keys` (each class None when undeclared,
    `logins` []) through rollout-settings.py's resolve(repo), loaded from beside this file as reconcile-rollout.py's
    _settings_module loads it, the why in _machine_settings' words. It turns bytecode writing off for the process first,
    so the loads leave no __pycache__ beside the scripts; with no repo resolve() reads `[defaults]` alone and runs no git
    and no subprocess, and with one it runs one `git remote get-url origin` there, when the file holds a repo table.
    estate-dispatch.py preflight's (module docstring, 15)."""
    sys.dont_write_bytecode = True
    try:
        spec = importlib.util.spec_from_file_location(
            "thread_rollout_settings", os.path.join(os.path.dirname(os.path.abspath(__file__)), "rollout-settings.py"))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
    except Exception as e:
        return None, f"rollout-settings.py would not load: {e}"
    try:
        got = mod.resolve(repo=repo)
        return {"logins": list(got["test_logins"]["value"]), "test": got["test_credentials"]["value"],
                "metered": got["metered_keys"]["value"], "read": got["read_keys"]["value"]}, None
    except mod.SettingsError as e:
        return None, str(e)
    except Exception as e:
        return None, f"rollout-settings.py failed: {e}"


def declared_logins():
    """(logins, None) or (None, why): the machine's declared test Logins, declared_classes()'s `logins` with no repo. The
    sweep CLI's (module docstring, 1) and estate-rank.py rank's (its sign-off reading, ADR 0034's 2026-11-20
    amendment)."""
    classes, why = declared_classes()
    return (None, why) if classes is None else (classes["logins"], None)


def _sweep_cli(paths):
    """`sweep <note>...` (module docstring, 1: CLI): one JSON line per readable note; the declared test Logins are read
    only when a note's Login reading reaches step 7, once per process."""
    code, declared, told = 0, None, False
    for path in paths:
        try:
            with open(os.path.expanduser(path), encoding="utf-8") as f:
                text = f.read()
        except (OSError, UnicodeDecodeError) as e:
            sys.stderr.write(f"gated_inputs: {path}: {e}\n")
            code = 1
            continue
        body = body_of(text)
        out = sweep(body, [])   # steps 1-6 never read `logins`, so a reading that stops there is already final
        if any(h.get("login", {}).get("why") == NO_LOGINS_WHY for h in out["credential"]):
            if declared is None:
                declared = declared_logins()
            logins, why = declared
            if logins is None:   # unread: today's shape, no `login` key, so every hit keeps the ask
                out = sweep(body)
                if not told:
                    sys.stderr.write(f"gated_inputs: test_logins: {why}\n")
                    told = True
                code = 1
            elif logins:
                out = sweep(body, logins)
        slug = os.path.splitext(os.path.basename(path))[0]
        sys.stdout.write(json.dumps({"slug": slug, **out}, ensure_ascii=False) + "\n")
    return code


def _hands_on_cli(paths):
    """`hands-on <note>...` (module docstring, 11: CLI): one JSON line per readable note, read-only, no verdict; the
    exit codes are the sweep's."""
    code = 0
    for path in paths:
        try:
            with open(os.path.expanduser(path), encoding="utf-8") as f:
                body = body_of(f.read())
        except (OSError, UnicodeDecodeError) as e:
            sys.stderr.write(f"gated_inputs: {path}: {e}\n")
            code = 1
            continue
        done_text = _section_text(body, DONE_SECTION)
        held = hands_on_hold(_section_text(body, LEFT_OUT_SECTION), done_text)
        slug = os.path.splitext(os.path.basename(path))[0]
        sys.stdout.write(json.dumps({"slug": slug, "handsOn": hands_on_hits(body),
                                     "held": [{"step": r["step"], "date": r["date"]} for r in held],
                                     "done": done_bullets(done_text)}, ensure_ascii=False) + "\n")
    return code


def main(argv):
    if argv[:1] == ["hands-on"]:
        if len(argv) < 2:
            sys.stderr.write(USAGE)
            return 2
        return _hands_on_cli(argv[1:])
    if argv[:1] == ["exposure"]:
        if argv != ["exposure", "-"]:
            sys.stderr.write(USAGE)
            return 2
        return _exposure_cli()
    if len(argv) < 2 or argv[0] != "sweep":
        sys.stderr.write(USAGE)
        return 2
    return _sweep_cli(argv[1:])


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
