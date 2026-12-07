// BETA M493 s2: the Crucible's City floor (graybox), walked by numbers. Run: npx tsx src/app/shimmer/open/ather/crucible-map.test.ts
import { buildCrucible, walkGrid, padRoute, crucibleLift, crucibleAllowed, crucibleSpawnPad, crucibleGround, crucibleFightTerrain, crucibleFightNodes, dropUnderCrucible, crucibleCovers, CRUCIBLE_FIGHT_MARGIN, withCrucible, rot, CRUCIBLE, CRUCIBLE_SEED, type Crucible, type CruciblePoint } from './crucible-map'
import { terrainWorld, type Shape } from '../terrain-world'
import { createLoco, tickLocomotion, type LocoState } from '../shared/locomotion'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const AT = { x: -300, z: 300, y: 140 }
const sig = (c: Crucible) => JSON.stringify(c.parts.map(p => [p.kind, p.x0, p.y0, p.z0, p.x1, p.y1, p.z1]))

// ── determinism ──
const c = buildCrucible(CRUCIBLE_SEED, AT)
ok(sig(c) === sig(buildCrucible(CRUCIBLE_SEED, AT)), 'the same seed built a different City')
ok(sig(c) !== sig(buildCrucible('other', AT)), 'a different seed built the same City (the ruins must move)')

// ── canon's shape: 4 chambers, 20 doors (4 sides x 5), one pad a door, 5 pads a chamber ──
ok(c.pads.length === 20, `20 team pads (one a door), got ${c.pads.length}`)
ok(c.parts.filter(p => p.kind === 'door').length === 20, '20 outer doors')
for (let k = 0; k < 4; k++) ok(c.pads.filter(p => p.chamber === k).length === 5, `chamber ${k} has 5 pads`)
ok(new Set(c.pads.map(p => p.id)).size === 20, 'pad ids are unique')
// each chamber's pads stand in its own quadrant (NW: -x -z, NE: +x -z, SE: +x +z, SW: -x +z) and along ONE outer side
const quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
for (const p of c.pads) {
  const [sx, sz] = quad[p.chamber], lx = p.x - c.cx, lz = p.z - c.cz
  ok(Math.sign(lx) === sx && Math.sign(lz) === sz, `pad ${p.id} stands outside its chamber's quadrant (${lx.toFixed(0)}, ${lz.toFixed(0)})`)
  ok(Math.max(Math.abs(lx), Math.abs(lz)) > CRUCIBLE.HALF - 15, `pad ${p.id} is not by its outer door`)
}
// the four chambers are ONE shape turned (fair starts): pad k of chamber n = pad k of chamber 0 turned n quarters
for (const p of c.pads) {
  const p0 = c.pads[p.door], [rx, rz] = rot(p.chamber, p0.x - c.cx, p0.z - c.cz)
  ok(Math.abs(rx - (p.x - c.cx)) < 1e-6 && Math.abs(rz - (p.z - c.cz)) < 1e-6, `pad ${p.id} is not chamber 0's pad ${p.door} turned`)
}
// a pad faces INTO its chamber (yaw: forward = (-sin, -cos))
for (const p of c.pads) {
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), tx = c.cx - p.x, tz = c.cz - p.z
  ok(fx * tx + fz * tz > 0, `pad ${p.id} faces away from the centre`)
}
ok(c.stairs.length === 8, `8 airlock stair stubs (2 a chamber), got ${c.stairs.length}`)
for (let k = 0; k < 4; k++) ok(c.stairs.filter(s => s.chamber === k).length === 2, `chamber ${k} has 2 stairs`)
// the stairs stand in the street cross (inward), never in a chamber
for (const s of c.stairs) { const lx = (s.x0 + s.x1) / 2 - c.cx, lz = (s.z0 + s.z1) / 2 - c.cz; ok(Math.min(Math.abs(lx), Math.abs(lz)) < CRUCIBLE.STREET, `a stair stands inside a chamber (${lx.toFixed(0)}, ${lz.toFixed(0)})`) }
ok(c.doors.length === 16, `16 inner doors (2 a wall, 2 walls a chamber), got ${c.doors.length}`)
// nothing pokes out of the footprint, and the floor is one slab whose top is the walking surface
for (const p of c.parts) ok(p.x0 >= c.cx - CRUCIBLE.HALF - 1e-6 && p.x1 <= c.cx + CRUCIBLE.HALF + 1e-6 && p.z0 >= c.cz - CRUCIBLE.HALF - 1e-6 && p.z1 <= c.cz + CRUCIBLE.HALF + 1e-6, `${p.kind} pokes out of the footprint`)
ok(c.parts.filter(p => p.kind === 'floor').length === 1 && c.parts.find(p => p.kind === 'floor')!.y1 === AT.y, 'one floor slab, top = the walking surface')
// the marker poles reach the next floor's height (the stub says where floor 2 is)
for (const p of c.parts.filter(p => p.kind === 'marker')) ok(Math.abs(p.y1 - (AT.y + CRUCIBLE.FLOOR_H)) < 1e-6, 'a marker pole stops short of floor 2')

