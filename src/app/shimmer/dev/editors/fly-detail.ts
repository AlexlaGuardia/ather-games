// ── BETA M365 A: FLY DRAWS FULL DETAIL NEAR THE CAMERA (pure; fly-detail.test.ts drives it, BuilderFly.tsx uses it) ──
// Alex 12-02: "sculpting in Creative, fine bits don't load even zoomed in". Fly drew every 2nd grid vertex (8 m on the Wilds' 4 m
// grid), so a small dab could land on vertices Fly never drew. Now a tile near the camera draws every vertex (stride 1); far tiles
// keep stride 2. Editor only: the game's ground, the saves and heightAt are untouched.

/** draw every 2nd grid vertex on a FAR tile (8 m on the Wilds, 10 m on Nyx); the brush always edits the full grid */
export const FLY_STRIDE = 2
/** a tile whose nearest ground is within this distance of the camera (3D: across the ground + the camera's height) draws every vertex */
export const FLY_NEAR_M = 300
/** hysteresis: a near tile goes back to stride 2 only past this distance, so hovering at the edge does not rebuild it every frame */
export const FLY_NEAR_OUT_M = 380

export interface TileRect { ox: number; oz: number; sizeX: number; sizeZ: number; full?: boolean }

/** distance on the ground from (x, z) to the tile's rectangle; 0 inside it */
export function tileDist(t: TileRect, x: number, z: number): number {
  const dx = Math.max(0, Math.abs(x - t.ox) - t.sizeX / 2), dz = Math.max(0, Math.abs(z - t.oz) - t.sizeZ / 2)
  return Math.hypot(dx, dz)
}

/** the stride a tile draws at: 1 for a `full` tile (Glade / Green / Dash) or a near one, else FLY_STRIDE.
 *  `alt` = the camera's height over the ground (a camera high over a tile is far from it); `prev` = the tile's stride now (hysteresis);
 *  `near` = false turns near detail off (the A/B hook) */
export function flyStride(t: TileRect, x: number, z: number, alt: number, prev?: number, near = true): number {
  if (t.full) return 1
  if (!near) return FLY_STRIDE
  const d = Math.hypot(tileDist(t, x, z), Math.max(0, Number.isFinite(alt) ? alt : 0))
  return d <= (prev === 1 ? FLY_NEAR_OUT_M : FLY_NEAR_M) ? 1 : FLY_STRIDE
}

/** the drawn grid's size at a stride (the last row / column always lands on the tile's edge vertex) */
export const strideGrid = (nx: number, nz: number, stride: number) => ({ cols: Math.floor((nx - 1) / stride) + 1, rows: Math.floor((nz - 1) / stride) + 1 })
