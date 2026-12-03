// node test: npx tsx src/app/shimmer/open/shared/zone-roof.test.ts (BETA M360 s2: the tower roof, its own Hollow zone; first in holds it)
import { roofOf, roofGeo, roofTerrain, roofWalk, roofCell, roofUnder, roofFree, topUpRoof, dropFarRoof, withoutRoof, newRoofFill, roofMine, isRoofId,
  ROOF_HOLLOWS, ROOF_KINDS, ROOF_REFILL_S, ROOF_EDGE, ROOF_GI, ROOF_DROP_R } from './zone-roof'
import { GROUND_GEO, newBook, tickBook, hearClaim, zoneAt, stepOwners } from './zone-owner'
import { encodeRows, decodeRows, applyRows, settleRunners, enterBubbles, type ZHollow } from './zone-fight'
import { buildTower, roofHole, TOWER_SEED } from '../ather/tower'
import { newCombat, spawnHollow, populate, stepCombat, groundEntry, type Terrain } from '../ather/combat'
import { aimPoint } from '../ather/combat-casts'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// M360 s8: seeds stack different floors; the roof suite takes the first seed with a COLLAPSE (its roof has inner break edges to fence)
const SEED = [TOWER_SEED, ...Array.from({ length: 50 }, (_, k) => `s8-${k}`)].find(s => buildTower(s, { x: 0, z: 0 }).layouts.includes('collapsed'))!
const t = buildTower(SEED, { x: 100, z: -60 }, () => 0)
const r = roofOf(t, roofHole(t))
ok(isRoofId(r.id) && /^-?\d+,-?\d+$/.test(r.id) && r.id.split(',').map(Number)[0] === ROOF_GI, `the roof's zone id ${r.id} is numeric like a ground zone's (claim word + snap home column carry it)`)
ok(r.y === t.roofY && r.roof === t.slab[t.floors], 'the roof zone is the tower roof (its y, its slab)')
// a roof spot to stand on: the walk route's last point (the roof's middle)
const mid = t.route[t.route.length - 1]
ok(roofCell(r, mid.x, mid.z) && roofWalk(r, mid.x, mid.z), 'the roof\'s middle is roof, and a Hollow may stand there')

// ── the zone book: on the roof = the roof zone, the same spot on the ground floor = the ground zone ──
const geo = roofGeo([r])
ok(roofGeo([]) === GROUND_GEO, 'no roofs = the ground geometry exactly (flag off: the book is as it was)')
ok(geo.zoneOf({ id: 'a', x: mid.x, z: mid.z, y: r.y }) === r.id, 'standing on the roof: the roof zone')
ok(geo.zoneOf({ id: 'a', x: mid.x, z: mid.z, y: t.y }) === zoneAt(mid.x, mid.z).id, 'the same spot on the ground floor: the ground zone')
ok(geo.zoneOf({ id: 'a', x: mid.x, z: mid.z }) === zoneAt(mid.x, mid.z).id, 'no height known: the ground zone (never a roof by guess)')
ok(roofUnder([r], mid.x, r.y - 3, mid.z) === null, 'three metres down the last flight is not ON the roof (no claim from the stair)')
{ // first in holds it; a later arrival on the roof does not take it; the holder goes down -> it hands to the one still up
  const order = ['A', 'B']
  const up = (id: string) => ({ id, x: mid.x, z: mid.z, y: r.y }), down = (id: string, dy: number) => ({ id, x: mid.x + 2, z: mid.z, y: r.y - dy })
  let s = stepOwners({}, [down('A', 0), down('B', 3 * t.floorH)], ['B', 'A'], geo)   // B outranks A, but B is not up yet
  const gz = zoneAt(mid.x, mid.z).id, g0 = s.owners[gz]
  s = stepOwners(s.owners, [up('A'), down('B', 3 * t.floorH)], ['B', 'A'], geo)
  ok(s.owners[r.id] === 'A', 'A climbs first: A holds the roof')
  s = stepOwners(s.owners, [up('A'), up('B')], ['B', 'A'], geo)
  ok(s.owners[r.id] === 'A' && !s.handovers.length, 'B (better rank) arrives: A keeps it (first in wins), no handover')
  s = stepOwners(s.owners, [down('A', 3), up('B')], ['B', 'A'], geo)
  ok(s.owners[r.id] === 'A', 'A on the last flight (3 m under): still A\'s (no flap at the hole)')
  s = stepOwners(s.owners, [down('A', 6), up('B')], ['B', 'A'], geo)
  ok(s.owners[r.id] === 'B' && s.handovers.some(h => h.zone === r.id && h.from === 'A' && h.to === 'B' && h.why === 'left'), 'A goes down past the last flight: the roof hands to B')
  ok(!!g0 && s.owners[gz] === g0 && !s.handovers.some(h => h.zone === gz), `and the ground zone under the tower never changed hands (${g0} the whole time)`)
  s = stepOwners(s.owners, [down('A', 6), { id: 'B', x: r.x1 + 40, z: mid.z, y: 0 }], order, geo)
  ok(!(r.id in s.owners) && s.handovers.some(h => h.zone === r.id && h.to === null), 'B walks off too: nobody holds the roof')
}
{ // the claim word carries the roof id between two books, and both agree
  const ba = newBook(), bb = newBook()
  const A = { id: 'A', x: mid.x, z: mid.z, y: r.y }, B = { id: 'B', x: r.x1 + 30, z: mid.z, y: 0 }
  const ca = tickBook(ba, 'A', [A, B], ['A', 'B'], 0, geo)
  ok(!!ca && ca.z.includes(r.id), `A's claim names the roof (${ca?.z.join(' ')})`)
  hearClaim(bb, 'A', ca, 0)
  ok(bb.heard.get('A')?.zones.includes(r.id) === true, 'B hears it (hearClaim keeps the roof id)')
  tickBook(bb, 'B', [A, B], ['A', 'B'], 10, geo)
  ok(bb.owners[r.id] === 'A', 'B\'s book: the roof is A\'s')
}