// ── no z-fight: no two same-facing faces share a plane over an area (tower.ts rule), unless both sit buried ──
function coplanarFights(t: Crucible): string[] {
  const out: string[] = [], E = 1e-6
  const ax = [['x0', 'x1'], ['y0', 'y1'], ['z0', 'z1']] as const
  t.parts.forEach((a, ia) => {
    for (const b of t.solids(a.x0 - 0.01, a.y0 - 0.01, a.z0 - 0.01, a.x1 + 0.01, a.y1 + 0.01, a.z1 + 0.01)) {
      const ib = t.parts.indexOf(b); if (ib <= ia) continue
      for (let k = 0; k < 3; k++) for (const side of [0, 1] as const) {
        const f = ax[k][side]
        if (Math.abs(a[f] - b[f]) > E) continue
        const qs = [0, 1, 2].filter(q => q !== k), lo = qs.map(q => Math.max(a[ax[q][0]], b[ax[q][0]])), hi = qs.map(q => Math.min(a[ax[q][1]], b[ax[q][1]]))
        if (!(hi[0] - lo[0] > E && hi[1] - lo[1] > E)) continue
        const out1 = a[f] + (side ? 0.01 : -0.01), I = 1e-3
        const buried = [[lo[0] + I, lo[1] + I], [hi[0] - I, lo[1] + I], [lo[0] + I, hi[1] - I], [hi[0] - I, hi[1] - I], [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]].every(([u, v]) => {
          const pt = [0, 0, 0]; pt[k] = out1; pt[qs[0]] = u; pt[qs[1]] = v
          return t.solids(pt[0], pt[1], pt[2], pt[0], pt[1], pt[2]).some(q => pt[0] > q.x0 && pt[0] < q.x1 && pt[1] > q.y0 && pt[1] < q.y1 && pt[2] > q.z0 && pt[2] < q.z1)
        })
        if (!buried && out.length < 6) out.push(`${a.kind} / ${b.kind} share the ${f} plane ${a[f].toFixed(2)}`)
      }
    }
  })
  return out
}
const fights = coplanarFights(c)
ok(!fights.length, `coplanar same-facing faces: ${fights.join('; ')}`)

// ── ★ EVERY pad walks through an inner door to the centre and on to a stair's foot (the walk grid, BFS) ──
const g = walkGrid(c)
const routes = c.pads.map(p => padRoute(c, g, p))
routes.forEach((r, k) => {
  ok(!!r, `pad ${k} is walled in: no way to the centre and a stair`)
  if (!r) return
  ok(r.door >= 0 && c.doors[r.door].chamber === c.pads[k].chamber, `pad ${k}'s walk did not leave through its own chamber's inner door`)
  ok(r.legs.toCentre < 2.2 * CRUCIBLE.HALF, `pad ${k}'s way to the centre is ${r.legs.toCentre} m (a maze, not a city)`)
})
// and over other seeds (the ruins move; no seed walls a pad in)
for (const sd of ['a', 'b', 'c', 'd', 'e', 'f']) {
  const t = buildCrucible(sd, AT), gg = walkGrid(t)
  ok(t.pads.every(p => !!padRoute(t, gg, p)), `seed ${sd}: a pad is walled in`)
}

// ── ★ THE WALK: a keeper on the REAL walker (terrainWorld + tickLocomotion) follows pad 0's and pad 10's routes to a landing ──
function walk(t: Crucible, pts: CruciblePoint[]): { reached: number; at: LocoState; why: string } {
  const base = () => -1e3
  const ground = crucibleGround(t, base)
  const shape: Shape = withCrucible({ ground: base, solids: () => [], water: () => [] } as Shape, t)
  const world = terrainWorld(shape)
  const s = createLoco(pts[0].x, ground(pts[0].x, pts[0].z), pts[0].z)
  let k = 1, time = 0
  while (k < pts.length) {
    const p = pts[k], dx = p.x - s.px, dz = p.z - s.pz, L = Math.hypot(dx, dz) || 1
    const fx = dx / L, fz = dz / L
    tickLocomotion(s, { mvX: fx, mvZ: fz, fwdX: fx, fwdZ: fz, rightX: -fz, rightZ: fx, jumpKey: false, crouchKey: false, dt: 1 / 60 }, world)
    time += 1 / 60
    if (Math.hypot(p.x - s.px, p.z - s.pz) < 0.9 && Math.abs(s.py - p.y) < 1.2) { k++; time = 0 }
    if (time > 40) return { reached: k, at: s, why: `stuck before waypoint ${k} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})` }
    if (s.py < t.y - 5) return { reached: k, at: s, why: 'fell off the floor' }
  }
  return { reached: k, at: s, why: '' }
}
for (const k of [0, 7, 14, 19]) {
  const r = routes[k]
  if (!r) { ok(false, `pad ${k}: no route to walk`); continue }
  const w = walk(c, r.pts)
  ok(w.reached === r.pts.length, `pad ${k}: ${w.why} at (${w.at.px.toFixed(1)}, ${w.at.py.toFixed(1)}, ${w.at.pz.toFixed(1)})`)
  ok(Math.abs(w.at.py - (c.y + CRUCIBLE.STAIR_TOP)) < 0.1, `pad ${k}: ended at y ${w.at.py.toFixed(2)}, the landing is ${c.y + CRUCIBLE.STAIR_TOP}`)
}
// mutation guard on the walk: seal chamber 0's inner doors (fill every door gap) and pad 0 must have NO way out
{
  const t = buildCrucible(CRUCIBLE_SEED, AT)
  for (const d of t.doors.filter(d => d.chamber === 0)) t.parts.push({ kind: 'wall', chamber: 0, x0: d.x - 5, x1: d.x + 5, z0: d.z - 5, z1: d.z + 5, y0: t.y - 0.25, y1: t.y + 10 })
  ok(padRoute(t, walkGrid(t), t.pads[0]) === null, 'control: with chamber 0 sealed, pad 0 still found a way (the walk grid sees nothing)')
}

