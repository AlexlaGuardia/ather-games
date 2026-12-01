# M358 s1: the Hollows pass (`?hollows2=1`, default off)

Alex 12-01, after the Discord tester wave: fights are too easy. Champions get their own rework (M357, `?champ2=1`).
This pass makes the regular Hollows a real threat. It changes **how they come at you**, not their hp or their damage
(M245 set those; power = choice, guns = damage).

Code: `src/app/shimmer/open/ather/hollows2.ts` (everything new), 11 small flag-gated hunks in `combat.ts`, and one line in
`combat-layer.tsx` that reads the URL. Tests: `hollows2.test.ts` (22 asserts, 8 mutations, all red, each confirmed applied).

## How it was measured

The offline sim `wilds-sim.ts` › `packFight`: the scripted newcomer keeper (the default Repeater, about 4 taps a second,
about 1.2 deg of aim error, strafes, backs off a walker inside 5 m, flat open ground). The pack starts in a clump 22 m out,
already on the keeper. A hit = any frame the keeper's hp went down. n = 200 fights a row (100 for the spirit-trio rows).
Kinds in the code: walker = `shambler`, pooler = `pooler` (was `crawler` until M358 s3), flit = `floater`.

## Before (flag off, today's prod)

| fight | won | died | time to clear | hp lost (avg / max) | hits a fight | fights with any hit |
|---|---|---|---|---|---|---|
| 1 walker | 200/200 | 0 | 3.5 s | 0 / 0 | 0 | 0% |
| 1 pooler | 200/200 | 0 | 4.8 s | 0 / 0 | 0 | 0% |
| 1 flit | 200/200 | 0 | 3.1 s | 0.1 / 6 | 0.01 | 1% |
| pack 3 walkers + 1 flit | 200/200 | 0 | 11.4 s | 0.2 / 6 | 0.03 | 3% |
| pack 4 walkers + 1 flit | 200/200 | 0 | 13.7 s | 0.3 / 12 | 0.05 | 4% |
| brood of 3 poolers (drained) | 200/200 | 0 | 8.4 s | 0 / 0 | 0 | 0% |
| with a spirit trio, 4w+2f / 5w+1f | 100/100 | 0 | 15.5 s | 4.9 / 1.1 | 0.8 / 0.2 | 45% / 7% |

A newborn takes **less than 1 hp out of 100** from a full pack. Nothing touches them in 96 of 100 fights.

## Why it is easy

1. **They cannot catch you.** A walker chases at 2.1 m/s (0.8 to 1.15 per body). A keeper walking backwards goes about 3.7.
   Anyone who backs off is never reached.
2. **The lunge cannot connect on someone moving away.** 0.45 s windup, then a 2.1 m lunge. A keeper backing off moves 2.8 m
   in that time.
3. **They die before they arrive.** A walker is about 9 Repeater body shots (150 hp, 18 a shot), so about 3.5 s. From 22 m
   at 2.1 m/s it needs about 10 s to arrive.
4. **They queue down one line.** A pack comes as a narrow arc from its own side, so backing straight away from it keeps
   every member in front of you, one at a time.
5. **The flit spits at where you ARE.** A spit flies about 1.5 s at 11 m/s. Any strafe beats the whole burst. A lone flit
   also dies (3.1 s) before its 2-3 zips and hold are done.
6. **Packs are small.** 3-5 with one flit.

## The pass (behaviour first)

From the canon brief (`design-briefs/hollows.md`): a Hollow **rises toward you**, it does not stalk. It comes **up out of a
spot**. You are the brightest thing in a drained place. Staging, timing and numbers are the build's.

1. **The surge.** Within 14 m a walker chases 1.55x faster (2.1 to about 3.3 m/s). It closes faster the nearer it gets.
2. **The rise.** A walker that is on you but more than 15 m out **sinks into the ground (0.7 s, the tell)** and **comes up
   6.5-9 m from you (0.9 s)**, on its pack's flank bearing. It does nothing while it rises, and it can be shot. Once per Hollow.
   Poolers never rise (pooling on drained ground is their threat).
3. **The flank.** A roused pack spreads over +-105 deg from its own side, so members come at you from both hands at once. They lean
   toward their bearing as they close. They never circle: a sim variant that circled cost the newborn only 9 hp a fight
   (a circling Hollow is one you shoot for free), so the members cross over and come in.
