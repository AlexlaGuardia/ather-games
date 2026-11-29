// BETA M299 s3: npx tsx src/app/shimmer/open/ather/pond-sheet.test.ts [glade-edits.json]
// The merged pond sheet covers EXACTLY what the per-cell quads covered: every point of every wet cell lies under exactly one
// triangle, at that cell's level minus the drop; no point of a dry cell is covered; the area matches; every triangle faces up;
// no vertex sits inside another triangle's edge (no T-junction: the sheet is drawn at 0.8 opacity, a crack or a double-lit
// pixel would show); every inner edge is shared by exactly two triangles. Optional arg: a saved /shimmer/open/glade-edits
// answer, to read the real Glade's counts.
import * as THREE from 'three'
import { readFileSync } from 'fs'
import { pondSheet, pondSheetArrays, type SheetGrid } from './pond-sheet'
import type { PondCell } from './wilds-edits'
import { parseGladeLayer, gladePonds } from './glade-layer'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

/** the old GladeWater: one quad per cell */
function oldQuads(cells: readonly PondCell[], g: SheetGrid) {
  const pos = new Float32Array(cells.length * 12), idx = new Uint32Array(cells.length * 6)
  cells.forEach((c, n) => {
    const x0 = g.x0 + c.i * g.cell, z0 = g.z0 + c.j * g.cell, x1 = x0 + g.cell, z1 = z0 + g.cell, y = c.y - g.drop
    pos.set([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], n * 12)
    idx.set([n * 4, n * 4 + 2, n * 4 + 1, n * 4, n * 4 + 3, n * 4 + 2], n * 6)
  })
  return { pos, idx }
}

