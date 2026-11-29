// BETA M271 (Alex 11-29): "when the player turns around and faces the spirits 'if' they do this and stand there the spirits should
// walk up to and sit 2m in front of them". Run: npx tsx src/app/shimmer/open/shared/face-sit.test.ts
// 1. sitSlots: SIT.r in front, spread so no two bodies overlap, outside keeperNeed, facing her, a walled spot left out.
// 2. the live ROAMING formation with every spirit look's real trot: walk, turn to face them, stand 2 s -> every spirit 1.8-2.4 m
//    in front of her, sat (pose.sit), facing her, none overlapping; a short glance (under SIT.after) does not call them; she
//    walks off -> they get up and the roam has them again.
import { sitSlots, makeFormation, headingTo, forwardOf, SIT, FORM, type Member, type Keeper, type Vec } from './follow-formation'
import { keeperNeed } from './follow-roam'
import { makeTrot, type SpiritNav } from '../ather/spirit-trot'
import { SPIRIT_MODELS, SPIRIT_RIGS } from '../ather/spirit-models'
import { bodyRadius } from '../ather/obstacles'
import { GROWN } from '../../sprites/creature-size'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z)
const front = (k: Keeper, p: Vec) => { const f = forwardOf(k.yaw), d = dist(k, p); return d > 1e-6 ? ((p.x - k.x) * f.x + (p.z - k.z) * f.z) / d : 0 }

// ── 1. the spots
{ const k: Keeper = { x: 3, z: -2, yaw: 0.7 }
  for (const r of [0.25, 0.5, 0.8]) {
    const team: Member[] = ['a', 'b', 'c'].map(id => ({ id, kind: 'spirit' as const, r }))
    const s = sitSlots(k, team), ps = team.map(m => s[m.id])
    ok(ps.every(Boolean), `r ${r}: a spot each`)
    ok(ps.every(p => dist(p, k) >= keeperNeed(r) && dist(p, k) >= SIT.r - 1e-9 && dist(p, k) <= 2.4), `r ${r}: ${ps.map(p => dist(p, k).toFixed(2)).join(', ')} m off, outside keeperNeed ${keeperNeed(r).toFixed(2)}`)
    ok(ps.every(p => front(k, p) > 0.5), `r ${r}: every spot in front of her (within 60 deg)`)
    ok(ps.every((p, i) => ps.every((q, j) => i === j || dist(p, q) >= 2 * r + SIT.gap - 1e-6)), `r ${r}: no two overlap`)
    ok(ps.every(p => p.sit && p.look && Math.abs(wrap(p.face - headingTo(p, k))) < 1e-9), `r ${r}: sat, facing her`)
  }
  const one = sitSlots(k, [{ id: 'a', kind: 'spirit', r: 0.4 }]).a, f = forwardOf(k.yaw)
  ok(Math.abs(one.x - (k.x + f.x * SIT.r)) < 1e-9 && Math.abs(one.z - (k.z + f.z * SIT.r)) < 1e-9, 'one spirit sits straight ahead')
  // left to right as they stand: the one on her right gets the right-hand spot (no crossing on the way up)
  const at = new Map<string, Vec>([['L', { x: 3 - 4, z: -2 }], ['R', { x: 3 + 4, z: -2 }]]), rt = { x: Math.cos(k.yaw), z: -Math.sin(k.yaw) }
  const lr = sitSlots(k, [{ id: 'R', kind: 'spirit', r: 0.4 }, { id: 'L', kind: 'spirit', r: 0.4 }], id => at.get(id))
  const side = (p: Vec) => (p.x - k.x) * rt.x + (p.z - k.z) * rt.z
  ok(side(lr.R) > side(lr.L), 'ordered by where they stand (right stays right)')
  { const bed = (x: number, z: number) => dist({ x, z }, { x: k.x + forwardOf(k.yaw).x * SIT.r, z: k.z + forwardOf(k.yaw).z * SIT.r }) < 0.9
    const team: Member[] = ['a', 'b', 'c'].map(id => ({ id, kind: 'spirit' as const, r: 0.45, blocked: bed })), s = sitSlots(k, team), ps = team.map(m => s[m.id])
    ok(ps.every(Boolean) && ps.every(p => !bed(p.x, p.z) && dist(p, k) >= SIT.r - 1e-9 && dist(p, k) <= SIT.far + 1e-9 && front(k, p) > 0.4)
      && ps.every((p, i) => ps.every((q, j) => i === j || dist(p, q) >= 0.9 + SIT.gap - 1e-6)), `a bed on the spot ahead: all three still sit, moved round it (${ps.map(p => p ? dist(p, k).toFixed(2) + '/' + front(k, p).toFixed(2) : 'none').join(', ')})`) }
  const wall = sitSlots(k, [{ id: 'a', kind: 'spirit', r: 0.4, blocked: (x, z) => front(k, { x, z }) > 0 && dist(k, { x, z }) > 1 }]).a
  ok(!wall, 'a spot behind a wall from her is left out (she stays where she is)')
}

