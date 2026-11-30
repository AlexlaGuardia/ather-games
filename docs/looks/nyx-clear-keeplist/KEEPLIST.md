# Nyx keep-list dry run (M322, audit N0) — 2026-11-30

Data only. No game code changed, no build. Source: the game's own code run in node
(`count.mts` beside this file: `planTowns` via `cachedPlan`, `doorsCached`, `marketFor`, `lotsForSale`,
`talkersOf`, `SHIPYARD_PLOTS`, `makeOfTown`) against `public/open/continent.json` at HEAD, plus a READ-ONLY
read of prod's save mirror (`data/accounts.db › saves`, `sqlite3 -readonly`) and of `data/builder/nyx/draft.json`.

## Headline

- **32 places, 1,109 code-built buildings, 138 E-doors** (of which 47 are market lots for sale = deed cards).
- **Owned on prod: 0 market lots, 0 deeds, 0 bought shipyards.** 12 accounts have an open-world save mirrored
  (15 save rows); only one has a tycoon record (`owned: []`) and one a trade ledger (`deeds: 0`, no `shipyards`).
  No `open.deed.plot:*` or `open.garage:*` key exists in any save. Kael's yard is not "owned" data at all:
  `ownsShipyard()` always answers yes for `front:shipyard` (inherited, price 0).
  Caveat: the mirror holds signed-in accounts only; an anonymous player's localStorage is invisible to the server.
  Clearing towns breaks no one's purchase on the server side.
- **Builder zones in Nyx: 1** (`m317-venue`, Fernhollow, concert stage, 27 parts). Nothing else Alex has built
  in Nyx stands inside a town.
- **Where the code-built cost is:** Veradyn 195, Gale Haven 186, Citadel 168 = 549 (half of all buildings).
  The 17 villages are ~21-36 each (466). Rune Hold is only 38 but holds 16 of the 138 doors and 26 checks.

## Why cuts are per town, not per building

Doors bind in a fixed order to "the next free building" (`business/doors.ts › doorsOf`): market lots first
(`marketFor`, by rim score), then authored fronts, then runesmith (nearest heart), smokehouse (nearest heart),
gun shop, shipyard (farthest), courser yard (farthest), courser lot, Co. office (nearest the civic hall),
corkhouse (nearest the shipyard), manatech (nearest heart). Lot ids are `town:x:z` of the building centre.
Remove one building and every later door in that town can hop to another building. So a town is either kept
whole (generated) or cleared whole, and a cleared town's doors must be re-hung on Alex's builds
(the zone `tag`/`onShop`/`onSupplier` path already exists for builder zones).

## Per place

