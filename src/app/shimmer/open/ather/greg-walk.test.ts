// BETA M554: Greg's walk to Bonn (greg-walk.ts) + its signed lines (greg-walk-lines.ts vs lark 12-11j + 12-11l). Run:
//   npx tsx src/app/shimmer/open/ather/greg-walk.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { walkPlan, handSpot, HAND_SIDE, HAND_BACK, walkEndsAtDone, walkStep, startWalkState, routeArc, homeWay, gladeTalkPick, ESCORT_SPEED, STOP_R, SETOFF_CUE, HANDOFF_AFTER, BONN_SENT_REACH, type WalkPlan, type WalkState } from './greg-walk'
import { TTL } from '../shared/hud-say'
import { PICK_REACH } from '../shared/aim-pick'
import { GREG_E_REACH } from './glade-cluster'
import { WALK_LINES, type WalkTrigger } from './greg-walk-lines'
import { gregWalkPlaces, walkFree, slideFree, nearestFree, FENCE_CLEAR } from './greg-walk-places'
import { gladeGarden, gladeWhere } from './glade-cluster'
import { stepWalk, startWalk, type Pt } from '../shared/folk-path'
import { WALK_SPEED as KEEPER_WALK } from '../shared/locomotion'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// ── the signed lines, word for word
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-11j.md', FL = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-11l.md'
if (existsSync(F) && existsSync(FL)) {
  const mdJ = readFileSync(F, 'utf8'), mdL = readFileSync(FL, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-11 in the Magii seat: ALL MAIN\.\*\*/.test(mdJ), '12-11j is signed ALL MAIN')
  ok(/^\*\*SIGNED by Alex 2026-12-11 in the Magii seat: ALL MAIN\.\*\*/.test(mdL), '12-11l is signed ALL MAIN')
  /** walk-1 + walk-2: lark 12-11l (replaces 12-11j's two); the rest: 12-11j */
  const fileOf = (id: string) => (id === 'walk-1' || id === 'walk-2' ? mdL : mdJ)
  /** the MAIN rows under a trigger: the `| MAIN |` row plus the bare `| |` continuation rows after it */
  const mainOf = (id: string) => {
    const ls = fileOf(id).split('\n'), k = ls.findIndex(l => l.includes(`[trigger: \`glade:${id}\``)); if (k < 0) return null
    const out: string[] = []; let on = false
    for (const l of ls.slice(k + 1)) {
      if (l.startsWith('| MAIN |')) on = true
      else if (on && !l.startsWith('| |')) break
      if (on) out.push(l.split(' | ')[1].replace(/ \|$/, '').replace(/^GREG: /, ''))
    }
    return out
  }
  for (const id of Object.keys(WALK_LINES) as WalkTrigger[]) ok(JSON.stringify(mainOf(id)) === JSON.stringify(WALK_LINES[id]), `${id} = MAIN word for word (${JSON.stringify(mainOf(id))})`)
  ok(!Object.values(WALK_LINES).flat().some(l => /[—;]/.test(l)), 'no em dash, no semicolon')
} else console.log('(canon file not on this box: the word-for-word leg skipped)')

