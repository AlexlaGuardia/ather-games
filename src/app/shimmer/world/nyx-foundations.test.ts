// M448 s5 NYX FOUNDATIONS (world/nyx-foundations.ts): every lit stand-in door on Alex's sculpt (nyx-edits.json applied) gets the
// right foundation; no pad floats or is buried; the door step stands ON its pad, level from the street (no step > 0.5 m);
// the desk never buried; the door's step point unchanged.
//   npx tsx src/app/shimmer/world/nyx-foundations.test.ts
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../open/region'
import { doorsCached } from '../open/business/doors'
import { setNyxClear } from './nyx-clear'
import { cleanEdits } from '../open/ather/wilds-edits'
import { applyNyxLayer } from './nyx-builder'
import { foundationKind, foundationOf, padGround, padCorners, BURY_TOL, PAD_H, RAMP_CAP, walkInStep, FRONT_EASY, doorStep } from './nyx-foundations'

const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }

// the sort (hub, from Alex's ruling)
ok(foundationKind('front:gunshop:fernhollow') === 'desk', 'gun shop = desk')
ok(foundationKind('smith:ember') === 'desk', 'runesmith = desk')
for (const k of ['front:smithy', 'front:bookstore', 'front:spirit-corner', 'front:manatech', 'front:corkhouse']) ok(foundationKind(k) === 'desk', `${k} = desk`)
ok(foundationKind('front:kindled-mug') === 'bar' && foundationKind('front:forgelight-inn') === 'bar', 'Mug + Inn = bar counter')
ok(foundationKind('front:trade-co') === 'office', 'the Co. (supplier) = office')
for (const k of ['front:station', 'front:shipyard', 'front:courseryard:x', 'front:courserlot:x', 'front:smokehouse:x']) ok(foundationKind(k) === 'outdoor', `${k} outdoors`)
ok(foundationKind('rune-hold:lot3', true) === 'outdoor', 'a market lot outdoors')

