// M423: the Station cut on the real continent. Run: npx tsx src/app/shimmer/open/continent/station-cut.test.ts
import { readFileSync } from 'fs'
import { gunzipSync } from 'zlib'
import { makeRegion } from '../region'
import { planTown, footprint } from '../towns/plan'
import { cutStationHill, stationCutOf, toW, toST, outside, CUT_RECTS, START_S, LANE_T, WALL_IN, WALL_H, hallBoxes, inHall, atCounter, KEEPER_ST, VEYRA_ST, DOOR_GAP, SIDE_T } from './station-cut'
import { COURSE_LEN } from './station-course'
import { bodyHits } from '../foot-solids'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const load = () => {
  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8'))
  const buf = gunzipSync(readFileSync('public/open/continent.bin.gz'))
  return makeRegion(meta, new Int16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2))
}
const R = load(), R0 = load()
const pi = R.meta.places.findIndex(p => p.id === 'rune-hold')
const plan0 = planTown(R0, R0.meta.places[pi], pi)
const hall = plan0.buildings.find(b => b.front === 'station')!
ok(!!hall, 'Rune Hold has its Station hall')
ok(stationCutOf(R) === null, 'no cut before one is laid')
const cut = cutStationHill(R, hall, plan0.buildings.filter(b => b !== hall))!
const F = cut.frame
ok(cut.moved > 100, `the cut moved ${cut.moved} grid vertices`)
ok(stationCutOf(R) === cut && cutStationHill(R, hall, []) === cut, 'laid once per region')
ok(Math.abs(F.level - 8.3) < 1.2 && Math.abs(F.floor - F.level - 0.15) < 0.05, `level ${F.level.toFixed(2)} = the street at the door, floor one step up (${F.floor.toFixed(2)})`)

// flat: every point on the level ground (and out to the wall face) stands at the level
let lo = Infinity, hi = -Infinity, n = 0
for (const [s0, s1, t0, t1] of CUT_RECTS) for (let s = s0 - WALL_IN + 0.05; s <= s1 + WALL_IN - 0.05; s += 0.5) for (let t = t0 - WALL_IN + 0.05; t <= t1 + WALL_IN - 0.05; t += 0.5) {
  if (outside(s, t) > WALL_IN - 0.05) continue
  // the walkable level: the hall's floor and the course strip out to its wall faces (round the hall's outside, the street in
  // front slopes to the square as it did and the Bookstore's kept ground shares the cells behind its right)
  const [b0, b1, c0, c1] = CUT_RECTS[1], inStrip = s >= b0 - WALL_IN && s <= b1 + WALL_IN && t >= c0 - WALL_IN && t <= c1 + WALL_IN
  if (!inStrip && (Math.abs(s) > F.w / 2 || Math.abs(t) > F.d / 2)) continue
  const [x, z] = toW(F, s, t), y0 = R0.heightAt(x, z), y = R.heightAt(x, z)
  if (y0 < F.level - 0.01) { ok(y <= y0 + 1e-6, `never fills: (${s},${t}) ${y0.toFixed(2)} -> ${y.toFixed(2)}`); continue }   // lower ground in front stays
  lo = Math.min(lo, y); if (y > hi) { hi = y; (globalThis as any).hiAt = [s, t] } n++
}
ok(n > 3000 && hi - lo < 0.02, `the terrace is flat at the level: ${n} samples, ${lo.toFixed(2)}..${hi.toFixed(2)} (high at ${(globalThis as any).hiAt})`)
// inside the hall: the floor was 8.5 -> 13.5 front to back before
{ const [x, z] = toW(F, 0, F.d / 2 - 0.5); ok(R0.heightAt(x, z) - F.level > 3 && Math.abs(R.heightAt(x, z) - F.level) < 0.02, `the hall's back was buried ${(R0.heightAt(x, z) - F.level).toFixed(1)} m, now level`) }
// the course on the strip: every gate, plate and the hurdle on level ground, the lane along the hall's left
const c = cut.course
ok(Math.abs(c.fx - F.ax) < 1e-9 && Math.abs(c.fz - F.az) < 1e-9, 'the course runs off to the LEFT as you face the door')
for (const p of [...c.gates, ...c.plates, ...c.hurdles]) ok(Math.abs(R.groundAt(p.x, p.z) - F.level) < 0.02, `course piece at level (${toST(F, p.x, p.z).map(v => v.toFixed(1))})`)
{ const [s, t] = toST(F, c.x, c.z); ok(Math.abs(s - START_S) < 1e-6 && Math.abs(t - LANE_T) < 1e-6, 'start where the strip begins') }
{ const f = c.gates[c.gates.length - 1]; ok(Math.hypot(f.x - c.x, f.z - c.z) < 1e-6, 'M431: the finish is the start gate (the path loops back)') }
// M431: the whole loop (the path, every plate's loop, the spawn) lies on the level strip
for (const q of [...c.path, c.spawn]) ok(Math.abs(R.groundAt(q.x, q.z) - F.level) < 0.02, `path point at level (${toST(F, q.x, q.z).map(v => v.toFixed(1))})`)
for (const p of c.plates) if (p.loop) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, x = p.loop.cx + p.loop.ax * Math.cos(a) + p.loop.bx * Math.sin(a), z = p.loop.cz + p.loop.az * Math.cos(a) + p.loop.bz * Math.sin(a); ok(Math.abs(R.groundAt(x, z) - F.level) < 0.02, `mobile plate ${p.id} loop on level ground`) }
{ const [s, t] = toST(F, c.spawn.x, c.spawn.z); ok(!(Math.abs(s) < F.w / 2 + 1 && Math.abs(t) < F.d / 2 + 1), `the spawn is clear of the hall (${s.toFixed(1)}, ${t.toFixed(1)})`) }
// it was a real hill: the strip's far end stood tens of metres up
{ const [x, z] = toW(F, START_S + COURSE_LEN, LANE_T); ok(R0.heightAt(x, z) - F.level > 30, `cut ${(R0.heightAt(x, z) - F.level).toFixed(0)} m deep at the finish`) }
// never under another building or a road
for (const b of plan0.buildings) {
  if (b === hall) continue
  // a neighbour whose back shares a grid cell with the hall's wall may lose a little at that corner; nobody else moves at all
  let m = 0; for (const [x, z] of footprint(b)) m = Math.max(m, R0.heightAt(x, z) - R.heightAt(x, z))
  const nextDoor = b.front === 'bookstore' || b.front === 'spirit-corner'
  ok(nextDoor ? m < 3.5 : m === 0, `${b.front ?? b.kind} keeps its ground (${m.toFixed(2)} m)`)
}
let roadMoved = 0
for (const r of R.meta.roads) for (const [x, z] of r.pts) if (Math.hypot(x - F.x, z - F.z) < 200 && R.heightAt(x, z) !== R0.heightAt(x, z)) roadMoved++
ok(roadMoved === 0, `no road point moved (${roadMoved})`)
// only ever lower
let raised = 0; for (let k = 0; k < R.h.length; k++) if (R.h[k] > R0.h[k]) raised++
ok(raised === 0, `nothing raised (${raised})`)
// the planner after the cut keeps every building where it was (the cut ground is no road, no water)
{ const plan1 = planTown(R, R.meta.places[pi], pi)
  ok(plan1.buildings.length === plan0.buildings.length && plan1.buildings.every((b, i) => Math.hypot(b.x - plan0.buildings[i].x, b.z - plan0.buildings[i].z) < 1e-6 && (b.front === 'station' || Math.abs(b.y1 - plan0.buildings[i].y1) < 1e-6)), 'the town plan is unchanged by the cut (every other floor line too)')
  const h1 = plan1.buildings.find(b => b.front === 'station')!
  ok(Math.abs(h1.y1 + 0.25 - F.floor) < 0.01, `the plan's floor line on the cut ground = the hall's floor (${(h1.y1 + 0.25).toFixed(2)} / ${F.floor.toFixed(2)})`) }
