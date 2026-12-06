# Arcade regression sweep, 2026-12-06 (end of the M462-M481 arcade overtime)

> **Running arcade checks safely (since the no-post chore, 12-06).** The arcade checks that can reach a daily end card
> (m463, m464, m465, m466, m467, m469, m470, m474, m416s6, arcade-controls-sweep, arcade-atherdash-audit,
> arcade-gravitar-audit) import `scripts/lib/arcade-post-guard.mts` FIRST. By default it loads the no-arcade-post
> blocker: every POST to `/api/arcade/*` is refused in-page, so a plain `npx tsx scripts/<check>.mts` writes **no row**
> on a public daily board. Their daily legs then read **n/r** (a "POSTs its score" leg is judged on the refused body:
> right body = n/r, wrong or missing body = FAIL; a "board has our row" leg is n/r), so a default run is green.
> Test players are `jin-check-*` (never `wanderer`, the real anonymous default). Just run the check; no wrapper needed
> (`scripts/no-post-run.mts` still works and is harmless on top).
> **`--allow-post`** (anywhere on the command line) lets the POST through and prints a loud `!!` banner. Use it ONLY in a
> slice that is about the daily path itself. ⚠ A dev server is NOT a sandbox for boards: `next dev` runs in
> `/root/ather-games` and the route writes `<cwd>/data/leaderboards/*.json`, the same files prod serves, so an
> `--allow-post` run against `tools/devwin.sh` still writes a public row. `scripts/arcade-post-guard-check.mts`
> proves the flag against a throwaway stub server instead. Checks that already abort POSTs at the network
> (m462, m470-s2, m477, m478, m480, m481, arcade-perf-sweep) are unchanged.

play lane, agent play-regress, hub "jin [hub 2]". Every check ran ONCE against https://ather.games, serially,
under `scripts/lib/no-arcade-post.mts` (box: `npx tsx --import ./scripts/lib/no-arcade-post.mts`; EliteDesk:
`tools/edesk-check.sh scripts/no-post-run.mts scripts/<check>.mts`). The preload refuses every POST to `/api/arcade/*`
in-page and logs `[no-arcade-post] BLOCKED <url> <body>`; a POST that still reaches the network would log `LEAK`.
**Zero LEAK lines across the sweep: no public daily-board row was written.**

A check's "the daily run POSTs / the board has our run" leg therefore cannot pass. It is scored **n/r**, and the
BLOCKED line is quoted: it proves the game tried to post, and with which score (it matched the check's expected score
every time).

Where: box = the box browser lock (owner key from .env); edesk = EliteDesk (owner key from its owner.env).
Prod at run time included world's M480 s2 (6f42090c) and M470 s2 (781c650c); m470 / m480 ran last, after M470 s2 shipped.

| check | where | result | failing asserts |
|---|---|---|---|
| m462-cabinet-check `--baseline docs/looks/m477-2026-12-06/m462-base.json` (+M473, M479) | box | PASS (ALL PASS, 0 POSTs) | none |
| m463-atherdash-s2 | edesk | PASS | none (3 daily POSTs BLOCKED, score 1 each; the check does not assert them) |
| m464-rekindle-check | edesk | PASS* | B2 1280 daily POST -> **n/r** (BLOCKED rekindle score 16 = charge left 16, as expected); board-has-our-run leg not reached |
| m465-gravitar-check (owner) | edesk | PASS (24/0, GREEN) | none |
| m466-squall-check | edesk | PASS* | D2 1280 daily POST -> **n/r** (BLOCKED squall score 74 = expected 74) |
| m467-dewdrop-check | edesk | PASS* | desk + phone #daily board-has-our-run -> **n/r** (BLOCKED dewdrop 90 / 100, the shown scores) |
| m468-catalog-check | edesk | PASS (ALL PASS, 11 cards) | none |
| m469-driftling-check | edesk | PASS* | D2 1280 daily POST -> **n/r** (BLOCKED driftling 63 = expected 63) |
| m470-vault-check | box (last) | PASS* | desk + phone #daily board-has-our-run -> **n/r** (BLOCKED vault 49 / 49) |
| m472-scenes-check | edesk | PASS (ALL PASS) | none |
| m474-ward-check | edesk | PASS* | desk + phone #daily board-has-our-run -> **n/r** (BLOCKED ward 50 / 50) |
| m475-updraft-scene-check | edesk | PASS (ALL PASS) | none |
| m476-crisp-check | edesk | PASS (ALL PASS) | none |
| m477-lucernyx-check (owner) | edesk | PASS (ALL PASS, 0 POSTs) | none |
| m478-feedback-check | edesk | PASS (ALL PASS, 0 POSTs) | none |
| m480-vault-opening-check (+s2 #tone/#edge/#horizon) | box (last) | PASS (ALL PASS, 0 POSTs) | none |
| arcade-controls-sweep `--no-daily` (11 cabinets) | edesk | PASS (GREEN) | none; daily column N-A by flag; manana enter n/r (run did not reach its end card, pre-existing) |

`PASS*` = every assert passed except the daily-post leg, which is n/r by the no-POST rule.

## Real regressions

None found. No assert failed for any reason other than the blocked daily POST.

## Check fixes

- **arcade-controls-sweep `--no-daily` still posted a public row.** Rekindle's `start` (used under `--no-daily`)
  opens "Daily Machine", the only layout its `toEnd` solver can solve, so the end card POSTs a rekindle daily
  (`jin-check`, score 16). Tonight it was caught by the preload (BLOCKED, no LEAK). Fix 50755efd: under `--no-daily`
  the sweep imports `scripts/lib/no-arcade-post.mts` itself, so the flag is a guarantee, not a mode choice.
  Not check rot: a leak in the flag, found by the preload.
  Proof (edesk, bare `arcade-controls-sweep.mts --no-daily https://ather.games rekindle`, no wrapper): `[no-arcade-post] armed`,
  `BLOCKED ... rekindle score 16`, no LEAK, `RESULT GREEN (1 cabinets)`.
- No check rot: no assert or locator went stale tonight.

## New tools (e6640dbd)

- `scripts/lib/no-arcade-post.mts`: preload; patches puppeteer-core `launch` so every page refuses /api/arcade POSTs
  (fetch / sendBeacon / XHR) in-page. Lives outside request interception, so it never collides with a check's own handler.
- `scripts/no-post-run.mts`: wrapper for where `--import` is not available (`tools/edesk-check.sh`).

## Not run / n/r

- Daily-board legs of m464, m466, m467, m469, m470, m474 (see the table): n/r by rule. Their POSTs carried the expected
  scores, so the client half is fine; the server half (row lands on the board) is unverified tonight.
- m462 / m465 / m470 / m480 also carry 390 legs (pre-M305); they ran as written and passed, no new phone legs added.
