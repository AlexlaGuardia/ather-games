// BETA M493 s2: the Crucible's City floor (graybox), walked by numbers. Run: npx tsx src/app/shimmer/open/ather/crucible-map.test.ts
import { buildCrucible, walkGrid, padRoute, climbRoute, LEVELS, crucibleLift, crucibleAllowed, crucibleSpawnPad, crucibleGround, crucibleFightTerrain, crucibleFightNodes, dropUnderCrucible, crucibleCovers, CRUCIBLE_FIGHT_MARGIN, withCrucible, rot, CRUCIBLE, CRUCIBLE_SEED, type Crucible, type CruciblePoint } from './crucible-map'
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
const cityStairs = c.stairs.filter(s => s.level === 0)
ok(cityStairs.length === 8, `8 airlock stairs off the City (2 a chamber), got ${cityStairs.length}`)
for (let k = 0; k < 4; k++) ok(cityStairs.filter(s => s.chamber === k).length === 2, `chamber ${k} has 2 stairs`)
// the stairs stand in the street cross (inward), never in a chamber
for (const s of cityStairs) { const lx = (s.x0 + s.x1) / 2 - c.cx, lz = (s.z0 + s.z1) / 2 - c.cz; ok(Math.min(Math.abs(lx), Math.abs(lz)) < CRUCIBLE.STREET, `a stair stands inside a chamber (${lx.toFixed(0)}, ${lz.toFixed(0)})`) }
ok(c.doors.length === 16, `16 inner doors (2 a wall, 2 walls a chamber), got ${c.doors.length}`)
// nothing pokes out of the footprint, and the floor is one slab whose top is the walking surface
for (const p of c.parts) ok(p.x0 >= c.cx - CRUCIBLE.HALF - 1e-6 && p.x1 <= c.cx + CRUCIBLE.HALF + 1e-6 && p.z0 >= c.cz - CRUCIBLE.HALF - 1e-6 && p.z1 <= c.cz + CRUCIBLE.HALF + 1e-6, `${p.kind} pokes out of the footprint`)
ok(c.parts.filter(p => p.kind === 'floor').length === 1 && c.parts.find(p => p.kind === 'floor')!.y1 === AT.y, 'one floor slab, top = the walking surface')
// s3: the stubs are real now: every City stair's top stands on the Dawn (one storey up), its foot on the City
for (const s of cityStairs) ok(Math.abs(s.top.y - (AT.y + CRUCIBLE.FLOOR_H)) < 1e-9 && Math.abs(s.foot.y - AT.y) < 1e-9, 'a City stair does not climb a full storey to the Dawn')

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
/** walk() that also logs the keeper's y as it reaches each waypoint (the climb's landings are asserted on it) */
function walkLog(t: Crucible, pts: CruciblePoint[]): { reached: number; at: LocoState; why: string; ys: number[] } {
  const base = () => -1e3, ground = crucibleGround(t, base)
  const world = terrainWorld(withCrucible({ ground: base, solids: () => [], water: () => [] } as Shape, t))
  const s = createLoco(pts[0].x, ground(pts[0].x, pts[0].z), pts[0].z), ys: number[] = [s.py]
  let k = 1, time = 0
  while (k < pts.length) {
    const p = pts[k], dx = p.x - s.px, dz = p.z - s.pz, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L
    tickLocomotion(s, { mvX: fx, mvZ: fz, fwdX: fx, fwdZ: fz, rightX: -fz, rightZ: fx, jumpKey: false, crouchKey: false, dt: 1 / 60 }, world)
    time += 1 / 60
    if (Math.hypot(p.x - s.px, p.z - s.pz) < 0.9 && Math.abs(s.py - p.y) < 1.2) {
      // settle a few ticks standing still, then log the feet (the walker's own surface, not the waypoint's number)
      for (let q = 0; q < 10; q++) tickLocomotion(s, { mvX: 0, mvZ: 0, fwdX: fx, fwdZ: fz, rightX: -fz, rightZ: fx, jumpKey: false, crouchKey: false, dt: 1 / 60 }, world)
      ys[k] = s.py; k++; time = 0
    }
    if (time > 60) return { reached: k, at: s, why: `stuck before waypoint ${k} (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`, ys }
    if (s.py < t.y - 5) return { reached: k, at: s, why: 'fell off the floor', ys }
  }
  return { reached: k, at: s, why: '', ys }
}
for (const k of [0, 7, 14, 19]) {
  const r = routes[k]
  if (!r) { ok(false, `pad ${k}: no route to walk`); continue }
  const w = walk(c, r.pts)
  ok(w.reached === r.pts.length, `pad ${k}: ${w.why} at (${w.at.px.toFixed(1)}, ${w.at.py.toFixed(1)}, ${w.at.pz.toFixed(1)})`)
  // s3: the route's end moved from the s2 stub's landing (floor + 6) to the stair's top on the Dawn (floor + FLOOR_H)
  ok(Math.abs(w.at.py - (c.y + CRUCIBLE.FLOOR_H)) < 0.1, `pad ${k}: ended at y ${w.at.py.toFixed(2)}, the Dawn is ${c.y + CRUCIBLE.FLOOR_H}`)
}
// mutation guard on the walk: seal chamber 0's inner doors (fill every door gap) and pad 0 must have NO way out
{
  const t = buildCrucible(CRUCIBLE_SEED, AT)
  for (const d of t.doors.filter(d => d.chamber === 0)) t.parts.push({ kind: 'wall', chamber: 0, level: 0, x0: d.x - 5, x1: d.x + 5, z0: d.z - 5, z1: d.z + 5, y0: t.y - 0.25, y1: t.y + 10 })
  ok(padRoute(t, walkGrid(t), t.pads[0]) === null, 'control: with chamber 0 sealed, pad 0 still found a way (the walk grid sees nothing)')
}