// every lit door on the live sculpt
setNyxClear(true)
const L = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(L.meta as never, L.h, cleanEdits(JSON.parse(readFileSync('src/app/shimmer/world/nyx-edits.json', 'utf8'))))
const counts: Record<string, number> = {}
let worstStep = 0, ramps = 0
const shifted: string[] = [], sunk: string[] = [], sides: string[] = []
for (const p of L.meta.places) for (const d of doorsCached(L, p.id)) {
  const f = foundationOf(d, L.heightAt)
  const k = f?.kind ?? 'outdoor'
  counts[k] = (counts[k] ?? 0) + 1
  if (!f) continue
  // the step point stands on the pad, unchanged
  ok(Math.abs(padGround(f, f.at.x, f.at.z) - f.top) < 1e-6, `${d.key}: the door step stands on the pad`)
  ok(f.shift <= 8 && Math.hypot(f.at.x - d.at.x, f.at.z - d.at.z) <= f.shift + 1e-6, `${d.key}: the step moved out at most its shift (${f.shift} m)`)
  if (f.shift) shifted.push(`${d.key} ${f.shift}`)
  // the walk in (s6: approachOf, the front up its ramp, else along the street from a side), in 0.25 m strides, no step over 0.5 m
  const worst = walkInStep(f, L.heightAt, f.approach.dx, f.approach.dz, f.approach.from)
  ok(f.approach.worst <= FRONT_EASY, `${d.key}: its way in is an easy walk (no 0.25 m stride rises over ${FRONT_EASY}: ${f.approach.worst.toFixed(2)})`)
  ok(Math.abs(worst - f.approach.worst) < 1e-9, `${d.key}: the approach's worst step is the walk's`)
  worstStep = Math.max(worstStep, worst)
  if (f.ramp) ramps++
  if (f.approach.dx !== f.fx || f.approach.dz !== f.fz) sides.push(`${d.key} (step ${f.approach.worst.toFixed(2)})`)
  if (!(worst <= 0.5) && process.env.PROF) { const r: string[] = []; for (let s = 6; s >= -1.5; s -= 0.5) { const x = d.at.x + f.fx * s, z = d.at.z + f.fz * s; r.push(`${s}:${L.heightAt(x, z).toFixed(1)}/${padGround(f, x, z).toFixed(1)}`) } console.log(d.key, 'top', f.top.toFixed(2), 'gdoor', L.heightAt(d.at.x, d.at.z).toFixed(2), 'v', f.v0.toFixed(1), f.v1.toFixed(1), 'ramp', f.ramp.toFixed(1), '\n   ', r.join(' ')) }
  ok(worst <= 0.5, `${d.key}: walk in from the street, worst step ${worst.toFixed(2)} m`)
  // no bury, no float
  // s6: a SUNK pad (its raised top's ramp would have run past RAMP_CAP) keeps the door-step top and lets the hill through: its
  // corners may stand under the ground, by at most the hill it would have risen over (the raised top's ramp is what is asserted)
  if (f.sunk) { sunk.push(d.key); ok(Math.abs(f.top - (L.heightAt(f.at.x, f.at.z) + PAD_H)) < 1e-6 && f.ramp <= RAMP_CAP, `${d.key}: sunk pad stays at the door step (no long ramp: ${f.ramp})`) }
  ok(f.ramp <= RAMP_CAP, `${d.key}: ramp at most RAMP_CAP (${f.ramp} m)`)
  for (const [x, z] of padCorners(f)) {
    const g = L.heightAt(x, z)
    if (!f.sunk) ok(g <= f.top + BURY_TOL + 1e-6, `${d.key}: corner not buried (ground ${(g - f.top).toFixed(2)} over the top)`)
    ok(f.foot <= g, `${d.key}: skirt reaches the ground at a corner (foot ${(f.foot - g).toFixed(2)} over it)`)
  }
  ok(f.top >= L.heightAt(f.at.x, f.at.z) + PAD_H - 1e-6, `${d.key}: top at least the door ground + PAD_H`)
  // the desk / office stands on the pad top, inside the pad
  for (const s of f.solids) ok(s.y0 < f.top && s.y1 > f.top + 0.9, `${d.key}: its desk/office stands on the top`)
  if (f.kind === 'office') ok(!!f.office && Math.abs(f.office.y1 + 0.25 - f.top) < 1e-6, `${d.key}: the office floor = the pad top`)
}
console.log(`  doors by foundation: ${JSON.stringify(counts)} · ramps ${ramps} · worst walk-in step ${worstStep.toFixed(2)} m · moved out: ${shifted.join(', ') || 'none'} · sunk: ${sunk.join(', ') || 'none'} · in from a side: ${sides.join(', ') || 'none'}`)
ok(sunk.length <= 3 && sides.length <= 3, `at most 3 side approaches (${sides.join(', ')})`)
ok(sunk.length <= 3, `at most 3 sunk pads (${sunk.length})`)
ok((counts.desk ?? 0) >= 30, 'desks: gun shops + runesmiths + the six stores')
ok(counts.bar === 2, 'two bar counters (Mug + Inn)')
ok(counts.office === 1, 'one office (the Co.)')
// M448 12-07 (the Kindled Mug panel closed itself): MarketView draws, reaches AND walks off from ONE step, doorStep. A keeper who
// opened a panel at the desk and stands up to 3 m out in front of it (aim-pick reach) is still "at the door" for every pad door;
// off pads the step is the plan step
const mv = readFileSync('src/app/shimmer/open/business/market-view.tsx', 'utf8')
const WALK_OFF = Number(/const WALK_OFF = (\d+(?:\.\d+)?)/.exec(mv)?.[1])
ok(WALK_OFF > 0, `market-view WALK_OFF read (${WALK_OFF})`)
const walkLine = mv.split('\n').find(l => /if \(open\)/.test(l) && /onWalkOff/.test(l)) ?? ''
ok(/doorStep\(/.test(walkLine) && !/d\.at\./.test(walkLine), `market-view: the walk-off measures from doorStep, not the plan step (${walkLine.trim().slice(0, 90)})`)
ok(/doorStep\(d, R\.heightAt, pads\)/.test(mv.slice(mv.indexOf('const doors = useMemo'), mv.indexOf('const doors = useMemo') + 300)), 'market-view: the dressed doors take their step from doorStep too')
let movedOut = 0
for (const p of L.meta.places) for (const d of doorsCached(L, p.id)) {
  const f = foundationOf(d, L.heightAt)
  const off = doorStep(d, L.heightAt, false)
  ok(off.x === d.at.x && off.z === d.at.z, `${d.key}: pads off, the step is the plan step`)
  if (!f) continue
  const at = doorStep(d, L.heightAt, true)
  ok(Math.hypot(at.x - f.at.x, at.z - f.at.z) < 1e-6, `${d.key}: pads on, doorStep = the foundation's step`)
  if (f.shift) movedOut++
  for (const out of [0, 1.5, 3]) {
    const kx = f.at.x + f.approach.dx * out, kz = f.at.z + f.approach.dz * out
    ok(Math.hypot(kx - at.x, kz - at.z) <= WALK_OFF, `${d.key}: a keeper ${out} m out from the desk keeps its panel open (walk-off ${Math.hypot(kx - at.x, kz - at.z).toFixed(1)} m of ${WALK_OFF})`)
  }
}
ok(movedOut >= 1, `at least one moved-out pad exercises the walk-off (${movedOut})`)
console.log(`nyx-foundations: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
