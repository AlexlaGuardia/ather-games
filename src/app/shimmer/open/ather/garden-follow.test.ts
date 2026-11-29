// M126: the trio through a raised house's door and back, and out of the plot along the path to the gate. npx tsx src/app/shimmer/open/ather/garden-follow.test.ts
// Real pieces: plot-walls / plot-found boxes, the real formation, the real trot, the real cluster ground. The keeper is scripted.
import { gardenFollow, openAt, setGardenGround } from './garden-follow'
import { keeperTrail, makeGuide, makeTrail, TRAIL } from '../shared/keeper-trail'
import { makeFormation, type Keeper, type Member } from '../shared/follow-formation'
import { makeTrot, type SpiritNav } from './spirit-trot'
import { SPIRIT_RIGS } from './spirit-models'
import { bodyRadius } from './obstacles'
import { GROWN } from '../../sprites/creature-size'
import { findRooms, wallBoxes, type Walls } from './plot-walls'
import { doorSteps, floorAt, plinthBoxes } from './plot-found'
import { clusterFrame, clusterGround } from './cluster'
import { GATE, GROUND_Y, PATH_START, STARTING_SQUARES, THRESHOLD, plotHeightAt } from './plot'
import type { Works } from './rooms'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── a house 8 x 6 m, x -144..-136, z 98..104, raised 1.2 m, a 2 m door in its north wall (z 98, x -141..-139) ─────────────────
const X0 = -144, X1 = -136, Z0 = 98, Z1 = 104, W: Record<string, Walls[string]> = {}
for (let i = X0; i < X1; i++) { W[`h,${i},${Z0}`] = i === -141 || i === -140 ? { mat: 'goldwood', kind: 'door' } : { mat: 'goldwood' }; W[`h,${i},${Z1}`] = { mat: 'goldwood' } }
for (let j = Z0; j < Z1; j++) { W[`v,${X0},${j}`] = { mat: 'goldwood' }; W[`v,${X1},${j}`] = { mat: 'goldwood' } }
const key = findRooms(W)[0].key
const house = (found: number) => ({ v: 1, rooms: [], chests: [], pieces: [], walls: W, paid: { [key]: 48 }, found }) as unknown as Works
const frame = clusterFrame(null, [])
function world(found: number) {
  const w = house(found), lift = () => found
  const walls = [...wallBoxes(W, GROUND_Y, lift), ...plinthBoxes(w, GROUND_Y), ...doorSteps(w, GROUND_Y)]
  keeperTrail.clear(); setGardenGround({ owned: new Set(STARTING_SQUARES), works: w, walls, frame })
  const solid = wallBoxes(W, GROUND_Y, lift).filter(b => b.y0 < GROUND_Y + found + 1)
  return { w, solid }
}
type Sim = ReturnType<typeof sim>
function sim(ids: ('fox' | 'axolotl')[], at: Keeper, y: number, hz = 60) {
  const k = { ...at }, ms: Member[] = [], navs = ids.map(sp => gardenFollow(bodyRadius(GROWN[sp]), GROUND_Y)), f = makeFormation(() => ms)
  keeperTrail.note(k.x, y, k.z, true)
  const trots = ids.map((sp, i) => { const id = 's' + i
    ms.push({ id, kind: 'spirit', r: bodyRadius(GROWN[sp]), blocked: navs[i].slotBlocked })
    const nav: SpiritNav = { home: { x: -125, z: 108 + i * 2 }, rMin: 0.9, rMax: 1.5, roam: { maxLeg: 4.5, away: 3 }, blocked: (x, z) => openAt(x, z, bodyRadius(GROWN[sp]), GROUND_Y) === null, follow: navs[i] }
    const t = makeTrot(nav, 7 + i * 5, SPIRIT_RIGS[sp]!.trot); t.follow(() => ({ ...k, slot: f.last().slots[id] })); return t })
  const st = { maxV: 0, inWall: 0, far: 0, yOff: 0, jumps: 0 }
  let prev: ({ x: number; z: number })[] = trots.map(t => ({ ...t.pose() })), n = 0
  const run = (secs: number, solid: { x0: number; x1: number; z0: number; z1: number }[], move?: (dt: number) => number | void) => {
    for (let i = 0; i < secs * hz; i++) { const dt = 1 / hz, ky = move?.(dt); if (typeof ky === 'number') y = ky
      keeperTrail.note(k.x, y, k.z, true); f.tick(k, dt)
      trots.forEach((t, q) => { const p = t.step(dt); navs[q].stand(p.x, p.z)
        const v = Math.hypot(p.x - prev[q].x, p.z - prev[q].z) / dt; if (n > 5) { st.maxV = Math.max(st.maxV, v); if (v > 9.5) st.jumps++ }
        // the whole step, not just its end: no wall between two frames
        for (let s = 1; s <= 8; s++) { const x = prev[q].x + (p.x - prev[q].x) * s / 8, z = prev[q].z + (p.z - prev[q].z) * s / 8; if (n > 5 && solid.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) { st.inWall++; break } }
        st.far = Math.max(st.far, n > hz * 4 ? Math.hypot(p.x - k.x, p.z - k.z) : 0); prev[q] = { x: p.x, z: p.z } }); n++ }
  }
  const to = (x: number, z: number, mps: number, solid: Parameters<typeof run>[1], ky: (x: number, z: number) => number) => {
    const d = Math.hypot(x - k.x, z - k.z); k.yaw = Math.atan2(-(x - k.x), -(z - k.z)); const ux = (x - k.x) / d, uz = (z - k.z) / d
    run(d / mps, solid, dt => { k.x += ux * mps * dt; k.z += uz * mps * dt; return ky(k.x, k.z) }) }
  return { k, st, run, to, gaps: () => trots.map(t => Math.hypot(t.pose().x - k.x, t.pose().z - k.z)), poses: () => trots.map((t, q) => ({ x: t.pose().x, z: t.pose().z, y: navs[q].y() })), navs, f }
}
const inside = (p: { x: number; z: number }) => p.x > X0 && p.x < X1 && p.z > Z0 && p.z < Z1

