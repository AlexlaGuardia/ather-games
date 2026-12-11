# M544: Voranyx mobile, plan v2 (2026-12-11)

Plan only, no game code. v2 folds in Alex's 8 calls (12-11 06:33-06:39, `board/rows/M544.md`), the 12-11 canon
(athernyx 4c7c62a shedding, d244de4 second colour) and lark 12-11b SIGNED ALL MAIN (athernyx 0ff44ac,
`CANON/game/shimmer-lines-batch-2026-12-11b.md`). v1 (the proposal + the 8 calls) is at ather-games 29c1cece5.

Today's code numbers used: `START_MASS 16`, `SEED_MASS 3`, `bodyRadius = 4 + 1.15*sqrt(m)`, `SPEED 96`,
`TURN_RATE 3.4`. **Signed words are in `code`**, used verbatim. Everything else in *italics* is a WORKING name
@lark still owes; nothing here invents lore.

## 0. What Alex ruled (12-11), one line each

| # | Call | Ruled |
|---|---|---|
| 1 | Live slots | **3** |
| 2 | Carry-over | memorial hall + **+1 point per shed reached for the next hatch, capped at ~20% of the tree** (exact cap s3a) |
| 3 | Points on death | the run's points **die with the serpent**; banked only on Return |
| 4 | Turn by size | **yes**, big serpents turn wider, **plus movement node(s) on the wheel to counter it** (s2d) |
| 5 | Return | **3 s sink, still hittable** |
| 6 | Size cap ladder | **full, 300 -> 3000** |
| 7 | Orientation | **portrait** |
| 8 | Forage in the live arena later | **stays on** (collection, not combat) |

