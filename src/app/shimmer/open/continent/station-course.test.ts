// M431: the Station course v2 (a loop path, 3 spots in order, plates per spot, mobile plates on loops). PURE.
// Run: npx tsx src/app/shimmer/open/continent/station-course.test.ts
import { courseAt, startRun, stepRun, runFinished, hitPlate, missedPlates, plateAt, PLATE_COUNT, courseBoxes, courseOBoxes, coursePieces, isCoursePiece, COURSE_KIND, MOVER_RU, MOVER_PERIOD } from './station-course'
import { scoredTime, COURSE_PAR } from '../shared/spine'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

for (const [fx, fz] of [[1, 0], [0, -1], [Math.SQRT1_2, Math.SQRT1_2]] as const) {
  const c = courseAt(100, -40, fx, fz)
  const uv = (x: number, z: number) => [(x - c.x) * fx + (z - c.z) * fz, (x - c.x) * -fz + (z - c.z) * fx]
  const spots = c.gates.filter(g => g.kind === 'spot')
  ok(c.gates[0].kind === 'start' && c.gates[c.gates.length - 1].kind === 'finish', 'start first, finish last')
  ok(spots.length === 3 && spots.map(g => g.n).join() === '1,2,3', `three spots numbered in order (${spots.map(g => g.n)})`)
  const fin = c.gates[c.gates.length - 1]
  ok(Math.hypot(fin.x - c.gates[0].x, fin.z - c.gates[0].z) < 1e-9, 'the path loops back: the finish is the start gate')
  // the path: closed, passes through every spot in order
  const P = c.path
  ok(P.length > 4 && Math.hypot(P[0].x - P[P.length - 1].x, P[0].z - P[P.length - 1].z) < 1e-9, 'the path is a closed loop')
  let last = -1
  for (const g of spots) {
    const k = P.findIndex(q => Math.hypot(q.x - g.x, q.z - g.z) < 1e-6)
    ok(k > last, `the path reaches spot ${g.n} after the one before (${k} > ${last})`); last = k
  }
  let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)
  ok(len > 80 && len < 140, `path ${len.toFixed(0)} m`)
  // a clean run at a 6 m/s jog + ~1.2 s a plate must beat par, with margin; a walk (4.2 m/s) that misses 2 plates must not
  ok(scoredTime(len / 6 + PLATE_COUNT * 1.2, 0) < COURSE_PAR - 5, `clean run ${(len / 6 + PLATE_COUNT * 1.2).toFixed(1)} s under par ${COURSE_PAR}`)
  ok(scoredTime(len / 4.2 + PLATE_COUNT * 2, 2) > COURSE_PAR, 'a slow walk that misses two plates is over par')
  // every piece inside the strip the cut levels (u -8..71, |v| <= 9.5)
  const inStrip = (x: number, z: number) => { const [u, v] = uv(x, z); return u >= -8 && u <= 71 && Math.abs(v) <= 9.5 + 1e-9 }
  ok([...c.gates, ...c.plates, ...P, c.spawn].every(q => inStrip(q.x, q.z)), 'every piece on the strip')
  // plates: a few per spot, each facing its spot, at least one mobile per spot
  for (const g of spots) {
    const mine = c.plates.filter(p => p.spot === g.n)
    ok(mine.length >= 2 && mine.some(p => p.loop) && mine.some(p => !p.loop), `spot ${g.n}: ${mine.length} plates, standing + mobile`)
    for (const p of mine) {
      const d = Math.hypot(p.x - g.x, p.z - g.z)
      ok(d > 4 && d < 18, `plate ${p.id} ${d.toFixed(1)} m from spot ${g.n}`)
      ok(Math.abs(Math.sin(p.yaw) - (g.x - p.x) / d) < 1e-6 && Math.abs(Math.cos(p.yaw) - (g.z - p.z) / d) < 1e-6, `plate ${p.id} faces its spot`)
      // no other spot's plate is nearer to this spot's line of fire start than its own... simpler: plates sit nearer their own spot
      for (const h of spots) if (h !== g) ok(Math.hypot(p.x - h.x, p.z - h.z) > d - 1e-9, `plate ${p.id} is nearest its own spot ${g.n}`)
    }
  }
  ok(c.plates.length === PLATE_COUNT && c.plates.filter(p => p.loop).length === 3, 'nine plates, three mobile')
  // mobile plates move, and come back round their loop after one period
  for (const p of c.plates) {
    const a = plateAt(p, 10), b = plateAt(p, 10.8)
    if (!p.loop) { ok(a.x === p.x && a.z === p.z && b.x === p.x, `standing plate ${p.id} stays put`); continue }
    ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.3, `mobile plate ${p.id} moves (${Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)} m in 0.8 s)`)
    const e = plateAt(p, 10 + p.loop.period)
    ok(Math.hypot(a.x - e.x, a.z - e.z) < 1e-6, `mobile plate ${p.id} closes its loop`)
    for (let k = 0; k < 16; k++) { const q = plateAt(p, k * p.loop.period / 16); ok(inStrip(q.x, q.z), `mobile plate ${p.id} stays on the strip`) }
  }
  // the spawn: behind the start gate (outside it, so standing there starts nothing), facing down the course
  { const [u, v] = uv(c.spawn.x, c.spawn.z), g0 = c.gates[0]
    ok(Math.abs(u + 7) < 1e-9 && Math.abs(v + 1.5) < 1e-9 && Math.hypot(c.spawn.x - g0.x, c.spawn.z - g0.z) > g0.r, `spawn 7 m behind the start, 1.5 m left, clear of its ring and its posts (u ${u} v ${v})`)
    ok(Math.abs(Math.atan2(-fx, -fz) - c.spawn.yaw) < 1e-9, 'spawn faces down the course (walker yaw)') }
  ok(courseBoxes(c, () => 0).length === 0 && courseOBoxes(c, () => 0).length === 0, 'no hurdles (nothing crazy)')

  // a run: spots must be taken IN ORDER; the finish (= start) only counts after spot 3
  let r = startRun(0)
  const at = (n: number) => c.gates.find(g => g.n === n && g.kind === 'spot')!
  r = stepRun(c, r, at(2).x, at(2).z); ok(r.next === 1, 'spot 2 before spot 1 does not count')
  r = stepRun(c, r, c.gates[0].x, c.gates[0].z); ok(r.next === 1 && !runFinished(c, r), 'standing at the start/finish mid-run does not finish')
  r = stepRun(c, r, at(1).x, at(1).z); ok(r.next === 2, 'spot 1')
  r = stepRun(c, r, at(3).x, at(3).z); ok(r.next === 2, 'spot 3 before 2 does not count')
  r = stepRun(c, r, at(2).x + 1.5, at(2).z); ok(r.next === 3, 'spot 2 (inside its ring)')
  r = stepRun(c, r, at(3).x, at(3).z); ok(r.next === 4 && !runFinished(c, r), 'spot 3')
  r = stepRun(c, r, c.spawn.x, c.spawn.z); ok(!runFinished(c, r), 'the spawn is not the finish ring')
  r = stepRun(c, r, c.gates[0].x, c.gates[0].z); ok(runFinished(c, r), 'home to the start = finished')
  for (const p of c.plates.slice(0, 7)) r = hitPlate(r, p.id)
  r = hitPlate(r, 0)
  ok(missedPlates(r) === 2, `plates counted once each (missed ${missedPlates(r)})`)
}
// ── M431 s1: the course from the World Builder's pieces (coursePieces) ──
{
  const base = courseAt(100, 50, 1, 0)
  const P = (id: string, k: string, x: number, z: number, q = 0) => ({ id, k: `filler:course-${k}`, x, z, q })
  ok(coursePieces(base, []) === base && coursePieces(base, [{ id: 'p1', k: 'filler:fence', x: 0, z: 0, q: 0 }]) === base, 'nothing placed (or only other pieces): today\'s course')
  ok(isCoursePiece({ k: COURSE_KIND.target }) && isCoursePiece({ k: COURSE_KIND.mover }) && !isCoursePiece({ k: 'filler:sign' }), 'the four kinds are course pieces')
  // one target + one spot: the base start stays, the spot is the only spot, the target is the only plate, shot from that spot
  const c = coursePieces(base, [P('p2', 'target', 140, 60), P('p1', 'spot', 130, 52)])
  ok(c.gates.length === 3 && c.gates[0].x === base.gates[0].x && c.gates[1].kind === 'spot' && c.gates[1].x === 130 && c.gates[1].z === 52 && c.gates[2].kind === 'finish', `one spot between start and finish (${c.gates.map(g => g.id).join(',')})`)
  ok(c.plates.length === 1 && c.plates[0].x === 140 && c.plates[0].spot === 1 && !c.plates[0].loop && Math.abs(c.plates[0].yaw - Math.atan2(130 - 140, 52 - 60)) < 1e-9, 'one standing plate, facing its spot')
  ok(c.path.length === 3 && c.spawn === base.spawn, 'the path runs start -> spot -> start; no start piece = the base spawn')
  // a full set: start, three spots in any order (run nearest-first), a mover
  const d = coursePieces(base, [P('p1', 'spot', 40, 0), P('p2', 'start', 0, 0), P('p3', 'spot', 10, 0), P('p4', 'spot', 25, 5), P('p5', 'mover', 25, 12, 1), P('p6', 'target', 9, -6)])
  ok(d.gates.filter(g => g.kind === 'spot').map(g => g.x).join() === '10,25,40' && d.gates[0].x === 0 && d.gates.at(-1)!.x === 0, 'spots nearest-first from the placed start, finish = start')
  ok(Math.abs(d.spawn.x - -7) < 1e-9 && Math.abs(Math.abs(d.spawn.z) - 1.5) < 1e-9, `spawn 7 m behind the placed start, away from spot 1 (${d.spawn.x}, ${d.spawn.z})`)
  const mv = d.plates.find(p => p.loop)!
  ok(d.plates.length === 2 && mv.spot === 2 && d.plates.find(p => !p.loop)!.spot === 1, 'each target goes to its nearest spot')
  const a = plateAt(mv, 0), b = plateAt(mv, MOVER_PERIOD / 2 - mv.loop!.phase * MOVER_PERIOD / (2 * Math.PI))
  ok(Math.abs(Math.hypot(a.x - 25, a.z - 12) - MOVER_RU) < 1e-6 || Math.hypot(a.x - 25, a.z - 12) <= MOVER_RU + 1e-6, 'a mover stays on its track')
  ok(Math.abs(b.x - 25) < 1e-6 && Math.abs(Math.abs(b.z - 12) - MOVER_RU) < 1e-6, `turned a quarter, its track runs along z (${b.x.toFixed(2)}, ${b.z.toFixed(2)})`)
  let r = startRun(0)
  for (const g of d.gates.slice(1)) r = stepRun(d, r, g.x, g.z)
  ok(runFinished(d, r) && missedPlates(hitPlate(r, 0), d.plates.length) === 1, 'his course runs to the finish; plates counted against his own count')
}
console.log(`${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('FAIL', f); process.exit(1) }
