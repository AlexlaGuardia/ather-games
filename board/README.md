# BETA — the one finish line

> Started 2026-11-16 by Jin (play `a19fe9a2`) when Alex asked for an AFK hive with a main goal. **DRAFT: Alex edits this.**
> GBOARD records what was built. This file records what is still missing before a stranger can play. The hive works THIS
> list while Alex is away and nothing else. A row closes when its check passes ON PROD, never because a note says it does.

## Milestones (legacy notes)

> **Order for 11-17 (Alex away, check-ins ~2 h):** ~~M2/M3~~ ✅ → ~~M7~~ ✅ → ~~M6a~~ ✅ → ~~M11~~ ✅ → ~~M12.1~~ ✅ → M6b (prospect-check FAILS on prod: no aim, empty bag) → M12.2 → M6d → M5 played → the
> check-suite chore between rows. M6c: the hub checks a strangers' Wilds fight EXISTS before dispatching; if it needs
> building, it is an ask, not a row. M1's remainder is 🔒 (birth wheel), so skip it.

Status: ⬜ open · 🟨 partly · ✅ check passes on prod · 🔒 needs Alex (look / feel / canon sign-off; the hive parks it and moves on)

> ✅ rows are collapsed to one line (2026-11-21, so the hive's reads stay small); their full text, checks and notes live in `BETA_ARCHIVE.md`. Grep it for history; never read it whole. When a row goes ✅, move its full text there the same way.

## What beta means

A stranger lands on **ather.games on their phone**, makes a keeper, and plays the **first hour of the open world**
(the first errand, rinning, prospecting, a fight in the Wilds, a business) with **no dead ends, no lost save, no errors**.

**In scope:** the open world (Ather plot, the Wilds, the continent, its towns). **Shelved, not beta:** Nolmir, the arcade
cabinets, the Starforge ticket. They stay live but are not worked on; repurpose later (Alex 11-16).

**A "coming soon" door is not a dead end** (the Thistledown Fair's "still pitching", the Station's "Not running yet").
A dead end is a step the game points you at that cannot be done. Do not build a feature to close a coming-soon door.

## M12 spec: the keeper roster (Alex 11-17, from the M7 save-loss finding)

**Belongs to the KEEPER** (swaps with the character): birth rune, learned runes + skills, worn gear, the hotbar AND the whole
inventory/pack. **Belongs to the GARDEN** (the cluster; one per account, shared by every keeper on it): the plot, Moglins,
storage, Marks, deeds/businesses, journal progress, explored map, forestry/prospecting world state.
Canon RULED 11-17 (athernyx 8d3ada7): a player-side convenience; unplayed keepers have no in-world state; one tends at a time; cap ~8.

Steps (one worker each, in order; each keeps `beta-m7-saves` green):
1. ✅ **11-17 `88dcf26a`, live, beta-m7-saves PASS on prod.** **Scope the keys.** Today the open world's pack / hotbar / loadout live in UNSCOPED `open.*` keys (keeper-local.test's
   "unclassified key" red lists them all). Move keeper things to keeper-scoped keys and garden things to account-scoped keys,
   with a one-time migration that MOVES (copy then delete, never delete first) today's data into keeper #1. keeper-local.test green.
2. ✅ **11-17 `512cbad5` (module + 23 tests; inert until step 4 calls it, ships with it).** **Roster storage.** An account holds keepers `[k1, k2, …]` + `active`. Today's keeper = k1. Swapping = change `active`
   and re-read; garden untouched.
3. ✅ **11-17 `411d8cc2`, live in `5b3edbad` (keeper-prompt 32/0, beta-m7-saves PASS on prod; panel served on prod). Look not yet judged (🔒 Alex); real Google sign-in path untested.** **The sign-in prompt.** Anonymous keeper + an account that already has keepers → a panel: "Add this keeper to your
   roster?" Yes = it becomes a new roster entry; No = it stays on this browser, untouched (never deleted). Account with no
   keeper → adopt silently (live since d8b72da4).