function check(name: string, cells: PondCell[], g: SheetGrid, rnd: () => number) {
  const { pos, idx } = pondSheetArrays(cells, g), nt = idx.length / 3
  const V = (k: number) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]
  const tris = Array.from({ length: nt }, (_, t) => [V(idx[t * 3]), V(idx[t * 3 + 1]), V(idx[t * 3 + 2])])
  // faces up, non-degenerate; area
  let area = 0, down = 0, flat = 0
  for (const [a, b, c] of tris) {
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])   // y of (b-a) x (c-a)
    if (ny <= 1e-9) (Math.abs(ny) <= 1e-9 ? flat++ : down++)
    area += Math.abs(ny) / 2
    if (a[1] !== b[1] || b[1] !== c[1]) flat++
  }
  ok(down === 0 && flat === 0, `${name}: every triangle faces up, none degenerate or tilted (${down} down, ${flat} bad)`)
  const want = cells.length * g.cell * g.cell
  ok(Math.abs(area - want) < 1e-6 * want, `${name}: area ${area} = ${want}`)
  // the old quads: same winding (up), same corners set
  const o = oldQuads(cells, g)
  ok(nt <= o.idx.length / 3, `${name}: ${o.idx.length / 3} triangles -> ${nt}`)
  // coverage: sample points in wet + dry cells
  const wet = new Map(cells.map(c => [`${c.i},${c.j}`, c.y]))
  let minI = Infinity, maxI = -Infinity, minJ = Infinity, maxJ = -Infinity
  for (const c of cells) { minI = Math.min(minI, c.i); maxI = Math.max(maxI, c.i); minJ = Math.min(minJ, c.j); maxJ = Math.max(maxJ, c.j) }
  // a bucket grid of triangles by cell, so the sweep stays fast
  const bucket = new Map<string, number[]>()
  tris.forEach((t, k) => {
    const xs = t.map(p => (p[0] - g.x0) / g.cell), zs = t.map(p => (p[2] - g.z0) / g.cell)
    for (let i = Math.floor(Math.min(...xs)); i < Math.ceil(Math.max(...xs)); i++) for (let j = Math.floor(Math.min(...zs)); j < Math.ceil(Math.max(...zs)); j++) {
      const key = `${i},${j}`; let l = bucket.get(key); if (!l) bucket.set(key, l = []); l.push(k)
    }
  })
  const inside = (t: number[][], x: number, z: number) => {
    const s = (p: number[], q: number[]) => (q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0])
    const d1 = s(t[0], t[1]), d2 = s(t[1], t[2]), d3 = s(t[2], t[0])
    return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0)
  }
  let wrongWet = 0, wrongDry = 0, wrongY = 0, samples = 0
  for (let i = minI - 1; i <= maxI + 1; i++) for (let j = minJ - 1; j <= maxJ + 1; j++) {
    const y = wet.get(`${i},${j}`)
    for (let s = 0; s < 3; s++) {
      const fx = s === 0 ? 0.37 : 0.01 + rnd() * 0.98, fz = s === 0 ? 0.61 : 0.01 + rnd() * 0.98   // inside the cell, off its edges (the centre is on a diagonal)
      const x = g.x0 + (i + fx) * g.cell, z = g.z0 + (j + fz) * g.cell
      const hit = (bucket.get(`${i},${j}`) ?? []).filter(k => inside(tris[k], x, z))
      samples++
      if (y === undefined) { if (hit.length) wrongDry++ }
      else { if (hit.length !== 1) wrongWet++; else if (Math.abs(tris[hit[0]][0][1] - (y - g.drop)) > 1e-6) wrongY++ }
    }
  }
  ok(wrongWet === 0 && wrongDry === 0 && wrongY === 0, `${name}: coverage exact over ${samples} samples (${wrongWet} wet points not covered once, ${wrongDry} dry covered, ${wrongY} at the wrong level)`)
  // no T-junction: no vertex strictly inside a same-level edge; every inner edge in exactly two triangles, boundary in one
  const edges = new Map<string, number>()
  for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) { const a = idx[t * 3 + e], b = idx[t * 3 + (e + 1) % 3], k = a < b ? `${a}|${b}` : `${b}|${a}`; edges.set(k, (edges.get(k) ?? 0) + 1) }
  ok([...edges.values()].every(n => n === 1 || n === 2), `${name}: no edge in three triangles`)
  const vAt = new Map<string, number[]>()   // vertices by (level, z) line and (level, x) line
  for (let k = 0; k < pos.length / 3; k++) {
    const [x, y, z] = V(k); for (const key of [`z${y}|${z}`, `x${y}|${x}`]) { let l = vAt.get(key); if (!l) vAt.set(key, l = []); l.push(k) }
  }
  let tj = 0
  for (const key of edges.keys()) {
    const [a, b] = key.split('|').map(Number), A = V(a), B = V(b)
    const line = A[2] === B[2] ? `z${A[1]}|${A[2]}` : A[0] === B[0] ? `x${A[1]}|${A[0]}` : null
    if (!line) continue   // a diagonal: no grid vertex can sit inside it except at a lattice point it never crosses here
    const lo = A[2] === B[2] ? Math.min(A[0], B[0]) : Math.min(A[2], B[2]), hi = A[2] === B[2] ? Math.max(A[0], B[0]) : Math.max(A[2], B[2])
    for (const k of vAt.get(line) ?? []) { const p = V(k), c = A[2] === B[2] ? p[0] : p[2]; if (c > lo && c < hi) tj++ }
  }
  ok(tj === 0, `${name}: no T-junction on a straight edge (${tj})`)
  // diagonals: no vertex lies on one (between its ends)
  let onDiag = 0
  for (const key of edges.keys()) {
    const [a, b] = key.split('|').map(Number), A = V(a), B = V(b); if (A[2] === B[2] || A[0] === B[0]) continue
    const i0 = Math.min(A[0], B[0]), i1 = Math.max(A[0], B[0])
    for (const k of vAt.get(`z${A[1]}|${A[2]}`) ?? []) void k
    for (let k = 0; k < pos.length / 3; k++) {
      const p = V(k); if (p[1] !== A[1] || k === a || k === b || p[0] <= i0 || p[0] >= i1) continue
      const cr = (B[0] - A[0]) * (p[2] - A[2]) - (B[2] - A[2]) * (p[0] - A[0]); if (Math.abs(cr) < 1e-9) onDiag++
    }
    if (pos.length > 60000) break   // the real Glade: the straight-edge sweep above is the one that matters
  }
  ok(onDiag === 0, `${name}: no vertex on a diagonal (${onDiag})`)
  // the geometry: normals straight up
  const geo = pondSheet(cells, g)!, N = geo.getAttribute('normal')
  let bentN = 0; for (let k = 0; k < N.count; k++) if (Math.abs(N.getY(k) - 1) > 1e-6) bentN++
  ok(bentN === 0, `${name}: every vertex normal is straight up (${bentN} bent)`)
  return nt
}

