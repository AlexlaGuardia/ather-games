// BETA M399 s2: settlement gates on the v2 Wilds (settlement-gates.ts). Run: npx tsx src/app/shimmer/open/ather/settlement-gates.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import type { Network } from './network'
import { BRIGHTSTEAD_PLAZA_TOWER, plazaTowerClear, plazaTowerFromUrl } from './settlement-gates'
import { buildTower } from './tower'
import { CITIES } from './districts'
import { allGates, brightsteadGate, gateArrival, isCleared, withCleared, champTowerSite, BRIGHTSTEAD_AT, BRIGHTSTEAD_GATE_AT, BRIGHTSTEAD_TOWER_AT, BRIGHTSTEAD_RING, BRIGHTSTEAD_CROSS, CHAMP_TOWER_SIZE, GATE_R, GATE_OUT } from './settlement-gates'
import { GP_CELL, pathOf } from './ground-paint'
import { WAKE_R } from './nodes'
import { parseCleared } from './settlement-gates-save'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 0.01) => Math.abs(a - b) < e
const net = JSON.parse(readFileSync(join(process.cwd(), 'public/open/ather2/network-s1.json'), 'utf8')) as Network

// 1. Brightstead's gate. M438 s1 put it on Greg's road where the road leaves the city's ring (305, -686); M399 s5 (Alex 12-06: "use the
// gate at the center of the city for the spine") moved it to the CITY CENTRE: on the plaza, GATE_R from its middle toward the tower's
// square, its way out = the plaza middle (travel sets the keeper down on the plaza, facing the gate). Always open.
const b = brightsteadGate(net)!
const R = BRIGHTSTEAD_RING, dRing = (x: number, z: number) => Math.hypot(x - R.x, z - R.z)
ok(!!b, 'Brightstead has a gate')
ok(b && b.x === BRIGHTSTEAD_GATE_AT.x && b.z === BRIGHTSTEAD_GATE_AT.z, `M399 s5: Brightstead's gate stands at BRIGHTSTEAD_GATE_AT (got ${b && [b.x, b.z]})`)
const dPlaza = b ? Math.hypot(b.x - BRIGHTSTEAD_AT.x, b.z - BRIGHTSTEAD_AT.z) : NaN
ok(Math.abs(dPlaza - GATE_R) < 1, `M399 s5: the gate is GATE_R (${GATE_R} m) from the plaza middle (${dPlaza.toFixed(1)} m)`)
{ const tw = Math.hypot(BRIGHTSTEAD_TOWER_AT.x - BRIGHTSTEAD_AT.x, BRIGHTSTEAD_TOWER_AT.z - BRIGHTSTEAD_AT.z)
  const cos = b ? ((b.x - BRIGHTSTEAD_AT.x) * (BRIGHTSTEAD_TOWER_AT.x - BRIGHTSTEAD_AT.x) + (b.z - BRIGHTSTEAD_AT.z) * (BRIGHTSTEAD_TOWER_AT.z - BRIGHTSTEAD_AT.z)) / (dPlaza * tw) : -1
  ok(cos > 0.99, `M399 s5: the gate stands on the tower's side of the plaza (cos ${cos.toFixed(3)})`) }
ok(dRing(b.x, b.z) < R.r - 500, 'M399 s5: the gate is deep inside the city (not on its ring)')
const onRoad = (x: number, z: number, pts: readonly (readonly (number | undefined)[])[]) => pts.some((p, k) => {
  if (!k) return false
  const [ax, az] = pts[k - 1] as number[], [bx, bz] = p as number[], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz
  const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0
  return Math.hypot(ax + dx * t - x, az + dz * t - z) < 0.5
})
const old = { x: 305, z: -686 }
ok(Math.hypot(b.x - old.x, b.z - old.z) > 700, "M399 s5: no longer at the old road-end spot (305, -686)")
ok(b && b.open && !!b.city, "Brightstead's gate is open with no record at all")
ok(dRing(-300, 300) < R.r && dRing(BRIGHTSTEAD_CROSS.x, BRIGHTSTEAD_CROSS.z) > R.r, "Greg's stone is inside the city's ring, the old crossroads outside")
// its way out points at the plaza middle: the keeper is set down on the plaza, facing the gate
ok(b && near(Math.hypot(b.ox, b.oz), 1, 1e-9) && (b.ox * (BRIGHTSTEAD_AT.x - b.x) + b.oz * (BRIGHTSTEAD_AT.z - b.z)) > dPlaza - 0.01, "M399 s5: Brightstead's way out faces the plaza middle")
{ const ar = gateArrival(b)!, dA = Math.hypot(ar.x - BRIGHTSTEAD_AT.x, ar.z - BRIGHTSTEAD_AT.z)
  ok(near(dA, GATE_R - GATE_OUT, 0.5), `M399 s5: the landing is on the plaza, ${GATE_R - GATE_OUT} m from its middle (${dA.toFixed(1)})`)
  // no Wilds node wakes at the gate or the landing (a champion rising on the keeper's arrival; the plaza middle is 26 m from one)
  const T = JSON.parse(readFileSync(join(process.cwd(), 'public/open/ather2/tiles.json'), 'utf8')) as { tiles: { tx: number; ty: number; nodes: { id: string; x: number; z: number }[] }[] }
  let nn = Infinity, nid = ''
  for (const t of T.tiles) for (const n of t.nodes) for (const q of [b, ar]) { const d = Math.hypot(n.x + t.tx * 1000 - q.x, n.z + t.ty * 1000 - q.z); if (d < nn) { nn = d; nid = n.id } }
  ok(nn > WAKE_R + 20, `M399 s5: no Wilds node near the gate or its landing (nearest ${nid} ${nn.toFixed(0)} m; need > ${WAKE_R + 20})`) }