// ── the plan in the real Glade
const P = gregWalkPlaces(), plan = walkPlan(P)
ok(plan.stops.map(s => s.id).join() === 'walk-1,walk-2,walk-3,walk-4,walk-handoff', `stops in order: ${plan.stops.map(s => s.id)}`)
// walk-1 (12-11l): on his road OUT of his garden, gesturing at open valley ground (no garden, not the Green); walk-2: no prop
const st1 = plan.legs[0][plan.legs[0].length - 1], l1 = plan.stops[0].look!
ok(!!P.open && !gladeGarden(st1.x, st1.z) && gladeWhere(st1.x, st1.z) === 'the path', `walk-1 stands on the path past his garden (${gladeWhere(st1.x, st1.z)})`)
ok(!!l1 && gladeWhere(l1.x, l1.z) === 'the valley' && !gladeGarden(l1.x, l1.z), 'walk-1 looks at open Glade ground')
ok(plan.stops[1].look === null, 'walk-2 needs no prop (he faces the keeper)')
const stopAt = plan.legs.map(l => l[l.length - 1])
ok(stopAt.slice(0, 3).every((p, k) => k === 0 || Math.hypot(p.x - stopAt[k - 1].x, p.z - stopAt[k - 1].z) > 25), `walk-1/2/3 stand apart: ${stopAt.slice(0, 3).map(p => `${p.x.toFixed(0)},${p.z.toFixed(0)}`)}`)
// no open ground given -> no walk-1, walk-2 still comes
ok(walkPlan({ ...P, open: undefined }).stops.map(s => s.id).join() === 'walk-2,walk-3,walk-4,walk-handoff', 'no open ground: walk-1 dropped, the rest stand')
const arch = { x: P.middle.x, z: P.middle.z }
ok(Math.min(...plan.route.map(p => Math.hypot(p.x - arch.x, p.z - arch.z))) > 20, 'the walk never goes to the arch (the Green\'s centre)')
const end = plan.legs[plan.legs.length - 1][0]
ok(Math.hypot(end.x - P.bonn.x, end.z - P.bonn.z) < 3.5, 'the handoff spot is beside Bonn')
const s4 = plan.legs[plan.legs.length - 2][plan.legs[plan.legs.length - 2].length - 1]
ok(Math.hypot(s4.x - P.bonn.x, s4.z - P.bonn.z) < 25, 'walk-4: Bonn in sight (under 25 m)')
const len = plan.route.slice(1).reduce((a, p, k) => a + Math.hypot(p.x - plan.route[k].x, p.z - plan.route[k].z), 0)
ok(len > 150 && len < 420, `the route is a walk, not a jump (${len.toFixed(0)} m)`)
ok(ESCORT_SPEED < KEEPER_WALK, 'Greg walks a little under the keeper\'s walk')

