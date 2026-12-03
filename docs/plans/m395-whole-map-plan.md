# M395 WHOLE-MAP PLAN: five city bands, 60% athercret, one path network

**Summary (read this first)**
1. The island is 36 km² of land, 12 x 9 km of 1 km tiles. It stays the same land. Five bands sit on it, one per canon climate region.
2. Each band is one huge Moglin city: 60% of its land paved in athercret. The other 40% is nature pockets.
3. Free-Moglin settlements, the Glade, Lingston and the node spots all sit in the pockets. Pockets are where you go to gather.
4. Every settlement gets 2 or more main paths. Paved roads run through the city, trails lead into the pockets.
5. Perf: cities stream in 256 m chunks. One instanced mesh per chunk, drawn only inside the fog ring. That adds about +20 draw calls.
6. Seven slices, each behind `?athercret=1`. s1 = the paving map and grey ground. **Two calls for you are at the bottom (calls 1 and 2).**

Sketch: `docs/looks/m395-2026-12-03/bands-sketch.png` (plan art, made by `tools/worldmap/m395/*.py` from the real tiles).

---

## 1. Audit: what the map is today

**Size and frame.** The Wilds are the whole continent's land in its Ather state (`wilds.ts:1-3`, `wilds-world.ts:1-12`). There are 67 streamed 1 km tiles at 4 m cells (`public/open/wilds/tiles.json`, tx -8..3, ty -5..3). That is **36.0 km² of land**, about 11 x 8 km, and the rim is 76 km around (`wilds-rim.ts:4`). World (x, z) maps to continent pixel (820 + x/10, 470 + z/10) on the painted map. Tile (0,0) is `first-wilds`. The game streams the keeper's tile plus its 8 neighbours (`wilds-world.ts:144`).

**Ground and zones.** There are 5 biome ids: water, shore, meadow, woods and rock (`wilds.ts:21`). By land cell the island is 80% meadow, 12% rock, 7% woods and 2% shore. `tools/worldmap/zone_wilds.py` stamps a zone on every 200 m node: meadows 493, trails 135, arid (the Scald) 112, springs 97, thicket 66, caverns 60. Four nodes fuse into one champion zone (`zones.ts`). Trees, crystals and stones come from the tile at parse time (`wilds.ts` generator). The owner can paint node zones (`node-zones.ts`). A parse-time `keepOut` removes nodes without renumbering their ids (`wilds-world.ts:55`, used by the M360 city).

**Path network.** `scripts/bake-wilds-network.mts` writes `network-s1.json`. Its settlements are at least one per biome and 1400 m apart. Paths are routed with A* on a 20 m grid and form a spanning tree plus a few loops. Today that is **11 settlements, 15 paths, 42.7 km**. Greg's stone has 3 links. Three settlements have only 1 link (Tansybrake, Betonydelve, Elderdelve), and Lingston is not on the network at all. `bake-path-profiles.mts` gives each path its height and each lot its pad. `relief.ts` sculpts the ground under them. `path-ribbons.ts` draws them as mitred ribbons. A settlement the owner moves gets a spur plus pads at load (`settlement-routes.ts`).

**Fixed places.**
- Greg's waymark (the arrival) is at (-300, 300) (`waymarks.ts:33`, `relief.ts:46`).
- Moonwell Glade is anchored at (-75, 140) (`moonwell.ts:15`). It is a FIXED settlement and the first one a keeper meets (`moonwell-glade.ts:3-7`).
- The first settlement M70 is built round the arrival (`first-settlement.ts`).
- Lingston / ATC is at (-1700, -1260) (`lingston.ts:15`) with a 50 m clearing. The M384 carnival sits in Lingston's frame (`carnival.ts`).
- Keeper gardens are their own fold scenes (`plot-scene.tsx`), not on the Wilds map, so paving cannot touch them.

**Per-season things.**
- The Fair's tents (`network.json` `tents`) are being retired into the Lingston carnival by M384 s2.
- The lost grounds (`lost-grounds.ts`) are 5 per season. They sit at 200 m zone squares away from paths, settlements, Greg and cities, and today `LOST_RULES.city` = 800 m keeps them OUT of cities.

**Tower city (M360, `?tower=1`, PAUSED).**
- `tower.ts` builds one seeded 6-floor tower, 55 m from Greg's waymark (`page.tsx:375`).
- `city.ts` builds an 8 m maze grid 7 cells out round it: 216 lots, 199 buildings and 934 parts in ONE InstancedMesh, with streets about 41% of the area.
- The parts are both the walker's solids and the render. Its footprint rides `keepOut`.
- Edesk reading at the gate: 136 calls (M360 s7). Density is about **9,000 lots per km²**.