// 1b. M438 s1: Alex's paint (the LIVE ather2 layer's gpaint, Paths layer; painted in v0002) IS Brightstead: the plaza, the tower's square, the gate and the ring
const gp = (JSON.parse(readFileSync(join(process.cwd(), 'src/app/shimmer/world/ather2-edits.json'), 'utf8')) as { gpaint: Record<string, number> }).gpaint
const painted = (x: number, z: number) => pathOf(gp[`${Math.floor(x / GP_CELL)}_${Math.floor(z / GP_CELL)}`]) > 0
let sq = 0, sqN = 0
for (let dz = -30; dz <= 30; dz += 3) for (let dx = -30; dx <= 30; dx += 3) if (Math.hypot(dx, dz) <= 30) { sqN++; if (painted(BRIGHTSTEAD_AT.x + dx, BRIGHTSTEAD_AT.z + dz)) sq++ }
ok(sq === sqN, `the plaza is a big painted square: all of 30 m round it painted (${sq}/${sqN})`)
const ts = champTowerSite(); let tw = 0, twN = 0
for (let dz = 0; dz <= CHAMP_TOWER_SIZE; dz += 4) for (let dx = 0; dx <= CHAMP_TOWER_SIZE; dx += 4) { twN++; if (painted(ts.x + dx, ts.z + dz)) tw++ }
ok(tw / twN >= 0.95, `the act 5 tower's footprint stands on the painted square (${tw}/${twN})`)
ok(near(ts.x + CHAMP_TOWER_SIZE / 2, BRIGHTSTEAD_TOWER_AT.x) && near(ts.z + CHAMP_TOWER_SIZE / 2, BRIGHTSTEAD_TOWER_AT.z), 'the tower is centred on its square')
ok(dRing(BRIGHTSTEAD_TOWER_AT.x, BRIGHTSTEAD_TOWER_AT.z) < R.r - 200, 'the tower square is well inside the city')
{ let tq = 0, tqN = 0
  for (let dz = -30; dz <= 30; dz += 3) for (let dx = -30; dx <= 30; dx += 3) if (Math.hypot(dx, dz) <= 30) { tqN++; if (painted(BRIGHTSTEAD_TOWER_AT.x + dx, BRIGHTSTEAD_TOWER_AT.z + dz)) tq++ }
  ok(tq === tqN, `the tower's site is a big painted square (${tq}/${tqN})`) }
// no Wilds node within WAKE_R of the tower's footprint (a node there wakes its champion under the roof fight: the roof boss never rises,
// the 12-05 m402 walk failure with the tower on the plaza, 26 m from first-wilds:0,2)
{ const T = JSON.parse(readFileSync(join(process.cwd(), 'public/open/ather2/tiles.json'), 'utf8')) as { tiles: { tx: number; ty: number; nodes: { id: string; x: number; z: number }[] }[] }
  const half = Math.hypot(CHAMP_TOWER_SIZE, CHAMP_TOWER_SIZE) / 2
  let nn = Infinity, nid = ''
  for (const t of T.tiles) for (const n of t.nodes) { const d = Math.hypot(n.x + t.tx * 1000 - BRIGHTSTEAD_TOWER_AT.x, n.z + t.ty * 1000 - BRIGHTSTEAD_TOWER_AT.z); if (d < nn) { nn = d; nid = n.id } }
  ok(nn > half + WAKE_R + 10, `no Wilds node near the tower (nearest ${nid} ${nn.toFixed(0)} m; need > ${(half + WAKE_R + 10).toFixed(0)})`) }