for (const [ids, tag] of [[['fox', 'axolotl'], 'duo'], [['fox', 'fox', 'axolotl'], 'trio']] as const) for (const found of [0, 1.2]) for (const hz of [60, 6]) {
  const T = `${tag}, floor +${found}, ${hz} fps`, { w, solid } = world(found)
  const ky = (x: number, z: number) => { const h = floorAt(w, GROUND_Y, x, z); return z < Z0 && z > Z0 - 1.5 && Math.abs(x + 140) < 1.2 ? GROUND_Y + found * Math.min(1, Math.max(0, (z - Z0 + 1.5) / 1.5)) : h }
  const s = sim([...ids], { x: -140, z: 92, yaw: 0 }, GROUND_Y, hz)
  s.run(5, solid); ok(s.gaps().every(g => g < 4), `${T}: beside the keeper outside (${s.gaps().map(g => g.toFixed(1))})`)
  s.to(-140, 101, 3, solid, ky); s.to(-138, 102.5, 3, solid, ky); s.to(-142, 102.5, 3, solid, ky); s.run(5, solid)
  ok(s.poses().every(inside) && s.poses().every(p => Math.abs(p.y - GROUND_Y - found) < 0.05), `${T}: in through the door, on its floor (${s.poses().map(p => `${p.x.toFixed(1)},${p.z.toFixed(1)} y ${p.y.toFixed(2)}`).join(' ')})`)
  s.to(-140, 101, 3, solid, ky); s.to(-140, 93, 3, solid, ky); s.to(-128, 93, 5, solid, ky); s.run(5, solid)
  ok(s.poses().every(p => !inside(p) && Math.abs(p.y - GROUND_Y) < 0.05) && s.gaps().every(g => g < 4), `${T}: out again, beside the keeper (${s.gaps().map(g => g.toFixed(1))}; y ${s.poses().map(p => p.y.toFixed(2))})`)
  ok(s.st.inWall === 0, `${T}: never in a wall (${s.st.inWall} steps)`); ok(s.st.jumps === 0, `${T}: no jump (fastest ${s.st.maxV.toFixed(1)} m/s)`)
}
// ── out of the plot: the threshold, the path, the Green's gate, and back ─────────────────────────────────────────────────────
for (const [ids, tag] of [[['fox', 'axolotl'], 'duo'], [['fox', 'fox', 'axolotl'], 'trio']] as const) {
  const { solid } = world(0), G = (x: number, z: number) => { const h = plotHeightAt(x, z); return Number.isFinite(h) ? h : clusterGround(frame, x, z) }
  const s = sim([...ids], { x: THRESHOLD.x, z: THRESHOLD.z, yaw: 0 }, GROUND_Y); s.run(5, solid)
  const path = frame.paths[0].pts, way = (Math.hypot(path[0][0] - PATH_START.x, path[0][1] - PATH_START.z) < Math.hypot(path[path.length - 1][0] - PATH_START.x, path[path.length - 1][1] - PATH_START.z) ? path : [...path].reverse()) as [number, number][]
  ok(way.every(([x, z]) => Number.isFinite(G(x, z))), `${tag}: the path has ground all the way`)
  for (const [x, z] of way) if (Math.hypot(x - s.k.x, z - s.k.z) > 0.01) s.to(x, z, 5, solid, G)
  s.to(GATE.x + 3, GATE.z - 3, 5, solid, G); s.run(6, solid)
  ok(s.gaps().every(g => g < 4), `${tag}: out of the plot to the gate, all beside the keeper (${s.gaps().map(g => g.toFixed(1))})`)
  ok(s.poses().every(p => Math.abs(p.y - G(p.x, p.z)) < 0.1), `${tag}: on the ground there (${s.poses().map(p => (p.y - G(p.x, p.z)).toFixed(2))})`)
  ok(s.f.state().layout === 'arc', `${tag}: on the open Green they stand in the arc (${s.f.state().layout})`)
  for (const [x, z] of [...way].reverse()) if (Math.hypot(x - s.k.x, z - s.k.z) > 0.01) s.to(x, z, 5, solid, G)
  s.to(THRESHOLD.x, THRESHOLD.z, 5, solid, G); s.run(6, solid)
  ok(s.gaps().every(g => g < 4) && s.st.far < 9, `${tag}: and back on the plot (${s.gaps().map(g => g.toFixed(1))}; furthest ${s.st.far.toFixed(1)} m)`); ok(s.st.jumps === 0, `${tag}: no jump (${s.st.maxV.toFixed(1)} m/s)`)
}
// ── the trail itself ──
{ const t = makeTrail(); for (let i = 0; i <= 40; i++) t.note(i * 0.1, 2, 0, true)
  ok(t.at(2, 0.25) !== null && t.at(2, 0.35) === null, 'trail: 0.3 m either side'); ok(t.at(2, 0, 5) === null, 'trail: another floor is not it')
  const n = t.crumbs().length; for (let i = 0; i < 40; i++) t.note(4 + i * 0.05, 2 - i * 0.3, 0, false); ok(t.crumbs().length === n && t.at(5, 0) === null, 'trail: a fall that never lands is no way')
  t.note(40, 2, 0, true); ok(t.at(2, 0) === null && t.level() === 2, 'trail: a travel starts it over')
  for (let i = 0; i < 4000; i++) t.note(40 + i * 0.2, 2, 0, true); ok(t.crumbs().length <= TRAIL.max + 60 && t.at(41, 0) === null && t.at(40 + 3999 * 0.2, 0) === 2, 'trail: bounded') }
