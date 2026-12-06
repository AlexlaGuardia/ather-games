# Arcade real-GPU perf sweep, 2026-12-06 (world lane, world-perf)

After tonight's overtime (Atherdash AttractSky M472, Updraft AttractSky M475, Vault TitleScene M470 s2, canvasDpr M473/M476,
Vault ground gradients M480, Gravitar M465), every report said "fps on a real GPU unverified". This is that reading.

- **Where:** the EliteDesk, `tools/edesk-check.sh scripts/arcade-perf-sweep.mts` (headless Chromium, mesa d3d12 over /dev/dxg).
  Renderer string read in-page: `ANGLE (Microsoft Corporation, D3D12 (Intel(R) UHD Graphics 630), OpenGL ES 3.0)` = real GPU, not llvmpipe.
- **What:** per cabinet, per viewport (1920x1080, 1280x800, deviceScaleFactor 1): TITLE view 8 s, then a LIVE run 8 s
  (endless / non-daily; Updraft and Vault get light Space taps, the rest idle). rAF/s median and p5 from frame deltas,
  frames > 50 ms, mean page JS per frame (rAF callback self time), JS heap, canvas backing px.
- **No board writes:** every POST to `/api/arcade` is aborted at the network layer and no leg picks Daily (0 POSTs seen in every run).
- **Red** = median < 50 rAF/s or > 3 long frames in the 8 s window.
- `run ended in window` = the idle run died inside the 8 s, so part of that window is the end card (still a real frame cost).

## Result (prod, before any fix, run arcade-perf-sweep-world-1206-095755)