ok(b && painted(b.x, b.z), "the gate stands on Alex's paint")
{ let q = 0, qN = 0   // M399 s5: on the plaza's painted square, not a lot edge: all of 15 m round the gate painted
  for (let dz = -15; dz <= 15; dz += 3) for (let dx = -15; dx <= 15; dx += 3) if (Math.hypot(dx, dz) <= 15) { qN++; if (painted(b.x + dx, b.z + dz)) q++ }
  ok(q === qN, `M399 s5: all of 15 m round the gate painted (${q}/${qN})`) }
// no network road runs through the tower's footprint (the walk check's own rule)
let thru = 0
for (const q of net.paths) for (let k = 1; k < q.pts.length; k++) for (let t = 0; t <= 1; t += 0.05) {
  const x = q.pts[k - 1][0] + (q.pts[k][0] - q.pts[k - 1][0]) * t, z = q.pts[k - 1][1] + (q.pts[k][1] - q.pts[k - 1][1]) * t
  if (x > ts.x - 4 && x < ts.x + CHAMP_TOWER_SIZE + 8 && z > ts.z - 4 && z < ts.z + CHAMP_TOWER_SIZE + 8) thru++
}
ok(thru === 0, `no network road through the tower's footprint (${thru})`)
// the ring covers the painted city: every LOT cell (a painted cell with its whole 30 m square painted: lots and squares, never a
// street) in the city's box is inside, and the ring is tight (a lot within 60 m of its edge). Box = the city's, not the far-west paint.
{ const box = { x0: -1500, x1: 400, z0: -1300, z1: 1000 }, H = 7   // 7 cells a side = the 30 m window
  const i0 = Math.floor(box.x0 / GP_CELL), j0 = Math.floor(box.z0 / GP_CELL), W = Math.floor(box.x1 / GP_CELL) - i0 + 1, D = Math.floor(box.z1 / GP_CELL) - j0 + 1
  const S = new Int32Array((W + 1) * (D + 1))
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) S[(j + 1) * (W + 1) + i + 1] = (pathOf(gp[`${i + i0}_${j + j0}`]) > 0 ? 1 : 0) + S[j * (W + 1) + i + 1] + S[(j + 1) * (W + 1) + i] - S[j * (W + 1) + i]
  const sum = (a: number, c: number, b2: number, d: number) => S[d * (W + 1) + b2] - S[c * (W + 1) + b2] - S[d * (W + 1) + a] + S[c * (W + 1) + a]
  let lots = 0, outside = 0, far = 0, edge = Infinity
  for (let j = H; j < D - H; j++) for (let i = H; i < W - H; i++) {
    if (sum(i - H, j - H, i + H + 1, j + H + 1) !== (2 * H + 1) ** 2) continue
    const x = (i + i0 + 0.5) * GP_CELL, z = (j + j0 + 0.5) * GP_CELL
    if (Math.hypot(x - BRIGHTSTEAD_CROSS.x, z - BRIGHTSTEAD_CROSS.z) < 60) continue   // the old crossroads' roundabout: a hub, not the city
    lots++; const d = dRing(x, z); if (d > R.r) { outside++; far = Math.max(far, d) } else edge = Math.min(edge, R.r - d)
  }
  ok(lots > 1000, `the city's painted lots found (${lots} lot cells)`)
  ok(outside === 0, `every painted lot inside Brightstead's ring (${outside} out, farthest ${far.toFixed(0)} m)`)
  ok(edge < 60, `the ring is tight: a lot ${edge.toFixed(0)} m inside its edge`) }

// 2. every season settlement has a gate GATE_R out on a road of its own, shut with no record
const none = allGates(net, null), fresh = allGates(net, [])
ok(none.length === 12 && none[0].id === 'brightstead', `12 gates: Brightstead + 11 settlements (got ${none.length})`)
for (const s of net.settlements) {
  const g = none.find(q => q.id === s.id)
  ok(!!g, `${s.id} ${s.name} has a gate`)
  if (!g) continue
  ok(near(Math.hypot(g.x - s.x, g.z - s.z), GATE_R, 0.5), `${s.id} gate ${GATE_R} m out`)
  const roads = net.paths.filter(p => p.a === s.id || p.b === s.id)
  ok(roads.some(p => onRoad(g.x, g.z, p.pts)), `${s.id} gate on one of its roads`)
  ok(!g.open, `${s.id} gate shut with no record`)
  ok(!fresh.find(q => q.id === s.id)!.open, `${s.id} gate shut on an empty cleared list`)
}

