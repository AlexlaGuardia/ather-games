// Run: npx tsx src/app/shimmer/open/ather/districts.test.ts
// BETA M445 s1 DISTRICTS ARE THE ZONES (Alex 12-05): wilds start clear; a city with an uncleared district feeds the creep outward
// (ZONE_RULE chance/grace/cap, the front walks out from what it took, never past maxOut); city + camp nodes are ISOLATED (never
// greyed, cleared once = clear for good); all districts clear = the city stops feeding; the grey it left clears and stays clean;
// camps = one node; old saves keep every opened gate. Plus Brightstead's proposed districts measured against Alex's paint.
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  BRIGHTSTEAD_CITY as B, CITIES, CREEP, districtAt, districtId, districtIdAt, campId, kindOf, freshZones, isClear, clearNode, greyNode,
  cityCleared, creepSources, exposed, rollCreep, settlementNode, camps, clearedSettlements, migrateZones, type City, type ZoneState,
} from './districts'
import { ZONE_RULE } from './spread-map'
import { GAME_DAY_MS as D, WAKE_R } from './nodes'
import { GP_CELL, pathOf } from './ground-paint'
import { BRIGHTSTEAD_AT, BRIGHTSTEAD_RING, BRIGHTSTEAD_TOWER_AT, CHAMP_TOWER_SIZE, allGates } from './settlement-gates'
import type { Network } from './network'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// ── 1. the rules on a toy city ────────────────────────────────────────────────────────────────────────────────────────────────
const T: City = { id: 't', ring: { x: 0, z: 0, r: 100 }, districts: [
  { key: 'A', seeds: [[-50, 0]], champ: { x: -50, z: 0 } }, { key: 'B', seeds: [[50, 0]], champ: { x: 50, z: 0 } }] }
const dA = districtId('t', 'A'), dB = districtId('t', 'B')
ok(districtAt(T, -10, 5)?.key === 'A' && districtAt(T, 10, 5)?.key === 'B', 'districtAt = the nearest seed inside the ring')
ok(districtAt(T, 150, 0) === null && districtIdAt([T], 150, 0) === null, 'outside the ring: no district')
ok(districtIdAt([T], 60, 0) === dB, 'districtIdAt names the district node')
ok(kindOf(dA) === 'district' && kindOf(campId('s1-0')) === 'camp' && kindOf('z3,-2') === 'wilds' && kindOf('zfirst-wilds:0,2') === 'wilds', 'kinds by id')

const t0 = 100 * D
const s0 = freshZones(t0, 7)
const n1 = { id: 'z1,0', x: 300, z: 0 }, n2 = { id: 'z2,0', x: 850, z: 0 }, nFar = { id: 'z9,0', x: 100 + CREEP.maxOut + 50, z: 0 }, nIn = { id: 'z0,0', x: 20, z: 0 }
const wilds = [nIn, n1, n2, nFar]
ok(wilds.every(n => isClear(s0, n.id)), 'a fresh save: every wilds node clear')
ok(!isClear(s0, dA) && !isClear(s0, campId('s1-0')), 'a fresh save: districts and camps hold their Hollows')
// isolation: nothing greys a city or camp node, before or after it is cleared
ok(greyNode(s0, dA, t0, 't') === s0 && greyNode(s0, campId('s1-0'), t0, 't') === s0, 'grey never takes a district or a camp (isolated)')
const sA = clearNode(s0, dA, t0)
ok(isClear(sA, dA) && greyNode(sA, dA, t0 + D, 't') === sA, 'a cleared district stays clear')
ok(clearNode(sA, dA, t0 + D) === sA, 'clearing twice changes nothing')
ok(!cityCleared(sA, T) && creepSources(sA, [T]).length === 1, 'one district of two cleared: the city still feeds the creep')
const sAB = clearNode(sA, dB, t0)
ok(cityCleared(sAB, T) && creepSources(sAB, [T]).length === 0, 'all districts clear = the city is clear and stops feeding')
// exposure: the first front only, never inside the ring, never past maxOut, grace from the rule's start
ok(exposed(s0, T, wilds, t0, new Set()).length === 0, 'inside the grace: nothing exposed')
const late = t0 + (ZONE_RULE.graceDays + 1) * D
ok(JSON.stringify(exposed(s0, T, wilds, late, new Set())) === JSON.stringify([n1.id]), `the first front: only the node within ${CREEP.reach} m of the ring`)
ok(exposed(s0, T, wilds, late, new Set([n1.id])).length === 0, 'an exempt node (the keeper stands in it) is never exposed')
const sG = greyNode(s0, n1.id, late, 't')
ok(JSON.stringify(exposed(sG, T, wilds, late, new Set())) === JSON.stringify([n2.id]), 'the front walks out from the grey it holds')
// rolling: day by day until it has walked; never more than the cap per catch-up; never the far node; never inside
let s: ZoneState = s0, order: string[] = [], over = 0
for (let d = 101; d < 3000 && order.length < 2; d++) { const r = rollCreep(s, [T], wilds, d * D); s = r.s; order.push(...r.turned); if (r.turned.length > ZONE_RULE.capPerCatchUp) over++ }
ok(order[0] === n1.id && order[1] === n2.id, `the creep takes the near node first, then walks out (${order.join(' ')})`)
ok(over === 0 && !(nFar.id in s.grey) && !(nIn.id in s.grey), 'never over the cap, never past maxOut, never inside the ring')
ok(s.grey[n1.id]?.city === 't', 'the grey remembers which city sent it')
{ const r = rollCreep(s0, [T], wilds, 3000 * D); ok(r.turned.length <= ZONE_RULE.capPerCatchUp && r.s.rule.day === 3000, 'a long absence: at most the cap turns and the missed days are spent') }
{ const a = rollCreep(s0, [T], wilds, 600 * D), b = rollCreep(freshZones(t0, 7), [T], wilds, 600 * D); ok(JSON.stringify(a) === JSON.stringify(b), 'seeded: the same save rolls the same') }
// a chain of wilds walking out 500 m apart: the creep follows it, and stops at maxOut beyond the ring
{ const chain = [0, 1, 2, 3, 4, 5].map(k => ({ id: `z${k + 1},9`, x: 300 + 500 * k, z: 0 })), inside = chain.filter(n => n.x - 100 <= CREEP.maxOut)
  let sc = freshZones(t0, 11); for (let d = 101; d < 20000; d++) sc = rollCreep(sc, [T], chain, d * D).s
  const took = chain.filter(n => n.id in sc.grey).length
  ok(took === inside.length && inside.length >= 3 && inside.length < chain.length, `the creep walks the chain out to maxOut and no further (${took}/${chain.length}, ${inside.length} in reach)`) }
