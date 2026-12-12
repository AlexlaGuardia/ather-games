// BETA M565 s1: ANIM EDITOR HAND KEYS. A keeper clip's hand key turns the mitt (r) and curls its fingers (c); the game skins the
// mitt (hand-model skinHandMesh via keeper-merge) and re-seats 9 bones per frame instead of re-baking. Old clips play as before.
// npx tsx src/app/shimmer/open/shared/keeper-hand-keys.test.ts
import * as THREE from 'three'
import SAVED from './anim-clips.json'
import { sampleClip, restPose, savedKeeperClips, type KeeperClip } from './keeper-clips'
import { cleanClip } from './anim-clips'
import { buildKeeper } from './keeper-figure'
import { mergeKeeper } from './keeper-merge'
import { applyClipPose, clipCurlFor, gunFollowHand } from './keeper-figure-view'
import { curlBodyHand, handBoneDeg, HAND_SKIN_BONES, bakeHandPose, curledPose, bodyFrame, HAND_POSES, HAND_PARTS, type HandSkin } from './hand-model'
import { rotWord } from './fp-hands-pose'
import { DEFAULT_LOOK } from './keeper-look'
import { proportionsFor } from './keeper-proportions'
let f = 0; const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) f++ }
const near = (a: number, b: number, e = 1e-4) => Math.abs(a - b) <= e

// 1. an OLD saved clip (Alex's keeper/run, no r / c on its hands) samples hands with no turn and no curl
const saved = savedKeeperClips(SAVED as Record<string, unknown>)
const run = saved.run as KeeperClip
// (the editor's Add key wrote r: [0, 0, 0] on limb keys before M565: a zero turn, which plays as none)
const turned = Object.entries(saved).filter(([, c]) => (['hand-l', 'hand-r'] as const).some(h => c!.tracks[h]?.some(k => k.r?.some(x => x) || k.c)))
ok(!!run && !turned.length, `no saved keeper clip turns or curls a hand yet (${turned.map(([id]) => id).join(',') || 'none'}): they all play as before`)
const pose = restPose()
let flat = true
for (const u of [0, 0.13, 0.37, 0.5, 0.81]) { sampleClip(run, u * run.dur, pose); for (const h of ['hand-l', 'hand-r'] as const) if (pose[h].r.some(x => x) || pose[h].c.some(x => x)) flat = false }
ok(flat, 'old clip: every sampled hand turn + curl is 0')

// ... and a figure playing it stands exactly as the un-rigged figure does (same hand positions, no turn, bones at the bake)
const P = proportionsFor(DEFAULT_LOOK)
const rigged = mergeKeeper(buildKeeper(DEFAULT_LOOK, P, { handRig: true })), plain = mergeKeeper(buildKeeper(DEFAULT_LOOK, P))
sampleClip(run, 0.37 * run.dur, pose); applyClipPose(rigged.group, pose); applyClipPose(plain.group, pose)
for (const h of ['hand-l', 'hand-r']) {
  const a = rigged.group.getObjectByName(h)!, b = plain.group.getObjectByName(h)!
  ok(a.position.distanceTo(b.position) < 1e-9 && a.rotation.x === 0 && a.rotation.y === 0 && a.rotation.z === 0, `old clip: ${h} where the un-rigged figure puts it, unturned`)
  const deg = handBoneDeg(a)
  ok(!!deg && Object.values(deg).every(d => d === 0), `old clip: ${h}'s bones sit at the bake's pose (${deg && Object.values(deg).join(',')})`)
  ok(!handBoneDeg(b), `the un-rigged ${h} is the static bake (no bones)`)
}
// the rigged mitt draws as many meshes as the static one (2 per hand: toon + ink)
const meshes = (o: THREE.Object3D) => o.children.filter(c => (c as THREE.Mesh).isMesh).length
ok(meshes(rigged.group.getObjectByName('hand-r')!) === meshes(plain.group.getObjectByName('hand-r')!), `draws per mitt unchanged (${meshes(rigged.group.getObjectByName('hand-r')!)})`)

