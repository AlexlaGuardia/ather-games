// Run: npx tsx src/app/shimmer/open/ather/district-wire.test.ts
// BETA M445 s2: the zone rules wired onto the page's ledger. Migration (an old save keeps every gate it opened, wilds start clear),
// the creep's source (only a city with an uncleared district greys wilds; all cleared = no more), isolation (districts, camps and
// ringed city ground never grey; cleared stays cleared), gates (a cleared district / camp opens its settlement's gate), the derived
// ledger, the cluster union fold, the save parse.
import { readFileSync } from 'fs'
import { join } from 'path'
import { districtFirst, zoneModel, cleanOf, downAt, absorb, greyAt, nodeOf, ledgerId, settlementLedgerNode, parseZones, ZONES_KEY } from './district-wire'
import { BRIGHTSTEAD_CITY, CITIES, districtId, campId, freshZones, migrateZones, rollCreep, clearedSettlements, type City, type ZoneState } from './districts'
import { GAME_DAY_MS as D, type WildsNode } from './nodes'
import { GARDEN_KEY_SPECS } from '@/lib/keeper-key-specs'
import { strayGround } from './combat'
import { WILDS_KEYS } from '@/lib/accounts/reset-wilds'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// ── a toy world: one city (ring r 100 at 0,0, districts A/B, B = settlement s1-1), a camp s1-2 far east, wilds zones round it ──
const C: City = { id: 'c', ring: { x: 0, z: 0, r: 100 }, districts: [
  { key: 'A', seeds: [[-50, 0]], champ: { x: -50, z: 0 } }, { key: 'B', settlement: 's1-1', seeds: [[50, 0]], champ: { x: 50, z: 0 } }] }
const nd = (id: string, x: number, z: number): WildsNode => ({ id, tile: 't0', biome: 'meadow' as unknown as WildsNode['biome'], x, z, i: 0, j: 0 })
const zones = [nd('z0,0', 10, 10), nd('z1,0', 300, 0), nd('z2,0', 700, 0), nd('z3,0', 3000, 0), nd('z9,9', 5000, 5000), nd('zq', -40, 5)]
const zones2 = zones.map(z => (z.id === 'zq' ? { ...z, quiet: true } : z))
const sets = [{ id: 's1-1', x: 40, z: 0 }, { id: 's1-2', x: 5010, z: 4990 }, { id: 'greg', x: 0, z: 0 }]
const zoneAt = (x: number, z: number) => { let b = zones[0], bd = Infinity; for (const n of zones) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = n } } return b.id }
const m = zoneModel(zones2, [C], sets, zoneAt)
const dA = districtId('c', 'A'), dB = districtId('c', 'B'), c2 = campId('s1-2')

ok(m.districts.map(d => d.id).join() === `${dA},${dB}` && m.districts[0].x === -50 && m.districts[1].x === 50, 'district nodes stand at their champion spots')
ok(m.districts.every(d => !d.quiet && d.tile === 't0'), 'district nodes borrow a zone shape (tile, biome) but are never quiet')
ok(m.ringed.has('z0,0') && m.ringed.has('zq') && !m.ringed.has('z1,0'), 'zones whose middle is inside the ring are city ground')
ok(m.campOfZone.get('z9,9') === c2 && m.zoneOfCamp.get(c2) === 'z9,9' && m.camps.map(n => n.id).join() === 'z9,9', 'a settlement outside every ring = a camp = the zone its middle stands in')
ok(m.wilds.map(n => n.id).join() === 'z1,0,z2,0,z3,0', 'the creep\'s targets = wilds zones only (no ringed, no camp)')
ok(nodeOf(m, 'z0,0') === null && nodeOf(m, 'z9,9') === c2 && nodeOf(m, dA) === dA && nodeOf(m, 'z1,0') === 'z1,0' && ledgerId(m, c2) === 'z9,9', 'nodeOf / ledgerId')