// the keeper clears crept grey while the city still feeds: grace, then it can come back
const sC = clearNode(s, n1.id, 3000 * D)
ok(isClear(sC, n1.id) && sC.calm[n1.id] === 3000 * D, 'crept grey clears (its grace starts)')
ok(!exposed(sC, T, wilds, 3000 * D + D, new Set()).includes(n1.id), 'inside its grace it cannot be retaken')
// the city cleared: no more creep, ever; the grey it left clears and stays clean
let sX = clearNode(clearNode(s, dA, 3000 * D), dB, 3000 * D)
ok(sX.grey[n1.id] && sX.grey[n2.id], 'clearing the city leaves the grey it already spread')
sX = clearNode(sX, n1.id, 3000 * D)
let back = 0
for (let d = 3001; d < 9000; d++) { const r = rollCreep(sX, [T], wilds, d * D); sX = r.s; back += r.turned.length }
ok(back === 0 && isClear(sX, n1.id) && !isClear(sX, n2.id), 'a clear city never creeps again: cleared grey stays clean, the rest waits to be cleared')
sX = clearNode(sX, n2.id, 9000 * D)
ok(wilds.every(n => isClear(sX, n.id)), 'and once cleared it is clean for good')
// mutation guard: an uncleared city DOES creep in the same span (so the zero above is the rule, not a dead roll)
{ let sm = freshZones(3000 * D, 7), n = 0; for (let d = 3001; d < 9000; d++) { const r = rollCreep(sm, [T], wilds, d * D); sm = r.s; n += r.turned.length } ok(n > 0, `an uncleared city creeps in the same span (${n})`) }

// ── 2. settlements: districts vs camps, gates, old saves ──────────────────────────────────────────────────────────────────────
const net = JSON.parse(readFileSync(join(process.cwd(), 'public/open/ather2/network-s1.json'), 'utf8')) as Network
const S = net.settlements
ok(settlementNode(CITIES, S.find(p => p.id === 's1-9')!) === districtId('brightstead', 'Plantainbank'), 'Plantainbank (s1-9) is a Brightstead district')
ok(settlementNode(CITIES, S.find(p => p.id === 's1-10')!) === districtId('brightstead', 'Bryonydell'), 'Bryonydell (s1-10) is a Brightstead district')
const C = camps(CITIES, S)
ok(C.length === 9 && C.every(p => settlementNode(CITIES, p) === campId(p.id)), `the other 9 season settlements are one-node camps (${C.length})`)
{ let z = freshZones(t0, 1); z = clearNode(z, campId('s1-0'), t0); z = clearNode(z, districtId('brightstead', 'Bryonydell'), t0)
  ok(JSON.stringify(clearedSettlements(z, CITIES, S)) === JSON.stringify(['s1-0', 's1-10']), 'a cleared camp / settlement district opens its gate')
  ok(greyNode(z, campId('s1-0'), t0 + D, 'brightstead') === z, 'a cleared camp: one and done') }
