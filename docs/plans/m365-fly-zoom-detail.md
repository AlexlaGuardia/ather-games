# M365 Creative Fly zoom detail: audit + plan (world-M365audit, 2026-12-02)

Alex 12-02: "sculpting in Creative, fine bits don't load even zoomed in." No game code changed in this slice.

## How it works today

| Map | Sculpt grid (data) | Fly draws | Game draws |
|---|---|---|---|
| Wilds (1 km tiles, 251x251) | 4 m per vertex | every 2nd vertex = **8 m** (`FLY_STRIDE = 2`, BuilderFly.tsx:82) | all 4 m cells, flat-shaded, 8x8 chunks per tile (wilds-scene.tsx `CHUNKS`) |
| Nyx continent (201x201 a tile) | 5 m | **10 m** (stride 2) | 5 m |
| Glade | 4 m | 4 m (`full`, stride 1) | 4 m |
| Home Green | 2 m | 2 m (`full`) | 2 m |
| Dash floor | 1 m | 1 m (`full`) | 1 m |

- Fly has **no LOD and no streaming by zoom**. It mounts the tile you are on + its 8 neighbours once, at a fixed stride. Zooming in
  moves the camera (down to 2 m over the ground, near plane 0.5 m) but never asks for more detail. So "zoom = finer" does not exist yet.
- An edit is a sparse height delta per grid vertex, in decimetres (wilds-edits.ts `applyBrush`, smoothstep falloff). Saved in
  `world/wilds-edits.json` (1.08 MB now), `glade-edits.json` (0.9 MB), `nyx-edits.json` (0.1 MB).
- Brush radius goes down to 4 m (`[` key clamps at 4, TerrainEditor.tsx:723).
- Every brush tick rebuilds heights + normals + colours of all 9 Fly tiles (not only the touched one).

## What actually stops fine sculpting (in order of how much it bites)

1. **Fly hides 3 of every 4 vertices on the Wilds (and Nyx).** It draws every 2nd vertex both ways. A small dab (radius 4-8 m on a 4 m
   grid moves 1-5 vertices) can land entirely on vertices Fly never draws: the edit is saved and IS in the game, but Fly shows
   nothing, or a blurred 8 m version. This is almost certainly the "fine bits don't load" Alex saw.
2. **The data grid itself.** The smallest shape the ground can hold is one vertex = a bump about 8 m across on the Wilds
   (4 m each side), 10 m on Nyx. No renderer change can show detail finer than that, because it is not stored.
3. **The brush.** At the 4 m minimum radius the smoothstep falloff reaches zero at the next vertex, so a dab is a single-vertex
   spike or nothing. A finer brush is pointless without a finer grid.

On the Glade, Green and Dash floor (1), does not apply: Fly already draws every vertex there. If Alex was on one of those, the limit is (2).

## Approaches

**A. Full-detail Fly near the camera (recommended, 1 slice, ~half a day).**
Fly draws the tile under the camera (and any tile within ~300 m of it) at stride 1, the rest at stride 2; switch as the camera
moves. Rebuild only the tiles a brush tick touched. Optional: the G grid overlay shows the true 4 m vertex grid when close.
- Cost: one Wilds tile at stride 1 = 63k verts / 125k tris instead of 16k / 31k; worst case 4 near tiles = ~0.5M tris in the
  editor only (the game is untouched). Fine on the edesk iGPU for an owner-only editor; to be read on the edesk (calls/tris).
- Memory: +~3 MB of geometry per full-detail tile. Save size: unchanged. Players: unchanged.
- Gets Alex everything his data can hold (4 m Wilds, 5 m Nyx). Does NOT give sub-4 m detail.

**B. A fine detail layer where Alex sculpts (multi-slice, 3-4 slices).**
Under each 4 m cell he touches with a "fine" brush, store a 1 m sub-grid of deltas (sparse, only touched cells). Fly draws those
cells at 1 m; the game's chunk builder splits those cells into 1 m triangles; `heightAt` (walker, combat, trees, water, spirits)
reads the sub-grid. Brush radius goes down to 1 m in fine mode.
- Cost: save size ~16x per sculpted area (a 40 m sculpted patch: ~100 deltas at 4 m vs ~1,600 at 1 m, ~15 KB JSON); game tris
  +16x only inside sculpted cells (small unless he fine-sculpts whole hillsides); every walker/collision path must read the same
  heights (the "what you see is what you stand on" rule in wilds.ts), so it needs tests on the seams between fine and coarse cells.
- Risk: the biggest one is seams/cracks at the edge of a fine patch and the walk height disagreeing with the drawn mesh.

**C. Re-export the whole world at a finer grid (2 m).** 4x vertices everywhere: tile files ~4x (205 tiles), game ground tris 4x on
every tile. The source heightmap is 10 m a pixel anyway, so it buys nothing until Alex sculpts. Not recommended.

(A "LOD tied to zoom distance" is the general form of A: distance rings of stride 1/2/4 per chunk. Worth it only if A's
full-detail tiles prove too heavy on the edesk; start with A's simple per-tile switch.)

## Recommendation

Ship **A** now: it likely fixes what Alex hit (his edits were there, Fly hid them) at no cost to players or saves. Then Alex
sculpts with it and says if 4 m is fine enough. Only if he wants detail smaller than ~8 m bumps (rocks, steps, small ditches) do
**B**, scoped to the Wilds first.

## What Alex decides

1. Which map was he sculpting when fine bits did not show (Wilds / Nyx / Glade / Green)? On the Glade or Green, A changes nothing
   and the question is B straight away.
2. OK to ship A first and judge B after using it?
3. If B: how fine (1 m? 2 m?), and is it fine for walkers to climb those small shapes (they become real ground in the game)?

Evidence: code reads only (BuilderFly.tsx FLY_STRIDE, TerrainEditor.tsx brush + `full: solo`, wilds-scene.tsx chunkGeometry,
tile meta cell 4 / nx 251). No screenshot: Creative is owner-only (box only) and a Wilds Fly render is the llvmpipe-heavy kind the
SOP keeps off the box browser.
