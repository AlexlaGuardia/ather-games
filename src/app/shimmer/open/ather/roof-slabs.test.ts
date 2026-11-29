// BETA M299: the merged flat-roof slabs draw the SAME triangles as the old one-mesh-per-slab JSX. npx tsx roof-slabs.test.ts
import * as THREE from 'three'
import { slabsGeometry } from './roof-slabs'
import { roofMesh } from './plot-walls'
import type { PlotRoom } from './plot-walls'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

/** the old JSX: <mesh position={[cx, y + 0.11, cz]}><boxGeometry args={[w, 0.22, d]} /></mesh>, per slab, as world triangles */
function oldTris(slabs: { x0: number; x1: number; z0: number; z1: number }[], y: number): string[] {
  const out: string[] = []
  for (const r of slabs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0, 0.22, r.z1 - r.z0))
    m.position.set((r.x0 + r.x1) / 2, y + 0.11, (r.z0 + r.z1) / 2); m.updateMatrixWorld()
    out.push(...tris(m.geometry, m.matrixWorld))
  }
  return out.sort()
}
function tris(g: THREE.BufferGeometry, M = new THREE.Matrix4()): string[] {
  const p = g.attributes.position, n = g.attributes.normal, idx = g.index!, out: string[] = []
  const nm = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(), w = new THREE.Vector3()
  for (let t = 0; t < idx.count; t += 3) {
    const k: string[] = []
    for (let c = 0; c < 3; c++) { const i = idx.getX(t + c); v.fromBufferAttribute(p, i).applyMatrix4(M); w.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); k.push([v.x, v.y, v.z, w.x, w.y, w.z].map(x => (Math.abs(x) < 1e-9 ? 0 : x).toFixed(5)).join(',')) }
    out.push(k.join('|'))
  }
  return out
}
const room = (cells: [number, number][]): PlotRoom => ({ cells, rect: null } as unknown as PlotRoom)
const L = room([[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [5, 5]])   // an L plus a stray cell: not a rectangle = a slab per cell
const y = 3.1
const m = roofMesh(L, 'gable' as never, y)
ok(m.slabs.length === 6, `a non-rect room's flat roof is a slab per cell (${m.slabs.length})`)
const g = slabsGeometry(m.slabs, y)!
ok(!!g && g.groups.length === 0, 'one geometry, no groups (one draw)')
const a = oldTris(m.slabs, y), b = tris(g).sort()
ok(a.length === b.length && a.length === 6 * 12, `same triangle count (${a.length} / ${b.length})`)
ok(a.every((t, i) => t === b[i]), 'every triangle identical: positions + normals')
ok(!!g.boundingSphere && g.boundingSphere.radius > 3, 'bounding sphere set (culls whole)')
ok(slabsGeometry([], y) === null, 'no slabs: nothing drawn')
const one = { x0: 1, x1: 4, z0: 2, z1: 3 }
ok(tris(slabsGeometry([one], y)!).sort().join() === oldTris([one], y).join(), 'a rectangle room (one slab) is the same box')
console.log(`roof-slabs.test: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
