// shared/lens-warm.ts (BETA M509 s2): the lens pre-warm queue dedupes by PIPELINE, so objects that share a program, a vertex layout
// and blend/depth state collapse to one warm draw, and anything that differs in one of those stays its own.
//   npx tsx src/app/shimmer/open/shared/lens-warm.test.ts
import * as THREE from 'three'
import { lensWarmKey, layoutKey, newVeil, veilUp, veilDown, veilMayLift, LENS_VEIL_HOLD_MS } from './lens-warm'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// a fake renderer.properties: each material -> the program it last drew with
const prog = new Map<object, string>()
const props = { get: (m: object) => (prog.has(m) ? { currentProgram: { cacheKey: prog.get(m)! } } : {}) }

const box = new THREE.BoxGeometry(), box2 = new THREE.BoxGeometry(2, 2, 2), plane = new THREE.PlaneGeometry()
const noUv = new THREE.BoxGeometry(); noUv.deleteAttribute('uv')
const colored = new THREE.BoxGeometry(); colored.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colored.attributes.position.count * 3), 3))
const a = new THREE.MeshStandardMaterial({ color: 'red' }), b = new THREE.MeshStandardMaterial({ color: 'blue' })
const glass = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false }), twoSide = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })
const fresh = new THREE.MeshStandardMaterial(), fresh2 = new THREE.MeshStandardMaterial()
for (const m of [a, b, glass, twoSide]) prog.set(m, 'std-prog')

const K = (o: THREE.Object3D) => lensWarmKey(o, props)
// same program + same layout + same state: ONE key (two materials, two geometries of one shape)
ok(K(new THREE.Mesh(box, a)) === K(new THREE.Mesh(box2, b)), 'two colours of one program on boxes share a key')
ok(K(new THREE.Mesh(box, a)) === K(new THREE.Mesh(plane, a)), 'box and plane (same attributes) share a key')
// any pipeline difference keeps them apart
ok(K(new THREE.Mesh(box, a)) !== K(new THREE.Mesh(noUv, a)), 'a different vertex layout (no uv) is its own key')
ok(K(new THREE.Mesh(box, a)) !== K(new THREE.Mesh(colored, a)), 'an extra vertex attribute is its own key')
ok(K(new THREE.Mesh(box, a)) !== K(new THREE.Mesh(box, glass)), 'blend/depth-write state is its own key')
ok(K(new THREE.Mesh(box, a)) !== K(new THREE.Mesh(box, twoSide)), 'cull side is its own key')
prog.set(b, 'other-prog'); ok(K(new THREE.Mesh(box, a)) !== K(new THREE.Mesh(box, b)), 'another program is its own key'); prog.set(b, 'std-prog')
ok(K(new THREE.Mesh(box, a)) !== K(new THREE.InstancedMesh(box, a, 4)), 'instanced is its own key')
ok(K(new THREE.Mesh(box, a)) !== K(new THREE.Points(box, a)), 'points are their own key')
// a material that never drew has no program: never merged on a guess
ok(K(new THREE.Mesh(box, fresh)) !== K(new THREE.Mesh(box, fresh2)), 'two undrawn materials stay apart')
ok(K(new THREE.Mesh(box, fresh)) === K(new THREE.Mesh(box2, fresh)), 'one undrawn material on two boxes shares a key')
ok(lensWarmKey(new THREE.Mesh(box, a), null) !== lensWarmKey(new THREE.Mesh(box, b), null), 'no renderer properties: per material')
// multi-material
ok(K(new THREE.Mesh(box, [a, glass])) !== K(new THREE.Mesh(box, a)), 'a material array keys every slot')
ok(layoutKey(undefined) === '-', 'no geometry')

// the dedupe ratio on a scene shaped like the Wilds: 400 props over 8 programs x 3 layouts -> 24 keys (not 400)
const geos = [box, noUv, colored], keys = new Set<string>()
for (let i = 0; i < 400; i++) { const m = new THREE.MeshStandardMaterial(); prog.set(m, `p${i % 8}`); keys.add(K(new THREE.Mesh(geos[i % 3], m))) }
ok(keys.size === 24, `400 objects -> ${keys.size} keys (want 24)`)

// s3: the veil gate (fp-gun.tsx LENS_VEIL): the arrival veil waits for the lens warm, never long
{
  const v = newVeil()
  ok(veilMayLift(v, true, false, 0), 'no veil up: nothing to hold')
  veilUp(v, 100)
  ok(!veilMayLift(v, true, false, 100), 'veil up, lens gun not yet known: hold (the first veiled frame decides)')
  ok(veilMayLift(v, false, false, 100), 'the warm is off (?lenswarm=0): never holds the veil')
  v.owns = false
  ok(veilMayLift(v, true, false, 100), 'no lens gun carried: never holds the veil')
  v.owns = true
  ok(!veilMayLift(v, true, false, 200), 'lens gun, queue still draining: hold')
  v.idle = 2; ok(!veilMayLift(v, true, true, 300), 'drained 2 frames ago: still hold (the driver lands its build a frame or two late)')
  v.idle = 0
  ok(!veilMayLift(v, true, true, 300 + LENS_VEIL_HOLD_MS), `settled at 300: hold up to ${LENS_VEIL_HOLD_MS} ms more`)
  ok(veilMayLift(v, true, true, 301 + LENS_VEIL_HOLD_MS), 'past the hold: lift, drained or not')
  v.idle = 3; ok(veilMayLift(v, true, false, 400), 'drained 3 frames ago: lift')
  v.warmed = 40; veilDown(v, 300 + 600)
  ok(!v.on && v.last?.ms === 800 && v.last.holdMs === 600 && v.last.warmed === 40 && v.last.owns, `veil down records ms/hold/warmed (${JSON.stringify(v.last)})`)
  veilDown(v, 5000); ok(v.last?.ms === 800, 'a second veilDown changes nothing')
  veilUp(v, 9000); ok(v.on && v.owns === null && v.settledAt === 0 && v.idle === 0 && v.warmed === 0, 'a new veil starts clean')
}

console.log(`lens-warm: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