// ══ BETA M493 s3: THE CLIMB. Dawn + Throne + the Vault stacked over the City, real stairs, each floor narrower ══
{
  ok(LEVELS.length === 4 && c.floors.length === 4, 'four walking surfaces: City, Dawn, Throne, Vault (canon: 3 combat floors + the Vault, no fourth)')
  // stacked one storey apart, each narrower than the one below, each inside the one below (a pyramid, not a stepped terrace beside it)
  for (let l = 1; l < 4; l++) {
    const a = c.floors[l - 1], b = c.floors[l]
    ok(Math.abs(b.y - a.y - CRUCIBLE.FLOOR_H) < 1e-9, `floor ${l} is not one storey over floor ${l - 1}`)
    ok(b.x1 - b.x0 < a.x1 - a.x0 && b.z1 - b.z0 < a.z1 - a.z0, `floor ${l} is not narrower than floor ${l - 1}`)
    ok(b.x0 >= a.x0 && b.x1 <= a.x1 && b.z0 >= a.z0 && b.z1 <= a.z1, `floor ${l} pokes out over floor ${l - 1}`)
  }
  // stairs: 8 off the City, 4 off the Dawn (one a quadrant), 1 off the Throne to the Vault; none off the Vault (no fourth floor)
  const per = [0, 1, 2, 3].map(l => c.stairs.filter(s => s.level === l).length)
  ok(per.join() === '8,4,1,0', `stairs per floor 8,4,1,0, got ${per.join()}`)
  const quadOf = (x: number, z: number) => (x < c.cx ? (z < c.cz ? 0 : 3) : (z < c.cz ? 1 : 2))
  ok(new Set(c.stairs.filter(s => s.level === 1).map(s => quadOf((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2))).size === 4, 'the Dawn: one stair up in each quadrant')
  // every stair: foot on its floor, top on the floor above, its whole footprint over its own floor and under the floor above
  // (Dawn -> Throne stairs stand under the Throne: the Dawn converges inward)
  for (const s of c.stairs) {
    const lo = c.floors[s.level], hi = c.floors[s.level + 1]
    ok(Math.abs(s.foot.y - lo.y) < 1e-9 && Math.abs(s.top.y - hi.y) < 1e-9, `stair on floor ${s.level}: foot/top not on the floors`)
    ok(s.x0 >= lo.x0 && s.x1 <= lo.x1 && s.z0 >= lo.z0 && s.z1 <= lo.z1, `stair on floor ${s.level} pokes off its floor`)
    ok(s.top.x > hi.x0 && s.top.x < hi.x1 && s.top.z > hi.z0 && s.top.z < hi.z1, `stair on floor ${s.level}: its top is off the floor above`)
    // the floor above is OPEN over the stair's top flight (you come up through it) and solid at the top point
    const yUp = hi.y - 0.1, mx = (s.path[1].x + s.top.x) / 2, mz = (s.path[1].z + s.top.z) / 2
    ok(!c.solids(mx - 0.1, yUp, mz - 0.1, mx + 0.1, yUp, mz + 0.1).some(p => p.kind === 'deck'), `stair on floor ${s.level}: a deck closes over its top flight`)
    ok(c.solids(s.top.x, hi.y - 0.1, s.top.z, s.top.x, hi.y - 0.1, s.top.z).some(p => p.kind === 'deck'), `stair on floor ${s.level}: no deck under its top`)
  }
  // the Throne: a throne, three plinths (graybox; no Guard), the Vault: the sealed wooden door and the pedestal; nothing above it
  ok(c.parts.filter(p => p.kind === 'throne').length === 1 && c.parts.filter(p => p.kind === 'plinth').length === 3, 'the Throne: one throne, three plinths')
  ok(c.parts.filter(p => p.kind === 'vaultdoor').length === 1 && c.parts.filter(p => p.kind === 'pedestal').length === 1, 'the Vault: one wooden door, one pedestal')
  const vd = c.parts.find(p => p.kind === 'vaultdoor')!
  ok(vd.level === 3 && vd.y1 - vd.y0 >= 15 && Math.abs(c.vaultEntrance.y - c.floors[3].y) < 1e-9, 'the wooden door is giant (>= 15 m), on the Vault floor; the entrance on that floor')
  ok(Math.max(...c.parts.map(p => p.y1)) <= c.floors[3].y + CRUCIBLE.VAULT_WALL_H + 1e-9, 'nothing stands over the Vault')
  // every part sits on (or in) its own level's storey
  for (const p of c.parts) ok(p.y0 >= c.floors[p.level].y - 0.5 - 1e-9 && p.y1 <= c.floors[p.level].y + CRUCIBLE.FLOOR_H + 1e-9, `${p.kind} on level ${p.level} leaves its storey (${p.y0.toFixed(1)}..${p.y1.toFixed(1)})`)
  // the upper floors' wide parts never sit in the pads' spawn column... and the Dawn's cover keeps off the stairs (walkable below)
  const grids = [0, 1, 2, 3].map(l => walkGrid(c, l))
  for (const s of c.stairs) { const g = grids[s.level], k = Math.floor((s.foot.x - g.x0)) + Math.floor((s.foot.z - g.z0)) * g.nx; ok(!g.blocked[k], `stair on floor ${s.level}: its foot is blocked`) }
  for (const s of c.stairs) { const g = grids[s.level + 1], k = Math.floor((s.top.x - g.x0)) + Math.floor((s.top.z - g.z0)) * g.nx; ok(!g.blocked[k], `stair on floor ${s.level}: its top is blocked on the floor above`) }
  // ★ EVERY pad climbs the whole pyramid (walk graph on each floor + the stairs), and the walk is the real walker's
  const climbs = c.pads.map(p => climbRoute(c, grids, p))
  climbs.forEach((r, k) => {
    ok(!!r, `pad ${k}: no way from the City to the Vault's door`)
    if (!r) return
    ok(r.landings.map(l => l.level).join() === '1,2,3,3', `pad ${k}: landings ${r.landings.map(l => l.level).join()}`)
    ok(Math.hypot(r.pts[r.pts.length - 1].x - c.vaultEntrance.x, r.pts[r.pts.length - 1].z - c.vaultEntrance.z) < 1e-9, `pad ${k}: the climb does not end at the Vault's door`)
  })
  for (const sd of ['a', 'b', 'c']) { const t = buildCrucible(sd, AT), gg = [0, 1, 2, 3].map(l => walkGrid(t, l)); ok(t.pads.every(p => !!climbRoute(t, gg, p)), `seed ${sd}: a pad cannot climb`) }
  for (const k of [0, 10]) {
    const r = climbs[k]; if (!r) continue
    const w = walkLog(c, r.pts)
    ok(w.reached === r.pts.length, `pad ${k} CLIMB: ${w.why} at (${w.at.px.toFixed(1)}, ${w.at.py.toFixed(1)}, ${w.at.pz.toFixed(1)})`)
    for (const L of r.landings) {
      const y = w.ys[L.idx]
      ok(y !== undefined && Math.abs(y - L.y) < 0.05, `pad ${k} CLIMB: arrived on ${LEVELS[L.level]} at y ${y?.toFixed(3)}, the floor is ${L.y}`)
    }
    ok(Math.abs(w.at.py - c.floors[3].y) < 0.05 && Math.hypot(w.at.px - c.vaultEntrance.x, w.at.pz - c.vaultEntrance.z) < 1.2, `pad ${k} CLIMB: stands at the Vault's door (y ${w.at.py.toFixed(2)})`)
  }
  // mutation guard: close the Dawn over every City stair (no openings) and NO pad can get its body up: the real walker stalls
  {
    const t0 = buildCrucible(CRUCIBLE_SEED, AT), f = t0.floors[1], r = climbRoute(t0, [0, 1, 2, 3].map(l => walkGrid(t0, l)), t0.pads[0])
    const seal = { kind: 'deck' as const, chamber: -1, level: 1, x0: f.x0 + 0.1, x1: f.x1 - 0.1, z0: f.z0 + 0.1, z1: f.z1 - 0.1, y0: f.y - 3, y1: f.y - 0.05 }
    const t: Crucible = { ...t0, solids: (x0, y0, z0, x1, y1, z1) => { const o = t0.solids(x0, y0, z0, x1, y1, z1); return seal.x0 <= x1 && seal.x1 >= x0 && seal.z0 <= z1 && seal.z1 >= z0 && seal.y0 <= y1 && seal.y1 >= y0 ? [...o, seal] : o } }
    const w = r ? walkLog(t, r.pts) : null
    ok(!!w && w.reached < r!.landings[0].idx + 1, `control: with the Dawn sealed over the stairs, pad 0 still came up (${w?.reached})`)
  }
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
