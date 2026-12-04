# M396 s2: the v2 swap, audit (12-04, magi-loanM396swap)

v2 (public/open/ather2) becomes the default Wilds; the old map stays behind `?wilds1=1` for one cycle.
Both maps share one tile frame (TILE_M 1000, tile (0,0) = `first-wilds`), so a saved tile name still resolves on v2,
but onto different ground. 29 v1 tiles have no v2 tile (listed at the end).

Legend: **OK** = fine on v2 as is · **RE-PLACE** = needs a v2 position / rebake · **STRANDED** = player data that v2 no longer reads correctly (nothing is deleted).

## Player data (saves)
| What | Key / file | Verdict |
|---|---|---|
| Owner garden | `ather.garden.v1` (plot.ts), own fold scene | **OK**: not on the Wilds at all |
| Glade lots (M40) | glade-lots.ts, zone `glade` | **OK**: separate map |
| Home Green | garden-world.ts | **OK**: separate map |
| Respawn spot | `open.lastspot.v1` | **OK**: a spot off v2 land wakes at Greg's stone (v2Spot, page.tsx resume + travel; now on by default) |
| Player waymarks | `ather.waymarks.v1` (tile + local x,z, max 12) | **STRANDED**: a stone on one of the 29 missing tiles is not drawn; one on v2 water sends travel to Greg; each still takes a slot. Nothing is deleted; `?wilds1=1` shows them as before. **Ask: migrate (move each to Greg / nearest land) or leave dormant?** |
| Node / tree state | `ather.nodes.v2`, `open.pruned.v1`, `open.gather.v1`, `open.mined.v1`, `open.loot.v1` (keyed `<tile>:…`) | **STRANDED (mis-mapped)**: same tile names, different v2 nodes, so old cleaned/regrowing state lands on other nodes. Not deleted. **Ask: wipe-on-v2 policy (a v2 namespace) is a save-format call, not taken here.** |
| Fog | `ather.fog.v2` (world grid ±5835 × ±3915 m) | **RE-PLACE**: v2 spans x −6500..5500, z −4500..2500: the far west and north strip can never clear; v1 fog shows over v2 ground |
| Map waypoints | `open.waypoints.v1` (world coords) | **OK-ish**: can sit in the sea; player moves them |
| Infection / settlement ids | `ather.infection.v1`, waymark `settlement` field (`s1-N`) | **STRANDED (minor)**: v1 settlement ids do not exist on v2 |

## World content
| What | Verdict |
|---|---|
| Road + settlement network (11 settlements, 15 paths, stalls, settlement lots, shop doors, tents, Thistledown Fair) | **RE-PLACE**: v2 has no `network-s1.json`, so none of it exists on v2. Plan §A3/§B2 = a v2 rebake (Brightstead + 5 cities), world lane. |
| First settlement (−300, 300) | **OK**: Greg's meadow |
| Nodes, zones, champions, bubbles | **OK**: baked per v2 region (index_ather2.ts) |
| v1 node-zone brush (151 cells) | **RE-PLACE**: v1 layer only |
| Shop doors | **RE-PLACE**: ride the settlements (above) |

## Spine
| Spot | Verdict |
|---|---|
| Greg (−300, 300) | **OK**: v2 meadow, 18.5 m plateau |
| Moonwell Glade (−75, 140) | **OK**: same plateau |
| Lingston (−1700, −1260) | **OK**: v2 meadow, 5 m plateau (its "Brambledelve's three roads" setting is gone with the network) |
| Brightstead tower (towerSiteOf, 60–100 m round Greg) | **OK now / RE-PLACE later**: on v2 meadow; plan §B2 puts Brightstead at (450, −950) |
| Rune Hold | **OK**: separate map, gate lands in the Glade |

## Alex's terrain edits
- world/wilds-edits.json (10 tiles, water, falls, voids, 151 node cells) and data/builder/wilds/draft.json (18 tiles): **untouched**, still the old map's layer (`?wilds1=1`, World Builder `?map=wilds`). They are deltas on v1 ground, 7 draft tiles do not exist on v2: **re-sculpt on v2** (World Builder > The Wilds, layer world/ather2-edits.json).
- data/builder/wilds2/draft.json: orphan from the killed `?wilds2`; untouched.

## Removed in s2 (git history keeps all of it)
- `?bands=1`, World Builder 'Wilds bands', public/open/wilds/bands.json, tools/worldmap/m395/bake_bands.py, bands.test.ts, checks m395s0-bands-game/-builder.
- `?athercret=1` (East paving + 20 m avenues, M395 s1–s2): it is baked on the old map's band grid and road network, neither exists on v2. Removed athercret.ts, athercret-roads.ts (+ tests), athercret-s1.json, athercret-links-s2.json, bake_athercret.py, bake-athercret-links.mts, checks m395s1-athercret / m395s2-roads; its wiring in page.tsx, network-scene.tsx, tile-picture.ts, minimap.tsx, panels.tsx, wilds-scene.tsx. m399-waypoints-check legs: v2 + `?wilds1=1` (was athercret off/on).
- bands.ts stays: it is the v2 zone-region reader.

## Checks that hard-code v1
8 scripts name non-origin v1 tiles (builder-check, builder-fly-check, cloud-edge-check, m187-loader-check, m289-water-shots, m365-fly-detail-check, terrain-editor-check; w-3_-3 / w-1_2 do not exist on v2). m402-spine-walk-check has no coords; it runs on whatever the default is.

Missing v2 tiles: (−8,−3) (−7,−3) (−7,−2) (−7,1) (−6,−4..−2) (−5,−4..−2) (−5,3) (−4,−5..−3) (−4,3) (−3,−5..−3) (−2,−5) (−2,−4) (−2,2) (−1,−5) (−1,2) (−1,3) (0,2) (0,3) (1,2) (1,3) (2,2).
