# M395 v2 / M396: the Ather's own map, and SPIRIT MEADOWS first (Brightstead)

**Summary (read this first)**
1. The Wilds get a NEW landmass, not the Nyx continent: **36.0 km² of land, 10.6 x 6.0 km**, the same scale as today. Six regions, one per zone: Spirit Meadows 8.0, Wooded Trails 6.5, Arid Fields 6.0, Twilight Thicket 5.5, Mana Springs 5.5, the caverns 4.5 km².
2. Spirit Meadows sits in the middle and touches four regions. The caverns are the far NE corner, and the sealed door is at its tip. That corner is the end of the trip.
3. **Greg's stone, the Glade and Lingston keep their exact world coords** (anchor invariants). The new land is drawn round them, so the tutorial, the Glade, the ATC and the carnival code do not move.
4. **Brightstead** fills 60% of the Meadows (4.8 km² athercret). It is 1.5 km north-east of Greg. Its core (650 m) has a plaza and the tower landmark. Five other districts sit round it. Six pockets (3.2 km²) hold Goldwood, Raw + Violet nodes and 3 free-Moglin settlements.
5. Everything sits behind **`?wilds2=1`**, and flag off is today byte for byte. The switch costs one base path resolver, a new bake dir, a new edits file and a new network bake. About 30 v1 tests stay on v1 data.
6. Seven slices (s1 landmass ... s7 look), each with a check. **4 calls for you at the bottom.**

Sketches (plan art, from `tools/worldmap/m396/{land,meadows}.py`, seed 396):
- `docs/looks/m396-2026-12-03/ather-map-v2.png`: the whole new landmass, the 6 regions and the trunk of the path network. Faint squares = the v1 1 km tiles, for scale.
- `docs/looks/m396-2026-12-03/spirit-meadows.png`: the biome up close. It shows the paving, Brightstead, the pockets, trails, nodes, settlements and the first-10-minutes route.