// ── the fight's ground on the roof ──
const flat: Terrain = { heightAt: () => 0, walkable: () => true }
const T = roofTerrain(flat, [r])
ok(T.heightAt(mid.x, mid.z) === r.y && T.heightAt(r.x1 + 5, mid.z) === 0, 'over a roof cell the ground is the roof; off the footprint it is the land')
ok(roofTerrain(flat, []) === flat, 'no roofs = the land as it was')
{ // every spot a rooftop Hollow may stand: on the roof, clear of the parapets and rails (ROOF_EDGE), never in the hole
  let n = 0, bad = 0
  for (let x = r.x0; x <= r.x1; x += 0.5) for (let z = r.z0; z <= r.z1; z += 0.5) {
    if (!T.walkable(x, z)) continue
    n++
    const hit = t.solids(x - 0.6, r.y + 0.2, z - 0.6, x + 0.6, r.y + 1.0, z + 0.6).filter(p => p.kind === 'shell' || p.kind === 'rail' || p.kind === 'wall')
    if (hit.length || !roofCell(r, x, z)) bad++
  }
  ok(n > 500 && bad === 0, `rooftop Hollow ground: ${n} spots, ${bad} inside a parapet / rail or off the roof`)
  ok(!T.walkable(r.x0 + 0.3, mid.z) && !T.walkable(r.x0 - 0.3, mid.z) && T.walkable(r.x0 - 3, mid.z), 'the wall line is closed both ways (a ground Hollow never steps onto the roof, a rooftop one never off it)')
  const h = r.hole
  ok(!T.walkable((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2), 'never in the stair hole')
}
{ // ★ the arena is ENCLOSED: every roof edge (outer face or a collapse break) has the waist-high parapet on it
  let edges = 0, open = 0, inner = 0
  const C = r.cell
  for (let j = 0; j < r.nz; j++) for (let i = 0; i < r.nx; i++) {
    if (!r.roof[i + j * r.nx]) continue
    const cx = r.x0 + (i + 0.5) * C, cz = r.z0 + (j + 0.5) * C
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj, out = ni < 0 || nj < 0 || ni >= r.nx || nj >= r.nz || !r.roof[ni + nj * r.nx]
      if (!out) continue
      edges++; if (ni >= 0 && nj >= 0 && ni < r.nx && nj < r.nz) inner++
      const ex = cx + di * (C / 2 - 0.25), ez = cz + dj * (C / 2 - 0.25)
      const wall = t.solids(ex - 0.05, r.y + 0.6, ez - 0.05, ex + 0.05, r.y + 0.7, ez + 0.05).some(p => p.kind === 'shell' && p.y1 >= r.y + 1.0 && p.y1 <= r.y + 1.4)
      if (!wall) open++
    }
  }
  ok(inner > 0, `the roof has a collapse break to fence (${inner} inner edges)`)
  ok(edges > 0 && open === 0, `every roof edge has the waist-high parapet (${edges} edges, ${open} open)`)
}

{ // and no two roof parapet pieces overlap (overlapping blocks = coplanar tops that z-fight)
  const ps = t.parts.filter(p => p.floor === t.floors && p.kind === 'shell')
  let lap = 0
  for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) { const p = ps[a], q = ps[b]
    if (Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 1e-6 && Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > 1e-6 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 1e-6) lap++ }
  ok(ps.length > 50 && lap === 0, `the roof's ${ps.length} parapet pieces: ${lap} overlapping pairs`)
}

