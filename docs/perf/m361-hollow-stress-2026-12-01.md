# M361 Hollow stress test, 2026-12-01 (baseline for M360)

Alex 12-01: "i want to see how many hollows we can get in the wilds as it is now to have a base number".

## What was measured
- Flag `?hollowtest=N` (build d8a4d2eb, BUILD_ID nerSy_srF4WfeiTpedg4j): the Wilds keep N Hollows round the keeper
  (14-38 m ring, today's shambler packs + floater share, today's bodies and AI), topped back up every 1.5 s as they fall.
  Solo only, no champion wakes, keeper held up (harness). Off without the flag: nothing changes.
  Poolers are left out (they pool into one body, so N would not hold).
- Check `scripts/m361-hollow-stress.mts`, EliteDesk, mesa d3d12 = **Intel UHD 630** (ANGLE D3D12), 1280x800, `?hour=13&waymark=greg`,
  fresh browser per N, 20 s per condition. STILL = keeper stands, Hollows close in. FIGHT = real R, real mouse held, aimed at the nearest.
- frame = rAF interval. rAF JS = everything the main thread does in the frame (three.js render submit included).
  Hollow sim = `stepCombat` (all Hollow AI + movement + rounds), timed in-page under the flag. N=0 = no flag (today's 5-7 strays).
- Flag off: m156-champ-check --alone PASS on prod after the build (run m156-champ-check-assets-1201-222248-1120674).
- One same-session ladder, EliteDesk load 7 -> 3 (run m361-hollow-stress-assets-1201-221710-1119943). Earlier runs under load 10-23
  (another lane's Chrome) read 10-25 ms slower at every N: fps here swings with the box, the counts do not.

## Table (UHD 630, 1280x800, p50 / p95 ms)

| N | cond | frame p50 | frame p95 | rAF JS p50 / p95 | Hollow sim p50 / p95 | draw calls | verts | renderer RSS MB (start->end) | GPU proc MB |
|---|------|-----------|-----------|------------------|----------------------|-----------|-------|------------------------------|-------------|
| 0 (today) | still | 33.3 | 36.8 | 5.0 / 6.9 | - | 115 | 559k | 711->635 | 486->486 |
| 12 | still | 36.1 | 43.4 | 5.6 / 9.2 | 0.2 / 0.4 | 134 | 643k | 727->781 | 489->491 |
| 12 | fight | 34.5 | 56.0 | 5.6 / 8.0 | 0.3 / 0.4 | 132 | 711k | 783->870 | 499->526 |
| 24 | still | 33.2 | 38.6 | 6.6 / 9.1 | 0.2 / 0.4 | 156 | 790k | 770->803 | 490->493 |
| 24 | fight | 43.0 | 69.4 | 6.4 / 9.4 | 0.2 / 0.3 | 141 | 800k | 804->894 | 500->518 |
| 48 | still | 38.1 | 46.9 | 7.7 / 10.3 | 0.4 / 0.5 | 216 | 1101k | 752->783 | 491->493 |
| 48 | fight | 43.8 | 62.6 | 7.9 / 11.0 | 0.3 / 0.5 | 200 | 1121k | 787->890 | 502->521 |
| 96 | still | 42.3 | 45.8 | 10.5 / 13.1 | 0.9 / 1.2 | 323 | 1701k | 766->850 | 497->501 |
| 96 | fight | 51.5 | 81.7 | 10.7 / 15.0 | 1.0 / 1.5 | 308 | 1724k | 880->916 | 509->528 |

150 not run: 96 does not hold (brief: 150 only if 96 holds).

## Reading
- **The p95 <= 33 ms rule passes NO N, not even today's Wilds (N=0 p95 36.8).** The frame is vsync-quantised (33.3 = two
  60 Hz vblanks): the Wilds at 1280 on a UHD 630 already sit on the 30 fps line before any Hollow is added.
- **BASELINE N = 24** (the highest N whose standing frame matches today's: p50 33.2 / p95 38.6 vs 33.3 / 36.8). 48 falls off the
  30 fps line (p50 38.1); 96 is ~24 fps standing, ~19 fps fighting.
- **No memory climb with N**: each fresh page starts at 710-770 MB renderer RSS whatever N is; heap is a GC sawtooth. A FIGHT adds
  ~+80-100 MB renderer / +20 MB GPU process in 20 s at EVERY N, 12 included: that is the firing (rounds, fx), not the Hollows. Not traced
  further here; a 20 s window cannot call it a leak.
- **FIGHT p95 spikes at every N (12: 56 ms)**: the shooting itself costs frames; Hollow count adds on top.
- **RENDER hits the wall first, not AI.** 0 -> 96 standing: frame p50 +9 ms; main-thread JS +5.5 ms, of which the Hollows' whole sim
  + AI is **0.9 ms** (~0.01 ms a Hollow). The rest is drawing: +208 draw calls (~2.2 a Hollow) and +1.14M vertices (~12k a Hollow),
  plus the per-body view work (each Hollow's own useFrame + matrix + submit). GPU wait (frame - JS) grows 28 -> 32 ms.
  => For M360: **instancing + baked/shared animation (and a cheaper far body) first.** Horde-follower AI tricks buy ~1 ms at 96;
  they matter at several hundred bodies or for the network, not for this frame.

## Try it
`https://ather.games/shimmer/open/ather?waymark=greg&hollowtest=48` (solo; any N 1..200). Without the flag the Wilds are unchanged.
Re-run: `tools/edesk-check.sh scripts/m361-hollow-stress.mts --gl d3d12 --n 0,12,24,48,96` (report only).
