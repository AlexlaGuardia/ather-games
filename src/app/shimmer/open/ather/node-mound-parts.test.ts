// BETA M293 s5: npx tsx src/app/shimmer/open/ather/node-mound-parts.test.ts — the merged drips = the old five cone meshes, exactly.
import * as THREE from 'three'
import { DRIPS, dripsGeometry } from './node-mound-parts'
let n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { console.error('✗ ' + m); process.exitCode = 1 } }
const q = (v: number) => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(4)
const tris = (g: THREE.BufferGeometry) => {
  const P = g.attributes.position, N = g.attributes.normal, idx = g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, i) => i), out: string[] = []
  for (let t = 0; t + 2 < idx.length; t += 3) out.push([idx[t], idx[t + 1], idx[t + 2]].map(i => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)].map(q).join(',')).join('|'))
  return out.sort()
}
// the OLD JSX, verbatim: [[2.6, 0.4], [-2.2, 1.9], [0.6, -2.9], [-3.4, -1.2], [3.6, -2.4]].map(([x, z], k) => <mesh position={[x, 0.5 + (k % 3) * 0.2, z]}><coneGeometry args={[0.32, 1.4 + (k % 2) * 0.8, 5]} /></mesh>)
const old: string[] = []
;[[2.6, 0.4], [-2.2, 1.9], [0.6, -2.9], [-3.4, -1.2], [3.6, -2.4]].forEach(([x, z], k) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.4 + (k % 2) * 0.8, 5)); m.position.set(x, 0.5 + (k % 3) * 0.2, z); m.updateMatrixWorld(true)
  old.push(...tris(m.geometry.clone().applyMatrix4(m.matrixWorld)))
})
old.sort()
const now = tris(dripsGeometry())
ok(DRIPS.length === 5, 'five drips')
ok(old.length > 0 && old.length === now.length, `triangle count ${old.length} old vs ${now.length} merged`)
ok(old.every((t, i) => t === now[i]), 'every triangle identical (position + normal)')
ok(dripsGeometry() === dripsGeometry(), 'one shared geometry')
console.log(`node-mound-parts: ${n} checks${process.exitCode ? ' — FAILED' : ' — all pass'}`)
