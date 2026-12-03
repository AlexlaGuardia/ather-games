# M286 s4a: calm ground, technique note (2026-12-03)

Alex 12-03: the A/B/C grass all reuse one image; too large, too sharp, it calls the eye. Reset: the ground is the quietest thing on screen.

## How stylized games keep ground quiet
- **Value range small, detail low-frequency.** Ground sits in a narrow luminance band (a few percent), so props, characters and paths carry the contrast. Fine, sharp patterns (pixel tiles, painted tufts) read as noise from a high camera and alias when they move.
- **Colour variation comes from large world-space patches, not from the tile.** Two or three close hues blended by big soft noise (tens of metres) give life without a pattern; because they are in world space and not on a lattice, nothing repeats on screen. (Common in Ghibli-like / Zelda-like stylised terrain and in most "macro variation" terrain shaders.)
- **Texture detail lives near the camera or nowhere.** Far ground is colour only; up close any detail is soft and low-contrast. Real blades/grass meshes (when used) carry the near detail, not the texture.
- **Distance tone.** Ground shifts gently (less saturated, a little cooler) with distance, so the eye goes to the near play space.
- **Biome identity in the base colour**, not in the texture: the hue says "meadow" or "forest floor" at a glance.

## What s4a uses (ground-look.tsx, behind `?ground2=calm`; default unchanged)
- Grass / forest loam / soil tops: **no tile detail at all**. Path / stone / sand tops: the same tile sampled 3 mips down (soft blur) at **half contrast**. Cliff skirts unchanged.
- Base colour = the same mean the live look lands on (0.3 tile mean + 0.7 vertex colour), so every biome/zone keeps its colour.
- **Macro**: two noise fields at ~6-12 m patches on turned world scales: hue between three close greens (warm-yellow / base / cool; non-grass a third as much) and brightness +-11%. (Run 1 at ~15-25 m / +-6% read as flat paint at the game camera.)
- **Mid**: two soft fields (~2-4 m), brightness +-4.5% total. Nothing finer than ~1 m.
- **Distance**: past ~30 m, up to 25% desaturate + a touch cooler by ~140 m.
- **Memory**: one 64 px RGBA noise texture (16 KB, ~21 KB with mips), generated in code (ground2-weights.ts calmNoise), no image download. Today's live tiles stay loaded (path/stone/sand use them). The s3 grass strips (16 MB each on the GPU) are not loaded.
- Next, only if this is not enough: s4b near-camera instanced blades (~30 m), measured.
