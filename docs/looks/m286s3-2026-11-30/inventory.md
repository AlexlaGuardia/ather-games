# M286 s3: material inventory, /shimmer/open (2026-11-30, play-M286s3-sheet)

Counted from source (`new THREE.Mesh*Material` + r3f `<mesh*Material>`), tests excluded. "Sites" = constructor / JSX occurrences;
one site can build many meshes (a merged plot, an instanced tile), so sites measure code spread, not draw calls.

| Kind | Sites (new + JSX) | Files | Where (main users) |
|---|---|---|---|
| **Lambert** | 25 + 354 = **379** | 52 | the world: ground (ground-look), node trees + gems, scenery filler / scenery-view, settlement buildings + static-merge, workshop stations (51 JSX), plot-scene / farm-room / green / forage / planter, Glade lots + home + Greg, crystal nodes, Towns + shop doors + fallen-cap, business dress, continent / shipyard / hillside / drive pages, water (water-material, patched), blade grass (patched), cloud edge, held items |
| **Standard** | 8 + 27 = **35** | 15 | creatures + held kit: Moglin model (10), companion follower, keeper doll, open hands, fp gun, held rod, courser, darter, death pack, hollow goop, smash bell, seed pick, moonwell quest |
| **Toon** | 10 + 0 = **10** | 7 | spirits (spirit-model: toon + warm emissive floor + gold fresnel rim), folk / figures (folk-model `folkRamp` 3-step, `figureMats`), keeper figure + merge, Mana'mal model, Glade Blue, dewbears |
| **Phong** | 5 + 3 = **8** | 3 | combat-layer, champ crumble, warm proxies |
| Basic (unlit) | 42 new + JSX | 23+ | eyes, halos, ink hulls, sky, FX, UI-in-world: not lit, untouched |
| Shader | 12 | 10 | sky / special FX with their own shader: untouched |

Notes
- serb's 11-29 count (33 Lambert / 27 Standard / 21 Toon) counted files/kinds differently; the picture is the same: the WORLD is
  Lambert, creatures/kit split Standard vs Toon, and only spirits + folk + keeper + Mana'mals share the toon ramp.
- Shader patches (onBeforeCompile) on lit materials: ground-look, node-trees, node-gems, blade-grass, Towns, cloud-edge, water.
  All hook chunks the toon shader also has (common, begin_vertex, project_vertex, color_fragment, emissivemap_fragment,
  beginnormal_vertex), so the ?toon=1 twin carries the patch unchanged (cache key prefixed `toon:`).

## The try-out (?toon=1, owner only, default OFF)
`shared/toon-world.ts` + `toon-world-view.ts`, mounted in VoxelDayNight (garden, Glade, Wilds, settlements, continent, hillside,
drive). Every lit Lambert / Standard / Phong material is swapped at runtime for a MeshToonMaterial on `folkRamp()`, keeping
colour, map, vertex colours (baked AO), instance colours, emissive (living glow), transparency, side, flat shading, userData and
the shader patch. Never swapped: Toon (spirits / folk: unchanged), Basic, Shader, water (userData.water), userData.toonKeep.
Source animation (glow pulse, fade) is mirrored onto the twin each frame. Probe: `window.__toonWorld`.