// ── the lift: CLEAR above the highest loaded ground under the footprint; unloaded (-Inf) ground ignored ──
ok(crucibleLift({ x: 0, z: 0 }, () => 12) === 12 + CRUCIBLE.CLEAR, 'lift over flat ground')
ok(crucibleLift({ x: 0, z: 0 }, (x, z) => (Math.hypot(x - 150, z + 150) < 30 ? 80 : 5)) === 80 + CRUCIBLE.CLEAR, 'lift over a hill in a corner')
ok(crucibleLift({ x: 0, z: 0 }, (x) => (x > 0 ? -Infinity : 7), 30) === 30 + CRUCIBLE.CLEAR, 'unloaded ground ignored, floorMin respected')
// the ground: the floor inside the footprint, the base outside
const gr = crucibleGround(c, () => 3)
ok(gr(c.cx + 10, c.cz - 50) === AT.y && gr(c.cx + 250, c.cz) === 3, 'crucibleGround: floor inside, base outside')
ok(crucibleGround(null, () => 3)(0, 0) === 3, 'crucibleGround(null) = the base')

// ── M493 s2b: the Wilds' fight stays off the footprint (no Hollow spawns / steps / champion under the floor) ──
{
  const T0 = { heightAt: (_x: number, _z: number) => 3, walkable: (_x: number, _z: number) => true }
  ok(crucibleFightTerrain(T0, null) === T0, 'fight terrain: no City = the same object (default game unchanged)')
  const FT = crucibleFightTerrain(T0, c), M = CRUCIBLE_FIGHT_MARGIN
  ok(!FT.walkable(c.cx, c.cz) && !FT.walkable(c.cx + c.half - 1, c.cz - c.half + 1), 'fight terrain: the footprint is closed to Hollows')
  ok(!FT.walkable(c.cx + c.half + M - 0.5, c.cz) && FT.walkable(c.cx + c.half + M + 0.5, c.cz), 'fight terrain: the margin is closed, past it open')
  ok(FT.heightAt(0, 0) === 3, 'fight terrain: the height is the Wilds own')
  let under = 0
  for (const p of c.pads) for (let k = 0; k < 64; k++) { const a = (k / 64) * Math.PI * 2, r = 4 + (k % 8) * 16; if (FT.walkable(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r) && crucibleCovers(c, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r)) under++ }
  ok(under === 0, `fight terrain: no spot round any pad both open and under the floor (${under})`)
  const ns = [{ x: c.cx, z: c.cz, id: 'a' }, { x: c.cx + c.half + M + 1, z: c.cz, id: 'b' }, { x: c.cx - c.half - M / 2, z: c.cz + 10, id: 'c' }]
  ok(crucibleFightNodes(ns, null) === ns, 'fight nodes: no City = the same array')
  ok(dropUnderCrucible(ns, null) === ns && dropUnderCrucible([ns[1]], c).length === 1, 'drop under: no City / none under = kept')
  ok(dropUnderCrucible(ns, c).map(n => n.id).join() === 'b', 'drop under: Hollows left under the City (and its rim) go')
  ok(crucibleFightNodes(ns, c).map(n => n.id).join() === 'b', 'fight nodes: those under the City dropped, outside kept')
}

// ── the gate: owner (or a dev build) only ──
ok(crucibleAllowed('?crucible=1', true, 'production'), 'owner on prod: on')
ok(!crucibleAllowed('?crucible=1', false, 'production'), 'a non-owner on prod: OFF')
ok(crucibleAllowed('?crucible=1', false, 'development'), 'a dev build: on')
ok(!crucibleAllowed('', true, 'production') && !crucibleAllowed('?crucible=0', true, 'production'), 'not asked: off')
ok(crucibleSpawnPad('?crucible=1&pad=13') === 13 && crucibleSpawnPad('?pad=20') === 0 && crucibleSpawnPad('?pad=x') === 0 && crucibleSpawnPad('') === 0, '&pad= parse')

console.log(`crucible-map: ${pass} passed, ${fails.length} failed`)
for (const f of fails.slice(0, 30)) console.log('  FAIL', f)
if (fails.length) process.exit(1)
