// BETA M413 s1: the 3D table's pure helpers. run: npx tsx src/app/magii/lib/table3d.test.ts
import { parseTable3d, table3dMounts, TABLE3D_MIN_WIDTH, seatSpot, SEATS, STAND_R, ORBIT, orbitStart, orbitDrag, orbitZoom, orbitEye, TABLE_TOP_Y } from './table3d'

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

// seats: four, on the stand ring, seat 0 (yours) nearest the camera's start, each facing the table centre
const eye0 = orbitEye(orbitStart())
const dists = Array.from({ length: SEATS }, (_, i) => { const s = seatSpot(i); return Math.hypot(s.x - eye0.x, s.z - eye0.z) })
check('seat 0 nearest the start camera', dists.every((d, i) => i === 0 || d > dists[0]), dists.map(d => d.toFixed(2)).join())
for (let i = 0; i < SEATS; i++) {
  const s = seatSpot(i)
  check(`seat ${i} on the ring`, Math.abs(Math.hypot(s.x, s.z) - STAND_R) < 1e-9)
  // a figure built facing +z, turned by yaw, looks along (sin yaw, cos yaw): that must point at the centre
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), toC = Math.hypot(s.x, s.z)
  check(`seat ${i} faces the centre`, Math.abs(fx * (-s.x / toC) + fz * (-s.z / toC) - 1) < 1e-9)
}
// play order goes to your LEFT first (seen from seat 0 looking at the table, -z): seat 1 at -x
check('seat 1 is on your left', seatSpot(1).x < -1 && Math.abs(seatSpot(1).z) < 1e-9)
check('seat 2 across', seatSpot(2).z < -1)

// orbit: drag turns + tilts, clamped above the table; wheel zoom clamped
let o = orbitStart()
const o2 = orbitDrag(o, 100, 0)
check('a sideways drag turns the camera', o2.az !== o.az && o2.elev === o.elev && o2.dist === o.dist)
o = orbitDrag(o, 0, -100000)
check('drag down hard: clamped at min elevation', o.elev === ORBIT.minElev)
check('never under the table (lowest, nearest eye above the top)', orbitEye({ az: 0, elev: ORBIT.minElev, dist: ORBIT.minDist }).y > TABLE_TOP_Y + 0.3)
o = orbitDrag(o, 0, 100000)
check('drag up hard: clamped at max elevation (not over the pole)', o.elev === ORBIT.maxElev && o.elev < Math.PI / 2)
o = orbitZoom(o, 1e6); check('zoom out clamped', o.dist === ORBIT.maxDist)
o = orbitZoom(o, -1e6); check('zoom in clamped', o.dist === ORBIT.minDist)
const z1 = orbitZoom(orbitStart(), 100)
check('wheel down backs away', z1.dist > ORBIT.startDist)
check('start camera is outside your keeper (behind seat 0)', Math.hypot(eye0.x, eye0.z) > STAND_R + 0.5)

// the start view clears your own keeper's head (crown ~1.71 m) on the way to the table centre
{ const e = orbitEye(orbitStart()), hz = Math.hypot(e.x, e.z), t = (hz - STAND_R) / hz, yAt = e.y - t * (e.y - TABLE_TOP_Y)
  check('start view sees the table centre over your head', yAt > 1.95, yAt.toFixed(2)) }
console.log(`table3d: ${n - fail}/${n} pass`)
if (fail) process.exit(1)