| game | viewport | leg | rAF/s median | p5 | long >50ms | worst ms | heap MB | canvas px | note | verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| manana | 1920x1080 | title | 59.9 | 59.9 | 0 | 17 | 7.7 |  |  | ok |
| manana | 1920x1080 | play | 59.9 | 59.5 | 3 | 433 | 11.2 |  |  | ok |
| rekindle | 1920x1080 | title | 59.9 | 59.5 | 0 | 17 | 7.4 |  |  | ok |
| rekindle | 1920x1080 | play | 59.9 | 59.9 | 0 | 17 | 7.8 |  |  | ok |
| ward | 1920x1080 | title | 59.9 | 59.9 | 0 | 50 | 7.9 | 480x600 |  | ok |
| ward | 1920x1080 | play | 59.9 | 59.9 | 0 | 17 | 9.7 | 480x600 |  | ok |
| updraft | 1920x1080 | title | 59.9 | 59.9 | 1 | 50 | 8.5 | 400x600 |  | ok |
| updraft | 1920x1080 | play | 59.9 | 59.9 | 0 | 17 | 10.2 | 400x600 | run ended in window | ok |
| seedfall | 1920x1080 | title | 59.9 | 59.9 | 0 | 17 | 8.2 | 400x600 |  | ok |
| seedfall | 1920x1080 | play | 59.9 | 59.5 | 1 | 67 | 9.3 | 400x600 | run ended in window | ok |
| voranyx | 1920x1080 | title | 59.9 | 59.5 | 0 | 17 | 8.5 | 360x480 |  | ok |
| voranyx | 1920x1080 | play | 59.9 | 59.5 | 0 | 33 | 9.0 | 360x480 |  | ok |
| driftling | 1920x1080 | title | 59.9 | 59.9 | 0 | 17 | 8.7 | 420x620 |  | ok |
| driftling | 1920x1080 | play | 59.9 | 59.5 | 0 | 17 | 9.8 | 420x620 |  | ok |
| squall | 1920x1080 | title | 59.9 | 59.9 | 0 | 17 | 7.5 | 420x620 |  | ok |
| squall | 1920x1080 | play | 59.9 | 59.9 | 1 | 133 | 9.0 | 420x620 | run ended in window | ok |
| dewdrop | 1920x1080 | title | 59.9 | 29.9 | 0 | 33 | 8.3 | 390x442 |  | ok |
| dewdrop | 1920x1080 | play | 59.9 | 29.9 | 2 | 450 | 8.3 | 390x442 |  | ok |
| vault | 1920x1080 | title | 59.9 | 59.5 | 0 | 17 | 8.3 | 480x270 |  | ok |
| vault | 1920x1080 | play | 59.9 | 59.9 | 2 | 150 | 9.4 | 480x270 |  | ok |
| atherdash | 1920x1080 | title | 30.0 | 29.9 | 1 | 50 | 8.1 | 400x600 |  | RED |
| atherdash | 1920x1080 | play | 30.0 | 29.9 | 2 | 150 | 9.5 | 400x600 | run ended in window | RED |
| gravitar | 1920x1080 | title | 59.9 | 59.9 | 0 | 17 | 7.8 | 430x430 |  | ok |
| gravitar | 1920x1080 | play | 59.9 | 59.5 | 0 | 17 | 8.4 | 430x430 |  | ok |
| lucernyx | 1920x1080 | title | 59.9 | 59.9 | 0 | 17 | 7.8 | 430x538 |  | ok |
| lucernyx | 1920x1080 | play | 59.9 | 59.5 | 0 | 17 | 7.7 | 430x538 |  | ok |
| manana | 1280x800 | title | 59.9 | 59.5 | 0 | 17 | 7.6 |  |  | ok |
| manana | 1280x800 | play | 59.9 | 59.5 | 1 | 133 | 11.6 |  |  | ok |
| rekindle | 1280x800 | title | 59.9 | 59.5 | 0 | 17 | 7.5 |  |  | ok |
| rekindle | 1280x800 | play | 59.9 | 59.5 | 0 | 17 | 7.8 |  |  | ok |
| ward | 1280x800 | title | 59.9 | 59.9 | 0 | 17 | 8.4 | 480x600 |  | ok |
| ward | 1280x800 | play | 59.9 | 59.9 | 0 | 17 | 10.2 | 480x600 |  | ok |
| updraft | 1280x800 | title | 59.9 | 59.9 | 0 | 17 | 8.5 | 400x600 |  | ok |
| updraft | 1280x800 | play | 59.9 | 59.5 | 0 | 33 | 10.0 | 400x600 | run ended in window | ok |
| seedfall | 1280x800 | title | 59.9 | 59.5 | 0 | 33 | 8.3 | 400x600 |  | ok |
| seedfall | 1280x800 | play | 59.9 | 30.0 | 1 | 100 | 9.3 | 400x600 | run ended in window | ok |
| voranyx | 1280x800 | title | 59.9 | 59.5 | 0 | 17 | 8.0 | 360x480 |  | ok |
| voranyx | 1280x800 | play | 59.9 | 30.0 | 0 | 50 | 9.5 | 360x480 | run ended in window | ok |
| driftling | 1280x800 | title | 59.9 | 59.9 | 0 | 17 | 8.3 | 420x620 |  | ok |
| driftling | 1280x800 | play | 59.9 | 59.9 | 0 | 17 | 9.6 | 420x620 |  | ok |
| squall | 1280x800 | title | 59.9 | 59.5 | 0 | 17 | 7.7 | 420x620 |  | ok |
| squall | 1280x800 | play | 59.9 | 59.5 | 0 | 50 | 9.4 | 420x620 | run ended in window | ok |
| dewdrop | 1280x800 | title | 59.5 | 29.9 | 0 | 33 | 8.3 | 390x442 |  | ok |
| dewdrop | 1280x800 | play | 59.5 | 29.9 | 0 | 50 | 8.6 | 390x442 |  | ok |
| vault | 1280x800 | title | 59.9 | 59.5 | 0 | 17 | 8.3 | 480x270 |  | ok |
| vault | 1280x800 | play | 59.9 | 59.5 | 0 | 33 | 10.2 | 480x270 |  | ok |
| atherdash | 1280x800 | title | 30.0 | 29.9 | 0 | 50 | 8.0 | 400x600 |  | RED |
| atherdash | 1280x800 | play | 30.0 | 29.9 | 0 | 50 | 9.8 | 400x600 | run ended in window | RED |
| gravitar | 1280x800 | title | 59.9 | 59.5 | 0 | 17 | 7.8 | 430x430 |  | ok |
| gravitar | 1280x800 | play | 59.9 | 59.5 | 0 | 17 | 8.2 | 430x430 |  | ok |
| lucernyx | 1280x800 | title | 59.9 | 59.5 | 0 | 17 | 7.7 | 430x538 |  | ok |
| lucernyx | 1280x800 | play | 59.9 | 59.9 | 0 | 17 | 7.7 | 430x538 |  | ok |