Canon used: `glossary.md:69` (amended 12-03: the Wilds get their own map, six zone regions, one city each) · `glossary.md:212` (Brightstead) · `CANON_GAPS.md` M395 blocks (athercret = the cities' cloud paving at 60%; the path network built by the cities; Glade = front door; kept gardens survive) · `game/shimmer-geography.md:204-213` (zone trees) · `CANON_GAPS.md:162` (crystal zones: Meadows = Raw + Violet) · `game/shimmer-geography.md:1147` (Meadows mist: Lepara, Dewbear, Vulnyx, Hovari) · `glossary.md` (the cities now hold Hollows).

---

## A. The new landmass

### A1. Shape and regions (`ather-map-v2.png`)
- One main island with a rough coast, plus a few islets. Built from seeded blobs under each region plus fbm noise, cut at the level that gives exactly 36.0 km² (`land.py`). The real bake replaces the sketch's 25 m raster with a 4 m relief field, made by the same exporter recipe (A4).
- Regions are a noise-warped weighted Voronoi, with weights tuned to the target sizes:

| Region | Land | Where | Neighbours | Ground (canon trees / crystals) |
|---|---|---|---|---|
| **Spirit Meadows** | 8.0 km² | centre-south, on the south coast | Springs, Trails, Arid, Thicket | rolling, open, low (18 m ± 10). Goldwood. Raw + Violet |
| **Wooded Trails** | 6.5 km² | south-west | Meadows, Springs | rolling forest. Dawnwood. Raw + all four elements (scarce) + Pure Core, rare Ather Crystal |
| **Arid Fields** | 6.0 km² | north | Meadows, Springs, caverns | flat high plateau, no trees. Raw + Storm + Pure Core (the dry zone's row at :162) |
| **Twilight Thicket** | 5.5 km² | east | Meadows, caverns | closed canopy. Shimmeroak inside, Goldwood at the edges. No stone |
| **Mana Springs** | 5.5 km² | north-west coast | Meadows, Trails, Arid | low terraces by the water. Starwillow. Raw + Water, rare Pure Core |
| **the caverns** | 4.5 km² | far NE corner | Arid, Thicket | high and rugged (70 m ± 45), no trees. Raw + Earth + Pure Core, rare Ather Crystal. **The sealed door** at its tip (about (4600, -50)) |

- Why this layout: the Meadows is the hub. The keeper's first region reaches four others directly. The caverns (endgame door) sit two regions away from everything, so the door is the last trail on the map. Springs is on the water, as canon has it (Starwillow near water).

### A2. Fixed places
- **Greg's stone (-300, 300)** and **the Glade (anchor (-75, 140), green at z 109)** sit on the Meadows' south side, about 950 m from the coast. The Glade pocket is r 520 m, never paved: it is the green front door.
- **Lingston / ATC (-1700, -1260)**, with the carnival in its frame, sits on the Meadows' west edge where it meets Mana Springs. It is a kept pocket (r 260 m, never paved).
- **Gardens** are their own fold scenes and never on the map (`plot-scene.tsx`).
- **Lost grounds** go into city plazas (M395 §2d still stands). The Meadows has one, on Brightstead's east plaza.

### A3. The path network trunk (main paths; 32 km, routed over land on 100 m cells)
- **Front-door path:** Greg → Brightstead (1.5 km). This is the first path every keeper walks.
- **From Brightstead:** → Lingston → Mana Springs city; → Arid Fields city (north); → Twilight Thicket city (east).
- **South-coast path:** Greg → Wooded Trails city.
- **Outer ring:** Springs → Trails · Springs → Arid · Arid → caverns · Thicket → caverns.
- **The last trail:** caverns city → the sealed door.
- Every city has 2 or more links. Lingston gets 2 (Brightstead, Springs). Greg gets 2 (Brightstead, Trails).
- Inside each region the M395 tiers still apply: main paths are athercret roads where they cross paving and earth paths where they cross pockets; city streets fill the paving; trails lead into the pockets.

### A4. What moving off the Nyx map costs (what reads the v1 tiles today)
v1 = `public/open/wilds/*`, exported from the painted continent by `tools/worldmap/export_wilds_all.py` (source `map-draft-03.png` → `tools/worldmap/out/height.npy`), indexed by `tools/worldmap/index_wilds.ts`, zones from `zone_wilds.py`.

| Reader | What it holds | v2 under the flag |
|---|---|---|
| `wilds-world.ts:159` `stream()` | `'/open/wilds'` hard-coded in the default loader | takes `wildsBase()` |
| `wilds-world.ts:186` `loadIndex(base)` · `wilds.ts:336` `loadWilds(base)` · `network.ts:61,75,80` | already take `base` | pass `wildsBase()` |
| `page.tsx:1037` · `shared/load-progress.ts:14` | load-meter hint for `/open/wilds/tiles.json` | add a v2 hint |
| `panels.tsx:211,250` | tile plate png, `continent-relief.jpg` fold map | v2 plates and a `relief.jpg` baked from the new land |
| `src/lib/sw-source.ts:22` | caches `/open/wilds/*.bin|biome` only | widen the regex to `/open/wilds2/` (and its test) |
| `dev/editors/TerrainEditor.tsx:342,357` | hard-coded `'/open/wilds'` | `wildsBase()` (owner tool) |
| `wilds-rim.ts` (`wilds_rim.py`) | the 76 km rim | rebake for v2 |
| `network-s1.json` (`scripts/bake-wilds-network.mts`, `bake-path-profiles.mts`) | 11 settlements, 15 paths | new `wilds2/network-s1.json` from the trunk (A3) + Meadows places |
| `wilds.ts:347` `tileCentreWorld` | fog continent-grid offset | v2 index carries its own anchor |
| `src/app/shimmer/world/wilds-edits.json` (`save-builder/route.ts:21`) | owner terrain deltas, water, falls, node zones, voids, settlement edits, keyed by v1 tile names / node ids | a separate `wilds2-edits.json`, starting empty (call 3) |
| `lost-grounds.ts` · `settlement-routes.ts` | read the tiles index + network | same code, v2 base |
| ~30 `*.test.ts` + `scripts/m237/m108/m281/m382-*.mts` | read v1 `tiles.json` and v1 coords | stay on v1 while v1 exists; v2 gets its own tests |
| saved keeper position in the Wilds | v1 coords | with the flag on, a position that is not on v2 land, or is inside a block, respawns at Greg's stone |
| fixed anchors `waymarks.ts:33` (Greg) · `moonwell.ts:15` (Glade) · `lingston.ts:15` (ATC) · `relief.ts:46` · `carnival.ts` | world coords | **unchanged by design (A2)** |
| the Nyx side (`/open/continent.json`, continent page) | the mortal continent | untouched: the Nyx keeps its map |

**The flag:** one `wildsBase()` in `wilds-world.ts` returns `'/open/wilds2'` when `?wilds2=1` (owner first, later a keeper setting), else `'/open/wilds'`. Every reader above goes through it, so flag off = v1 byte for byte. A flag-off digest test pins it: the tiles index plus the first tile's parse hash.

---

## B. SPIRIT MEADOWS (`spirit-meadows.png`)

### B1. The ground
Open rolling ground under open sky, sunlit and grazed (`shimmer-geography.md:1147`). Low relief (18 m ± 10). Goldwood is the only tree. Crystal nodes are Raw and Violet only. Spar mist answers Lepara, Dewbear, Vulnyx and Hovari. **8.0 km² of land: 4.8 km² paved (60.0%), 3.2 km² pockets.**

### B2. Brightstead (the main city)
- **Where:** centre (450, -950). That is 1.5 km NNE of Greg along the front-door path and 2.2 km from Lingston. It sits on the Meadows' north-east side, so the north (Arid) and east (Thicket) paths leave from its plaza.
- **Extent:** the whole 60% paving is Brightstead (4.8 km²). The **core** (r 650 m) is always paved and taller and darker. Outside the core, the paving thins into blocks with the pockets cut out of it.
- **Districts** (working labels for the build; any shown on screen go to @lark):
  1. **The plaza + the tower (landmark).** The M360 seeded tower moves here from beside Greg. All four main paths meet here.
  2. **Gate Ward**, the south edge of the core where the front-door path enters. The keeper's first street, low blocks, the first Hollows.
  3. **Market Rows**, west, along the Lingston road. Long rows of empty stalls in the M360 lot kit.
  4. **The Terraces**, east, stepped housing on the high ground.
  5. **The Works**, north, on the Arid road: where the city took in cloud to make athercret. ⚠ **Canon gap (asked, not invented):** canon says athercret was made by processing the clouds, but not what or where the processing was. Until Magii rules, the build draws plain big sheds.
  6. **The lost ground**, a plaza on the east side of the core (the M384 rule moves into cities).
- **Hollows** live in the streets (the cities hold Hollows), mostly in the core. They use the M361 Hollow cap.

### B3. Nature pockets (never paved)
| Pocket | Centre / r | Holds |
|---|---|---|
| Moonwell Glade | (-75, 109) / 520 | the front door, Greg's stone, Goldwood at the rim, no nodes (the tutorial ground) |
| Lingston (kept) | (-1700, -1260) / 260 | the ATC + carnival, no nodes |
| West meadow (the big one) | (-950, -350) / 380 | 26 Goldwood, 9 Raw + 4 Violet, **settlement 1** |
| North bowl | (-650, -1750) / 300 | 12 Goldwood, 6 Raw, **settlement 2**, on the Arid border |
| South slopes | (-975, 675) / 340 | 12 Goldwood, 6 Raw, **settlement 3**, by the south-coast path |
| East copse | (825, -200) / 240 | 12 Goldwood, 6 Raw + 2 Violet, by the Thicket road (the closest Violet to the city) |
- Smaller pockets fall out of the 60% fill as courtyard parks. A pocket of 6 or more cells (0.025 km²) gets 1-2 Raw nodes.
- Sketch totals: 27 Raw, 6 Violet, 72 Goldwood. **Violet only grows in the deeper pockets**, so it is the reason to walk a trail.

### B4. Trails, settlements, paths in and out
- **Trails:** one unpaved trail from the nearest street into the heart of each pocket. The nodes cluster where the trail ends.
- **Free-Moglin settlements (3):** one at the heart of each of the west meadow, the north bowl and the south slopes. Names come from the existing generated pool (`bake-wilds-network.mts`). Each one is on a trail and at least 200 m from the paving.
- **Paths out:**
  - north → Arid Fields city (from the Works)
  - east → Twilight Thicket city (from the plaza)
  - west → Lingston → Mana Springs city
  - south coast → Wooded Trails city (from Greg)
- The neighbour regions stay grey-boxed (land and trees only) until their own slice.

### B5. The first 10 minutes (numbers on the sketch)
1. **0-2 min.** The keeper arrives at Greg's stone and the Glade. The existing tutorial plays here, unchanged.
2. **2-3 min.** Take the front-door path north out of the green. Over the Glade's rise, Brightstead's grey skyline fills the view, with the tower at its centre. That is the reveal: the green door opens onto the city.
3. **3-5 min.** Gate Ward: the first street, the paving underfoot, a pair of Hollows (the first fight in the city).
4. **5-6 min.** Walk up the road to the plaza. The road signs point to the four paths out.
5. **6-7 min.** The plaza and the tower. Climb it or look from it: the pockets show as green holes in the grey, and the fold map marks the trunk.
6. **7-10 min.** Take the east trail into the copse: Goldwood, Raw and the first Violet node. The way back runs past the lost-ground plaza. (A keeper who goes west instead finds the big meadow and settlement 1, about 1.2 km from the plaza.)

---

## C. Slices (all behind `?wilds2=1`; flag off = v1 byte for byte)
| # | Slice | Check |
|---|---|---|
| **s1** | **The landmass.** `tools/worldmap/wilds2/` promotes `land.py` into a real bake: a 4 m relief per region character, the region raster and the anchors pinned. `export_wilds_all.py --src --out public/open/wilds2` cuts it into 1 km tiles. Add `wildsBase()` and the respawn rule (A4). | Unit: land 36 ± 1 km²; Greg, the Glade and the ATC on Meadows land ≥ 800 m from the coast; tile edges meet; flag-off digest unchanged. Edesk 1280 `?wilds2=1`: spawn at Greg, walk 300 m each way, no fence or sea holes, calls/tris vs flag off |
| s2 | **Regions = zones.** The region raster replaces the zone stamps for v2. Trees follow the canon table, and Meadows crystals are Raw + Violet only. | Unit: zone histogram per region, Meadows crystal kinds ⊆ {raw, violet} |
| s3 | **Meadows paving.** `athercret-meadows.json` (64 m cells, 60%, core always paved, pockets of B3 forced). Grey ground plus keepOut. | Unit: 60 ± 2%, pockets never paved, ids stable. Edesk: the ground turns grey 1 km north of Greg |
| s4 | **Meadows paths.** v2 network bake: the trunk legs in and out of the Meadows (A3), 8 m athercret roads on paving. | Graph test: connected, every Meadows place degree ≥ 2. Edesk courser run Greg → plaza |
| s5 | **Brightstead blocks.** `cityChunk` over paved cells (M395 §3 perf: 256 m chunks, instanced, 230 m ring), core taller and darker, the tower on the plaza, district height mixes. | city-chunk test (deterministic, seams meet, no lot on a road or pocket). Edesk perf ladder at the plaza, Gate Ward and the west meadow, inside the M395 §3 budget |
| s6 | **Pockets alive.** Trails, node clusters, 3 settlements from the pool, Hollows in the streets, the lost ground on its plaza. | Placement tests. Edesk script walks B5 steps 1-6 and asserts each sight (skyline, Hollows, plaza, Violet node) |
| s7 | **Look.** v2 fold map and minimap, labels to @lark, your look. Then the default-flip call. | Full edesk Meadows walk, look shots |

## D. Calls for Alex (multiple choice)
**Call 1 (top). The landmass layout?**
- A) As sketched: the Meadows in the middle on the south coast, the caverns and the sealed door in the far NE corner. *(recommended: the hub is the first region, and the door is the farthest trail)*
- B) Same regions, but the Meadows on the west coast and the regions in a ring round a central Arid plateau.
- C) You paint the region borders yourself on the owner map, and I bake from your paint.

