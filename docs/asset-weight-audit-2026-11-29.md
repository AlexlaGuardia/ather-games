# Asset weight audit, ather.games, 2026-11-29

Read-only audit (serb request, Alex yes 11-29). Method: two headless-Chromium network captures on PROD as a born newborn (cache disabled, CDP `Network.loadingFinished` encodedDataLength), plus a static scan of every file in `public/` (PIL pixel dims, glTF JSON for tris and embedded textures) and a grep of which src routes reference which public/ dirs. Capture scripts lived in the scratchpad, nothing in the repo changed besides this file. VRAM = w*h*4 bytes * 4/3 (RGBA8 + mips); GLBs have 0 embedded textures so their GPU cost is geometry, not pixels.

## Headline

- `public/` = **696 MB** over 1569 files (git-tracked: 168 MB; `public/spirits` 341 MB is gitignored, so it exists only in this working tree and rides along in the build/deploy). Images >1 MB: 266. GLBs: 210 files, 112 MB, 3.1M tris in /open/spirits alone.
- **What a newborn actually downloads (play, glade -> Wilds, walking ~30 s, plus the Nyx continent page): ~9.4 MB total per leg-set, and 0 MB of it is the heavy art.** Plot/Glade load 4.5 MB, Wilds adds 0.07 MB, Continent/Nyx page 4.9 MB. Breakdown (leg 2): JS 3.1 MB, continent.bin.gz+json 3.0 MB, Wilds tile .bin/.biome 1.7 MB, fonts 0.7 MB, everything else 0.8 MB.
- **Raster textures loaded in play: 6 files, ~0.17 MB** (loading-screen webp/png: dewbear-run.webp 85 KB, nyx-street-a.webp 34 KB, icon-192/apple-icon, fruit icons). **GLBs loaded: 2** (moonberry-bush 18 KB, sunfruit-bush 17 KB). The world (terrain, trees, houses, Moglin rigs) is procedural/code-built, not textured assets.
- So the 668 MB is not the play-weight problem. It is dead/dev/other-route weight: **/spirits (341 MB, 1.2 GB VRAM if ever all loaded) is NOT referenced by play at all** (dev gallery + magii card art), /magii 110 MB is the card game route, /open/spirits GLBs (111 MB) load lazily per spirit.
- **Honest limit:** a newborn owns/sees no spirits, so the lazy spirit GLB path (the real in-play heavy item) was NOT exercised by the capture. Its cost is computed statically below (tris, bytes). Opening bag/journal/character/map panels in the capture fetched nothing new. Town = the Nyx continent page (Rune Hold / Nyx scene is drawn from continent.bin.gz + code); I did not walk into a plot-town interior.
- Consistent with the 11-28 memory baseline (GPU flat 210-370 MB, no leak): textures are not where the GPU goes; geometry and render targets are.

## 1. Loaded in play (network capture, prod)

| leg | bytes | path |
|---|---|---|
| plot | 942 | `/open/icons/waymark.svg` |
| plot | 1,078 | `/open/icons/bait.svg` |
| wilds | 17,465 | `/models/flora/sunfruit-bush.glb` |
| wilds | 18,349 | `/models/flora/moonberry-bush.glb` |
| town | 84,965 | `/open/load/dewbear-run.webp` |
| town | 860 | `/open/load/fruit-stonemelon.png` |
| town | 34,227 | `/shimmer/load/nyx-street-a.webp` |
| wilds | 22,597 | `/apple-icon.png` |
| panels | 807 | `/open/icons/gun-repeater.svg` |
| town | 894 | `/open/load/fruit-sunfruit.png` |

All loaded images are small. Largest loaded non-code payloads: `/open/continent.bin.gz` 2.58 MB (Nyx page), `/shimmer/open/wilds-edits` 294 KB JSON, `/open/continent.json` 206 KB, Wilds tile .bin 9 x ~126 KB + .biome 9 x ~63 KB (1.7 MB for the 3x3 ring).