// 2. curls + turn interpolate between keys (the same smoothstep as p)
const clip: KeeperClip = { dur: 1, loop: false, tracks: { 'hand-r': [{ t: 0, p: [0, 0, 0] }, { t: 1, p: [0, 0, 0], r: [0.4, 0, 0], c: [1, -1, 0.5, 0] }] } }
sampleClip(clip, 0.5, pose)
ok(near(pose['hand-r'].c[0], 0.5) && near(pose['hand-r'].c[1], -0.5) && near(pose['hand-r'].c[2], 0.25) && near(pose['hand-r'].r[0], 0.2), `half way: curls + turn half way (${pose['hand-r'].c.join(',')} / ${pose['hand-r'].r[0]})`)

// 3. the save route's cleanClip keeps a hand key's r + c, clamps c, drops a bad c
const cc = cleanClip({ dur: 1, loop: false, tracks: { 'hand-r': [{ t: 0, p: [0, 0, 0], r: [0.1, 0.2, 0.3], c: [2, -0.5, 0.25, -3] }, { t: 1, c: [1, 1, 1] }] } })
ok(JSON.stringify(cc.tracks['hand-r'][0].c) === JSON.stringify([1, -0.5, 0.25, -1]) && JSON.stringify(cc.tracks['hand-r'][0].r) === JSON.stringify([0.1, 0.2, 0.3]), 'cleanClip keeps r + c (c clamped to -1..1)')
ok(cc.tracks['hand-r'][1].c === undefined, 'cleanClip drops a c that is not four numbers')

// 4. the curl the GPU skins = the curled pose baked from scratch (bone posing, no rebake, lands on the same mitt)
const hr = rigged.group.getObjectByName('hand-r')!, sk = hr.userData.handSkin as HandSkin
ok(curlBodyHand(hr, [1, 0, 0, 0]), 'a rigged mitt takes curls')
const deg = handBoneDeg(hr)!
ok(deg['index-1'] > 20 && deg['index-2'] > 20 && deg['middle-1'] === 0 && deg['thumb-1'] === 0, `index +1 turns the index joints only (index-1 ${deg['index-1']} deg, middle-1 ${deg['middle-1']})`)
hr.updateMatrixWorld(true)
const toon = hr.children.find(c => (c as THREE.SkinnedMesh).isSkinnedMesh && !((c as THREE.Mesh).material as THREE.Material & { side: number }).side) as THREE.SkinnedMesh
sk.skel.update()
const got = new THREE.Box3(), v = new THREE.Vector3(), pos = toon.geometry.attributes.position
// compare the index TIP segment's vertices only (skinIndex = its bone), skinned vs freshly baked in the curled pose
const TIP = HAND_SKIN_BONES.indexOf('index-2'), si = toon.geometry.attributes.skinIndex
for (let i = 0; i < pos.count; i++) if (si.getX(i) === TIP) got.expandByPoint(toon.applyBoneTransform(i, v.fromBufferAttribute(pos, i)))
const want = new THREE.Box3(), rel = sk.relF.clone().multiply(bodyFrame(-1).invert())   // the parts' own transform in the group
const fresh = bakeHandPose(curledPose(HAND_POSES.rest, { index: 1, middle: 0, flipper: 0, thumb: 0 }), bodyFrame(-1), true)
for (const p of HAND_PARTS) if (p !== 'gem') { const g = fresh[p].clone().applyMatrix4(rel), gp = g.attributes.position, gs = g.attributes.skinIndex; for (let i = 0; i < gp.count; i++) if (gs.getX(i) === TIP) want.expandByPoint(v.fromBufferAttribute(gp, i)) }
ok(!got.isEmpty() && !want.isEmpty(), 'the index tip\'s vertices are found on both sides')
ok(got.min.distanceTo(want.min) < 1e-4 && got.max.distanceTo(want.max) < 1e-4, `skinned index curl = a fresh bake of the curled pose (box ${got.max.toArray().map(x => x.toFixed(4))} vs ${want.max.toArray().map(x => x.toFixed(4))})`)
curlBodyHand(hr, [0, 0, 0, 0])
ok(Object.values(handBoneDeg(hr)!).every(d => d === 0), 'curls back to 0: the bake\'s pose again')