**Call 2 (top). Where does Brightstead sit?**
- A) 1.5 km NNE of Greg, so the Glade's rise opens onto the skyline (as sketched). *(recommended: a short walk with a reveal)*
- B) Right against the Glade, with Gate Ward at the green's edge (about 600 m).
- C) In the Meadows' centre, about 2 km out, with more meadow first.

**Call 3. The v1 owner edits (terrain, water, node zones, settlement moves, keyed to v1 tiles)?**
- A) v2 starts clean with its own edits file, and v1's is kept as an archive. *(recommended: v1 edits fix v1 ground)*
- B) Carry the settlement moves over by position, and start the rest clean.

**Call 4. The first 10 minutes: city or nature first?**
- A) City first: Glade → Gate Ward → plaza → the east copse (B5). *(recommended: the athercret story lands at once)*
- B) Nature first: Glade → west meadow + settlement 1 → then the city.

## E. Canon gaps (to Magii, not invented)
- **The Works:** how and where did a Moglin city process cloud into athercret? Is there a place in the city for it? It matters because Brightstead's north district is drawn as plain sheds until this is ruled.
- **Five more city names** (Springs, Trails, Arid, Thicket, caverns). Already open with Magii (`CANON_GAPS.md` M395 lock).
- The district labels (Gate Ward, Market Rows, Terraces, the Works) are build labels only. If any is shown on screen, the name goes to Magii, then @lark.