(This first run predates the JS ms/frame column; the A/B runs below have it: 0.3-0.8 ms on every game, so nothing is main-thread bound.)

## Reds

**Atherdash, every leg, both viewports: a flat 30.0 rAF/s** (title and play). Everything else holds 59.9 median.

Bisect on the EliteDesk, 1280x800, Seedfall as the same-session control (same 400x600 canvas):

| variant | Atherdash title | Atherdash play | Seedfall title/play |
|---|---|---|---|
| prod as shipped | 30.0 (10 long) | 30.0 (4 long) | 59.9 / 59.9 |
| AttractSky hidden (`--css [data-ad-sky]{display:none}`) | 30.0 | 30.0 | 59.9 / 59.9 |
| canvas `shadowBlur` made a no-op (`--noshadow`) | 59.9 | 59.9 | 59.9 / 59.9 |
| 2d context in software raster (`--cpu2d`, willReadFrequently) | 59.9 | 59.9 | n/a |

- **Not the title scene.** Hiding M472's AttractSky changes nothing; the run (no sky) is 30 too.
- **Cause: ~20 `shadowBlur` glow draws a frame on a GPU-rastered 2d canvas** (JS is 0.6 ms/frame, so the GPU/compositor is the wall).
  16 of the 20 shadowBlur sites date from June; M463 s2 (12-06) added 4, including a door glow whose blur radius pulses every frame.
  Pre-tonight fps was never measured on a real GPU, so "tonight made it red" is not proven either way.

## Fix shipped

`268f5c684` (built VKtfC5ltdETimh6_AMlHb, live): Atherdash asks its 2d context for `willReadFrequently: true` = software raster
for that one canvas. Same pixels, no look change. Prod after:

| Atherdash | dsf 1, 1920x1080 | dsf 1, 1280x800 | dsf 2, 1920x1080 | dsf 2, 1280x800 |
|---|---|---|---|---|
| before (GPU raster) title / play | 30.0 / 30.0 | 30.0 / 30.0 | 29.9 (22 long) / 20.0 (30 long) | 29.9 (17 long) / 20.0 (36 long) |
| after (software raster) title / play | **59.9 / 59.9** (1 / 0 long) | **59.9 / 59.9** (0 / 0 long) | 30.0 (2 long) / 30.0 (4 long) | 30.0 (3 long) / 29.9 (6 long) |

Seedfall control in the same after-session: 59.9 everywhere (dsf 1 and 2).

## Still open

- **Atherdash at hi-DPI (dsf 2, 800x1200 backing) is still red at 30** (better than 20 before). Real fix = stop blurring per frame:
  bake each glow (gate door, pit lip, spark, '+1') once into a cached offscreen sprite and drawImage it. M-size, touches the look: a row for the hub.
- Observation, not a red: at deviceScaleFactor 1 every canvas keeps its native backing size at 1920x1080 too (Atherdash/Seedfall 400x600,
  Vault 480x270), i.e. M476 canvasDpr never upscales at dpr 1 in these viewports (`cssWidth <= VW`). If the bigger desktop cabinet
  was meant to render crisper on a 1080p screen, it is CSS-scaling instead. Worth a look by the M473/M476 owner.
