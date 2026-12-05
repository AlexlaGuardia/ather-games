// M439 s1: the 12 Meadows filler plans, held to Alex's rules by numbers. Run: npx tsx src/app/shimmer/open/ather/meadow-buildings.test.ts
// Every rule is read off the BUILT parts where it can be (ceilings off the slabs, door widths off the walls, sightlines against
// every solid), and each rule has a broken copy of a plan below that must fail it (the test's own mutation check).
import {
  MEADOW_PLANS, buildParts, planExits, reach, roomWays, roomClearance, openingClear, sightlines, planRadius, rotatePlan, rotateParts,
  roomAt, roomOf, openingCentre, sideNormal, inRect, MB_CEIL_MIN, MB_OPEN_MIN, MB_LOT_R, MB_SLAB, type MPlan, type MPart,
} from './meadow-buildings'
import { STEP_MAX_RISE } from './tower'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

type Rule = 'exits' | 'reach' | 'deadends' | 'ceilings' | 'openings' | 'sightline' | 'lot' | 'sockets' | 'wiring' | 'steps'
/** every rule for one plan: the failures, by rule */
function check(p: MPlan): Map<Rule, string[]> {
  const F = new Map<Rule, string[]>(), bad = (r: Rule, m: string) => { F.set(r, [...(F.get(r) ?? []), `${p.id}: ${m}`]) }
  const parts = buildParts(p)
  // >= 2 exits, of >= 2 different kinds
  const X = planExits(p), kinds = new Set(X.map(x => x.kind))
  if (X.length < 2 || kinds.size < 2) bad('exits', `${X.length} exits of ${kinds.size} kinds (${[...kinds].join(',')})`)
  // every room reachable from outside, and every room can get back out
  const R = reach(p)
  for (const r of p.rooms) { if (!R.in.has(r.id)) bad('reach', `${r.id} not reachable from outside`); if (!R.out.has(r.id)) bad('reach', `${r.id} cannot get back out`) }
  // no room with one way in/out, beyond one small closet
  const single = p.rooms.filter(r => roomWays(p, r.id) < 2)
  if (single.length > 1 || single.some(r => !r.closet || (r.x1 - r.x0) * (r.z1 - r.z0) > 16)) bad('deadends', `single-way rooms: ${single.map(r => r.id).join(',')}`)
  // ceilings >= 4.5 m, read off the slabs over every metre of floor
  for (const r of p.rooms) if (!r.deck) { const c = roomClearance(p, parts, r); if (c < MB_CEIL_MIN - 1e-6) bad('ceilings', `${r.id} clear ${c.toFixed(2)} m`) }
  // doors / arches / gaps >= 2.5 m, read off the wall parts
  for (const o of p.openings) if (o.kind !== 'window') {
    const w = openingClear(p, parts, o); if (o.w < MB_OPEN_MIN || w < MB_OPEN_MIN - 0.06) bad('openings', `${o.kind} on ${o.room}.${o.side} @${o.at} clear ${w.toFixed(2)} m`)
  }
  // a window still has to pass a body (>= 1.6 wide, sill under the walker's step)
  for (const o of p.openings) if (o.kind === 'window' && (o.w < 1.6 || openingClear(p, parts, o) < 1.5)) bad('openings', `window on ${o.room}.${o.side} too narrow`)
  // at least one straight sightline through
  if (!sightlines(p, parts).length) bad('sightline', 'no straight line through two openings')
  // the whole lot inside a 52 m circle
  const rad = planRadius(p, parts); if (rad > MB_LOT_R + 1e-6) bad('lot', `reaches ${rad.toFixed(1)} m from the centre`)
  // loot + Hollow sockets: >= 2 each, Hollows in >= 2 rooms, each inside its room on a clear floor spot (no part, no stair)
  const L = p.sockets.filter(s => s.kind === 'loot'), H = p.sockets.filter(s => s.kind === 'hollow')
  if (L.length < 2 || H.length < 2 || new Set(H.map(s => s.room)).size < 2) bad('sockets', `${L.length} loot / ${H.length} hollow`)
  for (const s of p.sockets) {
    const r = roomOf(p, s.room)
    if (!r || !inRect(r, s.x, s.z, 0.5) || roomAt(p, s.x, s.z, r.y) !== r) { bad('sockets', `${s.kind} @${s.x},${s.z} not in ${s.room}`); continue }
    const y = r.y + 0.5
    if (parts.some(q => s.x > q.x0 - 0.3 && s.x < q.x1 + 0.3 && s.z > q.z0 - 0.3 && s.z < q.z1 + 0.3 && y > q.y0 && y < q.y1)) bad('sockets', `${s.kind} @${s.x},${s.z} inside a part`)
    if (p.links.some(l => inRect(l, s.x, s.z, -0.5))) bad('sockets', `${s.kind} @${s.x},${s.z} on a stair/ladder`)
    if (r.y > 0.01 && Number.isFinite(roomClearance(p, parts, r)) && !parts.some(q => q.kind === 'floor' && s.x > q.x0 && s.x < q.x1 && s.z > q.z0 && s.z < q.z1 && Math.abs(q.y1 - r.y) < 0.01)) bad('sockets', `${s.kind} @${s.x},${s.z} over no floor`)
  }
  // the wiring: each opening's two sides really are its room and its `to` (out = no room at that level)
  for (const o of p.openings) {
    const r = roomOf(p, o.room)!, [cx, cz] = openingCentre(p, o), [nx, nz] = sideNormal(o.side)
    const inside = roomAt(p, cx - nx * 0.8, cz - nz * 0.8, r.y), beyond = p.rooms.filter(q => inRect(q, cx + nx * 0.8, cz + nz * 0.8) && q.y <= r.y + 0.01 && q !== r && q.id !== o.room)
    const same = roomAt(p, cx + nx * 0.8, cz + nz * 0.8, r.y)
    if (inside?.id !== o.room) bad('wiring', `${o.kind} ${o.room}.${o.side}@${o.at}: inside is ${inside?.id}`)
    if (o.to === 'out' ? same !== null : !beyond.some(q => q.id === o.to)) bad('wiring', `${o.kind} ${o.room}.${o.side}@${o.at}: beyond is not ${o.to}`)
  }
  for (const l of p.links) for (const id of [l.from, l.to]) if (id !== 'out' && !roomOf(p, id)) bad('wiring', `link to missing room ${id}`)
  // stairs + ramps keep the walker's step rule, with a real run
  for (const l of p.links) if (l.kind === 'stair' || l.kind === 'ramp') {
    const ya = l.from === 'out' ? 0 : roomOf(p, l.from)!.y, yb = l.to === 'out' ? 0 : roomOf(p, l.to)!.y, n = Math.ceil(Math.abs(yb - ya) / STEP_MAX_RISE - 1e-9)
    const len = l.dir === 'n' || l.dir === 's' ? l.z1 - l.z0 : l.x1 - l.x0
    if (!l.dir || len / n < 0.3 || Math.abs(yb - ya) / n > STEP_MAX_RISE + 1e-9) bad('steps', `${l.kind} ${l.from}->${l.to}: ${n} steps over ${len.toFixed(1)} m`)
  }
  // a climbable link cut its hole: no slab inside its footprint between its two ends
  for (const l of p.links) if (l.kind !== 'drop') {
    const ya = l.from === 'out' ? 0 : roomOf(p, l.from)!.y, yb = l.to === 'out' ? 0 : roomOf(p, l.to)!.y, lo = Math.min(ya, yb), hi = Math.max(ya, yb)
    const cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2
    if (parts.some(q => (q.kind === 'floor' || q.kind === 'roof') && cx > q.x0 && cx < q.x1 && cz > q.z0 && cz < q.z1 && q.y1 > lo + 0.01 && q.y1 < hi + MB_SLAB + 0.01 && q.y0 < hi - 0.01)) bad('steps', `${l.kind} ${l.from}->${l.to}: a slab over its hole`)
  }
  return F
}
const failsOf = (p: MPlan) => [...check(p).values()].flat()

