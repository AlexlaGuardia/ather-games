// BETA M413 s1: the 3D table's pure helpers. run: npx tsx src/app/magii/lib/table3d.test.ts
import { parseTable3d, table3dMounts, TABLE3D_MIN_WIDTH, seatSpot, SEATS, SEAT_R, SEAT_TOP_Y, SIT_LIFT, KEEPER_BODY_BOTTOM, KEEPER_HEAD_Y, TABLE_TOP_Y, TABLE_HALF, seatedRest, VIEW, eyeSpot, lookDrag, lookSpring, lookAngles } from './table3d'

let fail = 0, n = 0
const check = (m: string, c: boolean, d = '') => { n++; if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }

// the flag: default OFF
check('no flag = off', parseTable3d('') === false)
check('table3d=1 = on', parseTable3d('?table3d=1') === true)
check('table3d=0 = off', parseTable3d('?table3d=0') === false)
check('other params leave it off', parseTable3d('?feel2=1&cards2=1') === false)
// desktop only: a phone never mounts it, even with the flag
check('390 + flag = no scene', table3dMounts('?table3d=1', 390) === false)
check('1023 + flag = no scene', table3dMounts('?table3d=1', TABLE3D_MIN_WIDTH - 1) === false)
check('1024 + flag = scene', table3dMounts('?table3d=1', 1024) === true)
check('1280 no flag = no scene', table3dMounts('', 1280) === false)

// seats: four, on the stool ring, seat 0 (yours) under the camera, each facing the table centre
const eye0 = eyeSpot()
const dists = Array.from({ length: SEATS }, (_, i) => { const s = seatSpot(i); return Math.hypot(s.x - eye0.x, s.z - eye0.z) })
check('seat 0 nearest the eye', dists.every((d, i) => i === 0 || d > dists[0]), dists.map(d => d.toFixed(2)).join())
for (let i = 0; i < SEATS; i++) {
  const s = seatSpot(i)
  check(`seat ${i} on the ring`, Math.abs(Math.hypot(s.x, s.z) - SEAT_R) < 1e-9)
  // a figure built facing +z, turned by yaw, looks along (sin yaw, cos yaw): that must point at the centre
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), toC = Math.hypot(s.x, s.z)
  check(`seat ${i} faces the centre`, Math.abs(fx * (-s.x / toC) + fz * (-s.z / toC) - 1) < 1e-9)
}
// play order goes to your LEFT first (seen from seat 0 looking at the table, -z): seat 1 at -x
check('seat 1 is on your left', seatSpot(1).x < -1 && Math.abs(seatSpot(1).z) < 1e-9)
check('seat 2 across', seatSpot(2).z < -1)

// M413 FIX: SEATED. The body rests on the stool top, the feet on the floor, the hands on the tabletop (in front, inside the edge)
check('seated: the body sits on the stool', Math.abs(SIT_LIFT + KEEPER_BODY_BOTTOM - SEAT_TOP_Y) < 1e-9)
check('the table top is above the stool (a keeper sits AT it)', TABLE_TOP_Y > SEAT_TOP_Y + 0.3 && TABLE_TOP_Y < SIT_LIFT + KEEPER_HEAD_Y)
{ const f = seatedRest('foot-l', 0.17)!, h = seatedRest('hand-r', -0.46)!
  check('feet on the floor', Math.abs(f.y + SIT_LIFT - 0.05) < 1e-9 && f.z > 0)
  check('hands on the tabletop', Math.abs(h.y + SIT_LIFT - TABLE_TOP_Y - 0.07) < 1e-9)
  check('hands over the table (past its near edge)', SEAT_R - h.z < TABLE_HALF && h.z > 0, String(SEAT_R - h.z))
  check('the head is not moved', seatedRest('head', 0) === null) }

// FIRST PERSON: the eye is at your seat (behind your stool by eyeBack), at your seated head's height, the play view looks at the table
check('eye over seat 0 (x 0, just behind the stool)', eye0.x === 0 && eye0.z > SEAT_R && eye0.z - SEAT_R < 0.7)
check('eye at the seated head height', Math.abs(eye0.y - (SIT_LIFT + KEEPER_HEAD_Y)) < 1e-9)
{ const a = lookAngles({ yaw: 0, pitch: 0 }), dy = Math.tan(-a.pitch) * eye0.z   // where the centre ray meets x=0 plane over the table centre
  check('play view looks DOWN onto the table', a.pitch < 0 && a.yaw === 0)
  check('play view centre ray hits the tabletop on the table', (eye0.y - TABLE_TOP_Y) / Math.tan(-a.pitch) < eye0.z + TABLE_HALF && (eye0.y - TABLE_TOP_Y) / Math.tan(-a.pitch) > eye0.z - TABLE_HALF, String(dy))
  // the side seats fit a 16:10 screen: horizontal half-FOV beats the angle to the side seat
  const hHalf = Math.atan(Math.tan(VIEW.fov / 2 * Math.PI / 180) * 1.6), side = Math.atan2(SEAT_R, eye0.z)
  check('the left + right players are in view at 16:10', side < hHalf - 0.05, `${side.toFixed(2)} < ${hHalf.toFixed(2)}`) }
// look-around: clamped like a seated neck, springs home
let l = lookDrag({ yaw: 0, pitch: 0 }, 100, 0)
check('drag right = look right (yaw turns clockwise, negative)', l.yaw < 0 && l.pitch === 0)
l = lookDrag(l, 1e6, 0); check('yaw clamped', l.yaw === -VIEW.maxYaw)
l = lookDrag(l, 0, 1e6); check('pitch clamped low', Math.abs(lookAngles(l).pitch - VIEW.minPitch) < 1e-9)
l = lookDrag(l, 0, -1e7); check('pitch clamped high', Math.abs(lookAngles(l).pitch - VIEW.maxPitch) < 1e-9)
check('the spring holds while you just let go', lookSpring(l, 0.2, 0.016) === l)
let sp = l; for (let i = 0; i < 400; i++) sp = lookSpring(sp, 2, 0.016)
check('the spring brings the look home to the play view', sp.yaw === 0 && sp.pitch === 0, JSON.stringify(sp))
{ const h = lookSpring(l, 2, 0.016); check('the spring eases (not a jump)', Math.abs(h.yaw) < Math.abs(l.yaw) && Math.abs(h.yaw) > 0.5 * Math.abs(l.yaw)) }
check('home for sure past hold + homeS, even at 1 fps', JSON.stringify(lookSpring(l, VIEW.holdS + VIEW.homeS + 0.01, 0.1)) === '{"yaw":0,"pitch":0}')
console.log(`table3d: ${n - fail}/${n} pass`)
if (fail) process.exit(1)
