// ── THE DASH TENT FLOOR AS A BUILDER MAP (BETA M260 s1, Alex 11-28: "more like the other terrain editors.. the glade editor for
// example.. the terrain i can sculpt myself") ──
// The Glade's trick (glade-builder.ts): ONE virtual tile laid over the map, the same shape a Wilds tile has, so the World Builder's
// whole engine (brush, water, falls, zones, undo, the draft store, publish / roll back, Fly) works on it unchanged. The Dash tent's
// floor is the dash-course ARENA square centred on 0,0, so its tile is that square at a 1 m cell (91 x 91 vertices): fine enough to
// carve a bump under a 4 m lane. The bare floor is FLAT at 0 (the race's track level); the layer's `tiles.dash` holds the sculpt as
// dm deltas, exactly like every other map, and `course` (dash-course.ts) rides in the same layer.
// The race (dash-track raceTrack -> dash-view) lifts the sand, the track and the racers by dashDeltaAt, so a hill Alex sculpts is a
// hill the race runs over. Pure; dash-builder.test.ts.
import { ponds, type BrushTile, type WaterMap } from '../open/ather/wilds-edits'
import { ARENA } from '../open/ather/dash-course'
import { triLerp } from './glade-builder'

export const DASH_LAYER_TILE = 'dash'
export const DASH_CELL = 1
export const DASH_N = ARENA / DASH_CELL + 1            // 91 vertices per side
export const DASH_SIZE = (DASH_N - 1) * DASH_CELL      // = ARENA
export const DASH_TILE_CENTER = { x: 0, z: 0 }
/** no sea in a tent: the editor's water line sits far under anything a sculpt reaches by accident */
export const DASH_WATER_Y = -20
/** the tile as the brush sees it */
export const DASH_BRUSH_TILE: BrushTile = { name: DASH_LAYER_TILE, ox: 0, oz: 0, nx: DASH_N, nz: DASH_N, cell: DASH_CELL, sizeX: DASH_SIZE, sizeZ: DASH_SIZE }

/** the bare floor: flat 0 everywhere, every vertex ground (the editor's Base shape: h + no-ground flags, all clear) */
export function sampleDashBase(): { h: Float32Array; voidV: Uint8Array; voided: Uint8Array } {
  return { h: new Float32Array(DASH_N * DASH_N), voidV: new Uint8Array(DASH_N * DASH_N), voided: new Uint8Array((DASH_N - 1) * (DASH_N - 1)) }
}

/** junk-proof read of the sculpt from a layer / the public route ({ tiles: { dash: { k: dm } } } or { ground: { k: dm } }) */
export function cleanDashGround(j: unknown): Record<string, number> | null {
  const o = j as { tiles?: Record<string, unknown>; ground?: unknown } | null
  const m = (o && typeof o === 'object' ? (o.ground ?? o.tiles?.[DASH_LAYER_TILE]) : null) as Record<string, unknown> | null
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null
  const out: Record<string, number> = {}, max = DASH_N * DASH_N
  for (const [k, v] of Object.entries(m)) { const i = Number(k); if (Number.isInteger(i) && i >= 0 && i < max && typeof v === 'number' && Number.isFinite(v) && v !== 0) out[String(i)] = Math.round(v) }
  return Object.keys(out).length ? out : null
}

/** the sculpt's height at a world point (m): the dm deltas on the drawn triangles, exact at a vertex, 0 off the floor / unsculpted */
export function dashDeltaAt(edits: Record<string, number> | null | undefined, x: number, z: number): number {
  if (!edits) return 0
  const fx = (x - DASH_TILE_CENTER.x + DASH_SIZE / 2) / DASH_CELL, fz = (z - DASH_TILE_CENTER.z + DASH_SIZE / 2) / DASH_CELL
  if (!(fx >= 0 && fz >= 0 && fx <= DASH_N - 1 && fz <= DASH_N - 1)) return 0
  const i = Math.min(DASH_N - 2, Math.floor(fx)), j = Math.min(DASH_N - 2, Math.floor(fz)), u = fx - i, v = fz - j
  const d = (ii: number, jj: number) => (edits[String(jj * DASH_N + ii)] ?? 0) / 10
  return triLerp(d(i, j), d(i + 1, j), d(i, j + 1), d(i + 1, j + 1), u, v)
}

