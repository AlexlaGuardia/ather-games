// BETA M384 s1: the lost grounds, on the REAL Wilds data. Run: npx tsx src/app/shimmer/open/ather/lost-grounds.test.ts
// LG_MUT=<name> breaks one rule in a copy of the inputs/outputs; the run must FAIL (mutation check).
import { readFileSync } from 'node:fs'
import { WILDS_RIM } from './wilds-rim'
import { ATC } from './lingston'
import { GREG_WAYMARK } from './waymarks'
import {
  pickLostGrounds, lostCandidates, buildLostRuin, withLostGrounds, wakeRide, wakeAngle, awake, nestRaise, lostAtHub, inRim, rimDist,
  lostGroundsFromUrl, lostGroundLabel, LOST_N, LOST_RULES, LOST_WILD, LOST_RIDES, WAKE_S, WAKE_MANA, NEST_N, NEST_RAISE_R, NEST_LET_GO_R,
  type LostInputs, type LostGround,
} from './lost-grounds'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const MUT = process.env.LG_MUT ?? ''

const B = 'public/open/wilds'
const T = JSON.parse(readFileSync(`${B}/tiles.json`, 'utf8'))
const N = JSON.parse(readFileSync(`${B}/network-s1.json`, 'utf8'))
const I: LostInputs = { tiles: T.tiles, paths: N.paths, settlements: N.settlements, rim: WILDS_RIM, lingston: { x: ATC.x, z: ATC.z }, greg: { x: GREG_WAYMARK.x, z: GREG_WAYMARK.z } }
const city = (() => { const g = pickLostGrounds(1, I)[2]; return { x: g.x, z: g.z } })()   // an M360 city spot ON a city-blind ground (as the page passes its tower site)
const Ic: LostInputs = { ...I, cities: [city] }

const dseg = (px: number, pz: number, a: readonly number[], b: readonly number[]) => { const vx = b[0] - a[0], vz = b[1] - a[1], L = vx * vx + vz * vz, t = L ? Math.max(0, Math.min(1, ((px - a[0]) * vx + (pz - a[1]) * vz) / L)) : 0; return Math.hypot(px - a[0] - t * vx, pz - a[1] - t * vz) }
const trail = (x: number, z: number) => Math.min(...N.paths.flatMap((p: { pts: number[][] }) => p.pts.slice(1).map((q, k) => dseg(x, z, p.pts[k], q))))
const zoneAt = (x: number, z: number) => { for (const t of T.tiles) for (const n of t.nodes) if ((t.tx * 5 + n.i - 2) * 200 === x && (t.ty * 5 + n.j - 2) * 200 === z) return n.zone ?? 'meadows'; return null }

function rulesHold(gs: LostGround[], inp: LostInputs, tag: string) {
  ok(gs.length === LOST_N, `${tag}: ${gs.length} grounds, want ${LOST_N}`)
  for (const g of gs) {
    const w = `${tag} ${g.id} (${g.x},${g.z})`
    ok(g.x % LOST_RULES.sq === 0 && g.z % LOST_RULES.sq === 0, `${w}: not a zone-square centre`)
    ok(LOST_WILD.includes(zoneAt(g.x, g.z) ?? 'none') && g.zone === zoneAt(g.x, g.z), `${w}: zone ${zoneAt(g.x, g.z)} is not wild`)
    ok(inRim(WILDS_RIM, g.x, g.z) && rimDist(WILDS_RIM, g.x, g.z) >= LOST_RULES.rimIn, `${w}: within ${LOST_RULES.rimIn} m of the rim or past it`)
    ok(trail(g.x, g.z) >= LOST_RULES.trail, `${w}: ${trail(g.x, g.z).toFixed(0)} m off a trail`)
    ok(N.settlements.every((s: { x: number; z: number }) => Math.hypot(s.x - g.x, s.z - g.z) >= LOST_RULES.settlement), `${w}: near a settlement`)
    ok(Math.hypot(g.x - ATC.x, g.z - ATC.z) >= LOST_RULES.lingston, `${w}: near Lingston`)
    ok(Math.hypot(g.x - GREG_WAYMARK.x, g.z - GREG_WAYMARK.z) >= LOST_RULES.greg, `${w}: near Greg's waymark`)
    for (const c of inp.cities ?? []) ok(Math.hypot(g.x - c.x, g.z - c.z) >= LOST_RULES.city, `${w}: near a city`)
  }
  ok(new Set(gs.map(g => `${g.x},${g.z}`)).size === gs.length, `${tag}: two grounds on one spot`)
  ok(JSON.stringify(gs.map(g => g.ride)) === JSON.stringify(LOST_RIDES), `${tag}: rides ${gs.map(g => g.ride)}`)
  ok(gs.filter(g => g.nest).length === 2, `${tag}: ${gs.filter(g => g.nest).length} nests, want 2`)
  const dL = (g: LostGround) => Math.hypot(g.x - ATC.x, g.z - ATC.z), nearestNest = Math.min(...gs.filter(g => g.nest).map(dL))
  ok(gs.filter(g => !g.nest).every(g => dL(g) <= nearestNest), `${tag}: a nest is not among the 2 farthest from Lingston`)
  ok(gs.filter(g => g.clock).length === 1 && gs.find(g => g.clock)!.ride === 'bigtop', `${tag}: the stopped clock is not (only) at the big top`)
  // spread: farthest-point picks, so no two grounds closer than 1 km on this map
  let near = Infinity; for (const a of gs) for (const b of gs) if (a !== b) near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z))
  ok(near >= 1000, `${tag}: two grounds only ${near.toFixed(0)} m apart`)
}

