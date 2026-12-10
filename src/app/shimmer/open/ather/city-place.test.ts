// Run: npx tsx src/app/shimmer/open/ather/city-place.test.ts   (BETA M527: the city place toast, enter / leave / edge)
import { existsSync, readFileSync } from 'node:fs'
import { CITIES, BRIGHTSTEAD_CITY, type City } from './districts'
import { CITY_NAMES, CITY_PLACE_OUT, cityName, cityPlaceAt, cityPlaceStep } from './city-place'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const B = BRIGHTSTEAD_CITY, R = B.ring, ZONE = 'Spirit Meadows · infected ground'
const at = (d: number) => ({ x: R.x + d, z: R.z })   // a point d m east of the ring's centre
// every city the system knows has its name
ok(CITIES.every(c => !!cityName(c.id)), 'every CITIES entry has a settled name')
ok(cityName('brightstead') === 'Brightstead', 'Brightstead is named Brightstead')
ok(cityName('nowhere') === null, 'an unknown city has no name')
// the names are the canon's, word for word (glossary.md rows)
const G = '/root/athernyx/CANON/glossary.md'
if (existsSync(G)) { const g = readFileSync(G, 'utf8'); for (const n of Object.values(CITY_NAMES)) ok(g.includes(`| **${n}** |`), `${n} is a glossary row`) }
else console.log('(canon not on this box: glossary check skipped)')

// enter
const inside = at(R.r - 5), edgeOut = at(R.r + CITY_PLACE_OUT - 2), farOut = at(R.r + CITY_PLACE_OUT + 2), justOut = at(R.r + 5)
ok(cityPlaceAt(CITIES, inside.x, inside.z, null) === 'brightstead', 'inside the ring = in Brightstead')
ok(cityPlaceAt(CITIES, justOut.x, justOut.z, null) === null, 'just past the ring, coming from outside = not in it yet')
ok(cityPlaceAt(CITIES, R.x, R.z, null) === 'brightstead', 'the middle = in it')
let s = cityPlaceStep(CITIES, inside.x, inside.z, null, ZONE)
ok(s.city === 'brightstead' && s.say === 'Brightstead', 'walking in says the name, name only')
// stay: no repeat
s = cityPlaceStep(CITIES, R.x, R.z, 'brightstead', ZONE)
ok(s.city === 'brightstead' && s.say === null, 'walking about inside says nothing')
// the edge: hysteresis
s = cityPlaceStep(CITIES, edgeOut.x, edgeOut.z, 'brightstead', ZONE)
ok(s.city === 'brightstead' && s.say === null, 'a few m past the ring from inside = still in (no leave toast)')
// leave
s = cityPlaceStep(CITIES, farOut.x, farOut.z, 'brightstead', ZONE)
ok(s.city === null && s.say === ZONE, 'past the margin = left, the zone line again')
// a keeper pacing the ring line says each toast once, not every step
let cur: string | null = null, says = 0
for (let k = 0; k < 200; k++) { const d = R.r - 3 + 6 * Math.sin(k / 3); const r = cityPlaceStep(CITIES, R.x + d, R.z, cur, ZONE); if (r.say) says++; cur = r.city }
ok(says === 1, `pacing +-3 m across the ring says ONE toast (said ${says})`)
cur = null; says = 0
for (let k = 0; k < 200; k++) { const d = R.r - 20 + (CITY_PLACE_OUT + 40) * (0.5 + 0.5 * Math.sin(k / 5)); const r = cityPlaceStep(CITIES, R.x + d, R.z, cur, ZONE); if (r.say) says++; cur = r.city }
ok(says >= 2 && says % 2 === 0, `in and out past the margin says enter + leave pairs (said ${says})`)
// two cities: crossing from one ring into another says the new name
const OTHER: City = { id: 'brightstead2', ring: { x: R.x + 2 * R.r + 10, z: R.z, r: R.r }, districts: [] }
ok(cityPlaceAt([B, OTHER], OTHER.ring.x, OTHER.ring.z, null) === null, 'a city with no settled name gives no toast')
// an empty zone line says nothing on leave
ok(cityPlaceStep(CITIES, farOut.x, farOut.z, 'brightstead', '').say === null, 'no zone words = nothing said')
console.log(`city-place: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