Canon now in force (`world/voranyx.md` > Metabolism):
- **Shedding:** a well-fed Voranyx outgrows its outer light, sheds it, comes out **bigger, markings bolder**.
  Starving still sublimates back to the blank thread. (Mobile game: starving is today's metabolism; it never
  undoes sheds bought on the wheel, it only shrinks the run's mass, as today.)
- **Second colour, through sheds:** the first colour is its own for life; a Voranyx that **keeps eating another
  element** can come out of a shed with that **second colour in its markings** (crest, fins, bands); later sheds
  bring it out more; it never trades its first colour away.
- Falls: head-on into a rival, into its own coil, or the void (own-coil + void made canon with 12-11b).
- **Open in canon, not used:** what becomes of the cast-off light. Hazards are not ruled.

---

## 1. Save files = named lives

| Item | v2 |
|---|---|
| Slots | **3** named serpents alive at once |
| Create | tap empty slot -> name (1-14 chars, letters/space/`-`/`'`) -> pick niche (4 element tiles) -> *Hatch*. No name die (no Voranyx name pool exists) |
| A run | pick a slot -> *Dive* -> play. Ends 2 ways: *Return* (lives, banks points) or a fall (hardcore: gone) |
| A fall | serpent + its wheel deleted; memorial card written; its sheds feed the **legacy** (s3a); slot empty again |
| Store | device-local first: `voranyx.lives.v1`, `voranyx.memorial.v1`, `voranyx.legacy.v1` (all device-level, not per keeper: the mobile app has no keeper; if the keys ever live on the site, add them to KEEPER_KEY_SPECS + OWNERS) |

**Memorial card** (one per fallen serpent, newest first, keep last 50):

| Field | Label | Example |
|---|---|---|
| name | (the name itself) | Ossel |
| niche | colour chip | water |
| final look | stage chip + pair chip + a small drawn serpent | `marked` · `water-mana` |
| sheds | `sheds 3 / 5` (signed format) | `sheds 3 / 5` |
| peak length | *peak length* | 1,412 |
| time alive | *time alive* | 2 h 14 m |
| runs survived | *runs survived* | 23 |
| cause | `how it fell` | `struck a rival` / `struck its own coil` / `the void` |
| dates | *hatched / fell* | 12-11 / 12-14 |

A hazard cause value is NOT written (lark gap: hazards unruled). Until hazards are ruled, solo hazards that
kill (s5) must kill through an existing cause (the void ring) or not kill at all.

---

## 2. The ONE SHARED WHEEL

Centre = the blank thread. 4 spokes at 90 deg, clockwise mana N, storm E, earth S, water W (`ELEMENTS` order).
Inner ring joins the spokes at M2, outer ring at M4. Each ring arc between two neighbours: F F J F F
(2 forage nodes of each element, the pair's junction mid-arc).

```
                         [M5]
                  (Coil')[M4]=F=F=<J'>=F=F=  (outer ring, to storm M4)
              (to water)  [M3]
          =F=F=<J>=F=F=  [M2](Coil)  =F=F=<J>=F=F=
                         [M1]
                       (MANA niche)
  [M5][M4][M3][M2][M1](WATER)  o  (STORM)[M1][M2][M3][M4][M5]
                       (EARTH niche)
                         ...same, mirrored...
   o = blank thread · J = inner junction · J' = outer junction · Coil / Coil' = movement side nodes
```

**Rules**
- Niche = node 0 of your spoke, picked at hatch, free, permanent.
- **Your spoke only:** Molt M1-M5 and both Coil nodes. The other 3 spokes are locked for you.
- **Ring forage:** open to every serpent.
- **Junctions:** only the 2 pairs that touch your niche (a mana serpent: `mana-storm`, `water-mana`). The FIRST
  junction level you buy fixes your second colour; the other pair locks for this life (canon: "a second colour").
- **Locked nodes are bridges:** a foreign Molt node or a locked junction is not buyable but passes adjacency, so
  the whole ring stays walkable. A node is buyable when a neighbour (through bridges) is owned at L1+.
- Nothing on the wheel adds combat or survival power (Alex cut it). Forage = collect more; Molt = size;
  Coil = undo the size turn penalty, never better than a fresh hatchling; junctions = looks.

### 2a. Molt line (your spoke): 5 nodes x 3 levels, L3 = the shed

| Node | L1 cap | L2 cap | L3 = shed cap | start mass after shed | stage after shed (signed) | cost L1/L2/L3 |
|---|---|---|---|---|---|---|
| none | 300 | - | - | 16 | (no chip: the niche colour on the blank thread, today's look) | - |
| M1 | 380 | 460 | 550 | 24 | `hatchling` | 1/1/2 |
| M2 | 650 | 760 | 880 | 36 | `ridged` | 2/2/3 |
| M3 | 1000 | 1150 | 1300 | 54 | `marked` | 3/3/4 |
| M4 | 1480 | 1680 | 1900 | 80 | `glowing` | 4/4/5 |
| M5 | 2150 | 2450 | 3000 | 120 | `radiant` | 5/5/6 |

- One stage set for all four elements (signed): the stage chip reads the same; the LOOK differs by element
  (4 x 5 = 20 skin looks, built on today's skeleton + `MARKING`, the pattern bolder each stage).
- Keys: `voranyx.shed.1..5`. Stage 5 is `radiant` (the plan's old placeholder `Ascendant` is retired).
- Cumulative: shed 1 = 4 pts, shed 2 = 11, shed 3 = 21, shed 4 = 34, shed 5 = 50.

### 2b. Forage (ring), element-flavoured, 2 levels each

| Element | *Bloom* (per lvl) | perk node (per lvl) | inner cost | outer cost |
|---|---|---|---|---|
| mana | mana seeds +15% mass | *Mote Pull*: magnet reach +15% | 2/3 | 3/4 |
| storm | storm seeds +15% mass | *Fall Feast*: mana bubbles from the fallen +15% | 2/3 | 3/4 |
| earth | earth seeds +15% mass | *Dross Grazer*: dross +20% mass | 2/3 | 3/4 |
| water | water seeds +15% mass | *Wide Mouth*: eat radius +10% | 2/3 | 3/4 |

16 inner + 16 outer nodes; same-name inner and outer stack. Stays on in PvP later (call 8).

### 2c. Junctions = the second colour (canon d244de4)

| Junction | Where | L1 | L2 | cost | needs |
|---|---|---|---|---|---|
| J (`mana-storm`, `storm-earth`, `earth-water`, `water-mana`) | inner arc mid | second colour on crest + fins | second colour in body bands | 5/6 | M2 L1 reached on the ring; **150 seeds of that element eaten in this serpent's life** |
| J' (same 4 pairs) | outer arc mid | the second element's marking added to the head | a 2-colour pattern per pair | 7/8 | J L2 owned |

- Pair labels are the signed lowercase chips (`voranyx.pair.*`), always in the wheel's clockwise order
  (`water-mana`, never `mana-water`), whichever colour came first.
- **Through sheds, as canon says:** a bought junction level does NOT show at once. It shows when the serpent
  next sheds (several bought levels all show at that shed). So a junction level is buyable only while a shed is
  still to come (sheds < 5): you plan your colours before `radiant`.
- **Keeps eating:** the 150-seed gate (= 450 mass of that element) is the canon's "keeps eating another
  element". New lifetime stat `ateSeeds[element]`, saved with the life, counted on Return only (a fall loses the
  run like everything else).

### 2d. Movement: Coil (Alex call 4)

Two side nodes on YOUR spoke, 3 levels each. Each level = turn rate x1.08, **capped at 3.4** (today's turn, a
fresh hatchling's). So Coil cancels the size penalty; it can never out-turn a small serpent.

| Node | Hangs off | cost L1/L2/L3 | effect |
|---|---|---|---|
| *Coil* | M2 (needs M2 L1) | 2/3/4 | +8% turn per level |
| *Coil'* (*Deep Coil*, working) | M4 (needs M4 L1) | 3/4/5 | +8% turn per level (stacks: 6 levels = +48%) |

Turn rule (all serpents, every frame, at CURRENT mass):
`turn = min(3.4, max(1.6, 3.4 * min(1, (bodyRadius(16)/bodyRadius(m))^0.6)) * (1 + 0.08*coilLevels))`.
Turn circle radius = `96 / turn`.

| mass | head r | turn, no Coil | circle | Coil 3 | circle | Coil 6 | circle |
|---|---|---|---|---|---|---|---|
| 16 (hatch) | 8.6 | 3.40 | 28 | 3.40 | 28 | 3.40 | 28 |
| 36 (shed 2 start) | 10.9 | 2.95 | 33 | 3.40 | 28 | 3.40 | 28 |
| 80 (shed 4 start) | 14.3 | 2.51 | 38 | 3.11 | 31 | 3.40 | 28 |
| 120 (shed 5 start) | 16.6 | 2.29 | 42 | 2.84 | 34 | 3.39 | 28 |
| 300 | 23.9 | 1.84 | 52 | 2.28 | 42 | 2.72 | 35 |
| 550+ (floor) | 31+ | 1.60 | 60 | 1.98 | 48 | 2.37 | 41 |

Read: full Coil gives a `radiant` serpent back a hatchling's turn AT SPAWN (the start-size risk is earned
off), but a big in-run serpent (550+) still turns 30% wider than a small one. Size still costs; Coil buys
back the spawn.

### 2e. Wheel size (per serpent: what ONE life can buy)

| Part | Levels | Points |
|---|---|---|
| niche | 1 | 0 |
| Molt M1-M5 | 15 | 50 |
| Coil + Coil' | 6 | 21 |
| inner forage (16 x 2) | 32 | 80 |
| outer forage (16 x 2) | 32 | 112 |
| junctions: ONE pair, J + J' | 4 | 26 |
| **total** | **90** | **289** |

(v1 counted all 8 junctions, 104 pts; canon's single second colour drops that to 26. The whole wheel drawn on
screen is still 4 spokes + 8 junctions; one life fills one quarter's spoke and one pair.)

---

## 3. Point economy (re-checked with the cap + Coil)

| Item | Number |
|---|---|
| Growth bar | 5 pips per run; 1 pip = gross intake equal to 20% of your CURRENT size cap |
| Points | 1 per pip, max 5 per run; **banked only on Return**; a fall = the run's points die (call 3) |
| Good run | ~5 min, eats ~1x its cap = 5 pts. A short/cautious run (60-120 s) ~1-2 pts |

### 3a. Legacy (carry-over, call 2)

- Every fallen serpent adds **+1 per shed it reached** (0-5) to an account-wide **legacy** pool.
- Every new hatch starts with **min(legacy, LEGACY_CAP)** free points. The pool is not spent by hatching (it is
  a floor every new serpent starts from), so the cap is what bounds it.
- **LEGACY_CAP = floor(0.20 x per-serpent wheel total) = floor(0.20 x 289) = 57 points.** Computed in
  `wheel.ts` from the node table, so a later node change keeps it at 20%. (Alex's "~69 of 346" was v1's
  total; same 20%.)
- **Legacy points buy anything but Molt.** Otherwise a hatch could buy sheds with legacy, fall, and farm more
  legacy from sheds it never earned. Sheds stay earned in runs.
- Filling the cap takes 57 sheds of fallen serpents (~12 serpents that reached `radiant`, or ~20 that
  reached `marked`). A real lineage, not a first-week gift.

### 3b. Runs to milestones (good runs at ~4.5 pts)

| Milestone | Points | Good runs, no legacy | with full legacy (57) |
|---|---|---|---|
| shed 1 `hatchling` | 4 | 1 | 1 (Molt is never legacy) |
| first junction level (M1 L1, M2 L1, 2 forage, J L1; + 150 seeds eaten) | 12 | ~3 | ~1 of points (Molt 3 to earn); the 150-seed gate (450 mass of ONE element) likely takes ~3-4 runs either way |
| shed 3 `marked` | 21 | ~5 | ~5 |
| shed 5 `radiant` | 50 | ~11 (~1 h) | ~11 |
| shed 5 + full Coil | 71 | ~16 | ~11 (Coil from legacy) |
| whole serpent wheel | 289 | ~64 | ~52 |

Sanity: legacy never shortens the shed ladder (size power stays earned, the same for everyone); it makes a
new life look and forage like an experienced one sooner. A fall still costs the serpent, its wheel and its
sheds; the 150-seed junction gate also resets with the new life. Death bites, it is not a dead end.

---

## 4. Solo first (offline): AI serpents + hazards

Arena: 6-8 AI serpents, today's Silt (`ARENA_R0 3200`, closing void ring). AI sizes spawn around YOUR start mass
(x0.5-x3). AI serpents use the same turn-by-size rule (no Coil), so a big AI is as clumsy as a big you.

| AI archetype | Behaviour (today's `aiThink` layers: edge -> avoid -> food -> cruise) | share |
|---|---|---|
| *Grazer* | today's AI | 40% |
| *Cutter* | a smaller head within 400u -> boosts to cross 120u ahead of it | 20% |
| *Coiler* | when >2x a nearby serpent, circles it up to 6 s, then leaves | 15% |
| *Scavenger* | heads for every fall within 900u (mana bubbles), boosts in | 25% |

Archetype names never show to the player (code-only), so they owe nothing.

Hazards: **none named in canon; Magii owes them, and lark owes the cause line.** s5 ships only behaviours that
need no name and cannot kill by themselves: dense dross patches (canon dross) and the existing void ring.
Vents / dark patches wait on the ruling.

**Return (call 5):** *Return* chip appears at 60 s run time (bottom-left). Tap -> 3 s sink (steering still live,
still hittable; boost off) -> run ends, points + `ateSeeds` banked, serpent lives. A strike during the sink is a
fall like any other.

---

## 5. Phone controls (portrait, call 7)

| Input | Touch |
|---|---|
| steer | floating stick: touch anywhere on the left 60% = stick centre, drag = heading (dead zone 10 px, today's eased turn) |
| boost | hold the right thumb button (72 px, bottom-right) |
| *Loop* | chip top-right, runs today's `afkHeading` serpentine for 300 s; any stick touch cancels |
| *Return* | chip bottom-left, from 60 s |
| pause | app backgrounded = pause (unless Loop is on) |

Portrait view, today's camera, zoom eased out ~15% so ~1 rival ahead is in view. Desktop `/voranyx` stays the
arcade cabinet; the mobile life game is a new route (`/voranyx/life`, working) reusing `lib/`, opened only by the
mobile app (WebView UA), like `/magi`. The site stays desktop-only (M305).

---

## 6. Build order (each slice = one lane agent)

| Slice | What ships | The check that proves it |
|---|---|---|
| **s2** | `lib/wheel.ts` + `lib/lives.ts`, pure, no UI: node table (2a-2d), bridges + adjacency, costs, one-pair junction lock, shed-gated junction display, 150-seed gate, cap/start per shed, turn rule (2d), growth bar -> points, Return banks / fall drops, memorial card, legacy pool + `LEGACY_CAP` derived, legacy-not-on-Molt. Signed words in a `lines.ts` read against `CANON/game/shimmer-lines-batch-2026-12-11b.md` by a test | `npx tsx` unit tests, mutation-checked on: `LEGACY_CAP` = 57 from the table, legacy refused on Molt, second junction pair locks, turn never > 3.4, a fall drops run points, the signed-words test fails if a word drifts |
| **s3** | life loop on desktop behind a flag: 3 slots, name, niche, *Hatch*, size cap, growth bar, Return at 60 s (3 s sink), fall -> memorial card -> legacy | prod check 1280x800 (flag on): hatch, a Return banks >= 1 pt, a forced fall writes a card with `how it fell` + `sheds 0 / 5`, the next hatch starts with the legacy |
| **s4** | wheel screen (radial, pan/zoom, buy, locked = bridge) + 20 stage looks + 4 pair layers as data, shown at the next shed | prod check: buy M1 to L3 -> `hatchling` chip + start mass 24; buy J L1 -> no layer until the next shed. alex-look: one sheet of 4 elements x 5 stages + the 4 pairs (status=alex-look) |
| **s5** | turn-by-size + Coil in the sim, 4 AI archetypes, dross patches (no named hazards) | unit test on the turn table (2d); EliteDesk seeded run: each archetype seen acting, a shed-5 serpent turns 2.29 without Coil, 3.39 with Coil 6 |
| **s6** | portrait touch HUD (stick, boost, Loop, Return) + Capacitor shell `mobile/voranyx` (M393 pattern) | WebView-UA check at 390x844 portrait in the mobile shell only (not a site leg; M305 holds) |

Words owed before s3 shows them (@lark, one batch): *Hatch*, *Dive*, *Return*, *Loop*, the 3 memorial labels
(*peak length*, *time alive*, *runs survived*) + *hatched / fell*, the node names (*Bloom*, *Mote Pull*,
*Fall Feast*, *Dross Grazer*, *Wide Mouth*, *Coil*, *Coil'*), a *legacy* label. s2 can ship with keys only.
**Magii:** hazard names (blocks only named hazards in s5).

---

## 7. Open calls (Alex), recommended first

1. Legacy pool: **a) a floor every new hatch starts from (account-wide, capped 57)** · b) spent by the next hatch (then it is at most 5 and the cap never matters)
2. Where legacy points can go: **a) anything but Molt (sheds stay earned)** · b) anywhere, Molt included
3. Second colour: **a) one pair per life, the first junction bought fixes it (canon: "a second colour")** · b) both neighbour pairs
