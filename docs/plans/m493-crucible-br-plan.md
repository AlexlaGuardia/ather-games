# M493 s1: the Crucible battle royale map (plan, no code)

Alex 12-06: *"start the crucible map so we can start testing the battle royal... host bubble idea... sections of each floor...
a pretty massive map that splits the teams evenly into four sections and then they have to navigate the map to reach the top...
but im sure we have all this already"*. sprites-M493s1, 2026-12-07. Desktop only.

## 1. What we already have (audit)

**Canon already wrote most of the shape.** `game/pyramid-zero.md` (Pyramid Zero, Lazerin's Crucible):
- **80 enter: 20 doors, 4 a door, 4 sides x 5 doors.** Team = the chord = **4** (ruled 11-26). AI backfills to 80.
- **3 combat floors + the Vault, no fourth** (ruled 08-03). L1 **The City** = *four massive chambers* (your four sections,
  already canon). L2 **The Dawn** = one massive open area. L3 **The Throne** = palace arena + the Three Puppet Guards.
  **The Vault** = wooden door, Lazerin, prizes, not a combat floor.
- **The ring is the airlocks** (ruled 08-03): 5 min a floor, then the airlocks seal and the pressure drops (damage).
  Every squad alive that climbs before the seal goes up. "Last team standing" = the whole Crucible, decided in the Throne.
- **No load screens, seamless ascent** (design brief): the whole pyramid is loaded at once, floors stacked, not warps.
- Seasons: each season is ANOTHER host's Crucible, its own map, battle royale (`two-lines-two-games.md`). Map design,
  BR rules, party size = Jin's.

**Code that exists:**
| piece | where | state |
|---|---|---|
| match clock (glyph 20 s, 3 x 300 s floors, warn 45 s, pressure 4 dps, vault 120 s) | `shimmer/play3d/crucible-phases.ts` + test | pure, reusable. Still says 60 / 3 and calls the match shape an OPEN gap: stale, it was ruled 08-03 |
| 20 doors + spawn spots from the map size | `play3d/crucible-entrances.ts` + test | pure, reusable, 3 a door |
| roster 60 + bot brains in lockstep (seeded) | `play3d/crucible-bots.ts`, `crucible-fleet.ts` + tests | pure, reusable, 60 -> 80 |
| prize / payout | `play3d/crucible-prize.ts` + test | pure |
| the arena | `world/tilemap.ts` CRUCIBLE (generated 40x30 tile grid) | ONE flat floor in the OLD play3d engine, station south door, owner-only |
| host bubbles | `open/shared/zone-owner.ts` (M348, default ON 12-02) | 200 m Wilds zones, first-in owns, rank handover, ZONE_MARGIN 30 m. Pure; zone = node cell |
| stacked floors + stairs | `open/ather/tower.ts` (M360) | Box-kit generator: slabs, offset stair cores, collision = render (1 draw call). Proves the open world can stack floors |
| chord / relay | `open/shared/chord.ts` CHORD_SEATS 4, `/root/shimmer-server/lobby.py` SEATS 4 | a room holds ONE chord |
| keeper-vs-keeper damage | M454 | NOT live; parked "until Crucible PvP" |

**Missing:** a multi-floor Crucible map in the open-world engine · a MATCH room (many chords in one relay) · PvP damage ·
host bubbles keyed by floor SECTION instead of Wilds cell · 80-roster bots in the open world · airlock geometry.

## 2. The map (graybox proposal, build-side numbers)

Whole Wilds = 12 x 9 km. The Crucible is small and dense on purpose (5 min a floor): ~0.33 km2 of floor, 80 keepers.

```
 L1 THE CITY  400 x 400 m  (4 chambers ~180 m + a 40 m sealed core)      L2 THE DAWN  320 x 320 m, one open area
 +-------------------+---+-------------------+                            +-------------------------------+
 |  NW chamber   d d d d d  NE chamber       |  d = door (5 per side)     |  NW      (^)        NE        |
 |  (side N doors)   |   |                   |  ^ = airlock stair up      |   (^)               (^)       |
 d     ruins         ^ C ^      ruins        d  C = core: sealed,         |          [T]                  |
 d                   |   |                   d      the stair shaft       |  (^)      ^         (^)       |
 +--------^----------+ C +---------^---------+      to L3 sits above it   |          4 stairs up to L3    |
 d        ^          | C |         ^         d  each chamber: 2 stairs    |   (^)    at the centre  (^)   |
 d     ruins         ^   ^      ruins        d  on its inner walls,       |  SW                 SE        |
 |  SW chamber       |   |    SE chamber     |  landing on L2's ring (^)  +-------------------------------+
 |               d d d d d                   |                            L3 THE THRONE 160 x 160 m: palace, 3 Guards,
 +-------------------+---+-------------------+                            the wooden Vault door at the back. L4 = Vault room
```
- **Floor heights** ~30 m (Dawn needs a "sky"), total ~100 m. Built like `tower.ts`: a pure generator `crucible-map.ts`, Box kit
  = collision + one instanced draw; City ruins reuse the M360 city-lot kit (1-3 storey shells). Seeded, so a season is a seed + rules.
- **Four sections a floor.** L1 = the 4 chambers (walls). L2 = 4 quadrants with no walls (sections are a NETWORK cut, not
  geometry). L3 = one section (small, the finale). The 20 squads split 5 per chamber, one squad per door: canon's 4 sides x 5 doors
  IS Alex's "split evenly into four".
- **Climbing.** Airlock stairs are the chokepoints. L1: 8 stairs, all on the chambers' INNER walls, so every squad walks toward the
  middle and meets the neighbours. Each lands on L2's outer ring, offset (tower rule: no straight shaft). L2 -> L3: 4 stairs at
  the centre, so the Dawn converges. L3 -> Vault: the wooden door, opens only when one squad is left (canon: the last team standing is decided in the Throne).
- **Ring / closing.** Canon's: each floor's airlocks seal on the clock and the sealed floor drains (pressure dps ramps). No
  shrinking circle in v1; the floor IS the circle. Clock from `crucible-phases.ts` as is.

## 3. Host bubbles on floor sections

Reuse `zone-owner.ts` rules with SECTION ids (`L1.NW` ... `L2.SE`, `L3`) instead of Wilds cells:
- the best-ranked real keeper standing in a section OWNS it: their client runs that section's bots and hazards and broadcasts them;
- crossing (a stair, a chamber wall gap): ZONE_MARGIN-style hold, then handover to the best-ranked keeper still in it, fight
  carried over from the last snapshot (exactly the M348 path);
- a section with no real keeper: the MATCH host (rank 1) runs it at a coarse rate, bots there stay on the seeded fleet brains;
- ONE ledger stays with the match host: who is alive, which floor sealed, kills, the winner (like party-host.ts's world state).
- Needs a **match room**: the relay lets 4 chords (16 keepers) share one room for testing; 80 real is not a goal for v1.

## 4. How a test match starts

`/shimmer/open?crucible=1` (owner-only, no Wilds loaded, saves untouched): loads the pyramid, drops your chord at a door,
fills the other 19 squads with bots (`&squads=4` = only 4 squads, one per chamber, for perf), `&floorSec=90` shortens the clock.
2-4 real keepers = the same URL on 2-4 profiles in one match room (`&match=<code>`). Proof runs on the EliteDesk only.

## 5. Build order (one slice each, each with a pure test)

- **s2** `crucible-map.ts`: L1 City graybox (4 chambers, 20 doors, 8 airlock stairs, core). Test: every door walks to a stair.
  `?crucible=1` solo walk. Fix the stale 60/3 + "open gap" comments in crucible-phases.
- **s3** stack L2 Dawn + L3 Throne + Vault room, seamless stairs; airlocks animate shut on the clock; pressure damage; HUD timer.
- **s4** bots: port roster/fleet to 80 / squads of 4, spawn per door, hunter AI on the floor; `&squads=4` perf reading (edesk calls/tris).
- **s5** PvP damage inside the Crucible only (unblocks M454 there; 40% mana-skin rule applies).
- **s6** match room on the relay (several chords) + section ownership + handover; 2-profile edesk check.
- **s7** Throne: the Three Puppet Guards graybox + wooden door + win/lose + prize (port crucible-prize).
- **s8** Alex playtest (2-4 keepers) -> tuning table. Art (gold/grey light, airlock prop) only after.

## 6. Questions for Alex

1. Which Crucible is this test map? A) Pyramid Zero (Lazerin's; canon floors City / Dawn / Throne) B) a new season's Crucible
   (needs Magii to author its host first) C) an unnamed graybox now, decide later
2. Floors: A) canon's 3 combat floors + Vault B) more floors for "massive" (only lawful for a NEW season's Crucible; Magii rules)
3. First test size: A) 4 squads of 4 (one per chamber), bots fill seats B) full 20 squads of 4 = 80 with bots C) 2 squads
4. Heal on climbing a floor: A) mend ~60% of missing hp (Nolmir's ascent rule) B) none C) full heal
5. The Throne's clock ends with 2+ squads alive: A) the Throne seals too and the pressure finishes it B) the Guards turn on the
   survivors until one squad is left C) no clock on the Throne, fight to the last squad
