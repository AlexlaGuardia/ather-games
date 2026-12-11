# M544: Voranyx mobile, the hardcore-saves + shared-wheel plan (s1, 2026-12-11)

Plan only, no game code. Alex's rulings 12-10/12-11 are in `board/rows/M544.md`. Every node name, skin-stage
name and UI label below is a WORKING name (@lark owes the real ones). Canon words used are already in
`CANON/world/voranyx.md` (Silt, dross, blank thread, sublimate, mana bubbles); anything new is flagged **[Magii]**.
Today's code numbers used: `START_MASS 16`, `bodyRadius = 4 + 1.15*sqrt(m)`, `segCount = 1.6*m`, `SEG_SPACING 6`,
`TURN_RATE 3.4`, `SPEED 96`, skin tiers at peak 1000/2000/3000.

---

## 1. Save files = named lives

| Item | Call |
|---|---|
| Slots | **3** named serpents alive at once (open call 1) |
| Create | tap empty slot -> name (1-14 chars, letters/space/`-`/`'`) -> pick niche (4 element tiles) -> Hatch |
| Name suggest | a die button drawing from an EXISTING name pool only (none in Voranyx today: ship without the die, or reuse a pool Magii names) **[Magii]** |
| A run | pick a slot -> Dive -> play. Ends 2 ways: **Return** (lives, banks points) or **death** (hardcore: gone) |
| Death | serpent + its wheel are deleted; a memorial entry is written; the slot is empty again |
| Carry-over | memorial hall only (Alex 12-11). Extra soft carry (1 skin stage kept / a free slot) = open call 2 |
| Store | device-local first (`voranyx.lives.v1`, `voranyx.memorial.v1`); server save is a later slice with the live arena |

**Memorial hall entry (one card per fallen serpent, newest first, keep last 50):**

| Field | Example | Source |
|---|---|---|
| name | Ossel | slot |
| niche | water (colour chip) | wheel node 0 |
| final look | skin stage + junction layers (a small drawn serpent) | wheel |
| peak length | 1,412 | best peak of any run |
| time alive | 2 h 14 m | sum of run time across all runs |
| runs survived | 23 | count of Returns |
| sheds | 3 / 5 | wheel |
| cause of death | "struck a rival" / "struck its own coil" / "the void" / hazard name | last run's killer |
| hatched / fell | 12-11 / 12-14 | dates |

---

## 2. The ONE SHARED WHEEL

Shape: centre = the **blank thread** (unallocated, canon: born blank). 4 spokes at 90 deg (mana N, storm E,
earth S, water W, the `ELEMENTS` order clockwise). Inner ring joins the spokes at Molt 2; outer ring at Molt 4.
Each ring arc between two neighbours = 2 forage nodes, a junction, 2 forage nodes.

```
                         [M5]
                         [M4]=F=F=<J'>=F=F=  (outer ring, to storm M4)
              (to water)  [M3]
          =F=F=<J>=F=F=  [M2]  =F=F=<J>=F=F=          J  = junction (hybrid layer 1)
                         [M1]                         J' = outer junction (hybrid layer 2)
                       (MANA niche)
  [M5][M4][M3][M2][M1](WATER)  o  (STORM)[M1][M2][M3][M4][M5]
                       (EARTH niche)                  o  = blank thread (centre)
                         [M1]
          =F=F=<J>=F=F=  [M2]  =F=F=<J>=F=F=
                         [M3]
                         [M4]=F=F=<J'>=F=F=
                         [M5]
```

