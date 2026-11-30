// drive-feel.ts in numbers (play-nyx-drive, 11-30). Run: npx tsx src/app/shimmer/open/drive-feel.test.ts
import { createCourser, tickCourser, DARTER, airFor, slipAngle } from './courser'
import { carPush, aabbToOBox } from './foot-extras'
import { DRIVE_DIALS, DRIVE_DIALS_OLD, DRIVE_DIALS_NFS, driveDialsFrom, wallSlide, railScrubFor, lerpPose, camClipT, nfsChaseShape, nfsLeanTarget, chaseAngle, speedFx, newRush, tickRush, rushPunch, rushDrive } from './drive-feel'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const STEP = 1 / 120, flat = () => 0

// a long wall across z = -30 (its face at -30), 3 m tall; the car starts 30 m away at 20 m/s, throttle held
const wall = aabbToOBox({ x0: -400, x1: 400, y0: 0, y1: 3, z0: -31, z1: -30 })
const rail = (c: { z: number; vx: number; vz: number }, scrub: (o: number) => number) => {   // a parapet-like line, region.ts's rule
  if (c.z >= -28.8) return false
  c.z = -28.8; const out = -c.vz
  if (out > 0) { c.vz += out * 1.2; const k = scrub(out); c.vx *= k; c.vz *= k }
  return true
}
function hit(angDeg: number, d: typeof DRIVE_DIALS, kind: 'box' | 'rail') {
  const yaw = -angDeg * Math.PI / 180     // angle off straight-at-the-wall (0 = head on)
  const c = createCourser(0, 0, yaw, flat); c.vx = -Math.sin(yaw) * 20; c.vz = -Math.cos(yaw) * 20
  let hitT = -1, T = 0, v1 = NaN, minZ = 0
  for (let i = 0; i < 120 * 5; i++) {
    tickCourser(c, { throttle: 1, steer: 0, handbrake: false, dt: STEP }, flat, DARTER)
    const x0 = c.x, z0 = c.z
    const h = kind === 'box' ? carPush(c, [wall]) : rail(c, railScrubFor(d))
    wallSlide(c, x0, z0, STEP, d); T += STEP
    if (h && hitT < 0) hitT = T
    if (hitT >= 0 && Number.isNaN(v1) && T - hitT >= 1) v1 = Math.hypot(c.vx, c.vz)
    minZ = Math.min(minZ, c.z - Math.cos(c.yaw) * 1.2)
  }
  return { v1, minZ, yaw: c.yaw }
}

for (const kind of ['box', 'rail'] as const) {
  // a slant (60 deg off straight-at = 30 deg off the wall line) is a SLIDE now: it keeps going
  const n = hit(60, DRIVE_DIALS, kind), o = hit(60, DRIVE_DIALS_OLD, kind)
  ok(n.v1 > 12, `${kind}: a 30 deg glance keeps its speed (1 s after: ${n.v1.toFixed(1)} m/s, want > 12)`)
  ok(o.v1 < 6, `${kind}: ?drive=old is the old crawl (${o.v1.toFixed(1)} m/s, want < 6)`)
  ok(Math.abs(Math.abs(n.yaw) - Math.PI / 2) < 0.1, `${kind}: the nose ends along the wall (yaw ${(n.yaw * 180 / Math.PI).toFixed(0)} deg)`)
  // head on is still a stop, and nothing ever passes the wall
  const h = hit(0, DRIVE_DIALS, kind)
  ok(h.v1 < 1.5, `${kind}: head on is a stop (${h.v1.toFixed(2)} m/s)`)
  ok(hit(45, DRIVE_DIALS, kind).minZ > -30.6 && h.minZ > -30.6, `${kind}: the nose never passes the wall line`)
}

// dials from the URL
ok(driveDialsFrom('').wallAlign === DRIVE_DIALS.wallAlign, 'no query = the new dials')
ok(driveDialsFrom('?drive=old').wallAlign === 0 && driveDialsFrom('?drive=old').camMode === 'world', '?drive=old = the old feel')
ok(driveDialsFrom('?drivedial=wallAlign:5,camMode:world,bogus:3').wallAlign === 5 && driveDialsFrom('?drivedial=camMode:world').camMode === 'world', '?drivedial overrides one dial')
ok(railScrubFor(DRIVE_DIALS_OLD)(0.01) === 0.97 && railScrubFor(DRIVE_DIALS)(0.01) > 0.999 && railScrubFor(DRIVE_DIALS)(10) === 0.97, 'rail scrub: old flat 0.97, new keyed to the impact')

