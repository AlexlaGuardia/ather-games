// BETA M554: Greg's walk to Bonn (greg-walk.ts) + its signed lines (greg-walk-lines.ts vs lark 12-11j). Run:
//   npx tsx src/app/shimmer/open/ather/greg-walk.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { walkPlan, walkStep, startWalkState, routeArc, ESCORT_SPEED, STOP_R, type WalkPlan, type WalkState } from './greg-walk'
import { WALK_LINES, type WalkTrigger } from './greg-walk-lines'
import { gregWalkPlaces } from './greg-walk-places'
import { stepWalk, startWalk, type Pt } from '../shared/folk-path'
import { WALK_SPEED as KEEPER_WALK } from '../shared/locomotion'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// ── the signed lines, word for word
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-11j.md'
if (existsSync(F)) {
  const md = readFileSync(F, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-11 in the Magii seat: ALL MAIN\.\*\*/.test(md), '12-11j is signed ALL MAIN')
  /** the MAIN rows under a trigger: the `| MAIN |` row plus the bare `| |` continuation rows after it */
  const mainOf = (id: string) => {
    const ls = md.split('\n'), k = ls.findIndex(l => l.includes(`[trigger: \`glade:${id}\``)); if (k < 0) return null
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
ok(plan.stops.map(s => s.id).join() === 'walk-3,walk-4,walk-handoff', `stops in order: ${plan.stops.map(s => s.id)}`)
const arch = { x: P.middle.x, z: P.middle.z }
ok(Math.min(...plan.route.map(p => Math.hypot(p.x - arch.x, p.z - arch.z))) > 20, 'the walk never goes to the arch (the Green\'s centre)')
const end = plan.legs[2][0]
ok(Math.hypot(end.x - P.bonn.x, end.z - P.bonn.z) < 3.5, 'the handoff spot is beside Bonn')
const s4 = plan.legs[1][plan.legs[1].length - 1]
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
  ok(ids.join() === 'walk-3,walk-4,walk-handoff', `follower: ${ids}`)
  ok(r.said.every(x => x.d <= STOP_R), 'each stop said with the keeper in range')
  ok(r.s.phase === 'done' && !r.s.letGo, 'the walk ends at Bonn (not a let-go)')
  ok(r.t < 200, `no stall (${r.t.toFixed(0)} game s)`)
}
// 2) wander: the keeper stands still for a while after 20 s -> walk-wait, then walk-wait2, then follows and the walk finishes
{
  const stay = (a: number, b: number): Policy => (t, g, me, s) => (t > a && t < b ? me : follow(4)(t, g, me, s))
  const r = sim(plan, stay(20, 45)), ids = r.said.map(x => x.id)
  ok(ids.indexOf('walk-wait') >= 0 && ids.indexOf('walk-wait2') > ids.indexOf('walk-wait'), `wander -> walk-wait then walk-wait2: ${ids}`)
  ok(ids.filter(x => x === 'walk-wait2').length === 1, 'walk-wait2 once')
  ok(ids.filter(x => !x.startsWith('walk-wait')).join() === 'walk-3,walk-4,walk-handoff', 'the stops still come, in order')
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
console.log(fails ? `${fails}/${n} FAILED` : `ALL PASS (${n})`)
if (fails) process.exit(1)