| Place `id` | kind | buildings | doors | what the doors open (front doors open ShopPanel unless noted) | door-folk | courser lot / station / shipyard / ferry / cavern / zone | owned lots + deeds on prod | checks that name it (`scripts/<x>-check.mts`) |
|---|---|---|---|---|---|---|---|---|
| Kettlemoor `unnamed-village-0` | village | 29 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, cafe) | - | - | 0 | - |
| Gullreach `unnamed-village-1` | village | 27 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, kitchen) | - | - | 0 | - |
| (unnamed school) `unnamed-school-2` | school | 1 | 1 | smokehouse | - | - | 0 | - |
| Veradyn `veradyn` | city | 195 | 8 | Barrier runesmith (talk, then RunesmithPanel); smokehouse, gun shop, courser yard, courser lot; 3 market lots for sale (deed card: cafe, manalic_shop, kitchen) | Barrier Temple runesmith | Barrier Temple isle; ferry; courser lot (Spindle); shipyard plot on an isle (300k) | 0 | builder-overlay, road-sculpt, shipyard-dock, shipyard-plot, veradyn-ferry |
| Gale Haven `gale-haven` | city | 186 | 6 | smokehouse, gun shop, courser yard; 3 market lots for sale (deed card: manalic_shop, cafe, kitchen) | - | port: piers, cranes, Wet Market stalls, Sky Port towers; shipyard plot 390 m N (250k) | 0 | nyx-rinning, shipyard-dock, shipyard-plot |
| Stonebarrow `unnamed-village-5` | village | 26 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: mine, farm) | - | - | 0 | - |
| Reedwater `unnamed-village-6` | village | 25 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, cafe) | - | - | 0 | - |
| Ashfeld `ashfeld` | settlement | 68 (1 authored) | 7 | smokehouse, gun shop, courser yard, courser lot; 3 market lots for sale (deed card: mine, farm, kitchen) | - | Fallen Cap hall (own interior); courser lot (Grimbold) | 0 | courseryard, foot-solids, gunshop, m178s2-sight, m73-chain, trade-co, vessel |
| Driftmoore `driftmoore` | village | 0 | 0 | - | - | - | 0 | - |
| Saltcombe `unnamed-village-9` | village | 35 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, kitchen) | - | - | 0 | - |
| Galecrest `unnamed-school-10` | school | 1 | 1 | Wind runesmith (talk, then RunesmithPanel) | Wind School runesmith | - | 0 | - |
| The Moldy Boulder `the-moldy-boulder` | school | 3 | 3 | Earth runesmith (talk, then RunesmithPanel); smokehouse, gun shop | Earth School runesmith | - | 0 | - |
| Millbrook `millbrook` | village | 36 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, kitchen) | - | - | 0 | trade-co |
| Shoalhaven `shoalhaven` | settlement | 40 | 6 | smokehouse, gun shop, courser yard; 3 market lots for sale (deed card: farm, kitchen, cafe) | - | - | 0 | - |
| Helga's Hut `helgas-hut` | spot | 1 | 1 | smokehouse | - | - | 0 | - |
| Windle `unnamed-village-15` | village | 21 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: mine, farm) | - | - | 0 | - |
| Eyuun's Shack `eyuuns-shack` | spot | 1 | 1 | smokehouse | - | - | 0 | - |
| Copperlee `unnamed-village-17` | village | 26 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: mine, farm) | - | - | 0 | - |
| Rincrest `rincrest` | school | 1 | 1 | Water runesmith (talk, then RunesmithPanel) | Water School runesmith | - | 0 | - |
| Michivile `michivile` | village | 28 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, cafe) | - | - | 0 | - |
| Verdant Ruins `verdant-ruins` | school | 2 | 2 | Life runesmith (talk, then RunesmithPanel); smokehouse | Life Temple runesmith | - | 0 | - |
| Rune Hold `rune-hold` | settlement | 38 (10 authored) | 16 | Forgelight Inn; Kindled Mug; Spirit Corner; Eyuun's Bookstore; Smithy; Travelers Station (Veyra talk first when due); Kael's Shipyard; Corkhouse; Manatech shop (Hollis talk; owner + ?ship=gate only); smokehouse, gun shop, courser yard, courser lot; 3 market lots for sale (deed card: mine, smithy, manalic_shop) | Veyra | Travelers Station field + walk; courser lot (Ashcombe); Kael yard plot 100 m above town (inherited; opening chain) | 0 | continent-stance, cooking, corkhouse, courserlot, decor-shop, destination-map, foot-solids, interact, m100-map-zoom, m108-repair, m126-continent, m145-m212, m146-first-steps, m181-map-doors, m251-director, m316-shop, m73-chain, market, shipyard, shipyard-dock, shipyard-garage, shipyard-plot, shop-doors, trade-co, trail, water |
| Passage `passage` | site | 0 | 0 | - | - | Passage Market cavern + its in-cave gun shop (cavern.ts); no town buildings | 0 | courser-audio, gun, map, vessel, void |
| Thornwick `thornwick` | village | 28 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, kitchen) | - | - | 0 | - |
| Fernhollow `unnamed-village-24` | village | 28 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, cafe) | - | m317-venue builder zone (concert stage, 27 parts): the only Nyx builder zone | 0 | m317-venue |
| Tidewick `unnamed-village-25` | village | 30 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, kitchen) | - | - | 0 | - |
| Ambervale `unnamed-village-26` | village | 30 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, cafe) | - | - | 0 | - |
| Starforge `starforge` | landmark | 0 | 0 | - | - | landmark only, no buildings | 0 | destination-map, shop-doors |
| Sedgefield `unnamed-village-28` | village | 27 | 5 | smokehouse, gun shop, courser yard; 2 market lots for sale (deed card: farm, cafe) | - | - | 0 | - |
| Citadel `citadel` | city | 168 (2 authored) | 10 | Enchant Temple (Idony talk; Idris through her); Ather Trading Co. (Clerk talk, then contract board); smokehouse, gun shop, courser yard, courser lot; 4 market lots for sale (deed card: manalic_shop, cafe, smithy, kitchen) | Idony, Clerk | heritage wall; civic hall (no door); courser lot (Vantorre); shipyard plot 560 m S (400k) | 0 | decor-shop, door-folk, errand, idris, m115-s2, m152-twins-live, m205-market, m228-exchange, m93s4, runesmith, shipyard-dock, shipyard-plot, shop-doors, trade-co |
| Redstair `unnamed-school-30` | school | 7 | 4 | Fire runesmith (talk, then RunesmithPanel); smokehouse, gun shop, courser yard | Fire School runesmith | - | 0 | born-moonwell, errand, runesmith, trail |
| Star Temple `star-temple` | spot | 1 | 1 | Star runesmith (talk, then RunesmithPanel) | Star Temple runesmith | - | 0 | runesmith |