// ── the roof's Hollows: the holder raises the set once, then one per ROOF_REFILL_S ──
{ const c = newCombat(7), f = newRoofFill()
  let rn = 0.123; const rnd = () => (rn = (rn * 9301 + 49297) % 233280 / 233280)
  const made = topUpRoof(f, r, c.hollows, 100, rnd, (x, z, k) => spawnHollow(c, T, x, z, k))
  const mine = roofMine(c.hollows, r)
  ok(made === ROOF_HOLLOWS && mine.length === ROOF_HOLLOWS, `the first hold raises the whole set (${made} = ${ROOF_HOLLOWS})`)
  ok(mine.every(h => roofWalk(r, h.x, h.z) && Math.abs(h.y - (r.y + (h.kind === 'floater' ? h.y - r.y : 0))) < 1e-6 && h.y >= r.y), 'every one stands on the roof, clear of its edges')
  const kinds = mine.map(h => h.kind).sort().join(','), want = [...ROOF_KINDS].sort().join(',')
  ok(kinds === want, `today's kinds, the set ROOF_KINDS (${kinds})`)
  ok(topUpRoof(f, r, c.hollows, 101, rnd, (x, z, k) => spawnHollow(c, T, x, z, k)) === 0, 'a full roof raises nothing')
  mine[0].hp = 0; c.hollows = c.hollows.filter(h => h.hp > 0)
  ok(topUpRoof(f, r, c.hollows, 100 + ROOF_REFILL_S - 1, rnd, (x, z, k) => spawnHollow(c, T, x, z, k)) === 0, 'a kill is not replaced at once')
  ok(topUpRoof(f, r, c.hollows, 100 + ROOF_REFILL_S + 1, rnd, (x, z, k) => spawnHollow(c, T, x, z, k)) === 1, `then one per ${ROOF_REFILL_S} s`)
  // they keep to the roof under the sim (a keeper on the roof, 20 s)
  const feet = { x: mid.x, y: r.y, z: mid.z }
  c.keeper.maxHp = c.keeper.hp = 1e9
  for (let k = 0; k < 600; k++) stepCombat(c, T, feet, 1 / 30)
  const live = roofMine(c.hollows, r)
  ok(live.length > 0 && live.every(h => roofCell(r, h.x, h.z) && h.y >= r.y - 0.01), `20 s of fight on the roof: all ${live.length} still on the roof`)
  // the ground's strays never count them, nor cull them, nor rise on the footprint
  const before = c.hollows.length
  withoutRoof(c, () => populate(c, T, r.x1 + 300, mid.z, 7, undefined, roofFree([r])))
  ok(roofMine(c.hollows, r).length === live.length, 'a populate 300 m off culls none of the roof\'s (set aside)')
  ok(c.hollows.length >= before - 0 && c.hollows.filter(h => !h.home).every(h => !roofCell(r, h.x, h.z)), 'and its strays rise off the footprint')
  // a roof I no longer hold and am far from: its Hollows go
  ok(dropFarRoof(c.hollows, r, false, { x: mid.x + ROOF_DROP_R + 10, z: mid.z }).filter(h => (h as ZHollow).home === r.id).length === 0, 'not held + far off: the roof\'s Hollows go')
  ok(dropFarRoof(c.hollows, r, false, { x: mid.x + 20, z: mid.z }).length === c.hollows.length, 'not held but near: kept (a short step off the roof)')
}