// ── fresh: wilds clear, districts + camp infected, ringed clean ──
const t0 = 50 * D, s0 = freshZones(t0, 11)
const c0 = cleanOf(s0, m)
ok(['z0,0', 'zq', 'z1,0', 'z2,0', 'z3,0'].every(id => c0.includes(id)), 'fresh: every wilds zone + the city ground is clear')
ok(![dA, dB, 'z9,9'].some(id => c0.includes(id)), 'fresh: districts and the camp have champions (not in the ledger)')

// ── a district down: cleared, the gate opens, it survives everything ──
let s = downAt(s0, m, dB, t0 + 1)
ok(s.cleared.includes(dB) && cleanOf(s, m).includes(dB), 'district B down: cleared + in the ledger')
ok(clearedSettlements(s, [C], sets).join() === 's1-1', 'B is s1-1: its gate opens (clearedSettlements)')
ok(downAt(s, m, 'z0,0', t0) === s, 'a ringed zone has no champion: a kill there changes nothing')
ok(downAt(s, m, 'nope', t0) === s, 'an unknown id changes nothing')
s = downAt(s, m, 'z9,9', t0 + 2)
ok(s.cleared.includes(c2) && cleanOf(s, m).includes('z9,9') && clearedSettlements(s, [C], sets).join() === 's1-1,s1-2', 'the camp\'s zone down: the camp cleared (one and done), its gate opens')

// ── the creep: only from a city with an uncleared district; isolation; all clear = stops ──
const far = t0 + 400 * D
const r = rollCreep(s, [C], m.wilds, far)
ok(r.turned.length === 1 && r.turned.every(id => m.wilds.some(w => w.id === id)), `A uncleared: the creep took a wilds zone (${r.turned})`)
ok(!cleanOf(r.s, m).includes(r.turned[0]) && cleanOf(r.s, m).includes(dB) && cleanOf(r.s, m).includes('z9,9') && cleanOf(r.s, m).includes('z0,0'), 'the creep greys only the wilds: the cleared district, the camp and city ground stay clean')
ok(greyAt(s, m, dA, far) === s && greyAt(s, m, 'z9,9', far) === s && greyAt(s, m, 'z0,0', far) === s, 'isolation: greyAt refuses a district, a camp and city ground')
let w = r.s; for (let k = 0; k < 40; k++) w = rollCreep(w, [C], m.wilds, far + (k + 1) * 20 * D).s
ok(!Object.keys(w.grey).includes('z3,0'), 'never past maxOut (z3,0 is 2.9 km out)')
ok(w.cleared.includes(dB) && w.cleared.includes(c2), 'cleared stays cleared however long the creep runs')
let done = downAt(w, m, dA, far + 900 * D)
const greyLeft = Object.keys(done.grey)
ok(greyLeft.length > 0, 'all districts clear: the grey already spread is still there to clear')
const r2 = rollCreep(done, [C], m.wilds, far + 2000 * D)
ok(r2.turned.length === 0, 'all districts clear: the city feeds no more creep')
for (const id of greyLeft) done = downAt(done, m, id, far + 2001 * D)
const r3 = rollCreep(done, [C], m.wilds, far + 5000 * D)
ok(r3.turned.length === 0 && cleanOf(r3.s, m).length === zones.length + 2, 'grey left behind cleared: stays clean, every node clear')

// ── the cluster union folds back in; nothing taken out ──
const u = absorb(s0, m, [dA, 'z9,9', 'z0,0', 'z1,0', 'junk'], t0)
ok(u.cleared.join() === [c2, dA].sort().join() && !Object.keys(u.grey).length, 'absorb: a mate\'s cleared district + camp fold in; clean wilds / city ground / junk add nothing')
const gr = greyAt(s0, m, 'z1,0', t0); ok(gr.grey['z1,0'] && absorb(gr, m, ['z1,0'], t0 + 1).grey['z1,0'] === undefined, 'absorb clears a grey wilds zone a mate cleared')