// ── no trail between (she was at her planter behind a house): the grid search goes round ──
{ const bl = (x: number, z: number) => x > -5 && x < 5 && Math.abs(z) < 0.6 || x < -12 || x > 12 || Math.abs(z) > 8, t = makeTrail(), g = makeGuide(t, bl); let p = { x: 0, z: -3 }, hit = 0; const goal = { x: 0, z: 3 }
  for (let i = 0; i < 600; i++) { const w = g.toward(p, goal, 1 / 60); if (!w) continue; const d = Math.hypot(w.x - p.x, w.z - p.z), s = Math.min(d, 4 / 60); if (d > 1e-6) p = { x: p.x + (w.x - p.x) / d * s, z: p.z + (w.z - p.z) / d * s }; if (Math.abs(p.x) < 4.9 && Math.abs(p.z) < 0.5) hit++ }
  ok(Math.hypot(p.x - goal.x, p.z - goal.z) < 0.2 && !hit, `search: round the wall (${p.x.toFixed(1)},${p.z.toFixed(1)}, ${hit} in it)`) }
// ── following since before she was drawn: she starts beside the keeper; a wall built between = set down out of sight only ──
{ world(0); const s = sim(['fox'], { x: -140, z: 92, yaw: 0 }, GROUND_Y); s.run(0.2, []); ok(s.gaps()[0] < 4, `back in the garden: beside the keeper at once (${s.gaps()[0].toFixed(1)} m)`)
  const fn = gardenFollow(0.42, GROUND_Y), k = { x: -140, z: 92, yaw: 0 }, slot = { x: -140, z: 94.3 }; let a: unknown = null
  for (let i = 0; i < 600 && !a; i++) a = fn.lost({ x: -140, z: 80 }, k, slot, 1 / 60); ok(!a, 'lost in front of the keeper: never set down')
  for (let i = 0; i < 600 && !a; i++) a = fn.lost({ x: -140, z: 104 }, k, slot, 1 / 60); ok(!!a, 'lost behind them: set down in her place') }
