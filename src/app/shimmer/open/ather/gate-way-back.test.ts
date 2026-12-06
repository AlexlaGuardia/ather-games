// BETA M399 FIX: the way back from Brightstead (gate-way-back.ts). Run: npx tsx src/app/shimmer/open/ather/gate-way-back.test.ts
import { gateUse, wildsWayBack, gatesNear, GATE_NEAR } from './gate-way-back'
import { BRIGHTSTEAD_GATE_ID } from './settlement-gates'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const B = { id: BRIGHTSTEAD_GATE_ID, x: 305, z: -686, open: true }
const S = { id: 's1-9', x: 900, z: 120, open: true }
const SHUT = { id: 's1-4', x: 10, z: 10, open: false }

// E at a gate
ok(gateUse(B, 'greg') === 'glade', "Brightstead's gate while the spine leads back to Greg = straight to the Glade")
ok(gateUse(B, 'champion') === 'map', "Brightstead's gate in act 5 (tower) = the travel map, not back")
ok(gateUse(B, null) === 'map' && gateUse(B, undefined) === 'map', "Brightstead's gate off the spine = the travel map")
ok(gateUse(S, 'greg') === 'map', 'another open gate never sends the keeper straight to the Glade')
ok(gateUse(SHUT, 'greg') === null && gateUse(SHUT, null) === null, 'a shut gate offers no E')

// the marker's Wilds spot
ok(JSON.stringify(wildsWayBack('greg', [S, B])) === JSON.stringify({ x: 305, z: -686 }), "act 6 in the Wilds: the marker on Brightstead's gate")
ok(wildsWayBack('champion', [B]) === null && wildsWayBack('table', [B]) === null && wildsWayBack(null, [B]) === null, 'other targets: no Wilds way-back spot')
ok(wildsWayBack('greg', [S]) === null, 'no Brightstead gate on the map (old Wilds) = no spot')
ok(wildsWayBack('greg', [{ ...B, open: false }]) === null, 'a shut Brightstead gate is never the way back')

// which gates are offered as E points
ok(gatesNear([B, S, SHUT], 305 + GATE_NEAR - 1, -686).map(g => g.id).join() === BRIGHTSTEAD_GATE_ID, 'near an open gate: offered')
ok(gatesNear([B, S], 305 + GATE_NEAR + 1, -686).length === 0, 'past GATE_NEAR: not offered')
ok(gatesNear([SHUT], 10, 10).length === 0, 'a shut gate is never offered')

console.log(`gate-way-back.test ${pass}/${fail}`)
if (fail) process.exit(1)
