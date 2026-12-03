# M286 s5: comic-book ground (2026-12-03)

Alex 12-03 ~14:2x: "my issue was with the blades but what if we went for a comic book look instead of realism ... very minimal on how much we put on each tile".

Flags (default unchanged, ?ground2=1 / A|B|C / calm unchanged):
- `?ground2=comic` = the mix: grass hatch ticks + tiny V tufts + dots
- `?ground2=comicA` = grass hatch ticks only
- `?ground2=comicB` = grass V tufts + dots only
- `?gmarks=<0..3>` = how many marks (x the default; 0 = flat colour only, 2 = twice as many)

What it does (ground-look.tsx COMIC_MIX, top faces only, cliff skirts unchanged):
- Flat fill: no tile pixels at all. Base = the live mean colour (0.3 tile mean + 0.7 vertex colour), so each zone keeps its colour.
- Three flat cel BANDS (shade / base / light, grass full, other layers 45%) cut from one world-space macro field (~10-15 m patches) with a hard anti-aliased edge.
- Ink marks: one at most per world cell (grass 1.7 m, path 1.3 m, rest 1.5 m), on 16% of grass cells / 20% path / 14% stone / 10% loam, sand, soil; jittered and turned per cell (no lattice repeat). Path = pebble outlines, stone = a crack, loam/soil = a dash, sand = dots. Dark-cool ink at 70% opacity, thin; marks fade once thinner than about a pixel (no far shimmer).
- Cost: no new texture (reuses calm's 16 KB noise), a few hashes + up to 3 segment distances per pixel.
