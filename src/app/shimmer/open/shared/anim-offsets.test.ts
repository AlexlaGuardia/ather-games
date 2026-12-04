// BETA M296 s2: saved spirit / Mana'mal offset clips layer on the glb mixer. Run: npx tsx src/app/shimmer/open/shared/anim-offsets.test.ts
import * as THREE from 'three'
import { readFileSync } from 'fs'
import { join } from 'path'
import { cleanClips, glbRig, savedOffsets } from './anim-clips'
import { makeClipOffsets } from './anim-offsets'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const near = (a: number, b: number, e = 1e-4) => Math.abs(a - b) <= e

ok(glbRig('spirit', '/open/spirits/vulnyx-rigged.glb') === 'spirit:vulnyx-rigged', 'glbRig spirit')
ok(glbRig('manamal', '/open/manamals/drifthorn-rigged.glb') === 'manamal:drifthorn-rigged', 'glbRig manamal')

const CL = cleanClips({
  'spirit:fox/idle': { dur: 2, loop: true, base: 'idle', tracks: { b_tail: [{ t: 0, r: [0.4, 0, 0] }, { t: 1, r: [0.4, 0, 0] }], nope: [{ t: 0, r: [1, 0, 0] }] } },
  'spirit:fox/walk': { dur: 1, loop: true, base: 'run', tracks: { b_tail: [{ t: 0, r: [1, 0, 0] }] } },   // base is another clip: not walk's
  'spirit:fox/happy': { dur: 1, loop: true, base: 'idle', tracks: { b_tail: [{ t: 0, r: [1, 0, 0] }] } },  // a NEW name: plays nowhere
  'spirit:fox/sit': { dur: 1, loop: true, base: 'sit', tracks: {} },
  'spirit:fox/lie': { dur: 1, loop: false, base: 'lie', tracks: { b_tail: [{ t: 0, p: [0, 0.1, 0] }, { t: 1, p: [0, 0.3, 0] }] } },
})
const so = savedOffsets('spirit:fox', ['idle', 'walk', 'sit', 'lie', 'run'], CL)!
ok(!!so && Object.keys(so).sort().join() === 'idle,lie', `savedOffsets keeps only same-name, same-base clips with tracks (${Object.keys(so ?? {})})`)
ok(savedOffsets('spirit:cat', ['idle'], CL) === null, 'no clip for the rig -> null')
ok(savedOffsets('spirit:fox', ['run'], CL) === null, 'no saved clip for these glb clips -> null')

// a tiny rig: one tail bone whose idle track is STILL (two equal keys: the PropertyMixer writes it once, then never again)
function rig() {
  const root = new THREE.Group(), tail = new THREE.Bone(); tail.name = 'b_tail'; root.add(tail)
  const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.2, 0))
  const still = new THREE.QuaternionKeyframeTrack('b_tail.quaternion', [0, 2], [...q0.toArray(), ...q0.toArray()])
  const lieP = new THREE.VectorKeyframeTrack('b_tail.position', [0, 1], [0, 0, 0, 0, 0, 0])
  const mixer = new THREE.AnimationMixer(root), acts: Record<string, THREE.AnimationAction> = {
    idle: mixer.clipAction(new THREE.AnimationClip('idle', 2, [still])),
    lie: mixer.clipAction(new THREE.AnimationClip('lie', 1, [lieP])),
  }
  return { root, tail, q0, mixer, acts }
}
{
  const { root, tail, q0, mixer, acts } = rig()
  acts.idle.play(); acts.lie.play(); acts.lie.setEffectiveWeight(0)
  const off = makeClipOffsets('spirit:fox', Object.keys(acts), n => root.getObjectByName(n), CL)!
  ok(!!off && off.clips.join() === 'idle,lie', 'layer binds idle + lie')
  const list = Object.entries(acts); let worst = 0
  for (let f = 0; f < 30; f++) { off.before(); mixer.update(1 / 30); off.after(list); worst = Math.max(worst, Math.abs(tail.quaternion.angleTo(q0) - 0.4)) }
  ok(worst < 1e-3, `idle: the bone sits 0.4 rad off the mixer's pose every frame, no pile-up on a still track (worst ${worst.toFixed(4)})`)
  const want = new THREE.Euler().setFromQuaternion(q0); want.x += 0.4
  ok(tail.quaternion.angleTo(new THREE.Quaternion().setFromEuler(want)) < 1e-4, 'the offset is ADDED to the bone\'s euler (as the editor shows it)')
  acts.idle.setEffectiveWeight(0.5)
  off.before(); mixer.update(1 / 30); off.after(list)
  const fin = tail.quaternion.clone(); off.before()   // before() = back to the mixer's own (half-blended) pose
  ok(near(fin.angleTo(tail.quaternion), 0.2, 2e-3), `weight 0.5 -> half the offset off the mixer's pose (${fin.angleTo(tail.quaternion).toFixed(4)})`)
  // lie at u 0.5: p offset eased half way 0.1 -> 0.3 = 0.2, at weight 1 alone
  acts.idle.setEffectiveWeight(0); acts.lie.setEffectiveWeight(1); acts.lie.time = 0.5
  off.before(); mixer.update(0.0001); off.after(list)
  ok(near(tail.position.y, 0.2, 2e-3), `lie: position offset sampled at the action's own time (${tail.position.y.toFixed(4)})`)
  acts.lie.enabled = false
  off.before(); mixer.update(1 / 30); off.after(list)
  ok(near(tail.position.y, 0, 1e-4), 'nothing playing with offsets -> the bone is the mixer\'s own pose')
  const W = (globalThis as unknown as { window?: unknown }); ok(W.window === undefined, 'node: no probe (window absent) and no throw')
  off.dispose()
}
ok(makeClipOffsets('spirit:fox', ['idle'], () => undefined, CL) === null, 'no bone found -> null (nothing per frame)')
ok(makeClipOffsets('spirit:none', ['idle'], () => undefined, CL) === null, 'nothing saved -> null')

// wiring: both glb model paths call the layer round their mixer
const here = (f: string) => readFileSync(join(__dirname, f), 'utf-8')
const body = here('../ather/spirit-rig-body.ts'), mm = here('manamal-model.tsx'), sm = here('../ather/spirit-model.tsx')
// M314 s2 (035b61a3, 11-30): the idle-variant pick (a wrap = next idle loop) now sits between the neck copy and after(), and after() gets the action list
// with the playing variant standing in for idle: allow up to 4 lines there, the order and the actList hand-off still pinned
ok(/off\?\.before\(\)\n\s*mixer\.update\(dt\)\n\s*nq\.copy[^\n]*\n(?:[^\n]*\n){0,4}\s*off\?\.after\((?:iv < 0 \? )?actList/.test(body), 'spirit-rig-body: before -> mixer.update -> (neck kept) -> after')
ok(/off\?\.before\(\); mixer\.update\([^)]*\)\); off\?\.after\(actList\)/.test(mm), 'manamal-model: before -> mixer.update -> after')
ok(/makeClipOffsets\(glbRig\('manamal', spec\.url\)/.test(mm), 'manamal-model: offsets resolved once in its useMemo by its glb rig name')
ok(/look\.glow\?\.part, glbRig\('spirit', look\.url\)\)/.test(sm), 'spirit-model: passes her glb rig name to the body')
console.log(`anim-offsets: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