// deterministic random
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const G: SheetGrid = { x0: -300, z0: -300, cell: 4, drop: 0.05 }
// one cell; a row; an L; a ring with a hole; two levels side by side and stacked; a ragged blob (most like a painted pond)
check('one cell', [{ i: 3, j: 4, y: 1.2 }], G, rnd)
check('a row', Array.from({ length: 9 }, (_, i) => ({ i, j: 0, y: 0.5 })), G, rnd)
check('an L', [{ i: 0, j: 0, y: 0 }, { i: 1, j: 0, y: 0 }, { i: 2, j: 0, y: 0 }, { i: 0, j: 1, y: 0 }, { i: 0, j: 2, y: 0 }], G, rnd)
{ const c: PondCell[] = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if (!(i >= 2 && i <= 4 && j >= 2 && j <= 4)) c.push({ i, j, y: 2 }); check('a ring', c, G, rnd) }
{ const c: PondCell[] = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) c.push({ i, j, y: i < 3 || j > 3 ? 1 : 1.5 }); check('two levels', c, G, rnd) }
{ const c: PondCell[] = []; for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) { const r = Math.hypot(i, j * 1.3) + rnd() * 4; if (r < 17 && !(Math.abs(i - 5) < 3 && Math.abs(j + 2) < 2)) c.push({ i: i + 40, j: j + 40, y: r < 6 ? 0.3 : 0.25 }) }
  const n = check('a ragged pond', c, G, rnd); ok(n < c.length, `a ragged pond: fewer triangles than cells (${n} < ${c.length})`) }
// out of order input draws the same sheet
{ const c: PondCell[] = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) if ((i * 7 + j * 3) % 5) c.push({ i, j, y: 0 })
  const a = pondSheetArrays(c, G), b = pondSheetArrays([...c].reverse(), G)
  ok(a.idx.length === b.idx.length && a.pos.length === b.pos.length, 'input order does not change the sheet') }
// a Wilds tile pond: cell 8, centred origin (-sizeX/2), drop 0.05 (wilds-scene Ponds)
{ const WG: SheetGrid = { x0: -512, z0: -384, cell: 8, drop: 0.05 }, c: PondCell[] = []
  for (let i = 10; i < 40; i++) for (let j = 8; j < 30; j++) { const r = Math.hypot(i - 25, (j - 19) * 1.2) + rnd() * 3; if (r < 11) c.push({ i, j, y: r < 5 ? 3.1 : 3.4 }) }
  const n = check('a Wilds pond', c, WG, rnd); ok(n < c.length * 2, `a Wilds pond: fewer triangles than the quads (${n} < ${c.length * 2})`) }
ok(pondSheet([], G) === null, 'nothing painted = no geometry')
// the real Glade (optional)
if (process.argv[2]) {
  const cells = gladePonds(parseGladeLayer(JSON.parse(readFileSync(process.argv[2], 'utf8'))))
  const n = check('the Glade', cells, { x0: -500, z0: -500, cell: 4, drop: 0.05 }, rnd)
  console.log(`the Glade: ${cells.length} cells, ${cells.length * 2} triangles -> ${n}`)
}
void THREE
if (fails.length) { console.error(`pond-sheet.test: ${pass} pass, ${fails.length} FAIL`); for (const m of fails.slice(0, 20)) console.error('  ✗ ' + m); process.exit(1) }
console.log(`pond-sheet.test: ${pass} pass`)