4. **The reach and the tell.** The lunge reaches 1.25x further and moves 1.3x faster. The **windup is 1.3x longer
   (0.45 to 0.585 s)**, so it is easier to read. It tracks you through the windup and commits when it springs, so a sidestep at
   the spring beats it and walking straight back does not. Recovery is 0.75x. **No more than 2 wind up at once**, so every hit
   can be read.
5. **The lead.** A flit aims at where you are going (0.85 of your movement over the spit's flight). A change of direction still
   beats it.
6. **The pack.** 4-6 to a pack, with up to two flits.

## After (flag on)

| fight | won | died | time to clear | hp lost (avg / max) | hits a fight | fights with any hit |
|---|---|---|---|---|---|---|
| 1 walker | 200/200 | 0 | 3.8 s | 0 / 0 | 0 | 0% |
| 1 pooler | 200/200 | 0 | 4.8 s | 0 / 0 | 0 | 0% |
| 1 flit | 200/200 | 0 | 3.1 s | 0 / 0 | 0 | 0% |
| pack 3 walkers + 1 flit | 200/200 | 0 | 11.3 s | 11.5 / 58 | 1.4 | 69% |
| **pack 4 walkers + 1 flit** | 195/200 | **5 (2.5%)** | 13.8 s | **31.5** / 100 | 3.0 | 89% |
| pack 4 walkers + 2 flits | 186/200 | 14 (7%) | 16.1 s | 41.8 / 100 | 4.6 | 96% |
| pack 5 walkers + 1 flit | 183/200 | 17 (8.5%) | 16.4 s | 28.4 / 100 | 3.0 | 90% |
| brood of 3 poolers (drained) | 200/200 | 0 | 8.3 s | 0 / 0 | 0 | 0% |
| with a spirit trio: 3w+1f / 4w+1f / 4w+2f / 5w+1f | 100/100, 99, 100, 98 | 0 / 1 / 0 / 2 | 11-16 s | 8.9 / 22.9 / 37.7 / 18.3 | 1.1-4.5 | 62-98% |

**Target:** a newborn pack fight costs 30-50% of their health, and deaths are rare but possible. A typical pack (4 walkers +
1 flit) now costs **31.5 hp on average**, with **2.5% deaths** (8.5% for the largest pack fought alone). With spirits it costs
less. The time to clear barely moves (the Repeater still kills at the same rate), so it is the **pressure** that changed, not
the length of the fight. `hollows2.test.ts` (8) pins it: 4w+1f over 60 seeds, flag off under 3 hp lost and no deaths, flag on
25-50 hp lost, 10% deaths or fewer, a hit in at least 75% of fights.

## What it does not touch (yet)

- **Lone strays stay easy** (a lone walker or flit dies before it lands a hit, even after it rises). Packs are the normal case.
- **Poolers.** Broods still never land a hit unless they pool. Their threat is the merge (M120 s2). That is a call for s2.
- **Champions** are M357 (`?champ2=1`). This pass does not edit `champion.ts` or `zone-champ.ts`. Both flags can be on together.
- **Guests in a party** see a risen Hollow pop up where the host put it. Remote Hollows are placed at ground height
  (`easeRemote`), so a guest does not see the sink. That is for s2 if Alex keeps the pass.
- **Sim gates** (wilds-teeth, wilds-merge, spirit-fight) run flag off and are unchanged (flag-off numbers above are identical
  before and after the hunks). Nothing to re-pin.

# M358 s2: strays, broods, and the rise on the wire (same flag, `?hollows2=1`, default off)

## The instrument, first

The s1 sim bot saw a Hollow **under the ground** and walked away from where it would come up. A player cannot. `wilds-sim.ts`
now skips a Hollow more than 1 m under its ground (`h.sink > 1`; nothing sinks flag off, so every flag-off gate reads the same).
With s1's rules alone (strays switched off) that moves the typical pack from **31.5 to 45.1 hp lost** (2.5% to 5% deaths):
the s1 table under-counted the rise. That is still inside the 25-50 target, near its top.

## The rules, scaled to the body count (`hollows2.ts`)

- **The stray** (a walker alone in fact: no live pack mate, and no other walker on the keeper within 20 m; two loose walkers are
  not two strays). It sinks from 9 m (a pack member: 15), **bursts up in 0.6 s** (0.9), **1.8-2.6 m off on the side the keeper is
  walking to**, and comes up INTO its spring (a 0.25 s windup: the rise was the tell). Its surge is 2.6x inside 14 m, a hit staggers
  it 0.15x as long and does not break its windup, it leans in through the windup, and its lunge lasts 1.5x. A loose stray may rise
  twice; a pack's last member keeps its one rise.
- **The lone flit** holds after one zip (2-3 in a pack).
- **The brood** (crawlers on the keeper within 18 m of each other) fans round the keeper like a pack; a wandering crawler beside a
  brood mate that is on the keeper wakes with it; a stagger no longer drops one back to wandering (it keeps on you out to its
  `forget`); it skitters in at 1.7x from 30 m; it is plated (a hit staggers it 0.1x as long); it springs 2.2x further; a pooled body
  keeps its pace (M120's mass^-0.3 slow-down is undone).

## Before / after (wilds-sim newcomer, Repeater, n = 200, the bot blind under the ground)

| fight | flag off | s2 on |
|---|---|---|
| 1 walker (a stray) | 0 hp, 0% hit | **6.2 hp** (max 14), hit in **45%**, 0 deaths |
| 1 flit | 0 / 1% | 0.3 / 5% |
| 2 loose walkers | 0 / 0% | 0 / 0% |
| 1 pooler | 0 / 0% | 0 / 0% (clears 4.8 -> 3.0 s) |
| brood of 3, drained | 0 / 0% | 0 / 0% (clears 8.3 -> 5.8 s) |
| brood of 3, plain ground | 0 / 0% | 0 / 0% (clears 12.6 -> 7.5 s) |
| pack 4 walkers + 1 flit | 0.1 / 2% | 42.7 hp, 95%, 5% deaths |

**A lone walker is a nuisance now, not free.** The flit and the brood are **not solved**: they come in much faster (the brood
clears in half the time) but the newborn bot holds every crawler at 5 m and shoots it dead on the way in (a crawler is 120 hp,
about 1.7 s of Repeater). Hp is M245's, so the next lever is a design call, not a dial: a brood that arrives TOGETHER (waits to
pool, then rushes as one), or a pooled body that does something at range. Flagged for the hub.

## The rise on the wire

The host's depth under the ground rides the Hollow's row: `fight-share` snapshot `[.., state, mass|0, sink]` (10 long, only while
sinking), the zone row (`?bubbles=1`) `[.., gi, gj, sink]` (12 long, only while sinking; a depth outside 0-5 is refused). A guest
eases its copy's depth at the remote rate and takes the rise spot at once while it is more than 1.2 m under (no slide across the
ground). A host without the flag sends the old rows byte for byte. An older guest drops a 12-long zone row for the 1.6 s of a rise.

