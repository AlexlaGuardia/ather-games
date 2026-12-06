// Run: npx tsx src/app/shimmer/open/ather/ground-underlay.test.ts
// BETA M193 backstop (ground-underlay.tsx): the underlay is every walkable top triangle of the ground, dropped UNDERLAY_DROP,
// skirts left out; and seam-debug reads only ?seamdebug=1.
import * as THREE from 'three'
import { underlayGeometry, underlayOn, UNDERLAY_DROP, TOP_MIN_NY } from './ground-underlay'
import { seamDebugOn } from '../shared/seam-debug'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// a 3x3 grid of 1 m cells on a slope, two triangles a cell, plus a skirt quad hanging off the east edge (vertical)
const pos: number[] = [], h = (x: number, z: number) => 0.3 * x + 0.1 * z * z
for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
  const v = (a: number, b: number) => [a, h(a, b), b]
  const p00 = v(i, j), p10 = v(i + 1, j), p01 = v(i, j + 1), p11 = v(i + 1, j + 1)
  for (const t of [[p00, p11, p10], [p00, p01, p11]]) for (const p of t) pos.push(...p)
}
const top = pos.length / 9
const e0 = [3, h(3, 0), 0], e1 = [3, h(3, 1), 1]
for (const p of [e0, e1, [3, e1[1] - 3, 1], e0, [3, e1[1] - 3, 1], [3, e0[1] - 3, 0]]) pos.push(...p)
const src = new THREE.BufferGeometry(); src.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
const u = underlayGeometry(src), up = u.getAttribute('position')
ok(up.count === top * 3, `underlay keeps the ${top} top triangles, drops the 2 skirt ones (got ${up.count / 3})`)
let worst = 0
for (let k = 0; k < up.count; k++) worst = Math.max(worst, Math.abs(up.getY(k) - (pos[k * 3 + 1] - UNDERLAY_DROP)), Math.abs(up.getX(k) - pos[k * 3]), Math.abs(up.getZ(k) - pos[k * 3 + 2]))
ok(worst < 1e-6, `every underlay vertex = its top vertex lowered ${UNDERLAY_DROP} m, x/z unchanged (worst ${worst})`)
// covers: every top triangle's centroid has an underlay triangle straight below it
for (let t = 0; t < top; t++) {
  const cx = (pos[t * 9] + pos[t * 9 + 3] + pos[t * 9 + 6]) / 3, cz = (pos[t * 9 + 2] + pos[t * 9 + 5] + pos[t * 9 + 8]) / 3
  const ux = (up.getX(t * 3) + up.getX(t * 3 + 1) + up.getX(t * 3 + 2)) / 3, uz = (up.getZ(t * 3) + up.getZ(t * 3 + 1) + up.getZ(t * 3 + 2)) / 3
  ok(Math.abs(cx - ux) < 1e-6 && Math.abs(cz - uz) < 1e-6, `top tri ${t} has its underlay under it`)
}
ok(UNDERLAY_DROP >= 0.05 && UNDERLAY_DROP <= 0.3, `drop ${UNDERLAY_DROP} m: deep enough not to z-fight at 100 m, shallow enough to catch a grazing ray nearby`)
ok(TOP_MIN_NY > 0 && TOP_MIN_NY < 0.7, 'a 45-degree hillside still counts as top; a vertical skirt never does')
// indexed geometry reads the same
const idx = src.clone(); idx.setIndex([...Array(pos.length / 3).keys()])
ok(underlayGeometry(idx).getAttribute('position').count === up.count, 'indexed source gives the same underlay')
ok(underlayOn('') && underlayOn('?underlay=1') && underlayOn('?seamdebug=1') && !underlayOn('?underlay=0') && !underlayOn('?seamdebug=1&underlay=0'), 'M492: underlay on by default, off only with ?underlay=0')
ok(seamDebugOn('?seamdebug=1') && !seamDebugOn('') && !seamDebugOn('?seamdebug=0') && !seamDebugOn('?ground=layers'), 'seamdebug only with ?seamdebug=1')

console.log(`ground-underlay: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