// old save: every gate it opened stays open; a camp whose old zone was clean counts; the wilds start clear
{ const zoneAt = (x: number, z: number) => `z${Math.floor(x / 400)},${Math.floor(z / 400)}`
  const s3 = S.find(p => p.id === 's1-3')!
  const m = migrateZones({ clean: [zoneAt(s3.x, s3.z), 'z5,5'], gates: ['s1-9', 's1-0'], now: t0, seed: 3 }, CITIES, S, zoneAt)
  ok(JSON.stringify(m.cleared) === JSON.stringify([campId('s1-0'), campId('s1-3'), districtId('brightstead', 'Plantainbank')].sort()), `old save: opened gates + a cleared camp zone carried (${m.cleared.join(' ')})`)
  ok(JSON.stringify(clearedSettlements(m, CITIES, S)) === JSON.stringify(['s1-0', 's1-3', 's1-9']), 'and every gate it had stays open')
  ok(Object.keys(m.grey).length === 0, 'the wilds start clear after the migration') }

// ── 3. Brightstead's proposed districts against Alex's paint ──────────────────────────────────────────────────────────────────
ok(B.ring.x === BRIGHTSTEAD_RING.x && B.ring.z === BRIGHTSTEAD_RING.z && B.ring.r === BRIGHTSTEAD_RING.r, 'the city ring is settlement-gates’ Brightstead ring')
ok(B.districts.length >= 6 && B.districts.length <= 8, `6-8 districts (${B.districts.length})`)
ok(new Set(B.districts.map(d => d.key)).size === B.districts.length, 'unique keys')
const gp = (JSON.parse(readFileSync(join(process.cwd(), 'src/app/shimmer/world/ather2-edits.json'), 'utf8')) as { gpaint: Record<string, number> }).gpaint
const painted = (x: number, z: number) => pathOf(gp[`${Math.floor(x / GP_CELL)}_${Math.floor(z / GP_CELL)}`]) > 0
const keep: { x: number; z: number; what: string }[] = [
  { ...BRIGHTSTEAD_TOWER_AT, what: 'the tower' }, { ...BRIGHTSTEAD_AT, what: 'the plaza middle' }, { x: -300, z: 300, what: "Greg's stone" },
  ...allGates(net, null).filter(g => g.id === 'brightstead' || ['s1-9', 's1-10'].includes(g.id)).map(g => ({ x: g.x, z: g.z, what: `gate ${g.id}` })),
]
ok(keep.length === 6, 'the tower, plaza, Greg and three gates measured')
const towerClear = Math.hypot(CHAMP_TOWER_SIZE, CHAMP_TOWER_SIZE) / 2 + WAKE_R + 10
for (const d of B.districts) {
  const c = d.champ
  ok(districtAt(B, c.x, c.z)?.key === d.key, `${d.key}: its champion stands in its own district`)
  let sq = 0, n = 0
  for (let dz = -15; dz <= 15; dz += 3) for (let dx = -15; dx <= 15; dx += 3) if (Math.hypot(dx, dz) <= 15) { n++; if (painted(c.x + dx, c.z + dz)) sq++ }
  ok(sq / n >= 0.9, `${d.key}: its champion stands on a painted square (${sq}/${n})`)
  for (const k of keep) { const dd = Math.hypot(c.x - k.x, c.z - k.z), need = k.what === 'the tower' ? towerClear : 60; ok(dd >= need, `${d.key}: champion ${dd.toFixed(0)} m from ${k.what} (need ${need.toFixed(0)})`) }
  for (const e of B.districts) if (e !== d) ok(Math.hypot(c.x - e.champ.x, c.z - e.champ.z) > 2 * WAKE_R + 40, `${d.key}/${e.key}: champions do not wake together`)
}
for (const d of B.districts) if (d.settlement) { const p = S.find(q => q.id === d.settlement)!; ok(districtAt(B, p.x, p.z)?.key === d.key, `${d.key}: its settlement's middle is in it`) }
// every painted cell inside the ring belongs to a district, and every district holds a real share of the paint
{ const cnt = new Map<string, number>(); let inR = 0
  for (const k of Object.keys(gp)) { if (!(pathOf(gp[k]) > 0)) continue
    const [i, j] = k.split('_').map(Number), x = (i + 0.5) * GP_CELL, z = (j + 0.5) * GP_CELL
    if (Math.hypot(x - B.ring.x, z - B.ring.z) > B.ring.r) continue
    inR++; const d = districtAt(B, x, z); if (d) cnt.set(d.key, (cnt.get(d.key) ?? 0) + 1) }
  const owned = [...cnt.values()].reduce((a, b) => a + b, 0)
  ok(inR > 50000 && owned === inR, `every painted cell in the ring has a district (${owned}/${inR})`)
  for (const d of B.districts) ok((cnt.get(d.key) ?? 0) / inR > 0.05, `${d.key} holds a real share of the city (${(((cnt.get(d.key) ?? 0) / inR) * 100).toFixed(1)}%)`) }

console.log(fail ? `FAIL ${fail} (pass ${pass})` : `PASS ${pass}`); process.exit(fail ? 1 : 0)