Tests: `hollows2.test.ts` 41 (s2 legs 9-12: the stray, the lone-walker fight band, the brood, the wire), 9 mutations red, each
confirmed applied. Prod: `scripts/m358-hollows2-check.mts` legs 5-7 (stray, brood, a two-page guest rise).

---

# M358 s3: the brood FUSES (same flag, `?hollows2=1`, default off)

Alex 12-01 pitch, Magii RULED-AFK `abdf9f1` (CANON `design-briefs/hollows.md` Q2: one substance, density decides form; the
champion's shed keeps the word "crawler", so the pooler's code kind is now `pooler`: 428f0d98, `asHollowKind` reads an old
`'crawler'`, the wire sends the kind's index 2 as before).

## The rules (`hollows2.ts` `H2.fuse`)
- **Near-sighted, aggressive.** A pooler bit notices the keeper at 4 m (was 20) and, once on them, holds on to 40 m. A bit wakes
  with a mate only if the mate is within 6 m (it has to see it).
- **Aimless.** Unaware, a bit mills round the middle of the bits it can see (2.5 m roam); it never seeks its kind. Broods pop off
  5-7 strong, 1.5-4 m apart.
- **Bump = fuse**, on any ground: hp summed (120 a bit), a 0.5 s lurch (the body swells and staggers).
- **3 pooled = the stalker density**: drawn and hit as the walker body (feet came as it gathered), walker dials x1.25 blow, x1.15
  pace; it rises like a walker. **6 pooled = the warden density**: the walker body x1.3, x1.5 blow, x0.85 pace, x1.35 reach,
  x0.3 flinch, too heavy to rise.
- Wire: the form and the lurch follow the `mass` column both paths already carry (fight-share snap, zone rows). Flag off: nothing changes.

Mapping call (for Alex): the open world has one bipedal Hollow body (`walker-body.ts`). The stalker and warden densities use
it (warden scaled 1.3); no new model.

## Before / after (`wilds-sim.ts broodFight`, newborn bot, Repeater, n = 100; the keeper leaves the brood `wait` s 90 m off)
| brood | wait | flag off: hp lost / hit / deaths | flag on: hp lost / hit / deaths | what it became (flag on) |
|---|---|---|---|---|
| 6 bits | 0 s (clear it early) | 0 / 0% / 0 | **2.0 / 9% / 0** | bits |
| 6 bits | 30 s | 0 / 0% / 0 | **19.7 / 48% / 0** | 60 wardens, 40 stalkers |
| 6 bits | 90 s | 0 / 0% / 0 | **14.4 / 35% / 1** | 77 wardens, 23 stalkers |
| 3 bits | 0 s | 0 / 0% / 0 | 0 / 0% / 0 | bits |
| 3 bits | 90 s | 0 / 0% / 0 | 0.5 / 3% / 0 | 100 stalkers |

The choice reads: clear a brood early for ~2 hp, or meet a warden for ~15-20 hp and a coin-flip of being hit. Tuning note: with
the warden allowed to rise (stray burst-up + spring) it killed 60-75% of newborns; a warden that walks in is a fight, not a wall.
A 3-brood's stalker is still easy (0.5 hp): splash pays most on a 5-7 brood milling in a 2.5 m knot.

Tests: `hollows2.test.ts` (13) the rename/alias, (14) bump fuses, 3 = stalker, 6 = warden, near-sight, commit, roam, the wire both
paths, the choice in the sim; 61/0, 8 mutations red, each confirmed applied. Prod: `scripts/m358-hollows2-check.mts` leg 8.

## s4: the brood is the CRAWLERS' (Magii correction, athernyx f4c3c2f, 12-01 ~16:1x)

Canon (`design-briefs/hollow-champion.md` › CORRECTED + glossary *Crawler*): the 13:0x pitch was about crawlers all along (the
code then called the pooler `crawler`). The s3 pooler brood is **retired**: poolers never fuse (under the pass they pool only on
drained ground, as M120 made them, and never take a form; populate lays M120's 2-3 broods again). **Crawlers** (the champion's sheds,
?champ2=1) take s3's rules: near-sighted (4 m) but committed (40 m), an aimless roam round their kind (a stalker keeps roaming:
it still gathers), a bump fuses (hp summed, a 0.5 s lurch), **3 = it evolves** (stalker density, the walker body), **6 = the final
form** (warden density, x1.3 body, 1.5x blow, 0.85x pace, no rise), which fuses no further and **drops a new crawler every 5 s
while it moves** (>= 0.3 m/s; at its back; the drop lands unaware). Under ?hollows2=1 a champion's shed lands unaware too
(flag off it lands on the keeper, as M357).

