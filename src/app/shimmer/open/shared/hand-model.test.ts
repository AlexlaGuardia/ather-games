// BETA M513 s2: the keeper hand model's pose table + bone map. Run: npx tsx src/app/shimmer/open/shared/hand-model.test.ts
// Forward kinematics on the real rig: each named pose must READ as itself (point points, peace is two fingers up, a thumbs-up
// is the thumb alone, a grip closes every finger), the rig carries exactly the bone map's eight joints, the bake stays light,
// and the left hand is the right one mirrored.
import * as THREE from 'three'
import { CRADLE_SEAT, FIST_HOLE, gripPlace, gripQuat, halfWidthAt, bodyGripFrame, BODY_GRIP_AT, poseHandRig, HAND_POSES as HP2 } from './hand-model'
import { leatherOf, lumOf, LEATHER_MIN_LUM, FP_LEATHER_GLOW, cuffSize } from './hand-model'
import { CLOTH, DEFAULT_LOOK } from './keeper-look'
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
// s3 (meaning changed): s2 asserted the thumb out SIDEWAYS (+x), which is what read sideways on the sheet. A thumbs-up stands the
// thumb UP: in the pose's own frame (fingers-up, as every sheet / body draws a hand) the thumb tip is the top of the hand, well
// above every curled finger, and the fist is on its side (turned about the palm's normal).
const th = tipOf(P.thumbs, 'thumb'), top = Math.max(...(['index', 'middle', 'flipper'] as const).map(d => tipOf(P.thumbs, d).z))
ok(th.z > 0.85 && th.z - top > 0.3, `thumbs: the thumb stands UP, the hand's top (z ${th.z.toFixed(2)} vs fingers ${top.toFixed(2)})`)
ok(Math.abs(th.x) < 0.45, `thumbs: the thumb is not out to the side (x ${th.x.toFixed(2)})`)
ok(tipOf(P.point, 'thumb').z < tipOf(P.point, 'index').z, 'point: the thumb stays below the pointing index (no turn on point)')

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