// ── candidates: the design's count on the real data (144 squares, design §1) ──
const C = lostCandidates(I)
ok(C.length === 144, `candidates ${C.length}, design says 144`)

// ── 5 per season seed, the spot rules hold for each ──
const seasons = [1, 2, 3, 4, 5, 6, 7, 8]
const per = seasons.map(s => {
  let gs = pickLostGrounds(s, Ic)
  if (MUT === 'trail') gs = gs.map((g, k) => k ? g : { ...g, ...C.reduce((a, c) => trail(c.x, c.z) < trail(a.x, a.z) ? c : a, C[0]), x: 400, z: -1400 })   // a ground moved onto a trail
  if (MUT === 'four') gs = gs.slice(0, 4)
  if (MUT === 'city') gs = pickLostGrounds(s, I)   // the city ignored
  if (MUT === 'nest') gs = gs.map((g, k) => ({ ...g, nest: k < 2 }))
  rulesHold(gs, Ic, `season ${s}`)
  return gs
})
// generated PER SEASON (not hard-coded): seasons lay them out differently, one season always the same
ok(new Set(per.map(gs => gs.map(g => `${g.x},${g.z}`).sort().join('|'))).size >= 4, 'the seasons do not move the grounds')
ok(JSON.stringify(pickLostGrounds(3, Ic)) === JSON.stringify(per[2]), 'one season laid out twice differently')
ok(JSON.stringify(pickLostGrounds(1, { ...Ic, tiles: [...T.tiles].reverse() })) === JSON.stringify(per[0]), 'the index order moved the grounds')
// the city rule bites: a city on a season-1 ground pushes it away
const g0 = per[0][0], moved = pickLostGrounds(1, { ...I, cities: [{ x: g0.x, z: g0.z }] })
ok(moved.every(g => Math.hypot(g.x - g0.x, g.z - g0.z) >= LOST_RULES.city), 'a city on a ground did not push it away')

// ── the ruin: parts, collision, rag canvas + dead grey cells, no gold ──
const flat = () => 3
for (const g of per[0]) {
  const r = buildLostRuin(1, g, flat)
  ok(r.parts.length > 15 && r.solids.length >= 3, `${g.ride}: ${r.parts.length} parts / ${r.solids.length} solids`)
  ok(r.parts.some(p => p.mat === 'cell') && r.parts.some(p => p.turns), `${g.ride}: no cell or nothing turns`)
  ok(r.parts.some(p => p.mat === 'rag' || p.mat === 'rose'), `${g.ride}: no rag canvas`)
  ok(r.parts.every(p => p.y > 3 - 0.5), `${g.ride}: a part sunk under the ground`)
  ok(JSON.stringify(buildLostRuin(1, g, flat)) === JSON.stringify(r), `${g.ride}: not deterministic`)
  ok((r.parts.some(p => p.mat === 'clock')) === (g.ride === 'bigtop'), `${g.ride}: clock where it should not be`)
  // the walker meets the plinth at the hub (a solid there), and none on the open trodden floor between the rings and the ride
  const sh = withLostGrounds({ ground: flat, solids: (..._a: number[]) => [], water: (..._a: number[]) => [] }, [r])
  ok(sh.solids(g.x - 0.2, 3, g.z - 0.2, g.x + 0.2, 4, g.z + 0.2).length > 0, `${g.ride}: walked through the hub`)
  ok(sh.solids(g.x + 60, 3, g.z + 60, g.x + 61, 4, g.z + 61).length === 0, `${g.ride}: a solid far off`)
}
ok(withLostGrounds({ ground: flat, solids: (..._a: number[]) => [], water: (..._a: number[]) => [] }, null).solids(0, 0, 0, 1, 1, 1).length === 0, 'no ruins = solids appeared')