GLBs loaded: `models/flora/moonberry-bush.glb`, `sunfruit-bush.glb` (see table below for tris).

## 2. Top 25 images by VRAM (all of public/, with where they load)

| path | px | KB | est VRAM MB | loads where |
|---|---|---|---|---|
| `/open/landing-hero.webp` | 2400x1340 RGB | 99 | 17.2 | other routes / arcade games |
| `/zone-sketch.png` | 1500x1100 RGBA | 227 | 8.8 | other routes / arcade games |
| `/shimmer/mock/hud-bg.jpg` | 1440x900 RGB | 200 | 6.9 | other routes / arcade games |
| `/shimmer/load/nyx-street-a.webp` | 1600x735 RGB | 32 | 6.3 | other routes / arcade games |
| `/shimmer/load/ather-green.webp` | 1600x735 RGB | 145 | 6.3 | other routes / arcade games |
| `/arcade/cabinet-hall.webp` | 1024x1024 RGB | 141 | 5.6 | other routes / arcade games |
| `/magii/tavern-table.webp` | 1024x1024 RGB | 123 | 5.6 | other route /magii |
| `/magii/elements/water.png` | 1024x1024 RGB | 792 | 5.6 | other route /magii |
| `/magii/elements/mana.png` | 1024x1024 RGB | 580 | 5.6 | other route /magii |
| `/magii/elements/storm.png` | 1024x1024 RGB | 1068 | 5.6 | other route /magii |
| `/magii/elements/earth.png` | 1024x1024 RGB | 764 | 5.6 | other route /magii |
| `/magii/runes/gem.png` | 1024x1024 RGB | 934 | 5.6 | other route /magii |
| `/magii/runes/enchant.png` | 1024x1024 RGB | 915 | 5.6 | other route /magii |
| `/magii/runes/tempest.png` | 1024x1024 RGB | 1108 | 5.6 | other route /magii |
| `/magii/runes/dust.png` | 1024x1024 RGB | 803 | 5.6 | other route /magii |
| `/magii/runes/lightning.png` | 1024x1024 RGB | 777 | 5.6 | other route /magii |
| `/magii/runes/freeze.png` | 1024x1024 RGB | 850 | 5.6 | other route /magii |
| `/magii/runes/life.png` | 1024x1024 RGB | 732 | 5.6 | other route /magii |
| `/magii/runes/hydro.png` | 1024x1024 RGB | 788 | 5.6 | other route /magii |
| `/magii/runes/mist.png` | 1024x1024 RGB | 768 | 5.6 | other route /magii |
| `/magii/runes/vapor.png` | 1024x1024 RGB | 845 | 5.6 | other route /magii |
| `/magii/runes/magma.png` | 1024x1024 RGB | 755 | 5.6 | other route /magii |
| `/magii/runes/star.png` | 1024x1024 RGB | 731 | 5.6 | other route /magii |
| `/magii/runes/static.png` | 1024x1024 RGB | 767 | 5.6 | other route /magii |
| `/magii/runes/metallurgy.png` | 1024x1024 RGB | 957 | 5.6 | other route /magii |

## 3. Top 25 files by bytes (images + glb)