// 6. s3 THE GRIP FIT: the fist's hole really is between the palm and the curled middle finger (the handle goes through it)
{
  const r2 = buildHandRig(); poseHandRig(r2, HP2.grip)
  const m1 = new THREE.Vector3().setFromMatrixPosition(r2.joints['middle-1'].matrixWorld), m2 = new THREE.Vector3().setFromMatrixPosition(r2.joints['middle-2'].matrixWorld)
  const tip = tipOf(HP2.grip, 'middle'), h = new THREE.Vector3(...FIST_HOLE)
  ok(h.y < -0.23 && h.y > m2.y, `fist hole: below the palm face, above the finger's knuckle (${h.y} in -0.23..${m2.y.toFixed(2)})`)
  ok(h.z < m1.z && h.z > tip.z, `fist hole: between the curled tip and the knuckles in z (${tip.z.toFixed(2)} < ${h.z} < ${m1.z.toFixed(2)})`)
  // gripPlace closes the hole on the anchor, for either hand, any turn / nudge
  const pos = new THREE.Vector3(), q = new THREE.Quaternion(), size = 0.075 * 1.3
  for (const [side, role] of [[1, 'trigger'], [-1, 'support']] as const) for (const fit of [[0, 0, 0, 0, 0, 0], [0.01, -0.02, 0.03, 0.6, 0.6, -0.4]]) {
    gripPlace(side, role, [0.1, -0.2, -0.3], size, fit, pos, q)
    const w = new THREE.Vector3(...FIST_HOLE).applyMatrix4(fpFrame(side, size)).applyQuaternion(q).add(pos)
    ok(w.distanceTo(new THREE.Vector3(0.1 + fit[0], -0.2 + fit[1], -0.3 + fit[2])) < 1e-9, `gripPlace ${role}: the fist's hole on the anchor + nudge (${fit.join(',')})`)
  }
  // the handle's axis (model X = the fist's through-line) lies along the gun's: the trigger's grip stands UP (thumb up, the right hand),
  // the support's runs along the barrel; the support mitt's back faces out LEFT (the lens side), the trigger's out right
  const axis = (side: 1 | -1, role: 'trigger' | 'support' | 'cradle', v: [number, number, number]) => new THREE.Vector3(...v).applyMatrix4(fpFrame(side, 1)).normalize().applyQuaternion(gripQuat(role))
  ok(axis(1, 'trigger', [1, 0, 0]).y > 0.99, 'trigger: the thumb up the grip')
  ok(axis(1, 'trigger', [0, 0, 1]).z < -0.99, 'trigger: the fingers round the front of the grip (forward)')
  ok(axis(1, 'trigger', [0, 1, 0]).x > 0.99, 'trigger: the back of the mitt out to the right')
  ok(Math.abs(axis(-1, 'support', [1, 0, 0]).z) > 0.99, 'support: the fist runs along the barrel')
  ok(axis(-1, 'support', [0, 1, 0]).x < -0.9, 'support: the back of the mitt out to the left (to the lens)')
  ok(axis(-1, 'support', [0, 0, 1]).y > 0.9, 'support: the fingers up and over the handguard')
  // ★ s7 (Alex 12-09: the Backbone's support FIST read as punching the gun's side): the CRADLE = palm UP under the fore-end, the
  // fingers across under the gun and curled UP round its far side, the thumb forward; its palm seat lands on the anchor
  const cpalm = axis(-1, 'cradle', [0, -1, 0])   // the palm's normal (model -Y)
  ok(cpalm.y > 0.9, `cradle: the palm faces UP (palm normal y ${cpalm.y.toFixed(2)})`)
  ok(axis(-1, 'cradle', [0, 0, 1]).x < -0.9, 'cradle: the fingers run across under the gun to its LEFT side (the lens sees them)')
  ok(Math.abs(axis(-1, 'cradle', [1, 0, 0]).z) > 0.9, 'cradle: the hand\'s width (thumb to flipper) runs along the barrel')
  {
    const cq = gripQuat('cradle'), fr = fpFrame(-1, 1), at = (v: THREE.Vector3) => v.applyMatrix4(fr).applyQuaternion(cq)
    const root = at(new THREE.Vector3(0, 0, 0.45)), tipI = at(tipOf(HP2.cradle, 'index')), tipM = at(tipOf(HP2.cradle, 'middle'))
    ok(tipI.y > root.y + 0.1 && tipM.y > root.y + 0.1, `cradle: the curled fingertips rise ABOVE their roots (round the gun, not a fist under it: tips y ${tipI.y.toFixed(2)}/${tipM.y.toFixed(2)} vs root ${root.y.toFixed(2)})`)
    const fistTip = tipOf(HP2.grip, 'middle'), cupTip = tipOf(HP2.cradle, 'middle')
    ok(cupTip.distanceTo(new THREE.Vector3(...CRADLE_SEAT)) > fistTip.distanceTo(new THREE.Vector3(...CRADLE_SEAT)) + 0.1, 'cradle: an OPEN cup (the middle tip stands further off the palm than the fist\'s)')
    for (const fit of [[0, 0, 0, 0, 0, 0], [0.01, 0.02, -0.03, 0.2, -0.1, 0.3]]) {
      gripPlace(-1, 'cradle', [0.05, -0.1, -0.35], size, fit, pos, q)
      const w = new THREE.Vector3(...CRADLE_SEAT).applyMatrix4(fpFrame(-1, size)).applyQuaternion(q).add(pos)
      ok(w.distanceTo(new THREE.Vector3(0.05 + fit[0], -0.1 + fit[1], -0.35 + fit[2])) < 1e-9, `gripPlace cradle: the palm seat on the anchor + nudge (${fit.join(',')})`)
    }
    ok(!HAND_POSE_IDS.includes('cradle'), 'cradle: a first-person grip, not one of the sheet\'s five poses')
  }
  // halfWidthAt: the gun's own table moves the support anchor out by the handguard's half-width
  const parts = [{ o: [0, 0, -0.1], s: [0.05, 0.065, 0.3] }, { o: [0, -0.085, -0.13], s: [0.03, 0.12, 0.04], shape: 'box' }, { o: [0, 0, -0.1], s: [0.2, 0.2, 0.2], shape: 'poly' }]
  ok(Math.abs(halfWidthAt(parts, [0, -0.04, -0.2]) - 0.025) < 1e-9, `halfWidthAt: the receiver's half-width at the foregrip (${halfWidthAt(parts, [0, -0.04, -0.2])})`)
  ok(halfWidthAt(parts, [0, 1, 1]) === 0.022, 'halfWidthAt: nothing there = the typical 0.022')
  ok(Math.abs(halfWidthAt([{ o: [0, 0, 0], s: [0.09, 0.1, 0.4] }], [0, 0, 0]) - 0.045) < 1e-9, 'halfWidthAt: a fat Breacher sits its mitt wider')
  // a keeper BODY holding a gun: the right fist's hole lands on the prop's grip (BODY_GRIP_AT, in hand units), the handle stands up
  const k = 0.11, bf = bodyGripFrame(1, k), hw = new THREE.Vector3(...FIST_HOLE).applyMatrix4(bf).multiplyScalar(k)
  ok(hw.distanceTo(new THREE.Vector3(...BODY_GRIP_AT)) < 1e-9, `body grip: the fist's hole on the held gun's grip (${hw.toArray().map(v => v.toFixed(3))})`)
  const up = new THREE.Vector3(1, 0, 0).transformDirection(bf), back = new THREE.Vector3(0, 1, 0).transformDirection(bf)
  ok(up.y > 0.99 && back.x < -0.99, 'body grip: the handle up, the back of the right mitt out (-x, the figure\'s right)')
  const bg = bakeHand('grip', bf, 't-bodyg'); ok(bg.glove.attributes.position.count > 0, 'body grip: bakes')
}