// retaining walls stand where the cut is deep
ok(cut.walls.length >= 20, `${cut.walls.length} retaining wall masses`)
for (const w of cut.walls) { const [s, t] = toST(F, w.cx, w.cz); ok(outside(s, t) > WALL_IN, `a wall mass stands off the level ground (${s.toFixed(1)},${t.toFixed(1)})`); ok(w.y1 <= F.level + WALL_H + 1e-6 && w.y1 >= F.level + 1 - 1e-6, 'wall top: between 1 m and WALL_H over the level')
  // M461: never proud of the ground behind it (the back face: the mass's centre + its half depth, along its normal)
  const bx = w.cx + w.vx * (w.hv + 0.25), bz = w.cz + w.vz * (w.hv + 0.25)
  ok(w.y1 <= R.heightAt(bx, bz) + 0.15 + 0.05, `M461: wall top ${w.y1.toFixed(2)} not proud of the bank behind it (${R.heightAt(bx, bz).toFixed(2)})`) }
// the hall: the door gap lets a walker in, the walls do not
const solid = (s: number, t: number) => { const [x, z] = toW(F, s, t); return hallBoxes(F).some(b => bodyHits(b, x, z, F.floor)) }
for (let t = -F.d / 2 - 1.5; t < 0; t += 0.25) ok(!solid(0, t), `through the door gap (t ${t})`)
ok(solid(DOOR_GAP / 2 + 1, -F.d / 2) && solid(-DOOR_GAP / 2 - 1, -F.d / 2), 'the front wall either side of the gap is solid')
ok(solid(0, F.d / 2) && solid(F.w / 2, 3) && solid(F.w / 2, -3) && solid(-F.w / 2, 0), 'back and sides solid')
for (let s = 4; s < F.w / 2 + 3; s += 0.25) ok(!solid(s, SIDE_T), `out the side door onto the strip (s ${s})`)
{ const [x, z] = toW(F, F.w / 2 + 2, SIDE_T); ok(Math.abs(R.groundAt(x, z) - F.level) < 0.02, 'the side door opens on level ground') }
ok(solid(VEYRA_ST[0], (VEYRA_ST[1] + KEEPER_ST[1]) / 2), 'the counter stands between the keeper and Veyra')
ok(!solid(...KEEPER_ST) && !solid(...VEYRA_ST), 'the keeper and Veyra both have room to stand')
{ const [x, z] = toW(F, ...KEEPER_ST); ok(inHall(F, x, z) && atCounter(F, x, z), 'E at the counter from the keeper spot') }
{ const [x, z] = toW(F, 0, -F.d / 2 - 1); ok(!atCounter(F, x, z), 'not from outside the door') }

if (fails.length) { console.log(`station-cut: ${pass} ok, ${fails.length} FAIL`); for (const f of fails.slice(0, 30)) console.log('  FAIL', f); process.exit(1) }
console.log(`station-cut: ${pass} ok`)
