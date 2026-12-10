// Run: npx tsx src/app/shimmer/open/ather/city-place.test.ts   (BETA M527: the city place toast, enter / leave / edge)
import { existsSync, readFileSync } from 'node:fs'
import { CITIES, BRIGHTSTEAD_CITY, type City } from './districts'
import { CITY_NAMES, CITY_PLACE_OUT, CITY_BUILT_PAD, CITY_BUILT_CELL, GROUND_TOAST_GAP, cityName, cityPlaceAt, cityPlaceStep, cityBuiltFields, builtDist, groundToastStep, type GroundToast } from './city-place'
import { join } from 'node:path'
import { cleanGroundPaint, pathOf, GP_CELL } from './ground-paint'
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

// ── s2: the BUILT bound (Alex's published paint inside the ring, padded CITY_BUILT_PAD) ──
const MUT = process.env.CP_MUT ?? ''
const gp = cleanGroundPaint(JSON.parse(readFileSync(join(__dirname, '../../world/ather2-edits.json'), 'utf8')))
const t0 = Date.now(), BF = cityBuiltFields(CITIES, gp), ms = Date.now() - t0
if (MUT === 'nopad') for (const f of Object.values(BF)) f.d.fill(255)
const F = BF.brightstead
console.log(`built field: ${F.nx}x${F.nz} cells, ${F.painted} painted, ${ms} ms`)
ok(F.painted > 10000, `Brightstead's ring holds its painted city (${F.painted} painted cells)`)
ok(ms < 1500, `the field is cheap to build (${ms} ms)`)
// the field vs the paint itself: brute nearest painted 2 m cell within 60 m, on 400 seeded points in the ring
const painted = (x: number, z: number) => { const v = gp[`${Math.floor(x / GP_CELL)}_${Math.floor(z / GP_CELL)}`]; return v !== undefined && !!pathOf(v) && Math.hypot(x - R.x, z - R.z) <= R.r }
const brute = (x: number, z: number) => { let b = Infinity; for (let dz = -60; dz <= 60; dz += GP_CELL) for (let dx = -60; dx <= 60; dx += GP_CELL) if (painted(x + dx, z + dz)) b = Math.min(b, Math.hypot(dx, dz)); return b }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
let agree = 0, n = 0, inPaint = 0, openN = 0
for (let k = 0; k < 400; k++) {
  const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * (R.r - 10), x = R.x + Math.cos(a) * rr, z = R.z + Math.sin(a) * rr
  const b = brute(x, z), d = builtDist(F, x, z); n++
  if (b > 60 ? d > 55 : Math.abs(d - b) <= CITY_BUILT_CELL * 1.5) agree++; else console.log(`  (mismatch at ${x.toFixed(0)},${z.toFixed(0)}: field ${d}, paint ${b})`)
  if (b <= 2) { inPaint++; ok(cityPlaceAt(CITIES, x, z, null, BF) === 'brightstead', `on paint (${x.toFixed(0)},${z.toFixed(0)}) = in Brightstead`) }
  if (b === Infinity) { openN++; ok(cityPlaceAt(CITIES, x, z, null, BF) === null, `60+ m from any paint (${x.toFixed(0)},${z.toFixed(0)}) = NOT in Brightstead, ring or no ring`) }
}
ok(agree === n, `the field's distance matches the paint's within ${CITY_BUILT_CELL * 1.5} m (${agree}/${n})`)
ok(inPaint > 20 && openN > 20, `the sample saw both paint (${inPaint}) and open ring ground (${openN})`)
// a ray from the plaza out to the ring edge in each of 16 directions: wherever it leaves the paint, entering from outside comes in at the pad
let edges = 0
for (let q = 0; q < 16; q++) {
  const a = q * Math.PI / 8, ux = Math.cos(a), uz = Math.sin(a)
  // walk inward from the ring edge; the first point inside the bound must be within PAD (+ a cell) of paint
  let entered = -1
  for (let s2 = R.r + 40; s2 > 0; s2 -= 2) { const x = R.x + ux * s2, z = R.z + uz * s2; if (cityPlaceAt(CITIES, x, z, null, BF)) { entered = s2; break } }
  if (entered < 0) continue
  edges++
  const x = R.x + ux * entered, z = R.z + uz * entered, b = brute(x, z)
  ok(b <= CITY_BUILT_PAD + CITY_BUILT_CELL * 1.5 && b >= CITY_BUILT_PAD - CITY_BUILT_CELL * 1.5, `dir ${q}: in at ${b.toFixed(1)} m from the first paint (pad ${CITY_BUILT_PAD})`)
  // pacing +-6 m across that edge says ONE toast; going 40 m back out past the margin says the leave line
  let c: string | null = null, k2 = 0
  for (let t = 0; t < 120; t++) { const o = 6 * Math.sin(t / 3); const r = cityPlaceStep(CITIES, x + ux * o, z + uz * o, c, ZONE, BF); if (r.say) k2++; c = r.city }
  ok(k2 === 1, `dir ${q}: pacing +-6 m across the built edge says one toast (${k2})`)
  const ox = x + ux * (CITY_BUILT_PAD + CITY_PLACE_OUT + 12), oz = z + uz * (CITY_BUILT_PAD + CITY_PLACE_OUT + 12)
  if (brute(ox, oz) > CITY_BUILT_PAD + CITY_PLACE_OUT + 4) ok(cityPlaceStep(CITIES, ox, oz, 'brightstead', ZONE, BF).say === ZONE, `dir ${q}: past pad + margin from the edge = left`)
}
ok(edges >= 12, `the built edge was found coming in from ${edges}/16 directions`)
// the plaza (the arrival) is in; a field just inside the ring with no paint near is not (s1 said 'Brightstead' there)
ok(cityPlaceAt(CITIES, -425, -7, null, BF) === 'brightstead', 'the plaza is in Brightstead')
// no paint in the ring (or no field) = the ring, as s1
const EMPTY = cityBuiltFields(CITIES, {})
ok(EMPTY.brightstead.painted === 0 && cityPlaceAt(CITIES, inside.x, inside.z, null, EMPTY) === 'brightstead', 'a ring with no paint keeps the ring bound')
ok(cityPlaceAt(CITIES, justOut.x, justOut.z, null, EMPTY) === null, 'no paint: just past the ring = out')

