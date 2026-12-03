# M383 · Lingston as the ATC's garden (design, look only, no wiring)

Sheet: `sheet.jpg` (top: the real Wilds map + spots 1/2/3; bottom: a keeper's garden beside directions A/B/C, game camera + top-down).
Ruling: athernyx `e302be8` (CANON_GAPS last block + glossary › Lingston, amended). Lingston becomes the Ather Trading Co.'s
garden. Benji folds it and keeps it, so it survives the season purge. Selling happens here; Burrfolk stalls stay buy-only (ca55677).
Rebuild: `tools/art/m383/concept.py` (Blender blockouts) + `sheet.py` (the map comes from `ather/plate.ts atherPlatePixels`, the
same plate the minimap and fold map draw, at 10 m/px, plus the baked trails/settlements in `public/open/wilds/network-s1.json`).

## Alex: three calls
1. **Spot 1, 2 or 3** (or keep today's stand-in on Greg's tile).
2. **Direction A, B or C.**
3. **What the ATC pays out when you sell to it.** My lean is Marks. Dewls are mined only, so they are out.

## 1. Where (canon: deep in the Wilds, a knot of trails + fold-mouths, between the garden-region, Forge Grove and the deep folds)
How the canon terms map onto this build. The **garden-region** is the keeper's landing: Greg's waymark (-300, 300) and the Deep Woods
around it. The **deep folds** stand in as the caverns zone, the rock of the Spine (the purple squares). **Trails** are the baked
settlement paths. **Fold-mouths** do not exist in the build yet. Canon's gate table already has a `plot -> Lingston` passage
(shimmer-geography.md, right arc 2), so the gate station is how keepers reach it, and the trails are how they walk to it.
Each spot is the flattest dry ground within 300 m of a knot where 3 trails pass within 120 m. Its relief over 40 m is about 1 m.

| spot | world (x, z) | from spawn | nearest settlements | trails in the knot | to the caverns | read |
|---|---|---|---|---|---|---|
| **1** | (-1670, 620) | 1.4 km W | Cressdelve 0.39 km, Elderdelve 1.1 km | Cressdelve-Plantainbrake, Cressdelve-Elderdelve, Plantainbrake-Brambledelve | ~0.4 km (southern Spine) | Closest. Sits between the Deep Woods and the Spine. Risk: it is close enough to Cressdelve to read as Cressdelve's market. |
| **2** | (-1700, -1260) | 2.1 km NW | Brambledelve 0.59 km, Plantainbrake 1.3 km | all three of Brambledelve's roads (to Plantainbrake, Betonydelve, Cressdelve) | ~0.6 km (the central cavern belt) | **My lean.** The map's north-south crossroads. It is deep enough to be a trip but still the first big junction you reach from spawn. |
| **3** | (-3890, -1500) | 4.0 km W | Rushwarth 0.44 km, Sloemead 1.0 km | Rushwarth-Sloemead, Fernbrake-Rushwarth, Sloemead-Plantainbrake | ~0.6 km (the NW belt) | The deepest, in the far west. It reads most like an expedition, but it is a long walk to sell anything (the gate passage covers this). |
| stand-in | (-223, 236) | 0.1 km | Greg's waymark | none | far | Today's placeholder (lingston.ts LINGSTON_STANDIN). It is not "deep in the Wilds". |

Moving it later means changing one line: `LINGSTON_STANDIN` in `src/app/shimmer/open/ather/lingston.ts`. The paving, hall, tower,
counter, clearing and minimap marker are all placed relative to it. Before moving it, run a full-res flatness search at the chosen
spot (the runtime adds `relieve()` relief that the raw grid does not have) and keep the 30 m tree clear.
**Forge Grove is not placed.** Canon's Arc-2 route runs Lingston to Forge Grove, so Forge Grove should sit along one of the chosen
spot's trails. That placement is Alex's (map placement) with Magii.

## 2. How a unique garden reads differently from a keeper's garden at a glance
A keeper's garden is a round grass plot about 28 m across, with beds, a cottage, a waymark stone and one path in. Every ATC
direction shares these tells:
- **A silhouette no keeper garden has:** the stopped clocktower, 15 m high, with the same face on all four sides and the hands
  fixed. You can see it from the trails before the garden itself.
- **Several ways in:** trails reach it from 3-4 sides. A keeper's garden has one door.
- **Market ground:** paving, a counter and stalls, mixed in with the beds.
- **Purge-safe tell:** a gold kerb on the garden's edge plus a ring of lanterns that are **always lit**, in every season and at
  every hour. On the map, Lingston's area never takes the lost/void look. Proposed for wiring: it keeps its colour, and a small
  "kept" pin replaces the threat pulse.

| | A · CLOCK SQUARE | B · MARKET BEDS | C · WALLED CROSSING |
|---|---|---|---|
| idea | Today's square (paving, open hall, low counter, tower), with its four corners made into garden beds | No hall. The stalls ARE the beds (an awning over a raised planter), in two rings around Benji's round counter at the foot of the tower | A low round wall with a stone arch where each trail comes in, two terraces of beds, the tower in the middle, and the counter at the main gate |
| reads as | the market with a garden | a garden that is a market | a kept place, a garden first |
| cost to wire | **lowest**: it reuses lingston-parts.ts (+ beds, kerb, lamps) | medium: new stall/bed kit, the hall goes, and the attendants move to the round counter | medium-high: wall + arches + terraces, and the hall goes |
| risk | it barely reads as a garden | busy from the game camera | the arches will be read as fold-mouths, and that look is unruled (see Magii below) |

My lean is **B**. It is the one that says "a garden that sells" without needing a word of text. If budget wins, A.

## 3. What the ATC buys, what it sells, and the price rule
- **It buys:** goods, under the same rule as the Exchange (`exchange-rules.ts NOT_GOODS`). It never buys spirits, coursers, tools,
  guns or keepsakes (canon: the Co. never trades spirits). That covers garden produce, brewing/alchemy bottles, timber, stone, ore
  and crystals, and the build crafts.
- **It pays (CALL FOR ALEX):** **Marks** is my lean. The Mark is canon's one shared coin, and the Exchange order book already
  settles in Marks. **Not dewls**: canon has them only mined and only taken by the Burrfolk. The alternative, Co. credit only
  spendable at the Co., is a second currency, and I advise against it.
- **Price rule (proposal, Jin's numbers):** the counter pays a posted **floor** of about 40% of what the item costs to buy
  anywhere in Marks. Goods with no Marks price yet (dewl-priced stall wares) need one Marks reference price each first, and that
  table is the wiring slice's first job. Players who want more post a sell order on the Exchange (fee 2%) and wait for a buyer.
  So: instant cash at the counter, a better price on the book.
- **It sells:** the Co.'s goods. These are the mortal-side categories canon already lists in trade.ts (Spine ore and stone, Frontier
  timber, southern grain, coastal sea Rinn and salt, ruin salvage, station mana cells), for Marks, plus the Exchange book for
  everything players list. The Burrfolk stalls keep their dewl wares, so the two shops do not overlap.
- **Who stands there:** canon has Wend minding the counter and three Moglin attendants at the Exchange (both already in the scene).
  Benji is met at Lingston (trade.ts). No new NPCs.

## Gaps for Magii (not invented here)
1. In 1672 (the game), is the clock **still stopped**? In the books Otto mends it in Arc 2, which is a payoff. The sheet draws it stopped.
2. Does **"a crossing belongs to whoever passes through"** still make Lingston the public meeting ground of shimmer-geography.md
   now that Benji keeps it? I assume yes: a kept garden that is open to all.
3. What a **fold-mouth** looks like. Option C's plain arches are only stand-ins.
4. Where **Forge Grove** and **the Driftfolds** sit on the Wilds land (needed for "between the garden-region, Forge Grove and the deep folds").

## Labels owed (@lark), only if wired
These are plain functional UI labels, not canon text: "Sell", "Sell to the Co.", "Kept" (the map pin). Lark writes any counter talk.