// ── the wake: E with mana turns the ride ~20 s, then it stops; no mana / already turning = refused ──
let w = wakeRide(undefined, 100, 50)
ok(w.ok && w.cost === WAKE_MANA, 'a wake with mana was refused')
if (w.ok) {
  const k = w.wake
  ok(awake(k, 100.1) && awake(k, 100 + WAKE_S - 0.1) && !awake(k, 100 + WAKE_S + 0.01), 'the wake does not last WAKE_S')
  const a5 = wakeAngle(k, 105), a10 = wakeAngle(k, 110), aEnd = wakeAngle(k, 100 + WAKE_S), a60 = wakeAngle(k, 160)
  ok(a10 > a5 && a5 > 0, `the ride does not advance (${a5}, ${a10})`)
  ok(Math.abs(aEnd - a60) < 1e-9, 'the ride kept turning after the wake')
  ok(aEnd > 5, `the ride turned only ${aEnd.toFixed(2)} rad over a wake`)
  // numeric check of the closed form
  let num = 0; for (let t = 0; t < WAKE_S; t += 0.001) num += 0.001 * 0.55 * Math.min(1, (t + 0.0005) / 2, (WAKE_S - t - 0.0005) / 3)
  ok(Math.abs(num - aEnd) < 1e-3, `closed form ${aEnd} vs integral ${num}`)
  const again = wakeRide(k, 110, 50); ok(!again.ok && again.why === 'turning', 'woke a turning ride')
  const later = wakeRide(k, 130, 50); ok(later.ok && Math.abs(later.wake.angle - aEnd) < 1e-9, 'a second wake lost the first turn')
}
const poor = wakeRide(undefined, 0, WAKE_MANA - 1); ok(!poor.ok && poor.why === 'mana', 'woke without the mana')
ok(lostAtHub(per[0], per[0][1].x + 3, per[0][1].z)?.id === per[0][1].id && !lostAtHub(per[0], per[0][1].x + 30, per[0][1].z), 'the hub reach is wrong')

// ── the nests: raise once per visit at the 2 far grounds only ──
const raised = new Set<string>(), nest = per[0].find(g => g.nest)!, plain = per[0].find(g => !g.nest)!
let rs = nestRaise(per[0], raised, { x: plain.x + 10, z: plain.z }, () => 0, Math.random)
ok(rs.length === 0, 'a plain ground raised Hollows')
rs = nestRaise(per[0], raised, { x: nest.x + NEST_RAISE_R + 5, z: nest.z }, () => 0, Math.random)
ok(rs.length === 0, 'a nest raised from too far')
rs = nestRaise(per[0], raised, { x: nest.x + 40, z: nest.z }, () => 0, Math.random)
ok(rs.length === NEST_N && rs.every(p => Math.hypot(p.x - nest.x, p.z - nest.z) < 16), `a nest raised ${rs.length}`)
ok(nestRaise(per[0], raised, { x: nest.x + 20, z: nest.z }, () => 0, Math.random).length === 0, 'a nest raised twice in one visit')
nestRaise(per[0], raised, { x: nest.x + NEST_LET_GO_R + 10, z: nest.z }, () => 0, Math.random)
ok(nestRaise(per[0], raised, { x: nest.x + 30, z: nest.z }, () => 2, Math.random).length === NEST_N - 2, 'a new visit did not top the nest up')

// ── the flag + the unsigned label ──
ok(lostGroundsFromUrl('?lostgrounds=1') && !lostGroundsFromUrl('') && !lostGroundsFromUrl('?lostgrounds=0'), 'the flag')
ok(lostGroundLabel(3) === 'Lost ground 3', 'the placeholder label')

console.log(`season 1: ${per[0].map(g => `${g.id} ${g.ride}${g.nest ? '*' : ''} (${g.x},${g.z}) ${g.zone}`).join(' · ')}`)
console.log(`lost-grounds: ${pass} passed, ${fails.length} failed${MUT ? ` (mutation ${MUT})` : ''}`)
for (const f of fails.slice(0, 12)) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