- Mana'nana play (1920x1080) logged 3 long frames (worst 433 ms) and Dewdrop play 2 (worst 450 ms): single hitches, under the bar; Dewdrop p5 sits at 29.9 (some frames at 30) on both viewports.
- Unverified: Alex's own desktop DPR / browser (headless Chromium here, not his Chrome); a 60 Hz cap means a 144 Hz monitor was not tested.

Re-run: `tools/edesk-check.sh scripts/arcade-perf-sweep.mts [--games a,b] [--vp 1920x1080,1280x800] [--dsf 2] [--noshadow|--cpu2d|--css '<rules>']`.

## canvasDpr truth
(world agent world-dprtruth, 12-06 ~05:35 ET; prod; `scripts/canvas-dpr-truth.mts` 99d2206f, read-only, POSTs aborted)

The two reports measured two DIFFERENT layouts. Headless Chrome answers `(hover: hover) and (pointer: fine)` = **false** on
both the box (llvmpipe) and the EliteDesk (real D3D12), and CDP `Emulation.setEmulatedMedia` hover/pointer features do NOT
flip it. So `arcade-perf-sweep.mts` (nothing injected) measured the **column cabinet**, whose screen is capped at VW css px
(`--ac-wscale` 1): `cssWidth <= VW` -> `canvasDpr` = dpr, by design. `m476-crisp-check.mts` injects the real desktop block
= what a mouse desktop gets. M476's report was right; the perf sweep's "native size, just stretched" was a harness artefact.
268f5c68 (willReadFrequently) did not touch canvasDpr: dpr is computed before getContext (atherdash/page.tsx:483).

Backing store vs shown (getBoundingClientRect). Box and EliteDesk printed byte-identical tables. plain = perf-sweep page,
desk = m476 page (desktop block injected). Ward is 480x600, the other three 400x600.

| viewport | layout | Atherdash / Seedfall / Updraft (each identical) | Ward |
|---|---|---|---|
| 1280x800 @1 | plain (column) | 400x600 shown 385x578 (1.04 crisp) | 480x600 shown 432x540 (1.11) |
| 1280x800 @1 | desk | **600x900** shown 477x716 (1.26 crisp) | 720x900 shown 573x716 (1.26) |
| 1280x800 @2 | plain | 800x1200 shown 385x578 (1.04) | 960x1200 shown 432x540 (1.11) |
| 1280x800 @2 | desk | 1000x1500 shown 477x716 (1.05) | 1200x1500 shown 573x716 (1.05) |
| 1920x1080 @1 | plain | 400x600 shown 400x600 (1.00) | 480x600 shown 450x563 (1.07) |
| 1920x1080 @1 | desk | **800x1200** shown 664x996 (1.20 crisp) | 960x1200 shown 797x996 (1.20) |
| 1920x1080 @2 | plain | 800x1200 shown 400x600 (1.00) | 960x1200 shown 450x563 (1.07) |
| 1920x1080 @2 | desk | 1200x1800 shown 664x996 (**0.90**, x1.11 soft) | 1440x1800 shown 797x996 (0.90) |

- 1920@2 desktop is 10% under: the want is 3.32, `canvasDpr` caps at 3 (fill-cost cap, by design). Not a bug.
- **Consequence for the perf result:** the sweep's Atherdash 59.9 after 268f5c68 was the 400x600 column canvas. Re-run with
  the new `--desk` flag (fbeef3b3, EliteDesk D3D12 UHD 630, prod): Atherdash 1920x1080 **title 29.9 (24 long frames) / play
  30.0 RED** at 800x1200; 1280x800 (600x900) 59.9/59.9 ok; Seedfall 59.9 everywhere. The 30 fps red is NOT fixed for a
  1920 mouse desktop: the software-raster glows don't scale to 4x the pixels. The glow-sprite bake in "Still open" is the fix.
- Future perf sweeps: always pass `--desk` (the real desktop layout); without it every portrait cabinet is the column one.

