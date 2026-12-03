// BETA M131 s2: the Rootwalker's model (body C). Run: npx tsx src/app/shimmer/open/ather/rootwalker-model.test.ts
// Reads the SHIPPED glb with three's own loader, skins it with the real rig and measures the real skinned vertices in each act.
import * as fs from 'fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ROOT_RIG } from './rootwalker-rig'
import { BONE, STRIKE_SNAP, makeRootRig, poseRoot, prepareRootGeo, type RootPoseIn, type RootRig } from './rootwalker-model'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
;(globalThis as unknown as { self: unknown }).self = globalThis

const buf = fs.readFileSync(`${__dirname}/../../../../../public${ROOT_RIG.glb}`)
new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '', gl => {
  const geo = prepareRootGeo(gl.scene), n = geo.getAttribute('position').count
  const tris = (geo.index ? geo.index.count : n) / 3
  // 1 the budget and the size: a horde body (<= 5k tris, the Hollow walker class), about 2.5 m, feet on the ground
  ok(tris <= 5000 && tris >= 4000, `tris ${tris} (<= 5000)`)
  geo.computeBoundingBox(); const bb = geo.boundingBox!
  ok(bb.max.y > 2.3 && bb.max.y < 2.7 && Math.abs(bb.min.y) < 0.08, `height ${bb.max.y.toFixed(2)} (~2.5), feet ${bb.min.y.toFixed(3)}`)
  ok(ROOT_RIG.bones.length === 13 && BONE.legs.length === 9 && BONE.armL > 0 && BONE.armR > 0 && BONE.crown > 0, 'bones: core, 9 legs, crown, two arms')
  // 2 the skin: every vertex on a real bone, weights sum to 1, every bone carries some of the body
  const si = geo.getAttribute('skinIndex'), sw = geo.getAttribute('skinWeight'), per = new Array(13).fill(0); let bad = 0
  for (let i = 0; i < n; i++) { const b = si.getX(i); per[b]++; if (b >= 13 || Math.abs(sw.getX(i) + sw.getY(i) - 1) > 1e-5 || si.getY(i) !== 0) bad++ }
  ok(bad === 0, `skin: ${bad} bad vertices`)
  ok(per.every(k => k > 30), `every bone carries the body: ${per.join(',')}`)
  ok(!!geo.getAttribute('color') && !!geo.getAttribute('normal'), 'colours + normals')

  const rig = makeRootRig(geo, new THREE.MeshBasicMaterial()), v = new THREE.Vector3()
  /** the skinned body in a pose: per bone, its vertices' top y / max z, and the whole body's top */
  const measure = (r: RootRig, P: RootPoseIn) => {
    poseRoot(r, P); r.mesh.updateMatrixWorld(true); r.mesh.skeleton.update()
    const top = new Array(13).fill(-9), front = new Array(13).fill(-9), low = new Array(13).fill(9); let all = -9
    for (let i = 0; i < n; i++) { r.mesh.getVertexPosition(i, v); const b = si.getX(i); top[b] = Math.max(top[b], v.y); front[b] = Math.max(front[b], v.z); low[b] = Math.min(low[b], v.y); all = Math.max(all, v.y) }
    return { top, front, low, all }
  }
  const rest = measure(rig, { t: 0, speed: 0 })
  ok(Math.abs(rest.all - bb.max.y) < 0.02, `the rest pose is the sculpt (${rest.all.toFixed(3)} vs ${bb.max.y.toFixed(3)})`)
  // 3 the shamble: walking, its roots lift and set down in turn; standing, none lifts
  let lifted = 0, maxLift = 0
  for (let t = 0; t < 2; t += 0.1) { const w = measure(rig, { t, speed: 0.9 }); const up = BONE.legs.map(i => w.low[i] - rest.low[i]); maxLift = Math.max(maxLift, ...up); lifted += up.filter(u => u > 0.08).length }
  ok(maxLift > 0.15 && lifted > 10, `walking lifts its roots (max ${maxLift.toFixed(2)} m, ${lifted} lifts)`)
  const still = measure(rig, { t: 1.3, speed: 0 })
  ok(BONE.legs.every(i => Math.abs(still.low[i] - rest.low[i]) < 0.03), 'standing: no root lifts')
  // 4 the SLAM: both heavy roots up over it by the tell, then down into the ground at the strike
  const up = measure(rig, { t: 0, speed: 0, act: 'slam', windup: 0.85 })
  ok(up.top[BONE.armL] > 2.2 && up.top[BONE.armR] > 2.2, `slam wind-up: both arms over it (${up.top[BONE.armL].toFixed(2)}, ${up.top[BONE.armR].toFixed(2)} m)`)
  const half = measure(rig, { t: 0, speed: 0, act: 'slam', windup: 0.3 })
  ok(half.top[BONE.armL] > rest.top[BONE.armL] + 0.1 && half.top[BONE.armL] < up.top[BONE.armL] - 0.3, `slam wind-up rises over time (${rest.top[BONE.armL].toFixed(2)} ${half.top[BONE.armL].toFixed(2)} ${up.top[BONE.armL].toFixed(2)})`)
  const down = measure(rig, { t: 0, speed: 0, act: 'slam', strike: STRIKE_SNAP + 0.1 })
  ok(down.low[BONE.armL] < 0.05 && down.low[BONE.armR] < 0.05 && down.top[BONE.armL] < 1.6, `slam strike: the arms in the ground (${down.low[BONE.armL].toFixed(2)} m)`)
  const out = measure(rig, { t: 0, speed: 0, act: 'slam', strike: 1.6 })
  ok(Math.abs(out.top[BONE.armL] - rest.top[BONE.armL]) < 0.1, 'slam recover: back to rest')
  // 5 the SNATCH: one arm (armR) reaches out far in front, the other stays; then it reels in
  const reach = measure(rig, { t: 0, speed: 0, act: 'snatch', windup: 1 })
  ok(reach.front[BONE.armR] > rest.front[BONE.armR] + 1.5, `snatch: armR reaches ${(reach.front[BONE.armR] - rest.front[BONE.armR]).toFixed(2)} m further`)
  ok(Math.abs(reach.front[BONE.armL] - rest.front[BONE.armL]) < 0.35, 'snatch: armL stays')
  const reeled = measure(rig, { t: 0, speed: 0, act: 'snatch', strike: 0.6 })
  ok(Math.abs(reeled.front[BONE.armR] - rest.front[BONE.armR]) < 0.1, 'snatch: reeled back in')
  // 6 it SETTLES: beaten, it sinks into the ground and is flat plain ground
  const s1 = measure(rig, { t: 0, speed: 0, settle: 1 }), s5 = measure(rig, { t: 0, speed: 0, settle: 0.5 })
  ok(s1.all < 0.6, `settled: its top ${s1.all.toFixed(2)} m (< 0.6)`)
  ok(s5.all < rest.all - 0.3 && s5.all > s1.all, 'settling goes down over time')

  console.log(`rootwalker-model: ${pass} passed, ${fails.length} failed`)
  if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
}, e => { console.log('glb load failed', e); process.exit(1) })
