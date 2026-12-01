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
Kinds in the code: walker = `shambler`, pooler = `crawler`, flit = `floater`.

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