// ── M260 s3 (Alex 11-29: "for the life of me i cant work out the water terrain tool"): the Water brush's pools leave the 2D map ──
// The World Builder's Water brush writes `water.dash` (cell index j*(N-1)+i -> level dm, 0 = removed) like on every map, but on the
// dash map nothing drew it outside the 2D canvas: not Fly, not Play, not the race (the route never served it). These are the one
// reading all three now share: a cell is wet where its level stands above the cell's lowest corner (wilds-edits ponds()).
/** the Water brush's level on a click (m): the ground under it + this (a pool you can see on flat sand) */
export const DASH_POOL_DEPTH = 1
/** the old course page's tent-floor look (M247 s1 DashCourseEditor): the sand, the wall round it */
export const DASH_SAND = [0xcd / 255, 0xb3 / 255, 0x82 / 255] as const
export const DASH_WALL = [0x7a / 255, 0x5a / 255, 0x3a / 255] as const

/** junk-proof read of the painted water from a layer ({ water: { dash: { k: dm } } }) or the public route ({ water: { k: dm } }) */
export function cleanDashWater(j: unknown): WaterMap | null {
  const o = j as { water?: Record<string, unknown> } | null
  const w = o && typeof o === 'object' ? o.water : null
  if (!w || typeof w !== 'object' || Array.isArray(w)) return null
  const m = (DASH_LAYER_TILE in w && typeof w[DASH_LAYER_TILE] === 'object' ? w[DASH_LAYER_TILE] : w) as Record<string, unknown>
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null
  const out: WaterMap = {}, max = (DASH_N - 1) * (DASH_N - 1)
  for (const [k, v] of Object.entries(m)) { const i = Number(k); if (Number.isInteger(i) && i >= 0 && i < max && typeof v === 'number' && Number.isFinite(v) && v !== 0) out[String(i)] = Math.round(v) }
  return Object.keys(out).length ? out : null
}

/** the wet cells of the floor (world x0/z0 of each 1 m cell + the water's height in m over the bare floor) */
export function dashPondCells(ground: Record<string, number> | null | undefined, water: WaterMap | null | undefined): { x0: number; z0: number; y: number }[] {
  if (!water) return []
  const h = new Float32Array(DASH_N * DASH_N)
  if (ground) for (const [k, v] of Object.entries(ground)) { const i = Number(k); if (i >= 0 && i < h.length) h[i] = v / 10 }
  const { cells } = ponds({ nx: DASH_N, nz: DASH_N, cell: DASH_CELL, sizeX: DASH_SIZE, sizeZ: DASH_SIZE }, h, water)
  const x0 = DASH_TILE_CENTER.x - DASH_SIZE / 2, z0 = DASH_TILE_CENTER.z - DASH_SIZE / 2
  return cells.map(c => ({ x0: x0 + c.i * DASH_CELL, z0: z0 + c.j * DASH_CELL, y: c.y }))
}

/** the dash 2D map's floor colour at a height over the bare floor (m) + its slope shade: sand, lighter up a hill, darker in a dip */
export function dashSandAt(h: number, shade: number): [number, number, number] {
  const t = Math.max(-1, Math.min(1, h / 8))
  const lift = t >= 0 ? 0.10 * t : 0.18 * t
  return [Math.min(1, (DASH_SAND[0] + lift) * shade), Math.min(1, (DASH_SAND[1] + lift) * shade), Math.min(1, (DASH_SAND[2] + lift * 0.8) * shade)]
}
