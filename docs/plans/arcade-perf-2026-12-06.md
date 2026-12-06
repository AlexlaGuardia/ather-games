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