**The cap (ours):** a final form drops only while its champion's live crawlers, counted by MASS, are under 10. Ten = one final
form + four loose crawlers: its drops alone can never gather a second final form (that takes 12), so however long the fight runs the
field it feeds tops out at one warden and a stalker's worth. The champion's own sheds keep their M357 cap (5 live bodies + 2 per
extra keeper), which counts bodies, so the champion's sheds can still fuse into more than one final form over a long fight: that is
the champion's design, and a field already at 10 gets no drops on top.

Code words: `crawler` now means only the champion's shed (`h.shed`, `spawnCrawler`, `isCrawler`); the s3 `'crawler'` -> pooler kind
alias is gone (a `'crawler'` kind string is a plain walker; `__ather.spawn(dx, dz, 'crawler')` spawns a real crawler of the live
champion's node, else node `probe`). Wire: a fused crawler's mass rides the existing mass column (both paths); an unfused row is
byte for byte as before.

Sim (n = 12, newborn bot, brood of 6 crawlers): cleared at once 1.8 hp, no final form; left 60 s, 12/12 met the final form, 3.8 hp,
0 deaths, 4-8 drops through wait + fight. A crawler is 60 hp (a pooler bit was 120), so a crawler final form is 360 hp and the
newborn still clears it easily: how hard it should hit is the next dial (Alex's feel), not this slice.

Tests: `hollows2.test.ts` (13) no alias, wire index 2 = pooler; (14) poolers never fuse / never form; (15) crawler fusion, forms, no
fusing past 6, two champions' crawlers stay apart, near-sight, commit, roam, the wire; (16) drops 3-4 in 20 s moving, 0 standing, 0
at the cap, a 2 min walk stays <= 10 by mass, flag off nothing; (17) the sim choice. 74/0; 10 mutations red, each confirmed applied.