// ── simulate: Greg walks the legs; the keeper follows a policy
type Policy = (t: number, greg: Pt, me: Pt, s: WalkState) => Pt
function sim(plan: WalkPlan, policy: Policy, maxT = 400, dt = 0.05) {
  let s = startWalkState(), w = startWalk(plan.route[0], 0), me: Pt = { x: plan.route[0].x + 3, z: plan.route[0].z }, leg = -1, t = 0
  const said: { id: WalkTrigger; t: number; atStop: number; d: number }[] = []
  for (; t < maxT && s.phase !== 'done'; t += dt) {
    me = policy(t, w, me, s)
    const out = walkStep(plan, s, { greg: w, keeper: me, atStop: leg === s.i }, dt, id => WALK_LINES[id].length)
    for (const id of out.say) said.push({ id, t, atStop: s.i, d: Math.hypot(me.x - w.x, me.z - w.z) })
    const i = s.i; s = out.s
    if (!out.hold && s.phase === 'walk') {
      if (leg !== -2 - i && leg !== i) { w = { ...w, leg: 0 }; leg = -2 - i }
      const r = stepWalk(w, plan.legs[i], dt, ESCORT_SPEED); w = r; if (r.done) leg = i
    }
  }
  return { s, said, t, w, me }
}
const follow = (gap: number): Policy => (_t, g, me) => { const d = Math.hypot(g.x - me.x, g.z - me.z); if (d <= gap) return me; const k = Math.min(1, (KEEPER_WALK * 0.05) / d); return { x: me.x + (g.x - me.x) * k, z: me.z + (g.z - me.z) * k } }
// 1) a follower 4 m behind: every stop once, in order, the handoff last
{
  const r = sim(plan, follow(4)), ids = r.said.map(x => x.id)
  ok(ids.join() === 'walk-1,walk-2,walk-3,walk-4,walk-handoff', `follower: ${ids}`)
  ok(r.said.every(x => x.d <= STOP_R), 'each stop said with the keeper in range')
  ok(r.s.phase === 'done' && !r.s.letGo, 'the walk ends at Bonn (not a let-go)')
  ok(r.t < 200, `no stall (${r.t.toFixed(0)} game s)`)
  // M554 s7 (walk 8 N3): the handoff a beat after walk-4: walk-4's line has left the log (chat TTL) before the handoff prints
  const w4 = r.said.find(x => x.id === 'walk-4')!, wh = r.said.find(x => x.id === 'walk-handoff')!
  ok(wh.t - w4.t >= HANDOFF_AFTER - 0.06 && wh.t - w4.t >= TTL.chat, `handoff ${(wh.t - w4.t).toFixed(1)} game s after walk-4 (>= chat TTL ${TTL.chat})`)
  ok(wh.t - w4.t < TTL.chat + 4, `...and not a dead wait (${(wh.t - w4.t).toFixed(1)} s)`)
}
// M554 s7 (walk 8 N2): the set-off cue: his first SETOFF_CUE game s he stands, faces the keeper and waves; then he walks
{
  const at = plan.route[0], me = { x: at.x + 3, z: at.z }
  let s = startWalkState(), cues = 0, t = 0, walked = false
  for (; t < 5 && !walked; t += 0.05) { const o = walkStep(plan, s, { greg: at, keeper: me, atStop: false }, 0.05); s = o.s; if (o.cue) { cues++; ok(o.hold && o.face === 'keeper', 'cue: he holds, facing the keeper') } else walked = !o.hold }
  ok(cues > 0 && Math.abs(cues * 0.05 - SETOFF_CUE) < 0.11, `set-off cue lasts SETOFF_CUE (${(cues * 0.05).toFixed(2)} s)`)
  ok(walked && t < SETOFF_CUE + 0.2, 'then he walks off')
  ok(SETOFF_CUE >= 1 && SETOFF_CUE <= 2.5, 'the cue is a beat, not a wait')
}
// M554 s7 (walk 8 N5): round Bonn while sent to her, E is hers (the prompt read `E · talk to Greg` at 7 m off her after the handoff)
{
  const after = gladeTalkPick({ sentToBonn: true, gregSeated: false, walking: false, touring: false })
  ok(!after.greg, 'sent to Bonn, Greg off his bench (handed over, heading home): no E on Greg')
  ok(after.bonnReach === BONN_SENT_REACH && 7 - 0.45 <= BONN_SENT_REACH && 7 - 0.45 > PICK_REACH, `Bonn's reach covers walk 8's 7 m (${BONN_SENT_REACH} m; default ${PICK_REACH})`)
  ok(BONN_SENT_REACH > GREG_E_REACH, 'Bonn reaches further than Greg would')
  ok(!gladeTalkPick({ sentToBonn: true, gregSeated: false, walking: true, touring: false }).greg, 'walking you: no E on Greg')
  ok(gladeTalkPick({ sentToBonn: true, gregSeated: true, walking: false, touring: false }).greg, 'sent, Greg back on his bench: E on him again (M553 re-talk)')
  const before = gladeTalkPick({ sentToBonn: false, gregSeated: true, walking: false, touring: false })
  ok(before.greg && before.bonnReach === undefined, 'not sent: Greg as before, Bonn the default reach')
  ok(!gladeTalkPick({ sentToBonn: false, gregSeated: true, walking: false, touring: true }).greg, 'on his tour: no E on Greg (as before)')
}
// 2) wander: the keeper stands still for a while after 20 s -> walk-wait, then walk-wait2, then follows and the walk finishes
{
  const stay = (a: number, b: number): Policy => (t, g, me, s) => (t > a && t < b ? me : follow(4)(t, g, me, s))
  const r = sim(plan, stay(20, 45)), ids = r.said.map(x => x.id)
  ok(ids.indexOf('walk-wait') >= 0 && ids.indexOf('walk-wait2') > ids.indexOf('walk-wait'), `wander -> walk-wait then walk-wait2: ${ids}`)
  ok(ids.filter(x => x === 'walk-wait2').length === 1, 'walk-wait2 once')
  ok(ids.filter(x => !x.startsWith('walk-wait')).join() === 'walk-1,walk-2,walk-3,walk-4,walk-handoff', 'the stops still come, in order')
}
// 3) run ahead: the keeper runs the route at 6.5 m/s to Bonn: let go, no wait line, no stall
{
  let k = 0
  const run: Policy = (_t, _g, me) => { const tgt = plan.route[Math.min(k, plan.route.length - 1)], d = Math.hypot(tgt.x - me.x, tgt.z - me.z); if (d < 1 && k < plan.route.length - 1) k++; const st = Math.min(d, 6.5 * 0.05); return d ? { x: me.x + ((tgt.x - me.x) / d) * st, z: me.z + ((tgt.z - me.z) / d) * st } : me }
  const r = sim(plan, run), ids = r.said.map(x => x.id)
  ok(!ids.includes('walk-wait') && !ids.includes('walk-wait2'), `run-ahead: no wait-up (${ids})`)
  ok(r.s.phase === 'done' && r.s.letGo, 'run-ahead: Greg lets them go')
  ok(Math.hypot(r.me.x - P.bonn.x, r.me.z - P.bonn.z) < 6 || routeArc(plan.route, r.me) > routeArc(plan.route, r.w), 'run-ahead: the keeper is on at Bonn')
}
// ── M554 s3: home the way he came, only the part he walked (s2 reversed the whole route: a let-go near his bench sent him to Bonn and back)
{
  const plan = walkPlan(gregWalkPlaces()), R = plan.route, len = (ps: Pt[]) => ps.slice(1).reduce((a, q, k) => a + Math.hypot(q.x - ps[k].x, q.z - ps[k].z), 0)
  const early = homeWay(R, { x: R[1].x + 0.3, z: R[1].z + 0.2 })
  ok(early.length <= 2 && early[early.length - 1] === R[0] && len(early) < 40, `homeWay: let go near his bench -> a short way back to the start (${early.length} pts, ${len(early).toFixed(0)} m)`)
  const end = homeWay(R, R[R.length - 1])
  ok(end.length === R.length - 1 && end[0] === R[R.length - 2] && end[end.length - 1] === R[0], 'homeWay: from beside Bonn -> the whole route back')
  const mid = R[Math.floor(R.length / 2)], hm = homeWay(R, mid)
  ok(hm[hm.length - 1] === R[0] && hm.every(q => R.indexOf(q) <= R.indexOf(mid)), 'homeWay: from halfway -> only the points before him, toward his start')
}
// ── M554 (walk 8 N8): the way into Bonn's garden keeps off a fence standing on it (fences are drawn, not solid)
{
  const P0 = gregWalkPlaces(), base = walkPlan(P0), legsN = base.legs.length
  const s4 = base.legs[legsN - 2].at(-1)!, hand = base.legs[legsN - 1].at(-1)!
  // a fence laid ON the straight line from walk-4 to the handoff (walk 8: the rails ran 0.1-1 m off it)
  const fence: Pt[] = []; for (let t = 0.1; t <= 0.75; t += 0.12) fence.push({ x: s4.x + (hand.x - s4.x) * t, z: s4.z + (hand.z - s4.z) * t })
  fence.push(s4)   // and a piece right on the walk-4 stop
  const free = walkFree(fence, () => true)
  ok(!free(s4.x, s4.z) && free(s4.x + 50, s4.z), 'walkFree: a fence piece blocks within FENCE_CLEAR, open ground is clear')
  const plan = walkPlan(gregWalkPlaces(undefined, free)), tail = [plan.legs[legsN - 2].at(-1)!, ...plan.legs[legsN - 1]]
  let minD = Infinity
  for (let i = 0; i + 1 < tail.length; i++) for (let t = 0; t <= 1; t += 0.02) { const x = tail[i].x + (tail[i + 1].x - tail[i].x) * t, z = tail[i].z + (tail[i + 1].z - tail[i].z) * t; for (const f of fence) minD = Math.min(minD, Math.hypot(f.x - x, f.z - z)) }
  ok(minD >= FENCE_CLEAR - 0.05, `walk-4 -> handoff keeps ${FENCE_CLEAR} m off the fence (min ${minD.toFixed(2)} m)`)
  const s4b = plan.legs[legsN - 2].at(-1)!, corner = P0.bonnRoad[0]
  ok(free(s4b.x, s4b.z) && Math.hypot(s4b.x - corner.x, s4b.z - corner.z) < Math.hypot(s4.x - corner.x, s4.z - corner.z), 'walk-4 stop on the rails slides back toward her road corner, onto clear ground')
  ok(plan.stops.map(s => s.id).join() === base.stops.map(s => s.id).join(), 'same stops in the same order')
  const hb = plan.legs[legsN - 1].at(-1)!
  ok(Math.abs(Math.hypot(hb.x - P0.bonn.x, hb.z - P0.bonn.z) - Math.hypot(HAND_SIDE, HAND_BACK)) < 0.01, 'the handoff spot (clear) stays at her shoulder')
  ok(JSON.stringify(walkPlan(gregWalkPlaces(undefined, () => true))) === JSON.stringify(base), 'all clear = the plan as built')
  // the helpers
  const wall = (x: number, z: number) => !(x > -1 && x < 1 && z > -1 && z < 1)
  const q = nearestFree(wall, { x: 0, z: 0 }); ok(wall(q.x, q.z) && Math.hypot(q.x, q.z) <= 1.5, `nearestFree: out of a 2 m box by its nearest side (${q.x.toFixed(2)},${q.z.toFixed(2)})`)
  ok(nearestFree(wall, { x: 5, z: 5 }).x === 5, 'nearestFree: a clear point stays')
  const sl = slideFree(wall, { x: 0, z: 0 }, { x: 0, z: -10 }); ok(sl.x === 0 && sl.z <= -1 && sl.z > -1.3, 'slideFree: slides straight back toward `back`')
}
// ── M554 N7 (walk 9 N3, Alex 12-12): Greg hands over BESIDE Bonn, so the keeper behind him sees her
{
  const P0 = gregWalkPlaces(), plan = walkPlan(P0), legsN = plan.legs.length
  const s4 = plan.legs[legsN - 2].at(-1)!, hand = plan.legs[legsN - 1].at(-1)!, B = P0.bonn
  const L = Math.hypot(B.x - s4.x, B.z - s4.z), ux = (B.x - s4.x) / L, uz = (B.z - s4.z) / L
  const across = Math.abs((hand.x - B.x) * -uz + (hand.z - B.z) * ux), along = (hand.x - B.x) * ux + (hand.z - B.z) * uz
  ok(Math.abs(across - HAND_SIDE) < 0.01 && Math.abs(along + HAND_BACK) < 0.01, `handoff at her shoulder: ${across.toFixed(2)} m across his way in, ${(-along).toFixed(2)} m back toward it`)
  // the keeper 4 m behind him on his last stretch: Greg stands clear of the sight line from the keeper to Bonn
  const tail = [s4, ...plan.legs[legsN - 1]]; let K = tail[0], acc = 0
  for (let i = tail.length - 1; i > 0; i--) { const d = Math.hypot(tail[i].x - tail[i - 1].x, tail[i].z - tail[i - 1].z); if (acc + d >= 4) { const t = (4 - acc) / d; K = { x: tail[i].x + (tail[i - 1].x - tail[i].x) * t, z: tail[i].z + (tail[i - 1].z - tail[i].z) * t }; break } acc += d }
  const segD = (p: Pt, a: Pt, b: Pt) => { const vx = b.x - a.x, vz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz))); return Math.hypot(a.x + vx * t - p.x, a.z + vz * t - p.z) }
  ok(segD(hand, K, B) >= 0.8, `Greg ${segD(hand, K, B).toFixed(2)} m off the keeper's line to Bonn (>= 0.8: she is in sight past him; walk 9: 0 m, on it)`)
  const blockedR = (x: number, z: number) => !(x - B.x > 0.5)   // the +1 side blocked -> the other side
  const h2 = handSpot(B, s4, (x, z) => blockedR(x, z) ? false : true), h1 = handSpot(B, s4)
  ok(Math.hypot(h1.x - B.x, h1.z - B.z) > 1.7 && (h2.x !== h1.x || !blockedR(h1.x, h1.z)), 'handSpot: a blocked side gives the other shoulder')
}
// smalls 12-12b: he stays beside Bonn through her welcome (the page ends the walk once she is heard); a let-go walk ends at once
ok(!walkEndsAtDone({ ...startWalkState(), phase: 'done' }) && walkEndsAtDone({ ...startWalkState(), phase: 'done', letGo: true }), 'a walk that reached its handoff keeps Greg at her shoulder; a let-go ends')
{ const k = 2.8, D = Math.hypot(HAND_SIDE, HAND_BACK), r = Math.PI / 6, deg = Math.atan2(D * Math.sin(r), k + D * Math.cos(r)) * 180 / Math.PI
  ok(deg >= 12 && D < 3, `from a keeper 2.8 m off her, 30 deg round from him, Greg stands ${deg.toFixed(1)} deg off her line (>= 12), ${D.toFixed(2)} m from her (< 3)`) }
console.log(fails ? `${fails}/${n} FAILED` : `ALL PASS (${n})`)
if (fails) process.exit(1)