// lerpPose: halfway, and the short way round a yaw wrap
{
  const p = lerpPose({ x: 0, y: 0, z: 0, yaw: 3.1 }, { x: 2, y: 1, z: -4, yaw: -3.1 }, 0.5)
  ok(Math.abs(p.x - 1) < 1e-9 && Math.abs(p.z + 2) < 1e-9 && Math.abs(Math.abs(p.yaw) - (3.1 + (2 * Math.PI - 6.2) / 2)) < 1e-6, `lerpPose halfway, short way round (yaw ${p.yaw.toFixed(3)})`)
}

// camClipT: a wall between the car and the camera clips it; a floor under the car does not; a clear line is 1
{
  const box = aabbToOBox({ x0: -5, x1: 5, y0: 0, y1: 4, z0: 3, z1: 4 })
  const t = camClipT(0, 1, 0, 0, 2.4, 8, [box])
  ok(t > 0.3 && t < 0.4, `a wall 3 m behind the car clips the 8 m camera at ${t.toFixed(2)}`)
  ok(camClipT(0, 1, 0, 0, 2.4, 8, [aabbToOBox({ x0: -5, x1: 5, y0: -1, y1: 0, z0: -5, z1: 10 })]) === 1, 'a floor slab under the car and camera does not clip')
  ok(camClipT(0, 1, 0, 0, 2.4, 8, [aabbToOBox({ x0: 20, x1: 25, y0: 0, y1: 4, z0: 3, z1: 4 })]) === 1, 'a wall off to the side does not clip')
  ok(camClipT(0, 1, 0, 0, 2.4, 8, [aabbToOBox({ x0: -2, x1: 2, y0: 0, y1: 4, z0: -2, z1: 2 })]) === 1, 'a box the car is inside (a bay) is not a blocker')
}

// M320 ?drive=nfs: the camera pulls IN and DROPS with speed; the default and ?drive=old stay classic
{
  ok(driveDialsFrom('?drive=nfs').chase === 'nfs', '?drive=nfs picks the nfs camera')
  ok(driveDialsFrom('').chase === 'classic' && driveDialsFrom('?drive=old').chase === 'classic', 'the default and ?drive=old keep the classic camera')
  ok(driveDialsFrom('?drive=nfs').wallAlign === DRIVE_DIALS.wallAlign, '?drive=nfs keeps today\'s handling dials')
  ok(driveDialsFrom('?drivedial=chase:nfs,nfsBack1:4').nfsBack1 === 4 && driveDialsFrom('?drivedial=chase:nfs').chase === 'nfs', 'drivedial sets chase + nfs dials')
  const a = nfsChaseShape(0.3), b = nfsChaseShape(0.9), z = nfsChaseShape(0), t = nfsChaseShape(1)
  ok(b.back < a.back - 1, `nfs pulls in with speed: ${a.back.toFixed(2)} m at 30 % -> ${b.back.toFixed(2)} m at 90 %`)
  ok(b.height < a.height - 0.5, `nfs drops with speed: ${a.height.toFixed(2)} -> ${b.height.toFixed(2)} m`)
  ok(b.fov > a.fov + 15 && t.fov === DRIVE_DIALS_NFS.nfsFov1 && z.fov === DRIVE_DIALS_NFS.nfsFov0, `nfs FOV opens: ${z.fov} / ${a.fov.toFixed(1)} / ${b.fov.toFixed(1)} / ${t.fov}`)
  ok(a.fov - z.fov < (t.fov - z.fov) * 0.25, 'nfs FOV opens LATE (under a quarter by 30 %)')
  ok(nfsLeanTarget(1, 0.8) > 0 && nfsLeanTarget(-1, 0.8) < 0 && nfsLeanTarget(0, 1) === 0, 'the camera leans with the turn')
  ok(Math.abs(nfsLeanTarget(9, 1)) <= DRIVE_DIALS_NFS.nfsLeanMax, 'the lean is capped')
  ok(nfsLeanTarget(1, 0) === 0, 'no lean at a standstill')
  const h1 = chaseAngle(3.0, -3.0, 1 / 60, 3.5)
  ok(h1 > 3.0, `chaseAngle goes the short way round the wrap (${h1.toFixed(3)})`)
  let h = 0; for (let i = 0; i < 60; i++) h = chaseAngle(h, 1, 1 / 60, 3.5)
  let h2 = 0; for (let i = 0; i < 20; i++) h2 = chaseAngle(h2, 1, 1 / 20, 3.5)
  ok(Math.abs(h - h2) < 1e-9 && h > 0.9 && h < 1, `chaseAngle is frame-rate independent (${h.toFixed(4)} at 60 = ${h2.toFixed(4)} at 20) and lags`)
  const cl = speedFx(0.5), nf = speedFx(0.5, DRIVE_DIALS_NFS), nfTop = speedFx(1, DRIVE_DIALS_NFS)
  ok(cl.streak === 0 && cl.blur === 0 && speedFx(1).blur === 0, 'classic: no streaks at half speed, never a blur')
  ok(nf.streak > 0 && nfTop.streak === DRIVE_DIALS_NFS.nfsStreakMax && nfTop.blur === DRIVE_DIALS_NFS.nfsBlurPx, `nfs: streaks from ${DRIVE_DIALS_NFS.nfsStreak0}, blur ${nfTop.blur} px at top`)
  ok(speedFx(0.3, DRIVE_DIALS_NFS).streak === 0 && speedFx(0.45, DRIVE_DIALS_NFS).blur === 0, 'nfs: nothing at cruising speed')
}

