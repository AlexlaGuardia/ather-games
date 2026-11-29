// BETA M293 s5: npx tsx src/app/shimmer/open/ather/lingston-parts.test.ts
// The merged Lingston hall + clocktower must draw EXACTLY what the old one-mesh-per-primitive JSX drew (lingston-hall.tsx before
// 2026-11-29 s5, rebuilt below as plain THREE objects): every triangle compared in the square's frame, positions, normals,
// colour (linear) and material setup. Plus the draw count bought.
import * as THREE from 'three'
import { mergeStatic, kindKey, type StaticKind } from '../shared/static-merge'
import { hallParts, type HallSpots } from './lingston-parts'
import { HALL, COUNTER, DAIS, CLOCKTOWER } from './lingston'
let n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { console.error('✗ ' + m); process.exitCode = 1 } }
type V3 = [number, number, number]
const M = (geo: THREE.BufferGeometry, col: string, k: StaticKind = {}, p: V3 = [0, 0, 0], r?: V3) => {
  const m = new THREE.Mesh(geo); m.position.set(...p); if (r) m.rotation.set(...r); m.userData = { col, k }; return m
}
const STONE = '#b9ad97', STONE_DK = '#8f846f', ROOF = '#7b4a35'
/** the OLD JSX, verbatim in THREE (columns, beam, roof halves, dais, tower group with its face group) */
function oldHall({ cols, roofY, daisY, ty }: HallSpots): THREE.Group {
  const root = new THREE.Group()
  for (const { x, z, b } of cols) root.add(M(new THREE.CylinderGeometry(0.32, 0.4, roofY - b + 0.3, 10), STONE, {}, [x, (b + roofY) / 2, z]))
  root.add(M(new THREE.BoxGeometry(HALL.w + 0.8, 0.5, HALL.d + 0.8), STONE_DK, {}, [HALL.x, roofY + 0.25, HALL.z]))
  for (const s of [-1, 1]) root.add(M(new THREE.BoxGeometry(HALL.w + 1.6, 0.25, HALL.d / 2 + 1.4), ROOF, {}, [HALL.x, roofY + 1.55, HALL.z + s * (HALL.d / 4 + 0.2)], [s * 0.48, 0, 0]))
  root.add(M(new THREE.BoxGeometry(COUNTER.half * 2, DAIS.h + 0.6, DAIS.z0 - DAIS.z1), STONE_DK, {}, [0, daisY - (DAIS.h + 0.6) / 2, (DAIS.z0 + DAIS.z1) / 2]))
  const tower = new THREE.Group(); tower.position.set(CLOCKTOWER.x, ty, CLOCKTOWER.z); root.add(tower)
  tower.add(M(new THREE.BoxGeometry(CLOCKTOWER.w, CLOCKTOWER.h + 1, CLOCKTOWER.w), STONE_DK, {}, [0, CLOCKTOWER.h / 2 - 0.5, 0]))
  tower.add(M(new THREE.ConeGeometry(CLOCKTOWER.w * 0.82, 3.4, 4), ROOF, {}, [0, CLOCKTOWER.h + 1.6, 0]))
  const face = new THREE.Group(); face.position.set(0, CLOCKTOWER.h - 2, CLOCKTOWER.w / 2 + 0.03); tower.add(face)
  face.add(M(new THREE.CircleGeometry(1.25, 28), '#efe6cf'))
  face.add(M(new THREE.PlaneGeometry(0.1, 0.75), '#2a2320', { basic: true }, [0, 0.3, 0.02], [0, 0, 0.35]))
  face.add(M(new THREE.PlaneGeometry(0.08, 0.95), '#2a2320', { basic: true }, [0.22, -0.3, 0.03], [0, 0, 2.6]))
  return root
}
const q = (v: number) => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3)
function trisOf(geo: THREE.BufferGeometry, kind: string, m: THREE.Matrix4 | null, col: THREE.Color | null): string[] {
  const g = m ? geo.clone().applyMatrix4(m) : geo
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color
  const idx = g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, i) => i)
  const out: string[] = []
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const corners = [idx[t], idx[t + 1], idx[t + 2]].map(i => {
      const c = col ?? new THREE.Color(C.getX(i), C.getY(i), C.getZ(i))
      return [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), c.r, c.g, c.b].map(q).join(',')
    })
    out.push(`${kind}|${corners.join('|')}`)
  }
  return out
}
function oldTris(root: THREE.Group): string[] {
  root.updateMatrixWorld(true)
  const out: string[] = []
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) out.push(...trisOf(m.geometry, kindKey(m.userData.k), m.matrixWorld, new THREE.Color(m.userData.col))) })
  return out.sort()
}
// columns as the hall lays them (7 a side + 2 ends), each on its own ground
const colsAt = (lift: (x: number, z: number) => number) => {
  const out: { x: number; z: number; b: number }[] = []
  for (let k = 0; k <= 6; k++) { const x = HALL.x - HALL.w / 2 + (k * HALL.w) / 6; out.push({ x, z: HALL.z - HALL.d / 2, b: lift(x, HALL.z - HALL.d / 2) }, { x, z: HALL.z + HALL.d / 2, b: lift(x, HALL.z + HALL.d / 2) }) }
  out.push({ x: HALL.x - HALL.w / 2, z: HALL.z, b: lift(HALL.x - HALL.w / 2, HALL.z) }, { x: HALL.x + HALL.w / 2, z: HALL.z, b: lift(HALL.x + HALL.w / 2, HALL.z) })
  return out
}
const cases: HallSpots[] = [
  { cols: colsAt(() => 0), roofY: 4.2, daisY: 0.45, ty: 0 },
  { cols: colsAt((x, z) => Math.sin(x * 0.3) * 0.4 + z * 0.02), roofY: 4.71, daisY: 0.9, ty: -0.35 },
  { cols: colsAt((x, z) => (x + z) * 0.05), roofY: 5.3, daisY: 1.2, ty: 0.8 },
]
for (const [i, c] of cases.entries()) {
  const m = mergeStatic(hallParts(c)), a = oldTris(oldHall(c)), b = m.flatMap(x => trisOf(x.geo, x.key, null, null)).sort()
  ok(a.length > 0 && a.length === b.length, `case ${i}: triangle count ${a.length} old vs ${b.length} merged`)
  const d = a.findIndex((t, k) => t !== b[k])
  ok(d < 0, `case ${i}: every triangle identical (first diff ${d}: ${a[d]?.slice(0, 120)} vs ${b[d]?.slice(0, 120)})`)
  ok(m.length === 2, `case ${i}: 2 draws (lambert, basic hands) not ${m.length}: ${m.map(x => x.key)}`)
  let meshes = 0; oldHall(c).traverse(o => { if ((o as THREE.Mesh).isMesh) meshes++ })
  ok(meshes === 25, `case ${i}: the old hall drew 25 meshes (${meshes})`)
}
console.log(`lingston-parts: ${n} checks${process.exitCode ? ' — FAILED' : ' — all pass'}`)