// ── s2: the ground toast's hysteresis ──
const CG = 'Cleared ground', IG = 'Infected ground'
let gs: GroundToast = { said: null, x: 0, z: 0 }, gsay = 0
const gstep = (kind: string | null, x: number, z: number) => { const r = groundToastStep(gs, kind, x, z); gs = r.st; if (r.say) gsay++; return r.say }
ok(gstep(IG, 0, 0) === null && gs.said === IG, 'the first ground is taken silently')
ok(gstep(IG, 5, 0) === null, 'the same ground says nothing')
ok(gstep(null, 6, 0) === null && gs.said === IG, 'no ground shown (a settlement line) changes nothing')
ok(gstep(CG, 40, 0) === CG, 'a real crossing 40 m on says the new ground at once')
// pacing a border at x = 40 one step each way: 200 steps, nothing more
gsay = 0
for (let k = 0; k < 200; k++) { const x = 40 + (k % 2 ? 1.5 : -1.5); gstep(x > 40 ? CG : IG, x, k * 0.05) }
ok(gsay === 0, `pacing the cleared/infected border 200 steps said ${gsay} ground lines (0)`)
// walking on into the infected side, the line comes once the keeper is GROUND_TOAST_GAP from where the last was said
gsay = 0; let at30 = -1
for (let x = 40; x > -40; x -= 1) { if (gstep(IG, x, 10) && at30 < 0) at30 = x }
ok(gsay === 1 && Math.hypot(at30 - 40, 10) >= GROUND_TOAST_GAP, `walking on into the infected ground says it once, ${GROUND_TOAST_GAP}+ m from the last line (${gsay} at x ${at30})`)

console.log(`city-place: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