// 3. cleared = in the keeper's cleared list: that gate opens, the rest stay shut (s3: the infection record no longer opens anything)
const gs = allGates(net, ['s1-3'])
ok(gs.find(g => g.id === 's1-3')!.open, 'a cleared settlement (s1-3) opens its gate')
ok(!gs.find(g => g.id === 's1-6')!.open && !gs.find(g => g.id === 's1-2')!.open, 'the others stay shut')
ok(gs.filter(g => g.open).map(g => g.id).join() === 'brightstead,s1-3', `open = Brightstead + s1-3 (got ${gs.filter(g => g.open).map(g => g.id)})`)
ok(isCleared('s1-3', ['s1-3']) && !isCleared('s1-2', ['s1-3']) && !isCleared('s1-3', null), 'isCleared reads the list only')

// 3b. withCleared: a settlement's Hollows = the zone its middle stands in; that zone clean = the settlement cleared
const zoneOf = (x: number, z: number) => `z:${Math.round(x)},${Math.round(z)}`   // a stand-in zone field: one zone per settlement middle
const s9 = net.settlements.find(s => s.id === 's1-9')!, s5 = net.settlements.find(s => s.id === 's1-5')!
const z9 = zoneOf(s9.x, s9.z)
const c0: readonly string[] = []
ok(withCleared(net, c0, zoneOf, []) === c0, 'nothing clean: the same list back (no save)')
ok(withCleared(net, c0, zoneOf, ['z:1,1', 'other']) === c0, 'a clean zone holding no settlement clears none')
const c1 = withCleared(net, c0, zoneOf, [z9])
ok(c1.join() === 's1-9', `s1-9's zone clean -> s1-9 cleared (got ${c1.join()})`)
ok(allGates(net, c1).find(g => g.id === 's1-9')!.open, "and s1-9's gate opens")
ok(withCleared(net, c1, zoneOf, [z9]) === c1, 'already cleared: the same list back')
const c2 = withCleared(net, c1, zoneOf, [zoneOf(s5.x, s5.z)])
ok(c2.join() === 's1-5,s1-9', `only grows: s1-9 stays when its zone greys again, s1-5 added (got ${c2.join()})`)
ok(withCleared(net, c0, () => null, [z9]) === c0, 'no zone known at the middle (tiles not indexed): nothing cleared')
const shared = withCleared(net, c0, () => 'one', ['one'])
ok(shared.length === 11 && !shared.includes('greg') && !shared.includes('brightstead'), `every gated settlement in a clean zone, never a gateless place (got ${shared.length})`)
// the stored list: junk dropped, sorted, unique
ok(parseCleared({ v: 1, cleared: ['s1-9', 's1-2', 's1-9', 7, 'greg', null] }).join() === 's1-2,s1-9', 'parseCleared drops junk, sorts, dedups')
ok(parseCleared(null).length === 0 && parseCleared({ cleared: 'x' }).length === 0, 'parseCleared: no list = none')

// 4. arrival: a shut gate refuses; an open one sets down GATE_OUT outside, facing the gate (yaw = bearing gate -> keeper)
ok(gateArrival(none.find(g => g.id === 's1-3')!) === null, 'travel to a shut gate is refused')
const ar = gateArrival(gs.find(g => g.id === 's1-3')!)!, g3 = gs.find(g => g.id === 's1-3')!
const s3 = net.settlements.find(s => s.id === 's1-3')!
ok(!!ar && near(Math.hypot(ar.x - g3.x, ar.z - g3.z), GATE_OUT), `arrives ${GATE_OUT} m from the gate`)
ok(!!ar && Math.hypot(ar.x - s3.x, ar.z - s3.z) > GATE_R, 'arrives OUTSIDE the gate (farther from the middle)')
ok(!!ar && near(ar.yaw, Math.atan2(ar.x - g3.x, ar.z - g3.z)), 'faces the gate')
const ab = gateArrival(b)!
// M399 s5: the city-centre gate sets the keeper down on the PLAZA side (was: outside the city's ring), facing the gate
ok(!!ab && Math.hypot(ab.x - BRIGHTSTEAD_AT.x, ab.z - BRIGHTSTEAD_AT.z) < GATE_R && near(Math.hypot(ab.x - b.x, ab.z - b.z), GATE_OUT) && near(ab.yaw, Math.atan2(ab.x - b.x, ab.z - b.z)), "Greg's portal sets down just inside Brightstead's gate, on the plaza, facing it")