// ── migration: an old save keeps every opened gate; wilds start clear ──
const mg = migrateZones({ clean: ['z9,9'], gates: ['s1-1'], now: t0, seed: 3 }, [C], sets, zoneAt)
ok(mg.cleared.join() === [c2, dB].sort().join(), 'migrate: the gate list (s1-1 -> district B) and the old clean ledger (camp zone) both count')
ok(cleanOf(mg, m).includes('z1,0') && !Object.keys(mg.grey).length, 'migrate: the old infected wilds are not carried (start clear)')
const mg0 = migrateZones({ clean: [], gates: [], now: t0, seed: 3 }, [C], sets, zoneAt)
ok(!mg0.cleared.length && cleanOf(mg0, m).length === 5, 'migrate an empty save: nothing cleared, the wilds + city ground clear')

// ── settlement nodes (the gate's Hollows) ──
ok(settlementLedgerNode(m, [C], sets[0])?.id === dB && settlementLedgerNode(m, [C], sets[1])?.id === 'z9,9', 'a settlement\'s Hollows: its district node, or its camp\'s zone')

// ── the save ──
const sv: ZoneState = { ...mg, grey: { 'z1,0': { at: 5, city: 'c' } }, calm: { 'z2,0': 9 } }
ok(JSON.stringify(parseZones(JSON.parse(JSON.stringify(sv)))) === JSON.stringify(sv), 'parse round-trips a save')
ok(parseZones(null) === null && parseZones({ v: 2 }) === null && parseZones({ v: 1, cleared: [] }) === null, 'junk / no rule = null (the page migrates)')
const pj = parseZones({ v: 1, cleared: ['z1,0', dA, 7, dA], grey: { [dB]: { at: 1, city: 'c' }, 'z2,0': { at: 'x' } }, calm: { a: 'b' }, rule: { seed: -1, day: 3, since: 4 } })
ok(pj?.cleared.join() === dA && !Object.keys(pj!.grey).length && !Object.keys(pj!.calm).length && pj!.rule.seed === 4294967295, 'parse drops a wilds id in cleared, a grey district, junk; seed unsigned')
ok(GARDEN_KEY_SPECS.some(k => k.base === ZONES_KEY) && GARDEN_KEY_SPECS.some(k => k.base === ZONES_KEY + '.ather2'), 'the save key (and its v2 copy) is a per-garden key')
ok(WILDS_KEYS.includes(ZONES_KEY) && WILDS_KEYS.includes(ZONES_KEY + '.ather2'), 'the owner Wilds reset clears the zone state too')