| path | KB | px / tris | loads where |
|---|---|---|---|
| `/spirits/awakened/owl_river_monarch.png` | 1875 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/fox_river_spirit.png` | 1836 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/bat_sonic_striker.png` | 1802 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/waterbear_lightning_rod.png` | 1789 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/fox_spark_performer.png` | 1785 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/waterbear_frost_tank.png` | 1781 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/owl_kingfisher_prime.png` | 1779 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/fox_kitsune_elder.png` | 1774 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/owl_world_tree_owl.png` | 1769 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/hummingbird_philosophers_bird.png` | 1766 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/magii/spirits/axolotl_earth.png` | 1764 | 1024x1024 | other route /magii |
| `/spirits/forms/axolotl_earth.png` | 1764 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/fox_river_fang.png` | 1763 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/hummingbird_cloud_dancer.png` | 1743 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/fox.png` | 1742 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/waterbear_world_seed.png` | 1736 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/bat_sound_weaver.png` | 1730 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/frog_thunder_toad.png` | 1729 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/magii/spirits/tardigrade_water.png` | 1728 | 1024x1024 | other route /magii |
| `/spirits/forms/waterbear_water.png` | 1728 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/turtle_leviathan.png` | 1727 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/hummingbird_rain_spirit.png` | 1724 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/waterbear_ancient_cryo.png` | 1722 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/rabbit_warren_lord.png` | 1721 | 1024x1024 | NOT in play: dev gallery / card art only |
| `/spirits/awakened/fox_mist_dancer.png` | 1719 | 1024x1024 | NOT in play: dev gallery / card art only |

## 4. GLBs in play paths (static), top 15 by tris

| path | KB | tris | embedded tex | draco/meshopt |
|---|---|---|---|---|
| `/open/spirits/aurlis-rigged.glb` | 1432 | 53126 | 0 | False/False |
| `/open/spirits/aurlotl-rigged.glb` | 1401 | 52016 | 0 | False/False |
| `/open/spirits/aurlysse-rigged.glb` | 1258 | 46724 | 0 | False/False |
| `/open/spirits/aurlok-rigged.glb` | 1242 | 45640 | 0 | False/False |
| `/open/spirits/croakarielle-rigged.glb` | 994 | 34392 | 0 | False/False |
| `/open/spirits/croakarkor-rigged.glb` | 965 | 31816 | 0 | False/False |
| `/open/spirits/croakrill-rigged.glb` | 992 | 31512 | 0 | False/False |
| `/open/spirits/aureth-rigged.glb` | 908 | 29854 | 0 | False/False |
| `/open/spirits/voltbear-rigged.glb` | 840 | 29678 | 0 | False/False |
| `/open/spirits/orebrak-rigged.glb` | 838 | 29297 | 0 | False/False |
| `/open/spirits/cragbear-rigged.glb` | 858 | 27462 | 0 | False/False |
| `/open/spirits/croakarc-rigged.glb` | 844 | 27304 | 0 | False/False |
| `/open/spirits/arcvik-rigged.glb` | 843 | 27168 | 0 | False/False |
| `/open/spirits/croakgulp-rigged.glb` | 822 | 26260 | 0 | False/False |
| `/open/spirits/luminore-rigged.glb` | 847 | 26070 | 0 | False/False |

/open/spirits: 193 GLBs, 111 MB, 3.12 M tris total, median 15270 tris, max 53126. Zero use Draco or meshopt. Zero embedded textures (vertex colour/flat materials). A spirit is ~0.3-0.7 m on screen; 20-53k tris each is far past what a creature that size shows.

## 5. Per-directory totals

| dir | files | MB | VRAM MB if all loaded | in play? |
|---|---|---|---|---|
| `spirits/awakened` | 160 | 261.4 | 895 | NOT in play: dev gallery / card art only |
| `open/spirits` | 329 | 115.0 | 19 | dev gallery icons |
| `magii` | 195 | 110.0 | 405 | other route /magii |
| `spirits/forms` | 42 | 63.2 | 235 | NOT in play: dev gallery / card art only |
| `audio` | 9 | 35.6 | 0 | audio (lazy) |
| `vtuber` | 18 | 17.3 | 72 | other route /vtuber |
| `open/wilds` | 205 | 12.8 | 2 | other routes / arcade games |
| `grimoire` | 11 | 11.3 | 56 | route /grimoire page |
| `characters` | 6 | 8.2 | 29 | other routes / arcade games |
| `models/props` | 37 | 7.3 | 60 | play: props/stations (lazy) |
| `atherpages` | 7 | 6.2 | 33 | other routes / arcade games |
| `manana` | 29 | 4.6 | 6 | other routes / arcade games |
| `squall` | 18 | 4.5 | 6 | other routes / arcade games |
| `vault` | 21 | 4.0 | 7 | other routes / arcade games |
| `driftling` | 2 | 3.4 | 6 | other routes / arcade games |
| `models/flora` | 11 | 3.0 | 15 | play: scenery (Wilds+plot) |

**Totals: loaded in a play session ~9.4 MB (of which 0.17 MB raster, 0.04 MB glb) vs public/ 696 MB. Loaded VRAM from textures ~1-2 MB.**

## 6. Oversized flags

- `/spirits/awakened`: 160 PNGs, all 1024x1024 RGBA, 261 MB, ~895 MB VRAM if loaded together. Not referenced by any play route. Used as 160-ish card/gallery art; as webp at 512 it is ~10x smaller.
- `/spirits/forms`: 42 PNGs 1024x1024, 63 MB, dev gallery only.
- `/open/spirits/*-rigged.glb`: 193 GLBs, 111 MB, 3.1 M tris, uncompressed. The one real in-play heavy item (per spirit seen/owned).
- `/spirits/*.png` base species (1.6-1.8 MB each at 1024): not referenced by play; only dev gallery / magii cards.
- `/grimoire/*` 10 PNGs 1024x1024, 11 MB: /grimoire route (and a few referenced by satchel/spirit-portrait; confirm before touching).
- `/spirits/grimoire/*.webp`: 54 files, 256x256, 0.5 MB total. Already right-sized: the model to copy.
- `/magii` 191 images, 91 MB: card-game route, off the play path.
- No ground/terrain texture exists to oversize: the Wilds and plot terrain are generated (tiles are .bin height/biome data, ~190 KB per tile).
- `public/open/continent.bin.gz` 2.58 MB is the biggest single item the Nyx page pays for (not an image).

## 7. Candidate BETA rows (one line each; nothing implemented)

| # | row | saves download | saves VRAM | risk |
|---|---|---|---|---|
| 1 | Quantize + meshopt-compress the 193 `/open/spirits/*-rigged.glb` (gltfpack -cc, keep animations), wire MeshoptDecoder in the glb loader | ~70-80 MB over the wire for a full roster (111 -> ~25-35 MB); per-spirit 0.4-1.4 MB -> ~0.1-0.3 MB | 0 (decoded geometry same) | med: loader must register MeshoptDecoder, skinned/morph targets need a once-through visual diff per species |
| 2 | Decimate the top high-tri spirits (aurlis/aurlotl/aurlysse/aurlok 45-53k tris, croak* 17-34k) toward ~8-12k tris with the rig kept | ~5-8 MB + faster skinning (CPU/GPU) for crowd scenes | vertex buffers ~ -3 MB per big spirit on screen | med-high: art change, needs Alex eye on 2-3 hero spirits first (hero art = Alex) |
| 3 | Move `/spirits/awakened` (261 MB), `/spirits/forms` (63 MB), base `/spirits/*.png` out of `public/` or convert to 512px webp (q80) | working-tree/deploy weight 330 MB -> ~25 MB (dir is gitignored, so check it really ships in the build image first); 0 for play (not loaded) | 0 in play; avoids ~1.2 GB if any page ever loads them | low: dev gallery + magii card art paths must be repointed (7 files) |
| 4 | Convert `/grimoire/*` 1024 PNGs (10 files, 11 MB) and `/magii` card PNGs to webp, cap at on-screen size | ~9 MB grimoire + ~80 MB magii | ~56 MB / ~300 MB if those routes load them whole | low-med: confirm each on-screen size first |
| 5 | Gzip/brotli check on `/open/continent.bin.gz` (already .gz: re-pack as brotli or quantize positions) and ship continent.json minified | ~1.0-1.5 MB on the Nyx page | 0 | low |
| 6 | Serve Wilds tile .bin/.biome with Content-Encoding br (check CF is compressing octet-stream) and load only the 3x3 ring needed at arrival | up to ~1 MB on Wilds entry (bytes shown are encoded length: confirm if already compressed) | 0 | low |
| 7 | Add a CI budget check: fail the build if any `public/*.png|webp` > 2048 px or any glb > 1 MB without meshopt | prevents regrowth | prevents regrowth | low |
| 8 | Re-measure with an OWNED account that has spirits out (companion + wild spirit encounter) to capture the real lazy GLB load and GPU geometry cost before spending on rows 1-2 | n/a (measurement) | n/a | none |

## Verdict for the tester complaint
The download and texture-VRAM story is clean for a newborn: ~9 MB, ~0.2 MB of images, 2 tiny GLBs, no oversized textures in play. If "heavy" is real on low-end devices it is far more likely CPU (skinned meshes, procedural world, instancing) and render cost than assets. The one asset class that can bite in play is the uncompressed, 20-53k-tri spirit GLBs once a keeper has several out; rows 1, 2 and 8 are the ones worth ordering. Rows 3-4 are repo/deploy hygiene, not player-facing.

## With spirits out (11-29)

Row 8 above, measured. Check: `scripts/asset-spirits-out-check.mts` (committed, df60aa2b), run on the EliteDesk against PROD at 390x844, a fresh NON-owner scratch keeper per case (seeded localStorage, every non-GET stubbed, nothing saved; Alex's save untouched), cache disabled, same ~20 s walk by the beds and 10 m out. Bytes = CDP `encodedDataLength` (what crosses the wire, gzip included). Caveat: the EliteDesk Chrome came up on **SwiftShader** (software GL), so GPU time/memory is not a real-GPU reading; bytes, glb count, tris and `renderer.info` counts do not depend on the GPU.

| case | wire total | glb (n / MB) | JS | world data | glbs fetched | rig tris on screen | GL geometries / textures | JS heap |
|---|---|---|---|---|---|---|---|---|
| 0 newborn, nothing out | 4.26 MB | 0 / 0 | 1.58 | 1.82 | none | 0 | 40 / 2 | 95 MB |
| A trio (fox, fox, axolotl bloomed) + Mana'mal Tuskroot | 4.58 MB | 2 / 0.32 | 1.58 | 1.82 | vulnyx 166 KB, manalotl 174 KB | 42.7k | 51 / 6 | 105 MB |
| B heavy awakened trio: Aurlok + Aurlysse + Aurlis | 6.31 MB | 3 / 2.05 | 1.58 | 1.82 | 694 + 711 + 744 KB | 176.6k | 52 / 5 | 113 MB |
| C awakened croak trio: Croakarkor + Croakarielle + Arcvik | 5.66 MB | 3 / 1.39 | 1.58 | 1.82 | 504 + 515 + 436 KB | 153.2k | 54 / 6 | 141 MB |

0 page errors in all four. Notes: the glbs are already gzipped on the wire (Aurlis 1432 KB on disk, 744 KB sent). The Mana'mal added no glb (it is code-built). "Rig tris" = index count of each rig's body meshes (the model, not culled by view; the three of a trio are all in the formation). Not measured: real-GPU frame time / VRAM (SwiftShader), and a 20-spirit crowd (a keeper's 3 followers is the cap on screen, other keepers' spirits ride `remote-spirits`).

**Verdict: meshopt is not worth doing for bytes. NO.** The worst real session (three heaviest awakened glbs out) adds 2.05 MB to a 4.3 MB base, once, cached afterwards; meshopt + quantize would turn that into roughly 0.6-0.8 MB, saving about 1.3-1.5 MB per session (6.3 -> ~5 MB), and a trio of base spirits costs only 0.3 MB. JS (1.6 MB) and world data (1.8 MB) outweigh it. What the numbers do show is **geometry, not bytes**: an awakened trio puts 150-180k skinned tris on screen (vs 43k for a base trio), 4x, which is a CPU/GPU skinning cost meshopt does not change (decoded geometry is the same). If a tester's low-end device is slow with spirits out, the lever is row 2 (decimate the aurl*/croak* awakened bodies toward 8-12k), which needs Alex's eye on 2-3 hero spirits.
