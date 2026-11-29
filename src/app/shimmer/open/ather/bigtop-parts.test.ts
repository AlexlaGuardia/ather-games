// BETA M293 s4: npx tsx src/app/shimmer/open/ather/bigtop-parts.test.ts
// The merged big top must draw EXACTLY what the old one-mesh-per-primitive BigTop JSX drew. OLD below is that JSX rebuilt as plain
// THREE objects (copied from network-scene.tsx before 2026-11-29 s4, the striped() helper copied too); every triangle of both is
// compared in the BigTop's root frame: corner positions, normals, colour (linear) and material setup. Plus the draw count bought.
import * as THREE from 'three'
import { mergeStatic, kindKey, type StaticKind } from '../shared/static-merge'
import { bigTopParts, BUNTING } from './bigtop-parts'
import { fairDoor, type Fair } from './network'
let n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { console.error('✗ ' + m); process.exitCode = 1 } }

type V3 = [number, number, number]
const G = (p?: V3, ry = 0) => { const g = new THREE.Group(); if (p) g.position.set(...p); g.rotation.y = ry; return g }
const M = (geo: THREE.BufferGeometry, col: string | null, k: StaticKind = {}, p: V3 = [0, 0, 0], r?: V3) => {
  const m = new THREE.Mesh(geo); m.position.set(...p); if (r) m.rotation.set(...r)
  m.userData = { col, k }; return m
}
// the OLD striped(), verbatim
const THISTLE = new THREE.Color('#8a5aa8'), DOWN = new THREE.Color('#f3ecdf')
function oldStriped(geo: THREE.BufferGeometry, panels: number): THREE.BufferGeometry {
  const g = geo.toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3
    const k = Math.floor(((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2)) * panels) % 2, c = k ? THISTLE : DOWN
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (i + v) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals()
  return g
}
function oldTent(r: number, wall: number, peak: number, panels = 24): THREE.Group {
  const g = G()
  g.add(M(oldStriped(new THREE.CylinderGeometry(r, r, wall, panels * 2, 1, true), panels), null, { double: true }, [0, wall / 2, 0]))
  g.add(M(oldStriped(new THREE.ConeGeometry(r * 1.08, peak - wall, panels * 2, 1, true), panels), null, { double: true }, [0, wall + (peak - wall) / 2, 0]))
  g.add(M(new THREE.CylinderGeometry(0.12, 0.12, 2.8, 6), '#6b4a30', {}, [0, peak + 1.4, 0]))
  g.add(M(new THREE.PlaneGeometry(1.6, 0.8), '#c9a2e0', { double: true }, [0.8, peak + 2.3, 0]))
  return g
}
/** the old BigTop in the frame of its inner [fair.x, y, fair.z] group; TentSign's posts only (the board stays its own mesh) */
function oldBigTop(fair: Fair, sign: boolean): THREE.Group {
  const root = G(), t = G(undefined, fair.yaw); root.add(t)
  t.add(oldTent(13, 5.5, 15))
  t.add(M(new THREE.PlaneGeometry(4.2, 4.4), '#2a1f2e', { basic: true }, [0, 2.2, 13.05]))
  t.add(M(new THREE.PlaneGeometry(5.4, 2.6), '#8a5aa8', { double: true }, [0, 4.7, 14.2], [-0.5, 0, 0]))
  const a1 = G([-19, 0, 4]); a1.add(oldTent(4, 2.4, 6.5, 10)); t.add(a1)
  const a2 = G([18, 0, -3]); a2.add(oldTent(4.5, 2.6, 7, 10)); t.add(a2)
  if (sign) { const s = G([6.2, 0, 16.5]); const ts = G(); s.add(ts); t.add(s); for (const x of [-1.5, 1.5]) ts.add(M(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 5), '#6b4a30', {}, [x, 1.4, 0])) }
  const bunting = Array.from({ length: 16 }, (_, k) => k)
  for (const i of [0, 1, 2, 3, 4, 5]) {
    const a = (i / 6) * Math.PI * 2 + 0.3, sx = Math.sin(a) * 24, sz = Math.cos(a) * 24, gi = G(); t.add(gi)
    gi.add(M(new THREE.CylinderGeometry(0.08, 0.1, 3, 5), '#6b4a30', {}, [sx, 1.5, sz]))
    for (const k of bunting) {
      const tt = (k + 0.5) / bunting.length, px = sx * tt, pz = sz * tt, py = 15 + (3 - 15) * tt - Math.sin(tt * Math.PI) * 2.2
      gi.add(M(new THREE.ConeGeometry(0.32, 0.55, 3), k % 3 === 0 ? '#e7c766' : k % 3 === 1 ? '#8a5aa8' : '#f3ecdf', {}, [px, py - 0.25, pz], [0, a, 0]))
    }
  }
  // the lanterns stood OUTSIDE the inner group (absolute world spots under an untransformed root): shift them into its frame
  const d = fairDoor(fair), outer = G([-fair.x, 0, -fair.z]); root.add(outer)
  for (const side of [-1, 1]) {
    const l = G([d.x + Math.cos(fair.yaw) * 3.2 * side, 0, d.z - Math.sin(fair.yaw) * 3.2 * side]); outer.add(l)
    l.add(M(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), '#6b4a30', {}, [0, 1.2, 0]))
    l.add(M(new THREE.SphereGeometry(0.24, 8, 6), '#ffe6a6', { emissive: '#ffcf6a', ei: 1 }, [0, 2.5, 0]))
  }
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
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) out.push(...trisOf(m.geometry, kindKey(m.userData.k), m.matrixWorld, m.userData.col ? new THREE.Color(m.userData.col) : null)) })
  return out.sort()
}
const newTris = (ms: ReturnType<typeof mergeStatic>) => ms.flatMap(x => trisOf(x.geo, x.key, null, null)).sort()
function same(name: string, a: string[], b: string[]) {
  ok(a.length > 0 && a.length === b.length, `${name}: triangle count ${a.length} old vs ${b.length} merged`)
  const diff = a.findIndex((t, i) => t !== b[i])
  ok(diff < 0, `${name}: every triangle identical (first diff at ${diff}: ${a[diff]?.slice(0, 140)} vs ${b[diff]?.slice(0, 140)})`)
}
let oldMeshes = 0
const fairs: Fair[] = [{ x: 0, z: 0, yaw: 0, path: 'a' }, { x: -812.5, z: 1340, yaw: 2.2, path: 'b' }, { x: 2310, z: -455, yaw: -1.1, path: 'c' }, { x: 40, z: 77, yaw: Math.PI, path: 'd' }]
for (const f of fairs) for (const sign of [true, false]) {
  const m = mergeStatic(bigTopParts(f, sign)), old = oldBigTop(f, sign)
  same(`big top yaw ${f.yaw} sign ${sign}`, oldTris(old), newTris(m))
  ok(m.length === 4, `big top: 4 draws (lambert, lambert double, basic door, lantern glow) not ${m.length}: ${m.map(x => x.key)}`)
  oldMeshes = 0; old.traverse(o => { if ((o as THREE.Mesh).isMesh) oldMeshes++ })
}
ok(oldMeshes >= 6 * BUNTING + 20, `the old big top really was ~125 draws (${oldMeshes} meshes)`)
// the striped panels really alternate (a vc part whose colour got overwritten would come out one colour)
const tentWall = mergeStatic(bigTopParts(fairs[0], false)).find(x => x.key === 'lambert:double')!, C = tentWall.geo.attributes.color
const cols = new Set<string>(); for (let i = 0; i < C.count; i++) cols.add(`${C.getX(i).toFixed(3)},${C.getY(i).toFixed(3)}`)
ok(cols.size >= 3, `the tents keep their thistle/down stripes + the flag colour (${cols.size} colours)`)
console.log(`bigtop-parts: ${n} checks${process.exitCode ? ' — FAILED' : ' — all pass'}`)