Notes on the table:
- "doors" counts every E-door doorsCached returns (market lots included). Generic doors: smokehouse in 26 of the
  29 places with buildings (the 3 one-building seats give theirs to the runesmith), gun shop in 22, courser yard
  in 21 (Rune Hold's goes after Kael's yard), courser lot in 4 (one per make).
- Driftmoore, the Passage and Starforge plan 0 buildings (Driftmoore: no buildable ground in its disc).
- Checks column = a grep of 480 `scripts/*-check.mts` for the place id, its name and its door keys. Generic
  checks that loop every town (shop-doors, runesmith, smokehouse/gun shop sweeps) also break wherever a door
  disappears; the Rune Hold / Citadel rows are where the hard-coded asserts live.

## Recommended keep list

1. **Rune Hold core** (10 authored grid buildings + the 6 storefronts) and **Travelers Station** field + walk:
   the opening chain (m73-chain, m146-first-steps, m251-director) and 26 checks live here.
2. **Kael's yard** (`front:shipyard` door + its 100 m plot above town): inherited, the first weapons and the
   broken ship; load-bearing for the opening chain. Keep the Corkhouse with it (placed "by the shipyard").
3. **Citadel's Enchant Temple + Co. office** (Idony, Idris, the Clerk's contract board): 14 checks; a canon place
   each. Keep the doors even if the generated city around them goes.
4. **Clear everything else generated** (the ~1,050 houses: Veradyn, Gale Haven, the Citadel's generated rings, the
   17 villages, the school seats' single buildings) for Alex to rebuild. Zero owned lots means no refund path is
   needed. Keep the non-building systems (Veradyn ferry, Gale Haven port/Sky Port, the Passage cavern, the
   Fernhollow venue zone): they are not buildings and nothing in them is a door that "hops".

## Questions for Alex (multiple choice)

1. **What stays in Rune Hold?**
   a) core grid + storefronts + Station + Kael's yard + Corkhouse (recommended) · b) only the Station + Kael's yard ·
   c) clear all of Rune Hold, I rebuild it, doors move onto my builds
2. **The other three cities (Veradyn, Gale Haven, Citadel = 549 buildings)?**
   a) clear the generated houses, keep the canon doors (Enchant Temple, Co. office, runesmiths) on stand-in
   buildings until I rebuild (recommended) · b) clear them whole, doors wait for my builds · c) keep them as they are for now
3. **The 17 villages + 7 school/spot places (~490 buildings, every one with a smokehouse / gun shop / courser yard)?**
   a) clear them; the generic shops come back only where I build one (recommended) · b) keep the shop buildings,
   clear only the houses · c) leave villages untouched this round
4. **Market lots (47 for sale, 0 owned)?**
   a) retire the generated lots with the houses; deeds come back as builder-zone lots later (recommended) ·
   b) keep the deed market on whatever generated houses survive · c) pause the deed market entirely
5. **Shipyard plots outside town (Gale Haven 250k, Veradyn 300k, Citadel 400k; none bought)?**
   a) keep them, they are plots not town buildings (recommended) · b) remove them with their towns · c) keep only Kael's
6. **Checks that assert cleared towns?**
   a) retire/rewrite each one in the same slice that clears its town (recommended) · b) keep them red as a to-do list ·
   c) clear first, fix checks in one sweep after
