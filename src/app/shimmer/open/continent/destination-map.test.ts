// M108: the destination map's data (destination-map.ts) against canon's strings and the REAL continent. npx tsx this file.
import { readFileSync } from 'node:fs'
import { DESTINATIONS, landingZones, zoneHref, shipGateOpen, shipGateFlag, shipGateOverride, shipReach, repairChainOn } from './destination-map'

let n = 0, fails = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log('  FAIL', m) } }
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { id: string; name?: string | null; kind?: string; x: number; z: number }[] }

// canon § 7⅞, word for word, in order
ok(JSON.stringify(DESTINATIONS.map(d => d.label)) === JSON.stringify(['the Starforge', 'Athernyx', 'Hask (moon of Orrun): unidentified signal']), 'the three labels, word for word, in order')

// Athernyx: the unlocked pitstops (Rune Hold always; a visited city joins)
const fresh = landingZones('athernyx', meta.places, new Set())
ok(fresh.length === 1 && fresh[0].id === 'rune-hold' && fresh[0].name === 'Rune Hold', 'a fresh keeper lands only at Rune Hold')
ok(fresh[0].href === '/shimmer/open/continent?at=rune-hold', 'Rune Hold goes through ?at=')
const two = landingZones('athernyx', meta.places, new Set(['veradyn', 'nowhere']))
ok(two.map(z => z.id).sort().join() === 'rune-hold,veradyn', 'a visited city joins; an unknown id does not')
ok(two.every(z => Math.hypot(z.u - 0.5, z.v - 0.5) < 0.45), 'every zone sits inside the disc')
const all = landingZones('athernyx', meta.places, new Set(meta.places.map(p => p.id)))
ok(all.length === 4, `all pitstops = 4 (got ${all.length})`)
ok(new Set(all.map(z => `${z.u.toFixed(2)},${z.v.toFixed(2)}`)).size === all.length, 'no two zones on one spot')

// unbuilt worlds: one unnamed point that does nothing
for (const d of ['starforge', 'hask'] as const) {
  const z = landingZones(d, meta.places, new Set())
  ok(z.length === 1 && z[0].href === null && z[0].name === null, `${d}: one "not yet" zone, no name, no travel`)
}

// href keeps the page's other flags, replaces an old at
ok(zoneHref('veradyn', '?ship=gate&at=rune-hold') === '/shimmer/open/continent?ship=gate&at=veradyn', 'href keeps ?ship=gate, replaces at')

// the gate: flag AND owner, then the repair record (M108 s2); ?ship=open = the owner's test override
ok(shipGateFlag('?ship=gate') && shipGateFlag('?ship=open') && !shipGateFlag('?ship=1') && !shipGateFlag(''), 'flag reads ship=gate or ship=open only')
ok(shipGateOverride('?ship=open') && !shipGateOverride('?ship=gate') && !shipGateOverride(''), 'the override reads only ship=open')
ok(!shipGateOpen({ flag: true, owner: true, repaired: false }), 'owner + flag, stage 1 NOT done: the map stays shut (follows the record)')
ok(shipGateOpen({ flag: true, owner: true, repaired: false, override: true }), 'owner + ?ship=open opens before stage 1 (the test override)')
ok(shipGateOpen({ flag: true, owner: true, repaired: true }), 'owner + flag + stage 1 done opens')
ok(!shipGateOpen({ flag: true, owner: false, repaired: false, override: true }), 'non-owner + flag, NOT repaired: no gate, even overridden')
ok(!shipGateOpen({ flag: false, owner: true, repaired: false, override: true }), 'owner without flag, not repaired: no gate')
// M498 s2 (Alex 12-07: Franky is the keeper's ship once they fix it): a repaired ship opens for ANY keeper
ok(shipGateOpen({ flag: false, owner: false, repaired: true }), 'M498 s2: a public keeper, repair done, no flag: the ship panel opens')
ok(shipGateOpen({ flag: true, owner: false, repaired: true }), 'M498 s2: a public keeper, repair done, with the flag: opens')
ok(shipGateOpen({ flag: false, owner: true, repaired: true }), 'M498 s2: the owner, repair done, no flag: opens')
ok(!shipGateOpen({ flag: false, owner: false, repaired: false }), 'M498 s2: a public keeper, repair NOT done: shut (as today)')
ok(!shipGateOpen({ flag: false, owner: false, repaired: false, override: true }), 'M498 s2: a public keeper cannot use ?ship=open')
// M498 s2: Franky as an E target: the owner flag as before, or a repaired ship; nobody else
ok(shipReach({ flag: true, owner: true, repaired: false }), 'reach: owner + flag (as before)')
ok(shipReach({ flag: false, owner: false, repaired: true }), 'reach: any keeper with the repair done')
ok(!shipReach({ flag: false, owner: false, repaired: false }) && !shipReach({ flag: true, owner: false, repaired: false }) && !shipReach({ flag: false, owner: true, repaired: false }), 'reach: nobody else (no E at Franky, as today)')

// M498 s3 (Alex RULED 12-07): the repair chain is open to every keeper on the normal path
ok(shipReach({ flag: false, owner: false, repaired: false, onRepair: true }), 'M498 s3 reach: a public keeper ON the repair (M73 flag / housing made) can E Franky (fit + charge)')
ok(!shipReach({ flag: false, owner: false, repaired: false, onRepair: false }), 'M498 s3 reach: a public keeper not on the repair yet: no E (as before)')
ok(repairChainOn({ flag: false, owner: false }), 'M498 s3: Hollis door + Kael ledger stand for a public keeper with no flag')
ok(repairChainOn({ flag: true, owner: true }), 'M498 s3: the owner keeps them with ?ship=gate')

console.log(`destination-map: ${n - fails}/${n} pass`)
if (fails) process.exit(1)