4. ✅ **11-17 `578abec9`, live: beta-m12-swap PASS on prod (new keeper → birth → swap back, rune + pack byte-identical, garden unchanged, 0 errors). Look 🔒 Alex.** **Swap UI.** A keeper list (character panel or options) to switch, and "new keeper" opens the birth ritual. Character
   creator rework = later (Alex).
5. ✅ **11-17 REAL TWO-DEVICE RUN PASSED (Alex): desktop pushed rev 1 → phone took the lease and reloaded once with his keeper → back on desktop via 'Playing on another device. Continue here?' (Alex: likes the message), lease home, rev 10.** LIVE in `3e270e49` (client `fc45f29d` + `be3455ba`, hub a9c92710): `beta-m12-cloud` PASS on prod (anon = off, no call; faked session = lease 401, nothing adopted), `beta-m7-saves` PASS, open-cloud-core.test 29/0 (two fake devices + CAS). Remains: the REAL two-device run (Google sign-in can't be scripted): Alex opens his main device first, then a second; hub reads the `saves` row (game 'open'). No restore-from-backup button yet (hub restores by hand).** **Cloud save.** Design `docs/M12-cloud-save.md` (serb, 74c8c713), **APPROVED by Alex 11-17 with all four defaults**
   (server wins + local backup, cap 8, Marks in wallet, settings per device). Server side = serb (db + /api/saves/open),
   client side (cloud-sync open path) = Jin. Builds after steps 1-4.

## How the hive works this list (AFK mode, agreed with Alex 11-16)

**Start of day: Alex types `/loop /hive` in ONE fresh window.** The playbook is `~/.claude/skills/hive/SKILL.md`.
- **Hub (Opus, self-paced loop):** owns this file. Each tick: checkpoint due? → messages → review a returned worker
  (diff, its check, then `coord build` and the row's check ON PROD, flip the row) → else dispatch the next row.
- **Workers (Sonnet subagents, one at a time):** a FRESH one per row, so nothing ever needs clearing. Builds on devwin
  `world` (:3201), proves the row's check, commits by pathspec, reports, ends. Never deploys.
- **Checkpoints 11:00 / 13:30 ET:** the hub wraps (rows true, SHIMMER_SESSION, cortex), pushes "ready to clear", stops.
  Alex: `/clear`, then `/loop /hive`. It boots from files and loses nothing. **18:00:** final wrap + the day's summary.
- **Magii:** her own window if Alex opens one. Canon gaps go to CANON_GAPS.md + dbr + the queue below; the row parks.
- **A row closes on the hub's prod check, never on a worker's report.** The worker proves it on its devwin; the hub
  builds, re-runs the row's check against ather.games, and only then flips the row.
- **Never waits on Alex:** a 🔒 row goes to the queue and the next row is taken. A row that fails twice is ⛔ blocked.
- **Rules:** only rows on this list. No new systems, no lore, nothing public. Canon gate + tests before every build.

## Nyx side: parked todo list (Alex 11-26: stay Ather for now, jot Nyx ideas here; the hive does NOT work these until Alex opens Nyx)
- 11-26 Alex: **ROAD INFRASTRUCTURE FIRST** ('i would like to get a real road infrastructure inplace before i landscape anymore'): a real road network between POIs before more landscaping
- 11-26 Alex: **ROADS AS COURSES** ('the roads betwean poi's are really long.. made them into courses the player could take some crazier than others and some just for cruising'): the long POI-to-POI roads double as driving courses, some wild, some cruising; the side's identity = the need for speed
- 11-26 Alex (in progress, his hands): flattening all the cities in the World Builder; LATER remove all the fake buildings
- Already on the board, Nyx-side: M49 deeds inside shipyards/shops · M80 E = get in the car · M115 suppliers · M108 Kael's ship gate · M128 settlement infections · M58 Nyx ground layers + ribbons (opt-in)
