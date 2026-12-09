// carnival.ts (BETA M384 s1: the carnival in Lingston). Run: npx tsx src/app/shimmer/open/ather/carnival.test.ts
import { readFileSync } from 'node:fs'
import { CARNIVAL_PLOTS, CARNIVAL_HUB, CARNIVAL_TENT_R, carnivalTentsLocal, carnivalSpokes, carnivalClashes, onCarnivalGround, carnivalTentAt, carnivalParts, carnivalRides, carnivalCentre, type CarnivalPlot } from './carnival'
import { ATC, ATC_HALF, attendantSpots, BENJI, atcWorld, toLocal, frontageLots, toWorld, CLOCKTOWER, inATC } from './lingston'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// 1. M384 s4: no flag left. The carnival is the game for everyone; the ?carnival=0 debug path (the roving Fair) is deleted
{ const src = readFileSync('src/app/shimmer/open/ather/page.tsx', 'utf8')
  ok(!/carnivalFromUrl|withoutRovingFair|get\('carnival'\)|tentsOf|<BigTop/.test(src), 'M384 s4: page.tsx reads no ?carnival flag and draws no roving tent') }
// 2. the plan is clean (no overlaps, nothing behind the Green, every plot pathed to the hub, tents inside the hub)
const bad = carnivalClashes()
ok(bad.length === 0, `the plan has no clashes (${bad.join('; ')})`)
// 3. the centre's three tents, named
const tents = carnivalTentsLocal()
ok(tents.map(t => t.label).join() === 'Clash,Dash,Smash', `three tents: Clash, Dash, Smash (${tents.map(t => t.label)})`)
for (const t of tents) ok(Math.hypot(t.x - CARNIVAL_HUB.x, t.z - CARNIVAL_HUB.z) + CARNIVAL_TENT_R < CARNIVAL_HUB.r, `the ${t.label} tent stands inside the centre`)
// 4. plots: 7, three reserved for the weekly events, two rides (the wheel, the carousel)
ok(CARNIVAL_PLOTS.length === 7, `7 plots (${CARNIVAL_PLOTS.length})`)
ok(CARNIVAL_PLOTS.filter(p => p.reserved).map(p => p.id).join() === 'event-1,event-2,event-3', 'event plots 1-3 are reserved')
ok(CARNIVAL_PLOTS.filter(p => p.ride).map(p => p.ride).join() === 'wheel,carousel', 'the two rides are the wheel and the carousel (Magii c4d30b9)')
const sp = carnivalSpokes()
ok(sp.length === CARNIVAL_PLOTS.length + 1 && sp.some(s => s.plot === 'gate'), 'one path per plot + the entry path through the gate')
// 5. the trade side, Benji's counter, the Green: none of them is on the carnival's ground
const benji = attendantSpots()[BENJI]
ok(!onCarnivalGround(benji.x, benji.z, 8), "Benji's counter is off the carnival's ground (8 m margin)")
for (const h of frontageLots()) ok(!onCarnivalGround(h.x, h.z, 8), `the ${h.profession} house is off the carnival's ground`)
const tower = toWorld(CLOCKTOWER.x, CLOCKTOWER.z); ok(!onCarnivalGround(tower.x, tower.z, 8), 'the clocktower is off the carnival')
ok(!onCarnivalGround(ATC.x, ATC.z, 0), 'the Green\'s centre is off the carnival (the entry path starts at its kerb)')
for (const p of CARNIVAL_PLOTS) { const w = atcWorld(p.x, p.z); ok(onCarnivalGround(w.x, w.z) && inATC(w.x, w.z), `${p.id} is carnival ground inside the 300 m square`) }
const hub = carnivalCentre(); ok(onCarnivalGround(hub.x, hub.z) && Math.hypot(toLocal(hub.x, hub.z, ATC).z - CARNIVAL_HUB.z, toLocal(hub.x, hub.z, ATC).x) < 1e-6, 'the centre is the carnival\'s middle')
// 6. E at a tent's door names its contest; not at the heart
for (const t of tents) { const w = atcWorld(t.door.x, t.door.z); ok(carnivalTentAt(w.x, w.z) === t.contest, `E at the ${t.label} door -> ${t.contest}`) }
ok(carnivalTentAt(hub.x, hub.z) === null, 'no door at the heart')
// 7. the dressing: every part stands inside the square, in front of the Green
const parts = carnivalParts()
ok(parts.length > 200 && parts.every(p => Math.abs(p.x) < ATC_HALF && p.z > 10 && p.z < ATC_HALF && Number.isFinite(p.y)), `the dressing (${parts.length} parts) stands inside the square, in front of the Green`)
ok(parts.filter(p => p.mat === 'glow').length >= 12 + 7 * 4, 'lit lamps on the centre and every plot corner')
ok(parts.filter(p => p.mat === 'picket').length > 0 && parts.filter(p => p.mat === 'hedge').length > 0, 'reserved plots are picketed, the others hedged')
const rides = carnivalRides(); ok(rides.length === 2 && rides.every(r => r.turning.some(q => q.mat === 'cell')), 'both rides turn on a mana cell')

// MUTATIONS: the clash test must see a plot moved onto the trade side, one overlapping another, and one with no path
const moved = (f: (p: CarnivalPlot) => CarnivalPlot) => carnivalClashes(CARNIVAL_PLOTS.map(f))
ok(moved(p => p.id === 'camp' ? { ...p, z: -30 } : p).some(s => /behind the Green/.test(s)), 'mutation: a plot on the trade side is caught')
ok(moved(p => p.id === 'stalls' ? { ...p, x: -100, z: 110 } : p).some(s => /event-1 overlaps stalls/.test(s)), 'mutation: overlapping plots are caught')
ok(carnivalClashes([...CARNIVAL_PLOTS, { id: 'stray', kind: 'event', x: 0, z: 10, w: 8, d: 8, reserved: true }]).length > 0, 'mutation: a stray plot with no path, behind the front, is caught')

console.log(`${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
