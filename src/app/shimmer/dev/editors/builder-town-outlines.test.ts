// Run: npx tsx src/app/shimmer/dev/editors/builder-town-outlines.test.ts
// M328: on the REAL continent export, the builder's town layer is the game's own: one outline per standing building at its
// footprint (+ Rune Hold's Station walls), a cleared town (?nyxclear=1) shows none, the kept canon buildings still show, and the
// overlay carries every bridge as a line and keeps the outlines when cut to a box.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../../open/region'
import { cachedPlan, fullPlan, stationBoxes } from '../../open/foot-solids'
import { footprint, townRadius } from '../../open/towns/plan'
import { setNyxClear, NYX_CLEAR } from '../../world/nyx-clear'
import { townOutlines } from './builder-town-outlines'
import { doorsCached } from '../../open/business/doors'
import { nyxOverlay, outlinesIn, lineColor, ROAD_COLOR } from './builder-pois'

const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }
const by = (o: ReturnType<typeof townOutlines>, id: string, kind?: string) => o.filter(b => b.place === id && (!kind || b.kind === kind)).length
const RH = meta.places.findIndex(p => p.id === 'rune-hold')

// 1. flag off: every town's every building, at its footprint
setNyxClear(false)
const full = townOutlines(R)
let want = 0
meta.places.forEach((p, i) => { if (townRadius(p) > 0) { const pl = fullPlan(R, i); want += pl.buildings.length + (pl.station ? stationBoxes(pl.station).length : 0) } })
ok(full.length === want && want > 100, `flag off: one outline per standing building + Station wall (${full.length}/${want})`)
const rhPlan = fullPlan(R, RH)
ok(by(full, 'rune-hold', 'building') === rhPlan.buildings.length && rhPlan.buildings.length > 10, `Rune Hold: ${by(full, 'rune-hold', 'building')} building outlines`)
ok(!!rhPlan.station && by(full, 'rune-hold', 'station') === stationBoxes(rhPlan.station).length, `Rune Hold: the Station field's ${by(full, 'rune-hold', 'station')} wall boxes`)
const b0 = rhPlan.buildings[0], o0 = full.find(b => b.place === 'rune-hold' && b.kind === 'building')!
ok(JSON.stringify(o0.pts) === JSON.stringify(footprint(b0)) && o0.pts.length === 4, 'an outline is the building\'s own footprint (4 corners)')
const s0 = rhPlan.station ? stationBoxes(rhPlan.station)[0] : null, so = full.find(b => b.place === 'rune-hold' && b.kind === 'station')
ok(!!s0 && !!so && Math.abs((so.pts[0][0] + so.pts[2][0]) / 2 - s0.cx) < 1e-6 && Math.abs((so.pts[0][1] + so.pts[2][1]) / 2 - s0.cz) < 1e-6
  && Math.abs(Math.hypot(so.pts[1][0] - so.pts[0][0], so.pts[1][1] - so.pts[0][1]) - 2 * s0.hu) < 1e-6, 'a Station outline = its wall box (centre + length)')

// 2. the clear (M448: on in the browser): the Travelers Station stands, nothing else
setNyxClear(true)
const cl = townOutlines(R)
let wantCl = 0
meta.places.forEach((p, i) => { if (townRadius(p) > 0) { const pl = cachedPlan(R, i); wantCl += pl.buildings.length + (pl.station ? stationBoxes(pl.station).length : 0) } })
// M448 (12-05): the clear keeps the Travelers Station (its building + its field's walls). ★ M448 s2 CHANGED THIS ASSERT BECAUSE THE
// RULING CHANGED (Alex 12-05 17:52): the stand-ins (world/nyx-clear.ts NYX_STAND_INS) stand too, so the outlines are exactly the
// Station's + one building under each lit stand-in door (s3, Alex 12-06 "ALL working shops": a building under every door the full
// plan binds; Rune Hold = one per its doors, the Station's among them)
{
  const lit = meta.places.flatMap(p => doorsCached(R, p.id).map(d => ({ place: p.id, pts: JSON.stringify(footprint(d.b)) })))
  const outlinedAll = lit.every(d => cl.some(o => o.place === d.place && o.kind === 'building' && JSON.stringify(o.pts) === d.pts))
  ok(by(cl, 'rune-hold', 'building') === doorsCached(R, 'rune-hold').length && by(cl, 'rune-hold', 'station') === stationBoxes(rhPlan.station!).length && cl.filter(o => o.kind === 'building').length === lit.length && outlinedAll, `nyxclear: the Station + every stand-in outlined, nothing else (${by(cl, 'rune-hold', 'building')} Rune Hold buildings + ${by(cl, 'rune-hold', 'station')} field walls; ${cl.filter(o => o.kind === 'building').length} buildings for ${lit.length} lit doors)`)
}
ok(cl.length === wantCl && cl.length < full.length / 4 && cl.length > 0, `nyxclear: only what stands (${cl.length} of ${full.length})`)
for (const f of NYX_CLEAR.keepFronts) {
  const i = meta.places.findIndex((_, k) => townRadius(meta.places[k]) > 0 && fullPlan(R, k).buildings.some(b => b.front === f))
  ok(i >= 0 && cl.some(b => b.place === meta.places[i].id && JSON.stringify(b.pts) === JSON.stringify(footprint(fullPlan(R, i).buildings.find(q => q.front === f)!))), `nyxclear: kept ${f} still outlined`)
}
setNyxClear(null)

// 3. the overlay: bridges as lines, outlines kept + cut to a box
const ov = nyxOverlay(meta, undefined, full)
const nb = meta.network?.bridges?.length ?? 0
ok(nb > 0 && ov.roads.filter(r => r.kind === 'bridge').length === nb, `every bridge a line (${ov.roads.filter(r => r.kind === 'bridge').length}/${nb})`)
ok(lineColor('bridge') !== ROAD_COLOR && lineColor('building') !== ROAD_COLOR && lineColor('road') === ROAD_COLOR, 'bridges + buildings read apart from roads')
const rh = meta.places[RH], cut = outlinesIn(ov, rh.x - 1500, rh.z - 1500, rh.x + 1500, rh.z + 1500)
ok(cut.filter(b => b.place === 'rune-hold').length === by(full, 'rune-hold') && cut.length < full.length, `the 3 km ring at Rune Hold keeps its ${by(full, 'rune-hold')} outlines (${cut.length} of ${full.length} in the ring)`)
ok(outlinesIn(ov, 1e6, 1e6, 1e6 + 1, 1e6 + 1).length === 0 && nyxOverlay(meta).outlines === undefined, 'nothing outside; no outlines asked = none')

console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