// ── the 12 plans, at every rotation ──
ok(MEADOW_PLANS.length === 12 && new Set(MEADOW_PLANS.map(p => p.id)).size === 12, 'twelve distinct plans')
for (const p0 of MEADOW_PLANS) for (const q of [0, 1, 2, 3]) {
  const p = rotatePlan(p0, q), f = failsOf(p)
  ok(!f.length, `rot ${q * 90}: ${f.join(' | ')}`)
}
// the kit pieces all appear across the 12 (wall, door, arch, window, gap, stair, ladder, loft, trapdoor, hatch, ramp, stilts)
{
  const has = (f: (p: MPlan) => boolean) => MEADOW_PLANS.some(f)
  for (const k of ['door', 'arch', 'window', 'gap'] as const) ok(has(p => p.openings.some(o => o.kind === k)), `no ${k} in any plan`)
  for (const k of ['stair', 'ladder', 'trapdoor', 'hatch', 'ramp'] as const) ok(has(p => p.links.some(l => l.kind === k)), `no ${k} in any plan`)
  ok(has(p => p.rooms.some(r => r.y > 0 && p.rooms.some(h => h !== r && h.y === 0 && h.h > r.y + 1 && inRect(h, r.x0, r.z0)))), 'no loft nested in a tall hall')
  ok(has(p => p.rooms.some(r => r.y < 0)), 'no cellar')
  ok(has(p => p.rooms.some(r => r.stilts)), 'no stilts')
  ok(has(p => p.links.some(l => l.broken)), 'no broken stair')
}
// rotation: the parts of a rotated plan ARE the rotated parts (same boxes), and 4 quarter turns come home
const key = (ps: MPart[]) => ps.map(b => [b.kind, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1].map(v => typeof v === 'number' ? (Math.round(v * 1000) / 1000 + 0) : v).join(',')).sort().join('|')
const slab = (b: MPart) => b.kind === 'floor' || b.kind === 'roof'
const cover = (ps: MPart[]) => {
  const S = ps.filter(slab), out: string[] = []
  for (const y of [...new Set(S.map(b => b.y1))].sort((a, b) => a - b)) for (let x = -26.25; x < 26.5; x += 0.5) for (let z = -26.25; z < 26.5; z += 0.5)
    if (S.some(b => b.y1 === y && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) out.push(`${y}:${x}:${z}`)
  return out.join('|')
}
for (const p of MEADOW_PLANS) {
  const base = buildParts(p)
  for (const q of [1, 2, 3]) {
    const A = buildParts(rotatePlan(p, q)), B = rotateParts(base, q)
    // walls, stairs, ladders, props: the same boxes; slabs (cut around holes, split either way): the same cover, sampled every 0.5 m
    ok(key(A.filter(b => !slab(b))) === key(B.filter(b => !slab(b))), `${p.id}: rot ${q * 90} parts differ from the rotated parts`)
    ok(cover(A) === cover(B), `${p.id}: rot ${q * 90} slabs cover differently`)
  }
  ok(JSON.stringify(rotatePlan(p, 4)) === JSON.stringify(rotatePlan(p, 0)) || key(buildParts(rotatePlan(p, 4))) === key(base), `${p.id}: four turns do not come home`)
  ok(key(buildParts(rotatePlan(p, 1))) !== key(base), `${p.id}: a quarter turn changed nothing`)
  for (const l of p.links) if (l.kind === 'ladder' || l.kind === 'trapdoor' || l.kind === 'hatch') ok(Math.abs((l.x1 - l.x0) - (l.z1 - l.z0)) > 0.1, `${p.id}: a square ${l.kind} footprint (its plate would not turn with the plan)`)
}
// the barn's ladder is a climbable box; the granary's under-space is walkable (>= 2.5 m under its slab)
{
  const barn = buildParts(MEADOW_PLANS.find(p => p.id === 'barn')!)
  ok(barn.some(b => b.kind === 'ladder' && b.ladder), 'the barn ladder is not a ladder box')
  const g = MEADOW_PLANS.find(p => p.id === 'granary')!, gp = buildParts(g)
  ok(Math.min(...gp.filter(b => b.kind === 'floor').map(b => b.y0)) >= 2.5, 'cannot walk under the granary')
}

// ── MUTATIONS: a broken copy of a plan must fail exactly the rule it breaks ──
const clone = (p: MPlan): MPlan => JSON.parse(JSON.stringify(p))
const P = (id: string) => clone(MEADOW_PLANS.find(p => p.id === id)!)
const breaks = (m: string, p: MPlan, rule: Rule) => { const F = check(p); ok((F.get(rule) ?? []).length > 0, `mutation not caught (${rule}): ${m}`) }
{ const p = P('bridge-house'); p.links = []; p.openings = p.openings.filter(o => o.kind !== 'window'); breaks('bridge-house with only its two doors', p, 'exits') }
{ const p = P('farmhouse'); p.openings = p.openings.filter(o => !(o.room === 'cellar')); p.links = p.links.filter(l => l.kind !== 'trapdoor'); breaks('farmhouse cellar cut off', p, 'reach') }
{ const p = P('barn'); p.openings = p.openings.filter(o => o.room !== 'loft'); breaks('barn loft with only its ladder', p, 'deadends') }
{ const p = P('barn'); p.openings = p.openings.filter(o => o.room !== 'loft'); p.rooms.find(r => r.id === 'loft')!.closet = true; breaks('a 108 m2 "closet"', p, 'deadends') }
{ const p = P('watchtower'); p.rooms.find(r => r.id === 'upper')!.h = 4; breaks('watchtower upper 4 m', p, 'ceilings') }
{ const p = P('barn'); p.rooms.find(r => r.id === 'loft')!.y = 4.2; breaks('barn loft floor at 4.2 m', p, 'ceilings') }
{ const p = P('smithy'); p.openings[0].w = 2.2; breaks('smithy door 2.2 m', p, 'openings') }
{ const p = P('market-hall'); p.openings = p.openings.filter(o => o.side === 'n' || o.side === 's'); p.props = [...(p.props ?? []), { kind: 'prop', x0: -11.5, z0: -1, x1: 11.5, z1: 1, y0: 0, y1: 3 }]; breaks('market hall split by a stall row, e/w arches shut', p, 'sightline') }
{ const p = P('compound'); p.rooms[0].x1 = 22; p.openings.find(o => o.room === 'yard' && o.side === 'e')!.at = -6; breaks('compound yard out to 22 m', p, 'lot') }
{ const p = P('chapel'); p.yard = { x0: -11, z0: -18, x1: 11, z1: 24 }; breaks('chapel yard out to 24 m', p, 'lot') }
{ const p = P('mill'); p.sockets = p.sockets.filter(s => s.kind !== 'hollow' || s.room !== 'tower'); breaks('mill Hollows in one room', p, 'sockets') }
{ const p = P('mill'); p.sockets[0] = { ...p.sockets[0], x: 3, z: -4 }; breaks('a loot socket in the wrong room', p, 'sockets') }
{ const p = P('watchtower'); p.sockets[0] = { ...p.sockets[0], x: 3.1, z: -3.5 }; breaks('a loot socket on the hatch', p, 'sockets') }
{ const p = P('inn'); p.openings[0].to = 'kitchen'; breaks('the inn door wired to the wrong room', p, 'wiring') }
{ const p = P('mill'); p.links[0].x1 = 6; breaks('a mill stair 3 m long for 6.5 m', p, 'steps') }
{ const p = P('barn'); p.links = []; breaks('barn loft reached only by jumping UP its drop door', p, 'reach') }
ok(planExits(P('barn')).some(x => x.kind === 'drop' && x.oneWay) && planExits(P('watchtower')).some(x => x.kind === 'drop'), 'a high door to outside is not a one-way drop')
// the broken stair really is no way up: un-break it and the inn's taproom gains a way (the edge counts only when whole)
{ const p = P('inn'), w0 = roomWays(p, 'upper'); p.links[0].broken = undefined; ok(roomWays(p, 'upper') === w0 + 1, 'the broken stair counted as a way up') }
// the clearance reader sees a slab: drop the barn loft to 3 m and the HALL under it reads < 4.5
{ const p = P('barn'); p.rooms.find(r => r.id === 'loft')!.y = 3; ok(roomClearance(p, buildParts(p), p.rooms[0]) < 3, 'clearance reader blind to the loft slab') }

console.log(`meadow-buildings: ${pass} pass, ${fails.length} fail`)
for (const f of fails.slice(0, 40)) console.log('  ✗ ' + f)
process.exit(fails.length ? 1 : 0)
