// BETA M408: the Wilds-shaped view of a builder tile that Fly hands the game's own water pieces (fly-wilds-water.tsx). PURE.
import { ponds, fallSheets, fallLines, type WaterMap, type FallMap } from '../../open/ather/wilds-edits'
import type { Wilds, WildsMeta } from '../../open/ather/wilds'

/** what the game's water pieces read off a tile */
export interface FlyWildsTile { name: string; ox: number; oz: number; nx: number; nz: number; cell: number; sizeX: number; sizeZ: number; waterY: number
  h: Float32Array; voidDrop?: Float32Array; voided?: Uint8Array }

/** A tile-local sampler on the game's triangles (wilds.ts parse `sampler`). PURE. */
export function sampler(t: FlyWildsTile, H: Float32Array) {
  const { nx, nz, cell } = t, hx = t.sizeX / 2, hz = t.sizeZ / 2
  return (x: number, z: number): number => {
    const fx = Math.min(nx - 1 - 1e-6, Math.max(0, (x + hx) / cell)), fz = Math.min(nz - 1 - 1e-6, Math.max(0, (z + hz) / cell))
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j
    const h00 = H[j * nx + i], h10 = H[j * nx + i + 1], h01 = H[(j + 1) * nx + i], h11 = H[(j + 1) * nx + i + 1]
    return u >= v ? h00 + (h10 - h00) * u + (h11 - h10) * v : h00 + (h11 - h01) * u + (h01 - h00) * v
  }
}

/** The tile as the game will parse it (heights, ponds, falls, void), from the editor's base + the draft. PURE.
 *  `E` = the draft's height deltas (dm), `water` / `falls` = its painted water + waterfall lines for this tile. */
export function flyWilds(t: FlyWildsTile, E: Record<string, number> | undefined, water: WaterMap | undefined, falls: FallMap | undefined): Wilds {
  const H = E ? Float32Array.from(t.h, (v, k) => v + (E[k] ?? 0) / 10) : t.h
  const meta: WildsMeta = { name: t.name, cell: t.cell, nx: t.nx, nz: t.nz, sizeX: t.sizeX, sizeZ: t.sizeZ, waterY: t.waterY, source: { x0: 0, y0: 0, x1: 0, y1: 0, mPerPx: t.cell } }
  const pond = ponds(meta, H, water)
  const lines = fallLines(falls)
  const sheets = pond.cells.length || lines.length ? fallSheets(meta, H, sampler(t, H), pond.cells, lines) : []
  return { meta, h: H, voidDrop: t.voidDrop, voided: t.voided, ponds: pond.cells, pondBoxes: pond.boxes, sheets } as unknown as Wilds
}