// ── A holds, B draws exactly A's, A goes down: B takes them over, hp kept (zone-fight with the roof id) ──
{ const A = newCombat(1), B = newCombat(2); A.bubbles = B.bubbles = true; enterBubbles(A, 'A', null); enterBubbles(B, 'B', null)
  let rn = 0.77; const rnd = () => (rn = (rn * 9301 + 49297) % 233280 / 233280)
  topUpRoof(newRoofFill(), r, A.hollows, 0, rnd, (x, z, k) => spawnHollow(A, T, x, z, k))
  A.hollows[2].hp = Math.ceil(A.hollows[2].maxHp / 2)
  const rows = decodeRows({ h: encodeRows(A.hollows as ZHollow[]) })
  ok(rows.length === ROOF_HOLLOWS && rows.every(w => `${w[9]},${w[10]}` === r.id), 'A\'s snap rows carry the roof as their home')
  applyRows(B, T, 'A', rows, false, 0)
  ok(topUpRoof(newRoofFill(), r, B.hollows, 0, rnd, (x, z, k) => spawnHollow(B, T, x, z, k)) === 0, 'B holds the roof before A\'s set reaches it by hand: B raises none (A\'s 8 still drawn count)')
  const bIds = (B.hollows as ZHollow[]).map(h => h.id).sort(), aIds = A.hollows.map(h => h.id).sort()
  ok(JSON.stringify(bIds) === JSON.stringify(aIds) && new Set(bIds).size === bIds.length, `B draws exactly A's ${aIds.length} (same ids, no dups)`)
  ok((B.hollows as ZHollow[]).every(h => h.by === 'A' && h.home === r.id && h.y >= r.y), 'all A\'s, homed to the roof, standing on it on B\'s page')
  const ru = settleRunners(A, { [r.id]: 'B' }, 'A', new Set(['A', 'B']))
  const handed = ru.handed.get('B') ?? []
  ok(handed.length === ROOF_HOLLOWS, `A leaves the roof (the book says B): A hands all ${handed.length} to B`)
  applyRows(B, T, 'A', decodeRows({ h: encodeRows(handed) }), true, 1)
  const tk = settleRunners(B, { [r.id]: 'B' }, 'B', new Set(['A', 'B']))
  ok(tk.took.length === ROOF_HOLLOWS && (B.hollows as ZHollow[]).every(h => h.by === undefined), `B runs them now (took ${tk.took.length})`)
  const half = (B.hollows as ZHollow[]).find(h => h.id === A.hollows[2].id)
  ok(!!half && half.hp === A.hollows[2].hp, `hp kept across the hand (${half?.hp} = ${A.hollows[2].hp})`)
}

// ── ★ M360 s3: a ray fired INSIDE a floor meets that floor's walls / slabs, never the roof plane (it used to stop at once) ──
{
  // M360 s8: aimed down a PIER row (every t.pier cells a pier stands on both faces): a window row lets the round out (floor 2's layout is seeded)
  const fy = t.floorY(2) + 1.6, z = t.z0 + 3 * t.pier * 2 + 0.5
  // floor 2, eye height, straight across the footprint toward +x from just inside the W shell
  const ax = t.x0 + 1.5, bx = t.x0 + t.w + 10
  const e = groundEntry(T, ax, fy, z, bx, fy, z)
  const hitX = e === null ? null : ax + (bx - ax) * e
  ok(e !== null && e > 0.02, `a round across floor 2 flies on (entry ${e?.toFixed(3)}, at x ${hitX?.toFixed(1)}; the roof plane is ${(r.y - fy).toFixed(1)} m above it)`)
  ok(hitX !== null && hitX > ax + 0.5 && hitX <= t.x0 + t.w + 1e-6, `and stops at a part of the tower (x ${hitX?.toFixed(1)} in ${t.x0}..${t.x0 + t.w})`)
  { // the hit point touches a part: a box within a hair of it
    const hx = hitX ?? 0, near = t.solids(hx - 0.01, fy - 0.01, z - 0.01, hx + 0.02, fy + 0.01, z + 0.01)
    ok(near.length > 0, `the stop is on a tower part (${near.map(b => b.kind).join(',')})`) }
  // mutation-shaped guard: with the roof terrain's ray fields taken away (the shipped bug), the same round stops at its start
  const bug: Terrain = { heightAt: T.heightAt, walkable: T.walkable }
  ok(groundEntry(bug, ax, fy, z, bx, fy, z) === 0, 'without the ray fields the round dies at once (the bug the fields fix)')
  // up into the ceiling: a ray from floor 2 straight up stops at slab 3's underside, not at the roof
  const cx = t.x0 + t.w / 2, cz = t.z0 + 4   // near band, over slab everywhere
  const up = groundEntry(T, cx, fy, cz, cx, fy + 100, cz)
  ok(up !== null && Math.abs(fy + 100 * up - (t.floorY(3) - 0.5)) < 0.05, `a shot straight up meets the ceiling (y ${up === null ? null : (fy + 100 * up).toFixed(2)}, slab 3 under ${t.floorY(3) - 0.5})`)
  // a cast's aim on floor 2 lands on floor 2 (looking down ahead), not on the roof
  const ap = aimPoint(T, { x: cx, y: fy, z: cz }, { x: 0.6, y: -0.8, z: 0 }, 20)
  ok(Math.abs(ap.y - t.floorY(2)) < 0.1, `a cast aimed down on floor 2 meets floor 2 (y ${ap.y.toFixed(2)}, floor ${t.floorY(2)})`)
  // off the footprint nothing changed: the ray's ground is the land
  ok(groundEntry(T, r.x1 + 5, 1, mid.z, r.x1 + 40, 1, mid.z) === null && groundEntry(T, r.x1 + 5, 1, mid.z, r.x1 + 40, -1, mid.z) !== null, 'off the footprint: the land, as before')
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
