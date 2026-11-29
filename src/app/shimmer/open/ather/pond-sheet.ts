// BETA M299 s3 (Glade triangles): the painted water was ONE QUAD PER WET CELL (GladeWater: 19.6k cells = 39k triangles). The
// same sheet as few triangles as it can be without a T-junction: each row's runs of wet cells at one level become one strip, and
// every strip's top / bottom edge carries the corners of the strips that touch it there (the row above's and below's run ends),
// so two strips that share an edge share ALL its vertices (no crack, no double-lit pixel at 0.8 opacity). Strips are zipped into
// triangles between their two edges, vertices are welded by position, every triangle faces up. Pure: pond-sheet.test builds it.
import * as THREE from 'three'
import type { PondCell } from './wilds-edits'

export interface SheetGrid {
  /** world-local x / z of cell (0, 0)'s low corner */ x0: number; z0: number
  /** cell size (m) */ cell: number
  /** how far under its level a cell's sheet sits */ drop: number
}
type Run = { i0: number; i1: number; y: number }   // cells i0..i1-1 of one row, one level

/** the rows' maximal runs (same row, consecutive i, the same level) */
export function pondRuns(cells: readonly PondCell[]): Map<number, Run[]> {
  const rows = new Map<number, PondCell[]>()
  for (const c of cells) { let r = rows.get(c.j); if (!r) rows.set(c.j, r = []); r.push(c) }
  const out = new Map<number, Run[]>()
  for (const [j, r] of rows) {
    r.sort((a, b) => a.i - b.i)
    const runs: Run[] = []
    for (const c of r) {
      const last = runs[runs.length - 1]
      if (last && last.i1 === c.i && last.y === c.y) last.i1++
      else if (!last || c.i >= last.i1) runs.push({ i0: c.i, i1: c.i + 1, y: c.y })   // a duplicate cell is drawn once
    }
    out.set(j, runs)
  }
  return out
}

/** The sheet's positions + index (y up, wound as the per-cell quads were: counter-clockwise seen from above). */
export function pondSheetArrays(cells: readonly PondCell[], g: SheetGrid): { pos: Float32Array; idx: Uint32Array } {
  const runs = pondRuns(cells), P: number[] = [], I: number[] = [], weld = new Map<string, number>()
  const vert = (i: number, j: number, y: number) => {   // grid coordinates (exact integers) -> one welded vertex
    const k = `${i},${j},${y}`; let v = weld.get(k)
    if (v === undefined) { v = P.length / 3; weld.set(k, v); P.push(g.x0 + i * g.cell, y - g.drop, g.z0 + j * g.cell) }
    return v
  }
  /** the run ends of the same-level runs of `row` strictly inside (a, b) */
  const cuts = (row: number, a: number, b: number, y: number) => {
    const s = new Set<number>()
    for (const r of runs.get(row) ?? []) if (r.y === y) for (const e of [r.i0, r.i1]) if (e > a && e < b) s.add(e)
    return [...s]
  }
  for (const [j, rs] of runs) for (const r of rs) {
    const top = [r.i0, ...cuts(j - 1, r.i0, r.i1, r.y), r.i1].sort((a, b) => a - b)       // the z = j edge
    const bot = [r.i0, ...cuts(j + 1, r.i0, r.i1, r.y), r.i1].sort((a, b) => a - b)       // the z = j + 1 edge
    // zip: walk both edges left to right, each triangle takes one step along one edge (never three on a line)
    let a = 0, b = 0
    while (a < top.length - 1 || b < bot.length - 1) {
      const stepTop = b >= bot.length - 1 || (a < top.length - 1 && top[a + 1] <= bot[b + 1])
      const t0 = vert(top[a], j, r.y), b0 = vert(bot[b], j + 1, r.y)
      if (stepTop) { const t1 = vert(top[a + 1], j, r.y); I.push(t0, b0, t1); a++ }   // same turn as the old (x0,z0),(x1,z1),(x1,z0)
      else { const b1 = vert(bot[b + 1], j + 1, r.y); I.push(t0, b0, b1); b++ }
    }
  }
  return { pos: Float32Array.from(P), idx: Uint32Array.from(I) }
}

/** A Wilds tile's pond grid (wilds-scene Ponds): cell (0, 0)'s low corner is the tile's (-sizeX/2, -sizeZ/2), tile-local, the same
 *  frame as W.h and the swim boxes (wilds-edits ponds); the sheet sits 5 cm under each cell's level. wilds-ponds-ground.test pins it. */
export const wildsPondGrid = (meta: { cell: number; sizeX: number; sizeZ: number }): SheetGrid => ({ x0: -meta.sizeX / 2, z0: -meta.sizeZ / 2, cell: meta.cell, drop: 0.05 })

/** the sheet as a geometry (normals straight up), null when nothing is painted */
export function pondSheet(cells: readonly PondCell[], g: SheetGrid): THREE.BufferGeometry | null {
  if (!cells.length) return null
  const { pos, idx } = pondSheetArrays(cells, g), geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals()
  return geo
}