## M483 glow sprites (world-M483, 12-06 ~06:10 ET) — builds W8zFlHEccw4Y218dJE7xe @2bbafa99, SSraT6K1vD6vATZXX1t6O @927f8fe3
- lib/glow.ts: every shadowBlur glow is a cached shadow-only sprite (sliced for lines/rects), and the static layer (backdrop,
  washes, horizon, dividers) is one blit. No shadowBlur in the frame loop. `?glow=legacy` = old path, `?gpu2d=1` = GPU canvas.
- Look: scripts/m483-glow-look.mts (prod, same seeded world, legacy vs sprites): mean abs RGB diff 0.18-0.37 / 255, max 21,
  0 px off by >24, no-glow control 0.8-1.5. Shots docs/looks/m483-2026-12-06/. m463 door asserts RESULT PASS.
- Perf --desk, EliteDesk UHD 630 D3D12, rAF median / long>50ms (title · play):

| canvas | before (268f5c68) | M483 soft (default) | M483 ?gpu2d=1 |
|---|---|---|---|
| 1920 dsf1 800x1200 | 29.9/28 · 30.0/4 | 30.0/6 · 30.0/0 | 59.9/1 · 30.0/19 |
| 1280 dsf1 600x900 | 59.9/2 · 59.9/0 | 59.9/1 · 59.9/0 | 59.9/0 · 59.9/6 |
| 1920 dsf2 1200x1800 | 15.0/99 · 15.0/102 | 20.0/42 · 20.0/26 | 29.9/18 · 29.9/32 |
| 1280 dsf2 1000x1500 | 20.0/38 · 20.0/22 | 29.9/24 · 30.0/7 | 30.0/6 · 29.9/13 |

- Kept willReadFrequently (soft): never worse than before, 0 long frames in play; GPU wins only the 1920 title and spikes in play.
- STILL RED at 1920 desk: hiding the canvases (`--css 'canvas{visibility:hidden}'`) gives 59.9/59.9, so the wall is still the
  800x1200 canvas itself — software raster + its per-frame upload (soft), or something in PLAY on the GPU canvas (title is 60).
  Next lever: draw at a capped backing size (canvasDpr cap so 1920@1 stays 600x900, CSS-scaled) or find the GPU play cost.

## M483 s2 (world-M483, 12-06 ~12:30 ET) — builds 4WP-9ydPPo40Sf9a8Nvc4 @2628fd0a, qmqzr3l-Z7y7SPkX6wwu5 @627fd070
- 2628fd0a: backing store capped at 600x900 (glow.ts backingDpr, BACKING_MAX_DPR 1.5; `?dprcap=off` lifts it). Alone it did NOT
  fix 1920: 600x900 canvas shown 664x996, still 30.0/30.0 (12 long title). So the canvas size was never the wall.
- A/B same build (--css): `.atherdash-crt{display:none}` -> 59.5/59.9; `.atherdash-crt{mix-blend-mode:normal}` -> **59.9/59.9, 0 long**.
  The CRT overlay's animated mix-blend-mode multiply forced a backdrop readback every frame. Multiply by black-alpha = plain
  black-alpha over (c*(1-a)), so 627fd070 drops the blend with the same pixels. (Canvas-hidden = 60 earlier because nothing to blend.)
- After 627fd070 (--desk, UHD 630, title · play): 1920@1 59.9/3 · 59.9/0; 1280@1 59.9/0 · 59.9/0; 1920@2 59.9/0 · 59.9/0 (600x900);
  1280@2 59.9/0 · 59.9/0 (600x900). CAVEAT: the same build carried M482 s2 (filled side panel default), and canvas-dpr-truth now
  shows a 400x600 desktop screen at 400x600 css on 1920@1 (was 664x996) and 385x578 on 1280@1, so the @1 rows are the new smaller
  layout (canvas 400x600). The old-layout proof is the A/B above (664 css, 600x900, blend normal = 59.9/59.9).
