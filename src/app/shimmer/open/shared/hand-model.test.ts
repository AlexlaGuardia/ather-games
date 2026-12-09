// BETA M513 s2: the keeper hand model's pose table + bone map. Run: npx tsx src/app/shimmer/open/shared/hand-model.test.ts
// Forward kinematics on the real rig: each named pose must READ as itself (point points, peace is two fingers up, a thumbs-up
// is the thumb alone, a grip closes every finger), the rig carries exactly the bone map's eight joints, the bake stays light,
// and the left hand is the right one mirrored.
import * as THREE from 'three'
import { HAND_POSES, HAND_POSE_IDS, HAND_BONES, DIGITS, HAND_PARTS, buildHandRig, tipOf, bakeHand, fpFrame, bodyFrame, handsModelOn, inkHull, type HandPose } from './hand-model'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// 1. the table: five poses, every digit, every angle a finite number in a sane range
ok(HAND_POSE_IDS.length === 5 && HAND_POSE_IDS.every(p => HAND_POSES[p]), 'five poses: rest grip point peace thumbs')
for (const id of HAND_POSE_IDS) for (const d of DIGITS) {
  const a = HAND_POSES[id][d] as number[]
  ok(a.length === (d === 'thumb' ? 4 : 3) && a.every(v => Number.isFinite(v) && Math.abs(v) <= 120), `${id}.${d} angles finite, |a| <= 120`)
}

// 2. the bone map: the rig has exactly these 8 joints, two per digit, the tip joint a child of the root joint, each with a mesh
const rig = buildHandRig()
const names = new Set<string>(); rig.root.traverse(o => { if (o.name && o !== rig.root) names.add(o.name) })
const want = DIGITS.flatMap(d => [...HAND_BONES[d]])
ok(want.length === 8 && new Set(want).size === 8, 'bone map: 8 distinct joint names')
ok(names.size === 8 && want.every(n => names.has(n)), `rig joints = bone map (${[...names].join(',')})`)
for (const d of DIGITS) {
  const [a, b] = HAND_BONES[d]
  ok(rig.joints[b]?.parent === rig.joints[a], `${d}: ${b} hangs off ${a}`)
  ok(!!rig.joints[a]?.children.some(c => (c as THREE.Mesh).isMesh), `${d}: ${a} carries its segment`)
}

// 3. each pose reads as itself (model frame: fingers +Z, palm -Y). Extended = the tip well past the knuckles (z > 0.85);
//    curled = the tip back below the knuckle line (z < 0.75) and on the palm side.
const z = (p: HandPose, d: 'index' | 'middle' | 'flipper') => tipOf(p, d).z
const ext = (p: HandPose, d: 'index' | 'middle' | 'flipper') => z(p, d) > 0.85
const curl = (p: HandPose, d: 'index' | 'middle' | 'flipper') => z(p, d) < 0.75 && tipOf(p, d).y < 0
const P = HAND_POSES
ok(ext(P.rest, 'index') && ext(P.rest, 'middle') && ext(P.rest, 'flipper'), 'rest: an open hand (all three fingers out)')
ok(curl(P.grip, 'middle') && curl(P.grip, 'flipper') && z(P.grip, 'index') < 0.95, 'grip: fingers closed round the handle (index on the trigger, part-closed)')
ok(ext(P.point, 'index') && curl(P.point, 'middle') && curl(P.point, 'flipper'), 'point: the index alone')
ok(ext(P.peace, 'index') && ext(P.peace, 'middle') && curl(P.peace, 'flipper'), 'peace: index + middle up, the flipper down')
ok(tipOf(P.peace, 'index').x - tipOf(P.peace, 'middle').x > 0.35, `peace: the two fingers split into a V (${(tipOf(P.peace, 'index').x - tipOf(P.peace, 'middle').x).toFixed(2)})`)
ok(curl(P.thumbs, 'index') && curl(P.thumbs, 'middle') && curl(P.thumbs, 'flipper'), 'thumbs: every finger in a fist')
const th = tipOf(P.thumbs, 'thumb'), thRest = tipOf(P.point, 'thumb')
ok(th.x > 0.85, `thumbs: the thumb stands out past the palm's edge (x ${th.x.toFixed(2)})`)
ok(th.x - thRest.x > 0.3, 'thumbs: the thumb is out, not tucked as in point')

// 4. the bake: light, every part present, the left hand = the right mirrored
const R = bakeHand('grip', fpFrame(1, 0.1), 't-fp-r'), L = bakeHand('grip', fpFrame(-1, 0.1), 't-fp-l')
ok(HAND_PARTS.every(p => R[p].attributes.position.count > 0), 'bake: every part has geometry')
ok(R.tris > 800 && R.tris < 2600, `bake: a hand is a modest model (${R.tris} tris, want 800..2600)`)
R.glove.computeBoundingBox(); L.glove.computeBoundingBox()
const rb = R.glove.boundingBox!, lb = L.glove.boundingBox!
ok(Math.abs(rb.min.x + lb.max.x) < 1e-6 && Math.abs(rb.max.x + lb.min.x) < 1e-6 && Math.abs(rb.max.y - lb.max.y) < 1e-6, 'bake: the left glove mirrors the right in x')
ok(bakeHand('grip', fpFrame(1, 0.1), 't-fp-r') === R, 'bake: cached by key (a crowd of keepers shares one geometry)')
const body = bakeHand('rest', bodyFrame(-1), 't-body'); body.glove.computeBoundingBox()
const bb = body.glove.boundingBox!
ok(bb.max.y - bb.min.y > bb.max.x - bb.min.x, 'body frame: the rest hand hangs (taller than it is wide)')
ok(Math.abs((bb.max.y + bb.min.y) / 2) < 0.5, 'body frame: centred near the oval\'s old centre')
const hull = inkHull(body.glove, 0.03); hull.computeBoundingBox()
ok(hull.boundingBox!.max.y > bb.max.y && hull.attributes.position.count === body.glove.attributes.position.count, 'ink hull: pushed out, same vertex count')

// 5. the flag
ok(handsModelOn('?hands=model') && !handsModelOn('') && !handsModelOn('?hands=oval') && !handsModelOn('?x=1&hands=model2'), '?hands=model is the only switch')

if (fails.length) { console.error(`FAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`hand-model: ${pass} checks pass`)
