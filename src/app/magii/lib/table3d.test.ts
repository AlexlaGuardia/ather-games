// BETA M413 s1: the 3D table's pure helpers. run: npx tsx src/app/magii/lib/table3d.test.ts
import { parseTable3d, table3dMounts, TABLE3D_MIN_WIDTH, seatSpot, SEATS, SEAT_R, SEAT_TOP_Y, SIT_LIFT, KEEPER_BODY_BOTTOM, KEEPER_HEAD_Y, TABLE_TOP_Y, TABLE_HALF, seatedRest, VIEW, eyeSpot, lookDrag, lookSpring, lookAngles,
  KIT_HALF, TABLE_GROW, CARD3, PILE_SPOT, discardSpot, OVERHEAD, viewTarget, viewStep, VIEW_S, ease,
  handFan, handCentre, HAND3, drawOf } from './table3d'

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
// ── M490 FIX: the bigger table, the cards on it, the turn camera
check('the table GREW (half-width over the kit\'s 0.77 m, at least 1.4x)', TABLE_HALF > KIT_HALF * 1.4 && TABLE_GROW >= 1.4, String(TABLE_GROW))
check('the stools stay the kit\'s distance out from the edge', Math.abs(SEAT_R - TABLE_HALF - 0.36 * 1.4) < 1e-9)
check('the draw pile is in the middle', PILE_SPOT.x === 0 && PILE_SPOT.z === 0)
for (let k = 0; k < 4; k++) {
  const d = discardSpot(k), s = seatSpot(k), r = Math.hypot(d.x, d.z)
  check(`discard ${k} lies on the felt, between the middle and its seat`, r > CARD3.h && r < TABLE_HALF - CARD3.h / 2 && (d.x * s.x + d.z * s.z) > 0.99 * r * SEAT_R, `${d.x},${d.z}`)
}
check('your discard is on your side (+z)', discardSpot(0).z > 0 && discardSpot(2).z < 0 && discardSpot(1).x < 0 && discardSpot(3).x > 0)
{ const a = [0, 1, 2, 3].map(discardSpot), gap = Math.min(...a.map(p => Math.hypot(p.x, p.z)))
  check('no discard overlaps the draw pile', gap > CARD3.h + 0.05) }
check('overhead is high over the table, looking down past your edge', OVERHEAD.y > TABLE_TOP_Y + 2 && OVERHEAD.z < SEAT_R && Math.abs(OVERHEAD.lookZ) < TABLE_HALF / 2)
check('the view: seat when it is not your turn', viewTarget(false, false) === 0)
check('the view: overhead on your turn', viewTarget(true, false) === 1)
check('the view: TAB held = overhead', viewTarget(false, true) === 1 && viewTarget(true, true) === 1)
{ let v = 0, steps = 0; while (v !== 1 && steps < 1000) { v = viewStep(v, 1, 0.016); steps++ }
  check('the blend reaches overhead in about VIEW_S (60 fps)', v === 1 && steps * 0.016 < VIEW_S * 1.6 && steps * 0.016 > VIEW_S * 0.5, String(steps * 0.016))
  let w = 0; for (let i = 0; i < 3; i++) w = viewStep(w, 1, 0.25); check('the blend ends on time at 4 fps too', w === 1, String(w))
  const h = viewStep(0, 1, 0.016); check('the blend eases (no jump)', h > 0 && h < 0.3)
  check('the blend never overshoots', viewStep(0.9, 1, 5) === 1 && viewStep(0.1, 0, 5) === 0) }
check('ease: 0 -> 0, 1 -> 1, middle 0.5', ease(0) === 0 && ease(1) === 1 && ease(0.5) === 0.5 && ease(2) === 1)
// M490 FIX s2: the hands in 3D
for (let k = 0; k < SEATS; k++) {
  const s = seatSpot(k), c = handCentre(k), dc = Math.hypot(c.x, c.z), ds = Math.hypot(s.x, s.z)
  check(`seat ${k}: the hand floats over the table edge in front of that seat`, Math.abs(dc - (TABLE_HALF - HAND3.inR)) < 1e-9 && Math.abs(c.x / dc - s.x / ds) < 1e-9 && Math.abs(c.z / dc - s.z / ds) < 1e-9)
  check(`seat ${k}: it sits above the felt, below a seated head`, c.y > TABLE_TOP_Y + 0.1 && c.y < SIT_LIFT + KEEPER_HEAD_Y - 0.15)
  check(`seat ${k}: its turn lifts it (float 1 = rise), never past 1`, Math.abs(handCentre(k, 1).y - c.y - HAND3.rise) < 1e-9 && handCentre(k, 3).y === handCentre(k, 1).y)
  const fan = Array.from({ length: 9 }, (_, i) => handFan(k, 9, i))
  const w = Math.hypot(fan[0].x - fan[8].x, fan[0].z - fan[8].z)
  check(`seat ${k}: a 9-card fan is symmetric and fits (${w.toFixed(2)} m)`, w > 0.3 && w <= HAND3.maxW + 1e-9 && Math.abs(fan[0].roll + fan[8].roll) < 1e-9 && Math.abs(fan[4].x - c.x) < 1e-9 && fan[4].roll === 0)
  check(`seat ${k}: the fan runs along the edge (every card the same distance in from the seat side)`, fan.every(f => Math.abs((f.x * s.x + f.z * s.z) / ds - (TABLE_HALF - HAND3.inR)) < 1e-9))
  check(`seat ${k}: the backs face the middle (yaw = the seat's facing)`, fan.every(f => f.yaw === s.yaw))
}
check('a 1-card hand is the centre', handFan(2, 1, 0).x === handCentre(2).x)
{ const v = (deck: number, hands: number[], disc: number[]) => ({ deck, hands, discards: disc.map(l => ({ length: l })) })
  const a = v(30, [8, 8, 8, 8], [0, 1, 0, 2])
  check('a draw from the pile: one hand +1, deck -1', JSON.stringify(drawOf(a, v(29, [9, 8, 8, 8], [0, 1, 0, 2]))) === '{"seat":0,"from":"pile"}')
  check('a draw from a discard: that pile -1, deck same', JSON.stringify(drawOf(a, v(30, [8, 8, 9, 8], [0, 1, 0, 1]))) === '{"seat":2,"from":3}')
  check('the deal (hands from 0) is not a draw', drawOf(v(64, [0, 0, 0, 0], [0, 0, 0, 0]), v(63, [1, 0, 0, 0], [0, 0, 0, 0])) === null)
  check('a discard (hand -1) is not a draw', drawOf(a, v(30, [7, 8, 8, 8], [1, 1, 0, 2])) === null)
  check('no previous view = no draw', drawOf(null, a) === null)
  check('two hands growing at once (a re-deal) is not a draw', drawOf(a, v(28, [9, 9, 8, 8], [0, 1, 0, 2])) === null) }
console.log(`table3d: ${n - fail}/${n} pass`)
if (fail) process.exit(1)