// ── Brightstead: the real city's district nodes ──
ok(CITIES.includes(BRIGHTSTEAD_CITY) && BRIGHTSTEAD_CITY.districts.length === 8, 'Brightstead = 8 districts')
const src = readFileSync(join(__dirname, 'page.tsx'), 'utf8')
ok(/zoneModel\(/.test(src) && /rollCreep\(/.test(src) && !/rollSections\(smapRef/.test(src), 'the page runs the creep (rollCreep), not the old return roll')
ok(/migrateZones\(/.test(src) && /loadZones\(\)/.test(src), 'the page migrates an old save on load')

// M445 s4 (sprites M446 s15 found it): the GROUND owner asks the district first. Inside the ring the old zone is always clean, so the
// zone owner alone read every uncleared district (d:brightstead:B) as 'cleared ground'.
{
  const zoneOwner = (x: number, z: number) => `zone@${Math.round(x)},${Math.round(z)}`
  const g = districtFirst(() => CITIES, zoneOwner)
  const B = BRIGHTSTEAD_CITY.districts.find(d => d.key === 'B')!, C = BRIGHTSTEAD_CITY.districts.find(d => d.key === 'C')!
  ok(g(B.champ.x, B.champ.z + 3) === districtId('brightstead', 'B'), 'ground 3 m off B\'s champion = d:brightstead:B (not the ringed zone)')
  ok(g(C.champ.x, C.champ.z) === districtId('brightstead', 'C'), 'C\'s champion spot = d:brightstead:C')
  const r = BRIGHTSTEAD_CITY.ring, out = { x: r.x + r.r + 50, z: r.z }
  ok(!CITIES.some(c => Math.hypot(out.x - c.ring.x, out.z - c.ring.z) <= c.ring.r) && g(out.x, out.z) === zoneOwner(out.x, out.z), 'outside every ring = the zone owner')
  // the ground tag off it (page groundRef / waymarks groundOf): an uncleared district is infected, a cleared one is not
  const infected = new Set([districtId('brightstead', 'B')]), tag = (x: number, z: number) => (infected.has(g(x, z)) ? 'infected ground' : 'cleared ground')
  ok(tag(B.champ.x, B.champ.z + 3) === 'infected ground' && tag(C.champ.x, C.champ.z) === 'cleared ground', 'uncleared B reads infected, cleared C reads cleared')
  // live lines: a moved seed (published District edits) moves the owner on the next call
  let cities: readonly City[] = CITIES
  const live = districtFirst(() => cities, zoneOwner)
  cities = [{ ...BRIGHTSTEAD_CITY, ring: { ...r, r: 1 } }]
  ok(live(B.champ.x, B.champ.z + 3) === zoneOwner(B.champ.x, B.champ.z + 3), 'cities are read per call (a shrunk ring hands the ground back to the zone owner)')
}
ok(/const groundNode = useMemo\(\(\) => nodeOwner && districtFirst\(liveCities, nodeOwner\)/.test(src) && /\?\? groundNode\(x, z\)/.test(src), 'the page\'s groundOwner asks the district first')
ok(/ownerAt: \(x: number, z: number\) => groundOwner\?\.\(x, z\)/.test(src), '__ather.ownerAt reads the ground owner (district first)')
ok(/groundRef\.current = \(x, z\) => \{ const id = groundOwner\?\.\(x, z\)/.test(src), 'the HUD ground tag reads groundOwner')

// ── M445 s5 (Alex 12-07): STRAYS POOL IN UNCLEARED DISTRICTS. The fight's stray gate (combat.ts strayGround) reads the page's
//    groundOwner (district first): uncleared B (a live node) spawns, cleared C (gone from the nodes) stays quiet, wilds unchanged.
{
  const zoneOwner = (x: number, z: number) => (x > 0 ? 'zEast' : 'zWest')
  const g = districtFirst(() => CITIES, zoneOwner)
  const B = BRIGHTSTEAD_CITY.districts.find(d => d.key === 'B')!, Cd = BRIGHTSTEAD_CITY.districts.find(d => d.key === 'C')!
  // the live nodes near the fight: uncleared B and one infected wilds zone; cleared C and the ringed (always clean) zones are not in it
  const live = new Set([districtId('brightstead', 'B'), 'zEast'])
  const may = strayGround(g, id => live.has(id))
  ok(may(B.champ.x, B.champ.z + 3), 'a stray may be born on uncleared district B ground')
  ok(!may(Cd.champ.x, Cd.champ.z), 'no stray on cleared district C ground')
  const r = BRIGHTSTEAD_CITY.ring, east = { x: Math.max(r.x + r.r + 50, 1), z: r.z }
  ok(!CITIES.some(c => Math.hypot(east.x - c.ring.x, east.z - c.ring.z) <= c.ring.r) && may(east.x, east.z) === live.has(zoneOwner(east.x, east.z)), 'outside every ring the wilds zone rule is unchanged')
  ok(strayGround(() => undefined, () => false)(0, 0), 'unowned ground (no tile) peoples as before')
  // the old zone owner (the pre-s5 strayOwner) reads the ringed zone inside B, which is never a live node: B stayed empty
  ok(!strayGround(zoneOwner, id => live.has(id) && id !== 'zEast')(B.champ.x, B.champ.z + 3), 'contrast: the zone owner alone leaves B quiet (the s4 bug shape)')
}
ok(/ownerOf=\{groundOwner\}/.test(src) && !/strayOwner/.test(src), 'the fight\'s strays read groundOwner (district first); strayOwner is gone')
ok(/strayGround\(own, id =>/.test(readFileSync('src/app/shimmer/open/ather/combat-layer.tsx', 'utf8')), 'combat-layer gates strays through strayGround')

console.log(`district-wire: ${pass} PASS, ${fail} FAIL`)
if (fail) process.exit(1)