// 5. the turn sliders' words at a fresh key (fp-hands-pose rotWord, the hands tuner's): x flip, y turn, z roll
ok(rotWord(0, 0, 0, 'x') === 'flip' && rotWord(0, 0, 0, 'y') === 'turn' && rotWord(0, 0, 0, 'z') === 'roll', 'turn sliders read flip / turn / roll at rest')

// 6. M565 s2 THE RULE: a gun hand keeps its GRIP under a clip's curls (the key's turn still applies, and the gun turns with it);
//    the free hand plays the keyed curls. (world check 1212-125809: the gun keeper's keyed run read 0/22, the grip already closed)
{
  const gk = mergeKeeper(buildKeeper(DEFAULT_LOOK, P, { handRig: true, grip: true }))
  const kp = restPose()
  kp['hand-r'].r[0] = 0.6; kp['hand-r'].c.splice(0, 4, -1, -1, -1, -1)   // a key that would OPEN the gun hand off its handle
  kp['hand-l'].c.splice(0, 4, 1, 1, 1, 1)
  applyClipPose(gk.group, kp, { 'hand-r': true })
  const R = gk.group.getObjectByName('hand-r')!, L = gk.group.getObjectByName('hand-l')!
  const rd = handBoneDeg(R)!, ld = handBoneDeg(L)!
  ok(Object.values(rd).every(d => d === 0), `gun hand: the grip holds under the key's curls (bones ${Object.values(rd).join(',')})`)
  ok(near(R.rotation.x, 0.6), `gun hand: the key's turn still applies (flip ${R.rotation.x})`)
  ok(ld['index-1'] > 20 && ld['middle-1'] > 20 && ld['flipper-1'] > 20, `free hand: the keyed curls play (index-1 ${ld['index-1']}, middle-1 ${ld['middle-1']})`)
  ok(clipCurlFor('hand-r', [1, 1, 1, 1], { 'hand-r': true }).every(x => x === 0) && clipCurlFor('hand-l', [1, 1, 1, 1], { 'hand-r': true }).every(x => x === 1) && clipCurlFor('hand-r', [1, 0, 0, 0]).join() === '1,0,0,0', 'clipCurlFor: only a gun hand drops the curls')
  applyClipPose(gk.group, kp)   // no gun: the same key opens that mitt (the rule is what holds it)
  ok(Object.values(handBoneDeg(R)!).some(d => d > 20), 'no gun: the same key moves that mitt\'s bones')
  // the gun follows the hand's TURN: the prop's place + turn in the hand's frame are the same unturned and turned
  const prop = new THREE.Group(), base = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
  gk.group.add(prop)
  const inHand = () => { gk.group.updateMatrixWorld(true); const m = new THREE.Matrix4().copy(R.matrixWorld).invert().multiply(prop.matrixWorld); const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s); return { p, q } }
  R.rotation.set(0, 0, 0); gunFollowHand(prop, R, base); const a = inHand()
  R.rotation.set(0.6, -0.4, 0.3); gunFollowHand(prop, R, base); const b = inHand()
  ok(a.p.distanceTo(b.p) < 1e-6 && Math.abs(a.q.dot(b.q)) > 1 - 1e-9, `the gun rides the hand's turn (offset moved ${a.p.distanceTo(b.p).toExponential(1)} m, turn dot ${Math.abs(a.q.dot(b.q)).toFixed(9)})`)
  R.rotation.set(0, 0, 0); gunFollowHand(prop, R, base)
  ok(near(prop.position.y - R.position.y, 0.02) && near(prop.position.z - R.position.z, 0.06), 'an unturned hand: the prop where it always sat (hand + 0.02 up, 0.06 fwd)')
}

console.log(f ? `\n${f} FAILED` : '\nall passed'); process.exit(f ? 1 : 0)