// ── 1b. the stand is timed in real seconds: a 3 fps phone (dt 0.33, the formation's own clock capped at 0.1 a tick) calls them in ~1.2 s
{ const team: Member[] = ['a', 'b'].map((id, i) => ({ id, kind: 'spirit' as const, r: 0.4 })), at = new Map<string, Vec>([['a', { x: -1, z: 5 }], ['b', { x: 1, z: 5 }]])
  const f = makeFormation(() => team, id => at.get(id), { roam: true }), k: Keeper = { x: 0, z: 0, yaw: Math.PI }
  let n = 0; for (; n < 30 && !f.state().sitting; n++) f.tick(k, 1 / 3)
  ok(f.state().sitting && n * (1 / 3) <= SIT.after + 0.7, `3 fps: sat after ${(n / 3).toFixed(2)} s of real time (SIT.after ${SIT.after})`) }

// ── 2. the live roaming formation, the real trot, every spirit look
const looks = [...Object.entries(SPIRIT_MODELS), ...Object.entries(SPIRIT_RIGS).map(([s, L]) => [`${s} (rig)`, L] as const)].filter(([, L]) => !!L)
for (const [tag, L] of looks) {
  const sp = tag.split(' ')[0] as keyof typeof GROWN, r = bodyRadius(GROWN[sp] ?? { height: 0.5 })
  const team: Member[] = [{ id: 'a', kind: 'spirit', r, temper: 0.2 }, { id: 'b', kind: 'spirit', r, temper: 0.5 }, { id: 'c', kind: 'spirit', r, temper: 0.9 }]
  const where = new Map<string, Vec>(), f = makeFormation(() => team, id => where.get(id), { roam: true }), k: Keeper = { x: 0, z: 0, yaw: 0 }
  const nav: SpiritNav = { home: { x: 0, z: 0 }, rMin: 0.9, rMax: 1.5, blocked: () => false, roam: { maxLeg: 4, away: 2 }, perch: { y: 0.5 } }
  const trots = team.map((m, i) => { const t = makeTrot(nav, 3 + i * 5, L!.trot); t.follow(() => ({ ...k, slot: f.last().slots[m.id] })); return t })
  const step = (n: number, walk = 0) => { for (let i = 0; i < n; i++) { if (walk) { const fw = forwardOf(k.yaw); k.x += fw.x * walk / 60; k.z += fw.z * walk / 60 } f.tick(k, 1 / 60); trots.forEach((t, j) => { const p = t.pose(); const q = t.step(1 / 60); void p; where.set(team[j].id, { x: q.x, z: q.z }) }) } }
  step(60 * 3); step(60 * 4, 3)                         // settle, walk 12 m down -z
  const mid0 = () => { const ps = [...where.values()]; return { x: ps.reduce((a, p) => a + p.x, 0) / ps.length - k.x, z: ps.reduce((a, p) => a + p.z, 0) / ps.length - k.z } }
  for (let i = 0; i < 180; i++) { const c = mid0(); k.yaw = Math.atan2(c.x, c.z); step(1) }   // stop, her back to them 3 s
  ok(!f.state().sitting, `${tag}: her back to them, nobody comes to sit`)
  const mid = () => { const ps = [...where.values()]; return { x: ps.reduce((a, p) => a + p.x, 0) / ps.length - k.x, z: ps.reduce((a, p) => a + p.z, 0) / ps.length - k.z } }
  { const c = mid(); k.yaw = Math.atan2(-c.x, -c.z) }   // she turns round to face them (forward = (-sin yaw, -cos yaw))
  step(30)                                               // and stands 0.5 s: a glance, not yet
  ok(f.state().facing && !f.state().sitting && !team.some(m => f.last().slots[m.id]?.sit), `${tag}: a 0.5 s glance does not call them (facing ${f.state().facing}, layout ${f.state().layout}, ${[...where.values()].map(p => `${(p.x - k.x).toFixed(1)},${(p.z - k.z).toFixed(1)}`).join(' ')}, yaw ${k.yaw.toFixed(2)})`)
  step(60 * 5.5)                                         // stands on: 6 s faced in all (1.2 s + the walk up from ~10 m + the sit)
  const ps = trots.map(t => t.pose()), d = ps.map(p => dist(p, k))
  ok(f.state().sitting, `${tag}: faced and stood -> sitting`)
  const sitSpots = Object.fromEntries(team.map(m => [m.id, { ...f.last().slots[m.id] }]))
  ok(d.every(x => x >= 1.8 && x <= 2.4), `${tag}: every spirit 1.8-2.4 m off (${d.map(x => x.toFixed(2)).join(', ')})`)
  ok(ps.every(p => front(k, p) > 0.5), `${tag}: every spirit in front of her, within 60 deg (${ps.map(p => front(k, p).toFixed(2)).join(', ')})`)
  ok(ps.every(p => p.sit > 0.6), `${tag}: every spirit sat (${ps.map(p => p.sit.toFixed(2)).join(', ')})`)
  ok(ps.every(p => Math.abs(wrap(p.yaw - Math.atan2(k.x - p.x, k.z - p.z))) < 0.3), `${tag}: facing her`)
  ok(ps.every((p, i) => ps.every((q, j) => i === j || dist(p, q) >= 2 * r)), `${tag}: no two bodies overlap`)
  step(60 * 3)                                            // and they stay
  ok(f.state().sitting && trots.every(t => t.pose().sit > 0.6), `${tag}: still sat 3 s on`)
  k.yaw += 0.2; step(60)                                  // a glance about: nobody shuffles
  ok(team.every(m => dist(f.last().slots[m.id], sitSpots[m.id]) < 1e-9), `${tag}: a 0.2 rad glance about leaves their spots`)
  // Alex 11-29: "once they reach the player the camera shouldnt matter.. they wait on either the player to click them or the player
  // moves out of the radius": turning in place never moves nor frees them; out of the 2 m circle they get up
  const yawSat = k.yaw - 0.2, pose0 = trots.map(t => t.pose())
  const unmoved = () => f.state().sitting && team.every(m => dist(f.last().slots[m.id], sitSpots[m.id]) < 1e-9) && trots.every((t, j) => dist(t.pose(), pose0[j]) < 0.05 && t.pose().sit > 0.6)
  const drift = () => trots.map((t, j) => dist(t.pose(), pose0[j]).toFixed(2) + '/' + t.pose().sit.toFixed(2)).join(', ')
  k.yaw = yawSat + Math.PI / 2; step(60 * 3)              // she turns 90 deg in place
  ok(unmoved(), `${tag}: turned 90 deg in place -> still sat, unmoved (${drift()})`)
  k.yaw = yawSat + Math.PI; step(60 * 3)                  // her back to them, in place
  ok(unmoved(), `${tag}: her back to them in place -> still sat, unmoved (${drift()})`)
  step(30, 3)                                              // she steps 1.5 m off, away from them (inside the circle)
  ok(f.state().sitting && team.every(m => f.last().slots[m.id]?.sit), `${tag}: 1.5 m off -> still sat (inside SIT.moved ${SIT.moved})`)
  step(20, 3); step(30)                                    // 2.5 m off: out of the circle
  ok(!f.state().sitting && !team.some(m => f.last().slots[m.id]?.sit), `${tag}: 2.5 m off -> out of the circle, no sit spots`)
  step(60, 3)                                              // and walks on: up again
  const after = trots.map(t => t.pose())
  ok(!f.state().sitting && !team.some(m => f.last().slots[m.id]?.sit), `${tag}: walked off -> no sit spots`)
  ok(after.every(p => p.sit < 0.3), `${tag}: walked off -> up again (${after.map(p => p.sit.toFixed(2)).join(', ')})`)
  step(60 * 3, 3); step(60)                               // and the roam has them again
  ok(trots.every(t => dist(t.pose(), k) < 16), `${tag}: walked off -> they came along (${trots.map(t => dist(t.pose(), k).toFixed(1)).join(', ')} m)`)
  // she faces them again, they sit, and she walks STRAIGHT AT the one sat ahead of her (4 m/s): she gets up and out of the way, no
  // body ever inside the keeper's (r + FORM.keeperR). The roam's 1.5 m margin (follow-roam 6) is for spirits on their roam spots
  // (2.6 m + r out); a sitter starts 2 m off by Alex's ask, so the bound here is the bodies'.
  { const c = mid(); k.yaw = Math.atan2(-c.x, -c.z) }
  step(60 * 6)
  ok(f.state().sitting, `${tag}: faced again -> sat again`)
  let near = Infinity
  for (let i = 0; i < 90; i++) { step(1, 4); for (const t of trots) near = Math.min(near, dist(t.pose(), k)) }
  ok(near >= r + FORM.keeperR, `${tag}: walking straight through the sitters, no body inside hers (min ${near.toFixed(2)} m >= ${(r + FORM.keeperR).toFixed(2)})`)
}

console.log(`face-sit: ${pass} pass, ${fails.length} fail`)
for (const m of fails) console.log('  FAIL ' + m)
if (fails.length) process.exit(1)