// 5. BETA M396 s5: the plaza tower (BRIGHTSTEAD_PLAZA_TOWER): the generator's own footprint, off Alex's paint, near the gate, clear of
//    every road / node / district champion / settlement / the act 5 tower, and the ?city=1 lots' clear ring holds the whole footprint
{ const P = BRIGHTSTEAD_PLAZA_TOWER, t = buildTower(P.seed, { x: P.x0, z: P.z0 })
  ok(t.w === P.w && t.d === P.d && t.x0 === P.x0 && t.z0 === P.z0, `M396 s5: the seed builds the footprint written down (${t.w}x${t.d})`)
  ok(t.floors >= 5 && t.floors <= 7 && t.w >= 44 && t.w <= 56 && t.d >= 44 && t.d <= 56, 'M396 s5: an M360 tower (5-7 floors, 44-56 m)')
  let pn = 0
  for (let z = P.z0 - 3; z <= P.z0 + P.d + 3; z += 1) for (let x = P.x0 - 3; x <= P.x0 + P.w + 3; x += 1) if (painted(x, z)) pn++
  ok(pn === 0, `M396 s5: no painted path under the plaza tower or 3 m round it (${pn})`)
  const ex = Math.max(P.x0 - BRIGHTSTEAD_GATE_AT.x, 0, BRIGHTSTEAD_GATE_AT.x - (P.x0 + P.w)), ez = Math.max(P.z0 - BRIGHTSTEAD_GATE_AT.z, 0, BRIGHTSTEAD_GATE_AT.z - (P.z0 + P.d))
  ok(Math.hypot(ex, ez) < 110, `M396 s5: the plaza tower stands near the gate (${Math.hypot(ex, ez).toFixed(0)} m to its wall)`)
  const c = plazaTowerClear(), half = Math.hypot(P.w, P.d) / 2
  const T = JSON.parse(readFileSync(join(process.cwd(), 'public/open/ather2/tiles.json'), 'utf8')) as { tiles: { tx: number; ty: number; nodes: { id: string; x: number; z: number }[] }[] }
  let nn = Infinity
  for (const tl of T.tiles) for (const n of tl.nodes) nn = Math.min(nn, Math.hypot(n.x + tl.tx * 1000 - c.x, n.z + tl.ty * 1000 - c.z))
  ok(nn > half + WAKE_R, `M396 s5: no Wilds node wakes under the plaza tower (nearest ${nn.toFixed(0)} m)`)
  const champs = CITIES.flatMap(ci => ci.districts.map(d => d.champ))
  ok(champs.every(q => Math.hypot(q.x - c.x, q.z - c.z) > half + 40), 'M396 s5: no district champion by the plaza tower')
  ok(Math.hypot(BRIGHTSTEAD_TOWER_AT.x - c.x, BRIGHTSTEAD_TOWER_AT.z - c.z) > half + CHAMP_TOWER_SIZE, 'M396 s5: well apart from the act 5 tower')
  ok(net.settlements.every(s => Math.hypot(s.x - c.x, s.z - c.z) > half + 60), 'M396 s5: no settlement by the plaza tower')
  let rd = 0
  for (const q of net.paths) for (let k = 1; k < q.pts.length; k++) for (let u = 0; u <= 1; u += 0.05) {
    const x = q.pts[k - 1][0] + (q.pts[k][0] - q.pts[k - 1][0]) * u, z = q.pts[k - 1][1] + (q.pts[k][1] - q.pts[k - 1][1]) * u
    if (x > P.x0 - 4 && x < P.x0 + P.w + 4 && z > P.z0 - 4 && z < P.z0 + P.d + 4) rd++
  }
  ok(rd === 0, `M396 s5: no network road through the plaza tower (${rd})`)
  ok([[P.x0, P.z0], [P.x0 + P.w, P.z0], [P.x0, P.z0 + P.d], [P.x0 + P.w, P.z0 + P.d]].every(([x, z]) => Math.hypot(x - c.x, z - c.z) < c.r - 4), "M396 s5: the lots' clear ring holds every corner")
  ok(!plazaTowerFromUrl('') && plazaTowerFromUrl('?btower=1') && !plazaTowerFromUrl('?btower=0'), 'M396 s5: behind ?btower=1 (over the +0.5 ms default-on bar), off by default') }

console.log(`settlement-gates: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
