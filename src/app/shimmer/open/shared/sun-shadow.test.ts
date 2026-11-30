// BETA M286 s4: the sun shadow's rules (sun-shadow.ts). npx tsx src/app/shimmer/open/shared/sun-shadow.test.ts
import * as THREE from 'three'
import { CORE_POSITION } from './core-sky'
import { SUN_SHADOW, snapFocus, lightXY, texelOf, shouldRender, blobKeep } from './sun-shadow'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const dir = CORE_POSITION.clone().normalize(), T = texelOf()
const near = (a: number, b: number, e = 1e-4) => Math.abs(a - b) < e

ok(near(T, 32 / 1024), `texel = 2 * half / map (${T})`)
// 1. the snapped centre sits on the light-space texel grid
for (const f of [{ x: 0.013, y: 2, z: -7.31 }, { x: -146.27, y: 4.4, z: 91.9 }, { x: 812.5, y: -1.2, z: -2203.77 }]) {
  const s = snapFocus(new THREE.Vector3(), f, dir), l = lightXY(s, dir)
  ok(near(l.x / T, Math.round(l.x / T), 1e-3) && near(l.y / T, Math.round(l.y / T), 1e-3), `on the grid (${l.x}, ${l.y})`)
  const lf = lightXY(new THREE.Vector3(f.x, f.y, f.z), dir)
  ok(Math.abs(l.x - lf.x) <= T / 2 + 1e-6 && Math.abs(l.y - lf.y) <= T / 2 + 1e-6, 'never more than half a texel across the light')
}
// 2. a small step keeps the same centre (no crawl); a texel-sized step moves it by exactly one texel
const a = snapFocus(new THREE.Vector3(), { x: 10, y: 1, z: 10 }, dir)
const b = snapFocus(new THREE.Vector3(), { x: 10 + T * 0.1, y: 1, z: 10 }, dir)
ok(a.distanceTo(b) < 1e-6 || near(a.distanceTo(b), T, 1e-4), 'a tenth-texel step: the same centre or one texel')
let changes = 0, prev = a.clone()
for (let k = 1; k <= 100; k++) { const c = snapFocus(new THREE.Vector3(), { x: 10 + k * T * 0.05, y: 1, z: 10 }, dir); if (c.distanceTo(prev) > 1e-6) { changes++; ok(near(c.distanceTo(prev), T, 1e-3), 'each change is one texel'); prev = c } }
ok(changes >= 3 && changes <= 6, `walking 5 texels along x moves the centre a handful of whole texels (${changes})`)
// 3. the light direction is kept: the snapped centre differs from focus only across the light (depth along it unchanged)
const f3 = new THREE.Vector3(3.3, 2.2, -1.1), s3 = snapFocus(new THREE.Vector3(), f3, dir)
ok(near(s3.clone().sub(f3).dot(dir), 0, 1e-4), 'snap moves across the light, never along it')
// 4. render cadence: on move every frame, standing every Nth, never at night
ok(shouldRender({ moved: 0.5, frame: 1, sun: 1 }), 'moving: renders')
ok(!shouldRender({ moved: 0, frame: 1, sun: 1 }) && shouldRender({ moved: 0, frame: SUN_SHADOW.idleEvery, sun: 1 }), 'standing: every Nth frame')
ok(!shouldRender({ moved: 5, frame: 0, sun: 0.01, forced: true }), 'night: never')
ok(shouldRender({ moved: 0, frame: 1, sun: 1, forced: true }), 'forced (first frame / a teleport): renders')
// 5. the blob under the shadow box: full outside / off, a contact shade inside, monotonic ramp between
const live = { on: true, cx: 0, cz: 0, half: 16 }
ok(blobKeep(0, 0, { ...live, on: false }) === 1, 'box off: full blob')
ok(near(blobKeep(0, 0, live), SUN_SHADOW.blobInside), 'centre: contact shade')
ok(blobKeep(16, 0, live) === 1 && blobKeep(40, -30, live) === 1, 'outside: full blob')
let last = 0, mono = true; for (let x = 0; x <= 16; x += 0.5) { const v = blobKeep(x, 0, live); if (v < last - 1e-9) mono = false; last = v }
ok(mono, 'ramps up toward the edge, never down')
console.log(`sun-shadow.test: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
