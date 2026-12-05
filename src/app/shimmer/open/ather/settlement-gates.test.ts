// BETA M399 s2: settlement gates on the v2 Wilds (settlement-gates.ts). Run: npx tsx src/app/shimmer/open/ather/settlement-gates.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import type { Network } from './network'
import { allGates, brightsteadGate, gateArrival, isCleared, withCleared, BRIGHTSTEAD_AT, BRIGHTSTEAD_GATE_R, GATE_R, GATE_OUT } from './settlement-gates'
import { parseCleared } from './settlement-gates-save'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 0.01) => Math.abs(a - b) < e
const net = JSON.parse(readFileSync(join(process.cwd(), 'public/open/ather2/network-s1.json'), 'utf8')) as Network

// 1. Brightstead's gate: on Greg's road, BRIGHTSTEAD_GATE_R out from the middle, toward Greg, always open
const b = brightsteadGate(net)!
ok(!!b, 'Brightstead has a gate')
ok(b && near(Math.hypot(b.x - BRIGHTSTEAD_AT.x, b.z - BRIGHTSTEAD_AT.z), BRIGHTSTEAD_GATE_R, 0.5), `Brightstead's gate ${BRIGHTSTEAD_GATE_R} m out (got ${b && Math.hypot(b.x - BRIGHTSTEAD_AT.x, b.z - BRIGHTSTEAD_AT.z)})`)
const greg = net.paths.find(p => p.a === 'greg' && p.b === 'brightstead')!
const onRoad = (x: number, z: number, pts: readonly (readonly (number | undefined)[])[]) => pts.some((p, k) => {
  if (!k) return false
  const [ax, az] = pts[k - 1] as number[], [bx, bz] = p as number[], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz
  const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0
  return Math.hypot(ax + dx * t - x, az + dz * t - z) < 0.5
})
ok(b && onRoad(b.x, b.z, greg.pts), "Brightstead's gate stands on Greg's road")
ok(b && b.open && !!b.city, "Brightstead's gate is open with no record at all")
// its way out points toward Greg (-300, 300), not away
ok(b && (b.ox * (-300 - BRIGHTSTEAD_AT.x) + b.oz * (300 - BRIGHTSTEAD_AT.z)) > 0, "Brightstead's way out faces Greg's side")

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
ok(!!ab && Math.hypot(ab.x - BRIGHTSTEAD_AT.x, ab.z - BRIGHTSTEAD_AT.z) > BRIGHTSTEAD_GATE_R, "Greg's portal sets down outside Brightstead's gate")

console.log(`settlement-gates: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