**Perf baseline (M361, UHD 630, 1280).** The Wilds still at N0: 33.3 ms p50, **115 calls, 559k verts**. Fog ends at 200 m (day, low tier) and at 300 m on high (`sky-palette.ts:49`, `quality.ts:25`). Everything is drawn only inside `DAY.fogFar + 30` = 230 m (`draw-range.ts`).

**What is missing for M395.** There is no paving, no bands and no city outside the tower ring. The network leaves 3 settlements on a single link and Lingston off it. Nothing ties node spots to "nature you walk into".

---

## 2. The plan

### 2a. Bands on the real island (canon: `world/geography.md` Climate Summary, Magii d97857b)
The sketch draws the bands by these rules, so the build can bake them the same way:

| Band | Where on the island (sketch) | Land | Rule |
|---|---|---|---|
| **South**, Mediterranean | south lobe (Citadel's land) | 8.3 km² | south of continent y 540, outside the ridge |
| **The Spine**, Alpine | the N-S ridge plus its NW arm | 7.9 km² | smoothed height > 40 m on the main landmass |
| **Northwest**, temperate coast | west lobe and NW coast | 6.3 km² | nearest to the NW seeds |
| **Northeast**, tropical | NE islands plus the NE coast strip | 1.3 km² | islands, plus coast north of the east forest (call 1) |
| **East**, temperate forest | east block (Glade, Greg, Lingston) | 12.2 km² | nearest to the E seeds |

Mortal place names are used here only to locate land. No mortal name goes into the game (`wilds.ts:2`).

### 2b. 60% athercret per band
- Bake one cell grid at **64 m** over the island, about 8,800 land cells. Each cell has `band` and `paved` (0/1). Per band, pave the 60% of land cells with the lowest **nature score**. The score is woods/rock share + slope + seeded noise, smoothed so pockets come out as blobs and not salt-and-pepper. The sketch hits 60.0% in every band.
- **Forced pockets (never paved):**
  - the Glade, r 520 m. It is the green front door, and Greg's arrival sits inside it.
  - every settlement, r 200 m
  - Lingston, r 260 m (a keeper's hold, kept)
  - water and shore cells.
- Today's zones decide the pocket kinds. Thicket, springs and caverns are mostly pockets. Meadows and trails are mostly paved.

### 2c. The path network, three tiers (canon: "the path network", paths, trails)
1. **Main paths** link every settlement, the Glade/Greg and Lingston. Each place gets **at least 2 links** (the sketch's orange dashes add 4: Tansybrake-Greg, Betonydelve-Rushwarth, Elderdelve-Bryonydell, Lingston-Brambledelve). Same A* bake. Where a main path crosses paved cells it becomes an athercret **road**: an 8 m grey ribbon, raised kerb, flat grade. In pockets it stays a trail-width path.
2. **City streets.** Inside paved cells, each band has its own street grid angle (S 12°, Spine 35°, NW -20°, NE 0°, E -8°). Streets give way to main roads: a main road is always a clear avenue. Blocks are city.ts lots (2 lots back to back, 1-3 storeys).
3. **Trails** are unpaved and lead into nature pockets. Each pocket of 6 or more cells gets one trail from the nearest street to its heart. The pocket's nodes cluster at the trail end (the yellow dots on the sketch). This is "paths to explore for nodes".

### 2d. How the places slot in
- **Settlements:** free Moglins, always in pockets. Plan 2-4 per band, about 15 in all (11 today).
- **The Glade + Greg:** the one big green pocket in the East band, never paved.
- **Lingston + carnival:** a kept pocket.
- **Gardens:** off-map folds, untouched.
- **Tower city:** becomes the East band's first district, on the nearest paved cell 600 m or more from the Glade, about (-600, 420) (red triangle on the sketch). Later, 2-3 towers per band on plazas.
- **Lost grounds:** move INTO the city bands. The rule flips from 800 m away from cities to "on a paved plaza cell, 220 m or more off a main path".

---

## 3. Perf and memory budget (stays buildable on the edesk)
- **Never the whole city at once.** 21.6 km² paved x ~9k lots/km² = about 195k buildings, or 900k parts (about 25 MB). So it is generated **per 256 m chunk**, on demand, from the seed (pure, like `city.ts`). Keep at most 16 chunks: the fog ring plus one ring. Drop on the same rule as the tiles.
- **Draw:** one InstancedMesh per chunk. The instance count is cut to the 230 m ring and re-picked every 12 m (`draw-range.ts nearOf`, `RELAY_M`). At 60% paving the ring holds about 900 buildings, about 4.2k parts and about 50k tris. On high (300 m) that is about 9k parts.
- **LOD:** an enterable shell (about 10 parts) collapses to its one filler box beyond 80 m.
- **Budget, against a flag-off reading from the same session:** Δcalls ≤ +25, Δverts ≤ +200k, Δframe p50 ≤ +4 ms, heap after a 5-minute walk ≤ +40 MB.
- **Collision:** chunk lots become walker solids only within 60 m. Use the bucketed shape, and keep in mind the M360 s6 bucket-mates bug.
- **CPU:** chunk generation is sliced like `parseWilds` (`wilds.ts:84`), at 4 ms or less per frame. Paving and pocket nodes ride the existing `keepOut` (ids stay stable).
- **Fewer nodes, not more:** paving removes about 60% of today's trees and crystals on paved ground. Pocket nodes are packed denser, so the island keeps 70% or more of today's node count and the parse gets cheaper.
- **Map:** the band/paving raster is a baked image of about 170 x 120 px for the fold map and minimap. It is never geometry.
- **Readings only on the edesk.** Quote calls and tris. Quote fps only next to a garden reading from the same session.

---

## 4. Slices (each behind `?athercret=1` until your look; flag off = today byte for byte)
| # | Slice | Check |
|---|---|---|
| **s1** | **Athercret map.** Bake `athercret-s1.json` (band + paved per 64 m cell). Paved ground is drawn athercret grey, with no trees or crystals on it (keepOut). Fold map and minimap overlay. | unit: 60±2% per band, forced pockets never paved, flag-off parse digest unchanged. Edesk 1280: walk west from Greg, the ground turns grey 500 m+ out. calls/tris vs flag off |
| s2 | **Path network v2.** Every place gets 2+ links. Paved stretches become 8 m athercret roads (ribbon), pocket stretches stay paths. | graph test (connected, min degree 2). Edesk courser run along a road |
| s3 | **City blocks streamed.** `city.ts` becomes `cityChunk(cx, cz)` over paved cells: band street angle, lots, LOD, instanced per chunk, solids within 60 m. | city-chunk.test (deterministic, seams meet, no lot on a road or pocket). Edesk perf ladder at 3 spots, inside the §3 budget |
| s4 | **Trails + node pockets.** A trail into every pocket of 6+ cells. Node clusters by band kind (Spine crystal beds, East forest, NW springs...). | every pocket has a trail plus N nodes; island node count ≥ 70% of today |
| s5 | **Places.** Settlements baked into pockets (2-4 per band). Lost grounds move into city plazas. City Hollow density on the M361 cap. | placement tests; lost-grounds check re-run |
| s6 | **Towers fold in.** The tower city becomes the East first district, then 2-3 towers per band. `?tower=1` is retired. | the M360 tower check at the new site |
| s7 | **Season + look.** Per-fold seed, band looks (call 3), map legend, @lark labels. Flip to default after your look. | full edesk walk, all 5 bands |

---

## 5. Calls for Alex (multiple choice)
**Call 1 (top). Band borders?**
- A) As sketched: the 5 climate regions on the real land. The NE tropical band = islands + the NE coast strip (1.3 km², small). *(recommended: canon geometry)*
- B) Tropical takes the whole north-east quarter (about 5 km²) and East shrinks.
- C) Tropical = the islands only.

**Call 2 (top). Where to start?**
- A) s1-s3 over the whole island at once.
- B) East band first, round the Glade and the tower city. One more band per slice after that. *(recommended: smallest playable, perf proven on one band)*
- C) Map overlay only, then decide.

**Call 3. City look per band?**
- A) One graybox kit everywhere. A band differs only in colour, height mix and street angle. *(recommended for now)*
- B) A kit per band from the start.

**Call 4. Seasons (canon leaves this to Jin/Alex, `game/ather-story.md` "whether the cities return each season")?**
- A) Bands stay fixed. Each fold re-seeds the streets, pockets and settlements. *(recommended)*
- B) Everything re-seeds, bands too.
- C) Cities are the same every season.

**Call 5. Tower city?**
- A) Moves to the East band's first district, about 600 m west of the Glade. The Glade pocket stays green. *(recommended)*
- B) Stays at Greg's arrival.

## 6. Canon gaps (for Magii, not invented here)
- **The Scald (the northern badlands)** is not a row in the Climate Summary, and `geography.md` files it under The East. The sketch leaves it inside the Spine and East bands. Which band holds it?
- **Names** for the five cities/bands, if they get any. The plan uses plain direction labels only. Any name the game shows = Magii, then @lark.