**Rules**
- Niche = node 0 of your spoke, picked at hatch, free, permanent (one niche per serpent).
- Molt nodes: ONLY on your own spoke (the other 3 spokes' Molt nodes are locked). So every serpent's size
  power follows the same 5-node ladder: power = size only, the same for all.
- Ring nodes (forage + junctions) are open to all; you walk out along the ring from your spoke (adjacency:
  a node is buyable when a neighbour is owned at L1+).
- Nothing on the wheel adds survival/combat power (Alex cut it). Forage = collect more; Molt = size; the rest is looks.

### 2a. Molt line (your spoke): 5 nodes x 3 levels. L3 = the SHED.

| Node | L1 cap | L2 cap | L3 = SHED cap | start mass after shed | skin stage at shed | cost L1/L2/L3 |
|---|---|---|---|---|---|---|
| none | 300 | - | - | 16 | element colour on the blank thread (today's look) | - |
| M1 | 380 | 460 | 550 | 24 | 1 Hatchling | 1/1/2 |
| M2 | 650 | 760 | 880 | 36 | 2 Ridged | 2/2/3 |
| M3 | 1000 | 1150 | 1300 | 54 | 3 Marked | 3/3/4 |
| M4 | 1480 | 1680 | 1900 | 80 | 4 Glowing | 4/4/5 |
| M5 | 2150 | 2450 | 3000 | 120 | 5 Ascendant | 5/5/6 |

- Size cap = the most mass this serpent can hold in one run (past it, food still fills the growth bar).
- Each element has its own 5 skin stages (4 x 5 = 20 skins). Stage names are working names; the stage LOOK
  builds on today's skeleton + `MARKING` (diamond/bolts/chevrons/crescents grow bolder per stage).
- Totals: shed 1 = 4 pts, shed 2 = 11, shed 3 = 21, shed 4 = 34, shed 5 = 50.

### 2b. Forage nodes (ring), element-flavoured, 2 levels each

Each element owns the 2 ring nodes nearest its spoke on BOTH of its arcs (inner ring: 16 nodes, outer: 16).

| Element | Bloom node (per lvl) | Perk node (per lvl) | cost L1/L2 |
|---|---|---|---|
| mana | mana seeds +15% mass | Mote Pull: magnet reach +15% | 2/3 |
| storm | storm seeds +15% mass | Fall Feast: mana bubbles from the fallen +15% | 2/3 |
| earth | earth seeds +15% mass | Dross Grazer: dross +20% mass | 2/3 |
| water | water seeds +15% mass | Wide Mouth: eat radius +10% | 2/3 |

Same-name nodes on the inner and outer ring stack (max Bloom = 4 lvls = +60%). Outer-ring copies cost 3/4.

### 2c. Junctions (hybrid skin layers)

| Junction | Where | L1 (layer) | L2 (layer) | cost |
|---|---|---|---|---|
| J mana-storm, storm-earth, earth-water, water-mana | inner ring mid-arc | neighbour colour on crest + fins | neighbour colour in body bands | 5/6 |
| J' (same 4 pairs) | outer ring mid-arc | neighbour's marking added to the head | a 2-colour pattern (pattern per pair) | 7/8 |

Hybrid names per pair (e.g. a storm-water serpent) are open **[Magii]**: no hybrid kind exists in canon.

**Wheel size:** 1 niche + 5 Molt x3 + 32 forage x2 + 8 junctions x2 = 96 levels; full cost = Molt 50 + inner
forage 80 + outer forage 112 + junctions 104 = 346 points (~77 good runs). A long life looks unique; nobody finishes.

---

## 3. Point economy

| Item | Number |
|---|---|
| Growth bar | 5 pips per run. 1 pip = gross intake (everything eaten, not net length) equal to 20% of your CURRENT size cap |
| Points | 1 per pip, max 5 per run; banked ONLY on Return (death = run's points die with the serpent) |
| Why % of cap | the bar scales with the serpent, so a good run pays ~4-5 points for its whole life (Alex: ~4-5) |
| Good run | ~5 min, eats ~1x its cap = 5 pts. A short/cautious run (60-120 s) ~ 1-2 pts |

Runs to milestones (good runs at ~4.5 pts):

| Milestone | Points | Good runs |
|---|---|---|
| shed 1 (Hatchling) | 4 | 1 |
| first junction (M1 L1, M2 L1, 2 forage, J L1) | 1+2+2+2+5 = 12 | ~3 |
| shed 3 (Marked) | 21 | ~5 |
| shed 5 (Ascendant) | 50 | ~11 (~1 h of play) |

**Big start = bigger target + wider turn (the tradeoff; power = size only):**

| Start mass | head radius | body length (u) | turn rate (proposed) | turn circle (u) |
|---|---|---|---|---|
| 16 (none) | 8.6 | 156 | 3.40 | 28 |
| 24 (shed 1) | 9.6 | 228 | 3.18 | 30 |
| 36 (shed 2) | 10.9 | 348 | 2.95 | 33 |
| 54 (shed 3) | 12.5 | 516 | 2.72 | 35 |
| 80 (shed 4) | 14.3 | 768 | 2.51 | 38 |
| 120 (shed 5) | 16.6 | 1152 | 2.29 | 42 |

Proposed rule (new): `turn = 3.4 * min(1, (bodyRadius(16)/bodyRadius(mass))^0.6)`, floor 1.6 rad/s (reached
~550 mass). Today turn is flat at every size; this makes ALL big serpents turn wider, so a big start is a
real risk on spawn. Open call 4.

---

## 4. Solo first (offline): AI serpents + hazards

Arena: 6-8 AI serpents, today's Silt (`ARENA_R0 3200`, the shrinking void ring). AI sizes spawn around YOUR
start mass (x0.5-x3) so a shed serpent meets bigger rivals.

| AI archetype | Behaviour (built on today's `aiThink` layers: edge -> avoid -> food -> cruise) | share |
|---|---|---|
| Grazer | today's AI: eats the nearest food, avoids bodies, never hunts | 40% |
| Cutter | when a smaller serpent's head is within 400u, boosts to cross 120u ahead of it | 20% |
| Coiler | when big (>2x a nearby serpent), circles it for up to 6 s to box it in, then leaves | 15% |
| Scavenger | heads for every death within 900u (mana bubbles), boosts in | 25% |

| Hazard (working names, none canon yet **[Magii]**) | Effect | from |
|---|---|---|
| the void ring | today's: closing edge, lethal | live |
| dross drifts | dense dross patches (food rich, crowded) | uses canon dross |
| Silt vents | burst every 8 s, pushes heads 60u | new |
| dark patches | lights off inside; only glow shows | new |

**Return:** button appears at 60 s run time (bottom-left). Tap -> 3 s "sinking" (still hittable, no
steering lag) -> run ends, points banked, serpent lives. A hit during the 3 s = death. Open call 5 (3 s vs instant).

---

## 5. Phone controls

| Option | Verdict |
|---|---|
| A. Floating stick (touch anywhere on the left 60% = stick centre, drag = heading) | **PICK**: one thumb, no aiming at a tiny serpent under the thumb, already half-built (`ArcadeControls` stick) |
| B. Tap-to-point (heading toward the touch) | thumb covers the head, the thing you watch |
| C. Tilt | sick-making, bad in bed/bus |

| Input | Touch |
|---|---|
| steer | left floating stick (dead zone 10 px; heading = stick angle, today's eased turn) |
| boost | hold the right thumb button (72 px, bottom-right) |
| AFK loop | a toggle chip top-right ("Loop"), runs today's `afkHeading` serpentine for 300 s; any stick touch cancels it |
| Return | chip bottom-left, appears at 60 s |
| pause | the phone backgrounding = pause (unless Loop is on) |

**Orientation: PORTRAIT.** One-handed play is the point (stick + boost reachable by two thumbs, or one with
Loop). Use today's camera with a portrait view and the zoom eased out ~15% so you still see ~1 rival ahead.

---

## 6. Carries vs new; build order

| Carries (lib/, tested) | New |
|---|---|
| sim: `tick`, `aiThink`, food kinds (seed/mote/dross/bubble), metabolism, boost, void ring | save slots + memorial store (`lib/lives.ts`) |
| `serpent.ts` skeleton + `MARKING` + skins-as-data + `serpent-draw.ts` | the wheel data + rules (`lib/wheel.ts`, pure) + wheel screen |
| `afkHeading`, eased turn, eased zoom | size cap, start mass per shed, turn-by-size, growth bar -> points |
| `progress.ts` peak/skin tiers (desktop keeps it) | 20 element skin stages + 8 hybrid layers (data) |
| Capacitor shell pattern (`mobile/magi`, M393) | AI archetypes, hazards, Return, portrait HUD, touch stick |

Desktop `/voranyx` stays the arcade cabinet (endless + daily). The mobile game is a new route (`/voranyx/life`,
working) reusing `lib/`; only the mobile app (WebView UA) opens it, like `/magi`.

| Slice | What | Done-check |
|---|---|---|
| s2 | `wheel.ts` + `lives.ts` pure: node table, adjacency, costs, cap/start per shed, points from bar, death -> memorial | unit tests (mutation-checked) |
| s3 | the life loop on desktop behind a flag: slots, naming, niche pick, size cap, growth bar, Return at 60 s, death -> memorial | prod check: hatch, Return banks 1+ pts, a forced death writes a memorial card |
| s4 | the wheel screen (radial, pan/zoom, buy node) + skin stages as data (placeholder looks) | prod check + alex-look sheet of 4x5 stages |
| s5 | AI archetypes + hazards + turn-by-size | check: each archetype seen acting in a seeded run |
| s6 | portrait touch HUD (stick, boost, Loop, Return) + Capacitor shell `mobile/voranyx` | WebView-UA check at 390x844 (mobile app only; site stays desktop-only per M305) |

---

## 7. Open calls for Alex

1. Live slots: **a) 3** · b) 5 · c) 1 (true hardcore)
2. Carry-over beyond the memorial: **a) none** · b) the fallen serpent's top skin stage stays unlockable for the next hatch · c) +1 point for the next hatch per shed reached
3. Points on death: **a) the run's points die too** · b) half the run's points go to the next hatch
4. Turn-by-size: **a) yes, all serpents turn wider as they grow (floor 1.6)** · b) only the start-size gap · c) no, flat turn
5. Return: **a) 3 s sink, still hittable** · b) instant
6. Size cap ladder: **a) as 2a (300 -> 3000)** · b) half it (faster, smaller serpents on phones)
7. Orientation: **a) portrait** · b) landscape
8. Forage in the live arena later: **a) keep (it is collection, not combat)** · b) solo-only, off in PvP

**For Magii:** hybrid serpent names per junction pair; hazard names (vents / dark patches); whether
"shed / molt" for a Voranyx is canon (the canon says they sublimate when starved, nothing on shedding);
the 5 skin-stage names. **For @lark:** every UI label here (Dive, Return, Loop, Hatch, the memorial card
fields, node names, death causes).