// ── M126 s5: a roaming spirit stood on her own spot 8 m behind the keeper is not lost; her next spot is a walk, never a set-down ──
{ const fn = gardenFollow(0.42, GROUND_Y), k = { x: -140, z: 92, yaw: 0 }, spot = { x: -140, z: 100 }, next = { x: -146, z: 108 }; let a: unknown = null
  for (let i = 0; i < 600 && !a; i++) a = fn.lost(spot, k, spot, 1 / 60); ok(!a, 'stood on her roam spot 8 m out for 10 s: not lost')
  a = fn.lost(spot, k, next, 1 / 60); ok(!a, 'her spot moves on (behind the keeper): the first frame is no set-down')
  for (let i = 0; i < 180 && !a; i++) a = fn.lost(spot, k, next, 1 / 60); ok(!a, '... nor in the 3 s she sets off in')
  for (let i = 0; i < 240 && !a; i++) a = fn.lost(spot, k, next, 1 / 60); ok(!!a, 'truly stuck 4 s short of it: set down (the last resort still works)') }
// ── M126 s5c: the door steps are ground (their tops), one step up or down is the way; a spirit left on a step with no trail walks off ──
{ world(1.2); const r = bodyRadius(GROWN.fox), near = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 1e-6
  ok(near(openAt(-140, 97.175, r, 2.4), 2.4), `s5c: stood on the bottom step (${openAt(-140, 97.175, r, 2.4)})`)
  ok(near(openAt(-140, 97.175, r, GROUND_Y), 2.4), `s5c: the bottom step from the ground: one step up (${openAt(-140, 97.175, r, GROUND_Y)})`)
  ok(near(openAt(-140, 97.625, r, 2.4), 2.8), `s5c: the top step from the bottom one (${openAt(-140, 97.625, r, 2.4)})`)
  ok(near(openAt(-140, 98.6, r, 2.8), GROUND_Y + 1.2), `s5c: the raised floor from the top step (${openAt(-140, 98.6, r, 2.8)})`)
  ok(near(openAt(-140, 96.6, r, GROUND_Y), GROUND_Y), `s5c: the ground at the foot of the steps (${openAt(-140, 96.6, r, GROUND_Y)})`)
  ok(near(openAt(-140, 96.3, r, 2.65), GROUND_Y), `s5c: the ground from stale feet on a step (y 2.65: ${openAt(-140, 96.3, r, 2.65)})`)
  // prod's bodies are bigger than the test's bloomed fox (pc stood on the bottom step under the rim, 3 / 3 runs): r 0.78
  ok(near(openAt(-140, 97.2, 0.78, 2.4), 2.4) && near(openAt(-140, 97.93, 0.78, 2.8), 2.8), `s5c: a big body on the bottom step, and in the doorway strip behind the top step (${openAt(-140, 97.2, 0.78, 2.4)}, ${openAt(-140, 97.93, 0.78, 2.8)})`)
  ok(openAt(-140, 97.625, r, GROUND_Y) === null, 's5c: the top step from the ground is two steps: no')
  ok(near(openAt(-138.8, 97.3, 0.3, GROUND_Y), GROUND_Y), `s5c: a slim body on the ground beside the flight: the steps are no wall (${openAt(-138.8, 97.3, 0.3, GROUND_Y)})`)
  ok(openAt(-143, 98.6, r, GROUND_Y) === null && openAt(-143, 97.5, r, GROUND_Y) === null, 's5c: away from the steps the raised floor and its rim are still no')
  const t = makeTrail(), fn = gardenFollow(r, GROUND_Y, t), goal = { x: -140, z: 94 }; fn.put(2.65); let p = { x: -140.2, z: 97.2 }
  for (let i = 0; i < 600; i++) { fn.stand(p.x, p.z); const w = fn.toward(p, goal, 1 / 60); if (!w) continue; const d = Math.hypot(w.x - p.x, w.z - p.z), s = Math.min(d, 3 / 60); if (d > 1e-6) p = { x: p.x + (w.x - p.x) / d * s, z: p.z + (w.z - p.z) / d * s }; fn.stand(p.x, p.z) }
  ok(Math.hypot(p.x - goal.x, p.z - goal.z) < 0.3 && Math.abs(fn.y() - GROUND_Y) < 1e-6, `s5c: left on a step (feet 2.65) with no trail, she walks down to her slot (${p.x.toFixed(2)},${p.z.toFixed(2)} y ${fn.y().toFixed(2)})`) }