// 7. s4 (Alex 12-09: first person read near-BLACK; the gold ring floated loose round the support mitt)
{
  // the leather: every hands colour gives a mitt at or over the floor, and the default (CLOTH[5], a near-black) reads BROWN
  const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255) }
  for (const a of CLOTH) ok(lumOf(leatherOf(a)) >= LEATHER_MIN_LUM - 0.005, `leather: ${a} -> ${leatherOf(a)} at or over the floor (lum ${lumOf(leatherOf(a)).toFixed(3)})`)
  const [lr, lg, lb2] = rgb(leatherOf(CLOTH[DEFAULT_LOOK.accent]))
  ok(lr > lg && lg > lb2 && lr - lb2 > 0.12, `leather: the default hands colour (${CLOTH[DEFAULT_LOOK.accent]}) makes a BROWN mitt (${leatherOf(CLOTH[DEFAULT_LOOK.accent])})`)
  ok(lumOf(leatherOf(CLOTH[DEFAULT_LOOK.accent])) > lumOf(CLOTH[DEFAULT_LOOK.accent]) + 0.05, 'leather: lighter than the raw near-black it is dyed by')
  ok(leatherOf(CLOTH[0]) !== leatherOf(CLOTH[2]), 'leather: the keeper\'s colour still dyes it (two colours, two leathers)')
  ok(FP_LEATHER_GLOW >= 0.3 && FP_LEATHER_GLOW <= 0.7, `leather: the first-person glow holds a floor without washing it out (${FP_LEATHER_GLOW})`)
  // the bracelet: baked with the hand, centred on the cuff, its INNER face on the cuff's surface all the way round (snug), not off it
  const h = bakeHand('rest', new THREE.Matrix4(), 't-ring'), { a, b, z } = cuffSize()
  ok(h.ring.attributes.position.count > 0, 'ring: baked with the hand')
  h.ring.computeBoundingBox(); const rb2 = h.ring.boundingBox!, c = rb2.getCenter(new THREE.Vector3())
  ok(Math.abs(c.x) < 1e-6 && Math.abs(c.y) < 1e-6 && Math.abs(c.z - z) < 1e-6, `ring: centred on the cuff (${c.toArray().map(v => v.toFixed(3))} vs z ${z.toFixed(3)})`)
  const p = h.ring.attributes.position; let inner = Infinity, outer = 0
  for (let i = 0; i < p.count; i++) { const e = Math.hypot(p.getX(i) / a, p.getY(i) / b); inner = Math.min(inner, e); outer = Math.max(outer, e) }
  ok(inner >= 1.0 && inner <= 1.04, `ring: its inner face on the cuff (inner ${inner.toFixed(3)} of the cuff's ellipse, want 1.00..1.04)`)
  // every direction round the cuff: the gap between the ring's inner face and the cuff stays a hair (the old round ring stood off the thin side)
  let worst = 0
  for (let k = 0; k < 24; k++) { const th = k / 24 * Math.PI * 2, dx = Math.cos(th), dy = Math.sin(th); let m = Infinity
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (Math.abs(Math.atan2(y * dx - x * dy, x * dx + y * dy)) > 0.35) continue; m = Math.min(m, Math.hypot(x, y) / Math.hypot(a * dx, b * dy)) }
    worst = Math.max(worst, m) }   // (a +-0.35 rad window: 24 segments round, squeezed by the ellipse)
  ok(worst < 1.08, `ring: snug all round (the loosest direction ${worst.toFixed(3)} x the cuff, want < 1.08)`)
  ok(rb2.max.z - rb2.min.z < 0.2, 'ring: a band, narrower than the cuff it sits on')
  ok(!HAND_PARTS.includes('ring' as never) && R.tris === bakeHand('grip', fpFrame(1, 0.1), 't-fp-r').tris, 'ring: not a hand part (a body never draws it, not in the tris)')
}

// 5. the flag
// M513 s5 (Alex 12-09): the mitts are the DEFAULT; ?hands=0 / ?hands=oval are the only way back to the ovals
ok(handsModelOn('') && handsModelOn('?x=1') && handsModelOn('?hands=model') && handsModelOn('?hands=1'), 's5: on with no param (and the old ?hands=model)')
ok(!handsModelOn('?hands=0') && !handsModelOn('?x=1&hands=0') && !handsModelOn('?hands=oval'), 's5: ?hands=0 / ?hands=oval = the ovals')

if (fails.length) { console.error(`FAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`hand-model: ${pass} checks pass`)