// ── M326 RUSH: drift + air charge the meter, a press burns it as a burst above stock top, off road drags top down ──
{
  const RUSH = driveDialsFrom('?rush=1'), OFF = driveDialsFrom('')
  ok(RUSH.rush === 1 && OFF.rush === 0 && DRIVE_DIALS.rush === 0 && DRIVE_DIALS_NFS.rush === 0, 'rush: off by default, on with ?rush=1')
  ok(driveDialsFrom('?drive=nfs&rush=1').chase === 'nfs' && driveDialsFrom('?drive=nfs&rush=1').rush === 1, 'rush: rides on top of ?drive=nfs')
  // off: the courser input is the stock one, and airFor with no rush is the tune's own drag (bit-identical)
  const r0 = newRush(); r0.meter = 1; r0.burning = true
  const off = rushDrive(r0, true, OFF)
  ok(off.thrust === 0 && off.topMul === 1 && airFor(DARTER, off.thrust, off.topMul) === DARTER.air, 'rush off: thrust 0, topMul 1, air untouched (even off road, even with a meter)')
  tickRush(r0, { key: true, dt: STEP, drift: true, slip: 0.5, speed: 30, airborne: false, airT: 0 }, OFF)
  ok(rushPunch(r0, OFF) === 0, 'rush off: no punch')
  // top speed: run flat out for 40 s with a fixed input, read the settled speed
  const settle = (thrust: number, topMul: number, secs = 150, v0 = 0) => {
    const c = createCourser(0, 0, 0, flat); c.vz = -v0
    for (let i = 0; i < 120 * secs; i++) tickCourser(c, { throttle: 1, steer: 0, handbrake: false, dt: STEP, thrust, topMul }, flat, DARTER)
    return -c.vz
  }
  const stock = settle(0, 1), mph = (v: number) => v * 2.23694
  ok(Math.abs(mph(stock) - 112) < 1.5, `stock top ${mph(stock).toFixed(1)} mph ~ 112`)
  const rTop = settle(RUSH.rushThrust, RUSH.rushTopMul)
  ok(Math.abs(rTop - DARTER.top * RUSH.rushTopMul) < 0.6, `rush top ${mph(rTop).toFixed(1)} mph = stock x ${RUSH.rushTopMul}`)
  const offTop = settle(0, RUSH.offTopFrac)
  ok(offTop < stock * 0.8 && Math.abs(offTop - DARTER.top * RUSH.offTopFrac) < 0.6, `off-road top ${mph(offTop).toFixed(1)} mph < on-road ${mph(stock).toFixed(1)}`)
  // ── drifting fills the meter, slip-weighted; a straight line does not ──
  const c = createCourser(0, 0, 0, flat); c.vz = -25
  const rs = newRush()
  let driftT = 0
  for (let i = 0; i < 120 * 4; i++) {
    const hb = i === 10 || i === 11
    tickCourser(c, { throttle: 1, steer: i < 10 ? 0 : -0.8, handbrake: hb, dt: STEP }, flat, DARTER)
    if (c.drift) driftT += STEP
    tickRush(rs, { key: false, dt: STEP, drift: c.drift, slip: slipAngle(c), speed: Math.hypot(c.vx, c.vz), airborne: c.airborne, airT: c.airT }, RUSH)
  }
  ok(driftT > 3 && rs.meter > 0.5 && rs.meter <= 1, `a ${driftT.toFixed(1)} s drift fills the meter to ${rs.meter.toFixed(2)}`)
  const straight = newRush()
  for (let i = 0; i < 120 * 4; i++) tickRush(straight, { key: false, dt: STEP, drift: false, slip: 0, speed: 30, airborne: false, airT: 0 }, RUSH)
  ok(straight.meter === 0, 'driving straight charges nothing')
  const shallow = newRush(), deep = newRush()
  for (let i = 0; i < 120; i++) {
    tickRush(shallow, { key: false, dt: STEP, drift: true, slip: 0.13, speed: 30, airborne: false, airT: 0 }, RUSH)
    tickRush(deep, { key: false, dt: STEP, drift: true, slip: 0.6, speed: 30, airborne: false, airT: 0 }, RUSH)
  }
  ok(deep.meter > shallow.meter * 3, `slip-weighted: a deep drift ${deep.meter.toFixed(2)} > 3x a shallow one ${shallow.meter.toFixed(2)}`)
  const slow = newRush()
  for (let i = 0; i < 120; i++) tickRush(slow, { key: false, dt: STEP, drift: true, slip: 0.6, speed: 8, airborne: false, airT: 0 }, RUSH)
  ok(slow.meter === 0, 'a crawl-speed slide charges nothing')
  // ── air time charges, a short hop does not ──
  const hop = newRush(), jump = newRush()
  for (let i = 0; i < 24; i++) tickRush(hop, { key: false, dt: STEP, drift: false, slip: 0, speed: 30, airborne: true, airT: i * STEP }, RUSH)
  for (let i = 0; i < 180; i++) tickRush(jump, { key: false, dt: STEP, drift: false, slip: 0, speed: 30, airborne: true, airT: i * STEP }, RUSH)
  ok(hop.meter === 0 && jump.meter > 0.5, `air: a 0.2 s hop ${hop.meter.toFixed(2)}, a 1.5 s jump ${jump.meter.toFixed(2)}`)
  // ── the release: a full meter burns for rushTime, lifts speed above stock top, then it returns ──
  const car = createCourser(0, 0, 0, flat); car.vz = -stock
  const burst = newRush(); burst.meter = 1
  let peak = 0, burnFor = 0, punchMax = 0, held = 0
  const keyAt = (i: number) => i >= 12 && i < 20
  for (let i = 0; i < 120 * 30; i++) {
    tickRush(burst, { key: keyAt(i), dt: STEP, drift: false, slip: 0, speed: -car.vz, airborne: false, airT: 0 }, RUSH)
    const p = rushDrive(burst, false, RUSH)
    if (burst.burning) burnFor += STEP
    punchMax = Math.max(punchMax, rushPunch(burst, RUSH))
    tickCourser(car, { throttle: 1, steer: 0, handbrake: false, dt: STEP, ...p }, flat, DARTER)
    peak = Math.max(peak, -car.vz)
    if (i === 120 * 4) held = -car.vz
  }
  ok(Math.abs(burnFor - RUSH.rushTime) < 0.05, `a full meter burns ${burnFor.toFixed(2)} s (rushTime ${RUSH.rushTime})`)
  ok(mph(peak) > 112 + 8, `rush peak ${mph(peak).toFixed(1)} mph > stock 112 + 8`)
  ok(punchMax > 0.95, `the punch reaches full (${punchMax.toFixed(2)}) for the FOV / streaks`)
  ok(burst.meter === 0 && !burst.burning, 'the burst empties the meter')
  ok(held < peak && mph(-car.vz) - mph(stock) < 3, `after it, speed returns to stock top (${mph(-car.vz).toFixed(1)} mph)`)
  // the key cannot release a near-empty meter
  const low = newRush(); low.meter = RUSH.rushMin * 0.5
  tickRush(low, { key: true, dt: STEP, drift: false, slip: 0, speed: 30, airborne: false, airT: 0 }, RUSH)
  ok(!low.burning, 'below rushMin the key does nothing')
  // holding the key does not re-fire: a burst needs a fresh press
  const hold = newRush(); hold.meter = 0.3
  for (let i = 0; i < 120 * 2; i++) { tickRush(hold, { key: true, dt: STEP, drift: true, slip: 0.6, speed: 30, airborne: false, airT: 0 }, RUSH) }
  ok(!hold.burning, 'a held key releases once, never auto-fires on the refill')
}

console.log(`drive-feel: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  ✗ ' + f)
process.exit(fails.length ? 1 : 0)