// ── M126 s5d: no trail and her place 36 m off past the house (the keeper travelled): her way goes ROUND it, never in through the door.
// Prod (m126-doors box trace s5c-2): the old grid search flooded all round her, ran out of cells short of a place 36 m off, found no
// way, and the trot walked her straight at it: in at the door to the room's far corner, stranded there until set down 44 m.
// And stranded on the raised floor all the same (no trail), the search plans down the door steps: each cell keeps its own height.
{ const fol = (r: number, y: number, at: { x: number; z: number }, goal: { x: number; z: number }, secs: number) => {
    const t = makeTrail(), fn = gardenFollow(r, GROUND_Y, t); fn.put(y); let p = { ...at }, inRoom = 0, ways = 0
    for (let i = 0; i < secs * 60; i++) { fn.stand(p.x, p.z); const w = fn.toward(p, goal, 1 / 60); if (!w) continue; ways++
      const d = Math.hypot(w.x - p.x, w.z - p.z), s = Math.min(d, 4 / 60); if (d > 1e-6) p = { x: p.x + (w.x - p.x) / d * s, z: p.z + (w.z - p.z) / d * s }
      if (inside(p) && Math.abs(fn.y() - GROUND_Y) < 0.05) inRoom++ }
    return { p, y: fn.y(), inRoom, ways, gap: Math.hypot(p.x - goal.x, p.z - goal.z) } }
  for (const found of [0, 1.2]) for (const r of [bodyRadius(GROWN.fox), 0.78]) { world(found)
    const a = fol(r, GROUND_Y, { x: -141.3, z: 96 }, { x: -135.8, z: 132.2 }, 25)
    ok(a.gap < 0.5 && !inside(a.p), `s5d: floor +${found} r ${r.toFixed(2)}: no trail, her place 36 m past the house: she walks round to it (${a.p.x.toFixed(1)},${a.p.z.toFixed(1)}, ${a.gap.toFixed(1)} m off, ${a.ways} frames with a way)`) }
  world(1.2); const r = bodyRadius(GROWN.fox), b = fol(r, GROUND_Y + 1.2, { x: -137.3, z: 103.2 }, { x: -140, z: 93 }, 20)
  ok(b.gap < 0.5 && Math.abs(b.y - GROUND_Y) < 1e-6, `s5d: stranded in the raised room's far corner with no trail: she walks out down the steps (${b.p.x.toFixed(1)},${b.p.z.toFixed(1)} y ${b.y.toFixed(2)}, ${b.gap.toFixed(1)} m off)`)
  const c = fol(r, GROUND_Y + 1.2, { x: -137.3, z: 103.2 }, { x: -135.8, z: 132.2 }, 30)
  ok(c.gap < 0.5 && Math.abs(c.y - GROUND_Y) < 1e-6, `s5d: ... and to a place 36 m off past the house (${c.p.x.toFixed(1)},${c.p.z.toFixed(1)} y ${c.y.toFixed(2)}, ${c.gap.toFixed(1)} m off)`) }
fails.forEach(m => console.log('FAIL', m)); console.log(`garden-follow: ${pass} pass, ${fails.length} fail`); if (fails.length) process.exit(1)
