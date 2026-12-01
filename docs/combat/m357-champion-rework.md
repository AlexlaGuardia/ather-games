# M357 — Champion rework (fight slice 1)

Alex 12-01: Discord testers found champions "way too easy" and unimpressive, so the champion gets a full rework. The canon shape is
RULED in `athernyx/CANON/design-briefs/hollow-champion.md` (Rulings 12-01): it stays **rooted in its leak column until roused**, then
**tears free** and fights while the column stays behind. What is knocked off it **can become a crawler** (Alex: "50% chance to just die
off"). It stands **2.5-3x keeper height** and its arms reach. The fight design below (rouse, tells, numbers) is Jin's, not canon.

Ships behind **`?champ2=1`** (default OFF). Code: `src/app/shimmer/open/ather/champ2.ts` (dials + rolls) and `champion.ts` (every
branch gated on `c.champ2`). Tests: `champ2.test.ts`. Audit sim: `scripts/sim/m357-champ-audit.ts [n]` (`wilds-sim.ts championDuel`).

## 1. Audit: today's champion (flag off)

| | |
|---|---|
| Body | 3.6 m (about 2x keeper), radius 1.0, walks **1.35 m/s** (the keeper walks 4.2) |
| HP | 3 bars x 500 (M245 s2). A break: it **submerges for 3.2 s (it can't be hurt)** and the node sends a wave (4 walkers, then 4 + 2 flits) |
| Moves | SLAM (ring r 5.5, 24 dmg, 1.0 s tell) · LUNGE (11 m line, 20 dmg, 0.8 s tell) · VOLLEY (5 spits, 10 each, 0.9 s tell) |
| Pattern | bar 1: one attack by range; bar 2: two-attack combos; bar 3: panic (1-3 random, tells never below 0.55 s) |

Measured (`m357-champ-audit.ts`, 60-100 seeds, default Repeater, no brood). "Kite" is a new sim bot that plays the way the testers
did: it holds 13-17 m off the champion and strafes. "Newborn" is the old M120 bot.

| flag off | won | died | win time (median) | hp taken a fight | from its own blows |
|---|---|---|---|---|---|
| newborn solo | 48/60 | 12 | 44 s | 64 | 43 |
| newborn duo | 60/60 | 0 | 26 s | 22 | 21 |
| **kite solo** | **60/60** | **0** | **36 s** | **4** | **4** |
| kite duo | 60/60 | 0 | 26 s | 4 | 3 |

**Why it's easy:** at 1.35 m/s it can never close on a keeper who backs off, and its 11 m lunge and 5.5 m slam don't reach anyone
standing 13 m away. A tester who kites takes **4 hp** a fight and kills it in **36 s**. The wave adds are the only real threat, and they
only arrive at a break. While it submerges, the fight just pauses. The old gates (spirit-fight.test (10), ~45% newborn deaths)
measured the newborn bot, which strafes in close and walks into the slam. Players don't fight like that.

**What threatens the keeper today:** the lunge, and the slam if you stand close. The volley almost never lands on a strafing keeper.
Damage from spits and adds is 0-2 a fight once the waves are cleared.

## 2. The new design (`?champ2=1`)

### Phase A: ROOTED (it starts here and returns here)
- It rises **in its leak column** and does not walk. Its body is 4.8 m (**2.75x keeper**) and its bars are bigger (3 x 2000).
- **The column feeds it:** if it goes 1 s without being hurt, it heals 14 hp/s.
- It picks an attack by range:
  - under 7 m: **SLAM** (the old ring)
  - under 10.5 m: **REACH**, a long arm dragged along a locked line from the column (strip 10.5 x 2.2 m, 22 dmg, 0.85 s tell, the
    lunge's strip drawn longer and wider)
  - further out: **VOLLEY**
- **Rouse.** Any one of these rouses it:
  - 1000 damage taken while rooted (half a bar)
  - a keeper inside 7 m for 2.5 s in total
  - its first bar breaks

### Phase B: TEAR (the rouse's tell)
- A slam tell that is bigger and slower: a 6 m ring with a 1.5 s tell. Pressure can't shorten it. When it lands it deals 18 damage,
  **3 chunks come off**, it is free (`champ-free`), and **the column stays** at the node, drawn as a stump.

### Phase C: TORN FREE
- Mobile at **3.2 m/s** (was 1.35). Kiting still works, but you can't kite forever: you strafe at 2.6 and it gains on you.
- Its lunge runs **14 m**. Slam and lunge hit for x0.75 of their old damage (18 / 15) because they land far more often now.
- **Re-gathers fast:** after 2.2 s without a hit it heals 45 hp/s within its bar. If one of its own crawlers gets within 1.4 m of its
  body, it **pulls it back in** and heals that crawler's hp.
- A bar break **staggers** it for 1.1 s and 2 chunks come off. It no longer submerges and the node sends no wave: the crawlers are its
  adds now.
- Leash: walk away and it goes home, **roots again**, and keeps the bar it reached. The next approach rouses it again.

### Crawler sheds
- **1 chunk per 150 damage**, plus the tear and break bursts. Each chunk rolls **50% (Alex): a crawler, or it dies off** (inert, an
  event only).
- **Cap: 5 live crawlers** per champion. A chunk past the cap dies off whatever it rolls.
- Crawler stats: 60 hp (4 Repeater rounds), x1.15 walker chase speed, x0.5 walker damage. The placeholder body is a walker at 0.7
  scale with the walker's hit volume. The real model is assets-M357crawler's.
- Crawlers feed it if you ignore them, so the fight is "keep it off you **and** keep its pieces from getting home".

### Tells the player can read
| | tell | way out |
|---|---|---|
| slam | ring fills, r 5.5 | be outside it |
| reach (rooted) | wide strip 10.5 m from the column | step off the line, or stand past 10.5 m |
| volley | fan | strafe across it |
| **tear** | **bigger ring (6 m), 1.5 s** | get out. Chunks come off, then it comes for you |
| lunge (free) | strip 14 m | sidestep. You can't back out of it |
| re-gather | it heals on the bar (HUD) when left alone or when a crawler reaches it | keep hitting it, kill crawlers near it |

### Solo vs chord (duo) scaling
Slice 1 didn't scale (a duo took 0.55x the solo time). **s2 scales it: see section 5.**

## 3. Targets and the numbers (flag on, `champ2.test.ts` (7) gates)

Targets: **solo default loadout 2-4 min**. Deaths are possible but recoverable: a kiting tester gets hit but survives, and a sloppy
newborn sometimes dies. A duo is clearly faster and safer.

| ?champ2=1 (40 seeds) | won | died | win time (median) | hp taken | crawlers shed |
|---|---|---|---|---|---|
| newborn solo | 18/40 | 22 | 129 s | 98 | 24 |
| newborn duo | 38/40 | 2 | 71 s | 44 | 24 |
| kite solo | 40/40 | 0 | 128 s | 20 | 25 |
| kite duo | 40/40 | 0 | 72 s | 7 | 25 |

Gates (in `champ2.test.ts`):
- kite solo: 120-240 s, won >= 36/40, hp taken >= 12
- newborn solo: 120-240 s, won >= 10, died 8-30
- duo: no slower than 0.7x solo, kite duo died <= 4, newborn duo deaths below solo
- flag off stays the old fight

The flag-off gates (spirit-fight.test (10), wilds-merge.test) are **untouched and still pass on identical numbers** (89/200 47.2 s).
The rework has its own gates because it is behind a flag. When the flag flips, those two gates move to the new numbers (11-28
precedent: Alex re-pinned after a deliberate difficulty change).

**Sim note:** under `champ2` the bots react to a lunge's strip by **sidestepping after 0.35 s** (a human's reaction). The old
back-off-and-sidestep can't escape a 14 m line. Flag off, the bots are byte-identical.

## 4. Slice-1 limits / next
- The body is a **placeholder**: the old primitives scaled to 2.75x, longer arms, a grey column at the node. The model is
  sprites-M357model's and the crawler is assets-M357crawler's.
- **Guests:** `root` and `tearing` aren't on the wire yet. A guest sees the host's champion move and its tells, but no column and no
  rooted look. Shed crawlers travel as walkers, at full size on a guest. s2 adds the fields to the champion row.
- Next:
  - Alex feels `?champ2=1`, then tune
  - chord hp scaling
  - a re-gather VFX (shreds crawling home)
  - a rouse sound/shake
  - swap in the model and crawler when they land
  - flip the flag, then re-pin the flag-off gates

## 5. Slice 2 (fight s2): multiplayer, party scaling, newborn fairness, tells

### Multiplayer: the champion row carries the rework
A reworked champion's row (`fight-share.ts` `encodeChamp`, used one-host and by `zone.snap` / `zone.hand` under `?bubbles=1`) adds a tail:
`[..13 old fields, root 0|1, tearing 0|1, party 1..4, rouse 0..1, ...its live crawlers' ids]`. An old champion's row is the old 13 fields
exactly. A guest's page (with or without the flag) now:
- draws the **column** (rooted, then the stump) and the **tear's 6 m ring**, from `root` / `tearing`
- draws the **big body** and hits the big hit volumes (`champDims(c, ch)`: a champion whose row had a root is the 2.75x one)
- shows the HUD bar at the **party's size** (`barOf`)
- draws the champion's **crawlers small**: the ids on the row mark those Hollows (`shed`), whichever snap carried them
- reads the **rouse** progress for the tremor
Junk is refused (root/tearing not 0|1, party outside 1..4, rouse outside 0..1, hp past the row's own party bar, a cut tail, too many ids).

### Party scaling
- A keeper is **engaged** when inside 30 m of the champion or its node. Each one past the first makes a bar **+40%** (2000 / 2800 / 3600 /
  4400) and lets **+2 crawlers** up (cap 5 / 7 / 9 / 11). Counted up to 4.
- When a mate joins, the bar grows and **keeps the fraction** it was on. It **never shrinks mid-fight** (a mate stepping out doesn't make it
  cheap for the one who stays). Home and rooted again, it starts over at the solo size.
- The rouse damage is **half a bar** whatever the bar's size.
- A solo keeper's champion is exactly the s1 one (2000 bars, cap 5).

### Newborn fairness (hub concern; Alex: power = choice, a default-loadout newcomer keeps pace)
s1 killed 54% of solo newborns. The breakdown said why: **lunge 77 hp of the 98** a newborn took. On the panic bar the old rule cut every
tell to `PANIC_MIN_WINDUP` 0.55 s, and a 14 m lunge at 0.55 s can't be read. The fix is one rule: **torn free, its lunge keeps the full
0.8 s tell on every bar** (`lungeWindup` / `lungeMin`). Nothing else changed in the fight. Tried, n=40 (newborn solo deaths): 1.0 s -> 0,
0.9 s -> 3-4, 0.85 s -> 6, 0.82 s -> 6, 0.8 s with the panic cut kept -> 22, **0.8 s flat -> 10 (25%)**.

### Tells you can see (existing primitives only; the real model is the sprites lane's)
- **Rouse tremor:** while rooted the column **pulses**, faster and wider as the rouse nears; past a quarter of the way the body **shakes**,
  and during the tear's tell it shakes hardest (`tremorM`).
- **Lunge GO:** the strip is drawn for the whole wind-up, and in its **last 30%** it **flashes** (`lungeFlash`). Reworked champion only
  (flag off, the strip is as it was).

### Numbers (`m357-champ-audit.ts 40`, seeds 7001+13i)

| ?champ2=1, n=40 | s1 died | **s2 died** | s1 win (median) | **s2 win** | s1 hp taken | **s2 hp taken** | crawlers (s2) |
|---|---|---|---|---|---|---|---|
| newborn solo | 22 (54%) | **10 (25%)** | 129 s | **128 s** | 98 | **86** | 24 |
| newborn duo | 2 | **1** | 71 s | **98 s** | 44 | **66** | 33 |
| kite solo | 0 | **0** | 128 s | **128 s** | 20 | **8** | 26 |
| kite duo | 0 | **0** | 72 s | **98 s** | 7 | **4** | 33 |

A duo is now **0.77x** the solo time (was 0.55x) and still clearly safer. Flag off is untouched (spirit-fight 89/200 47.2 s, identical).

**Gates moved in `champ2.test.ts` (7), because the feature changed what they measure:**
- newborn solo died `8..30` -> **`5..12`** (12-30%), won `>= 10` -> **`>= 28`**
- kite solo hp taken `>= 12` -> **`>= 6`** (the kiter reads the fairer lunge too; it still lands about twice flag off's 3-4)
- duo time `<= 0.7x` solo -> **`0.6..0.85x`** (scaling makes a duo slower than s1's, on purpose)

New tests (8)-(10): the wire round trip (runner -> JSON -> a flag-off guest), junk, zone.snap lists, party scaling, home reset, the rouse
line at duo size, the fair lunge tell, the tell helpers. 13 mutations, each confirmed applied, all red.

### Fixed on the way (prod duo leg)
A bar broken **during the tear's tell** restarted the tell, so a duo's burst could break bar after bar through it and kill the champion
still rooted. The tell now runs on (`champ2.test` (3), mutation red).

### Prod (edesk, flag on via `?champ2=1`)
`m357-champ2-check` solo PASS (build f6afdf30). `--guest` (2 pages, one party) PASS on d03ceb94: the guest is shown it rooted with party 2
(the runner's bar 2800), sees the tear, then free; the runner shed 9 crawlers and the guest marked all 9 small; 0 page errors.
`--guest --bubbles` (zone owners) PASS the same way (8 shed, 8 marked). `m156-champ-check --alone` PASS (flag off). edesk load 9.6-13.3.

### Still open
- Mixed flags in one party: a page **without** `?champ2=1` that is handed a reworked champion to run (bubbles hand-over) keeps it rooted
  but never rouses it (the rouse is gated on the page's flag). Every tester in a party should use the same URL until the flag flips.
- The `rouse` sound and a re-gather VFX; the new model + crawler model (Alex's picks).

## s3 (assets-M357s3, 2026-12-01): Alex's move notes: lobbed volley, swept lunge, knockback
- **VOLLEY (?champ2=1)**: 9 globs flung UP off the arms / crown (fling points: CHAMP2.fling when the model hands them, else
  champ-moves FLING_DEFAULT), each lobbed (own gravity 8 m/s2, climbs ~7 m) onto ONE LINE along its aim: 4 m out, every 2.1 m,
  to 20.8 m. Flight exactly 3.0 s; splash r 1.5 m, 10 a splash (the line has no hole: neighbours overlap; one step off = 0).
  Pattern = a line because it is the lunge strip's lesson again ("step off the line"): the newborn already learned it.
  Marks: volley-marks.tsx (the tells' warm ring + filling disc), faint along the line through the windup, one per glob in the air.
  Wire: the spots are a pure function of (x, z, ax, az), already on the champion row; a guest's ghost copy draws, never hurts.
- **LUNGE (?champ2=1)**: hit = the capsule swept from last step's spot to this step's front (LUNGE_FRONT 1.5 m), keepers + mates.
- **KNOCKBACK**: champion slam / tear / reach / lunge 1.4 m (?champ2=1); every Hollow melee blow 0.7 m, a gathered pooler
  (mass >= 2) 0.9 m (?hollows2=1); cap 1.8 m per frame (strongest blow wins, no stacking). Delivered as a small hop through
  launchKeeper (walls / ledges = the walker's own collision). Mates: `k` on the hurt row (encodeKick / decodeKick).
- **Sim** (n=40, seeds 7001+13i; the bot reads a live mark after BOT.react 0.35 s and steps off the line, wilds-sim lobOn):
  without reading the marks a newborn died 39/40 (the line is NOT survivable unread: the marks are the fight). With them:
  splash 8 -> newborn solo died 5/40 (12.5%); splash 10 (shipped) -> 7/40 (17.5%, Alex's 15-25%); splash 12 -> 7/40.
  champ2.test gates (shipped run, splash 8): kite solo 2/40 died 126 s, newborn solo 5/40 124 s, duos 96 s. All gates green.
- Tests: champ-moves.test 43/0; 7 mutations red, each confirmed applied (point lunge test, no mob kick, lob direct-hit, n 5,
  no slam shove, ghost splash hurts, spit gravity).
