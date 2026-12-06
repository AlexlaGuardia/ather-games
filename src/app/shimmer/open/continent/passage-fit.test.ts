// M448: the Passage's bore fitted to Alex's PUBLISHED Nyx sculpt (world/nyx-edits.json, v0075 raised the east mouth's ground).
//   npx tsx src/app/shimmer/open/continent/passage-fit.test.ts
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, boreAt, TUNNEL_H, type RegionMeta, type Region } from '../region'
import { buildCavern } from '../cavern'
import { cleanEdits } from '../ather/wilds-edits'
import { applyNyxLayer } from '../../world/nyx-builder'
import { fitBoreMouths, mouthGround, FIT_TOL, MAX_ADDED_GRADE, boreHole, nearestStation, seatBoreMouths, SEAT_TOP, SEAT_REACH } from './passage-fit'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (process.env.V) console.log(c ? '  ok' : '  FAIL', m); if (c) pass++; else { fail++; if (!process.env.V) console.log('  FAIL', m) } }
const metaText = readFileSync('public/open/continent.json', 'utf8')
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const region = (published: boolean): Region => {
  const meta = JSON.parse(metaText) as RegionMeta                   // a fresh meta each time: the fit mutates pts in place
  const R = makeRegion(meta, new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)))
  if (published) applyNyxLayer(R.meta as never, R.h, cleanEdits(JSON.parse(readFileSync('src/app/shimmer/world/nyx-edits.json', 'utf8'))))
  return R
}
const lenOf = (R: Region) => { const t = R.meta.network!.tunnels![0]; return t.pts.slice(1).reduce((a, p, k) => a + Math.hypot(p[0] - t.pts[k][0], p[1] - t.pts[k][1]), 0) }
/** walk the bore's centre line out through a mouth with a height hint (the walker / car way): the biggest step per 0.5 m */
function worstStep(R: Region, end: 0 | 1): { step: number; at: number } {
  const t = R.meta.network!.tunnels![0], len = lenOf(R)
  const s0 = end === 1 ? len - 140 : 140, dir = end === 1 ? 1 : -1
  let b = boreAt(t, s0), y = b.y, worst = { step: 0, at: s0 }
  for (let m = 0.5; m <= 160; m += 0.5) {
    const s = s0 + dir * m, e = boreAt(t, Math.max(0, Math.min(len, s))), over = s > len ? s - len : s < 0 ? -s : 0
    const x = e.x + (end === 1 ? e.ux : -e.ux) * over, z = e.z + (end === 1 ? e.uz : -e.uz) * over
    const ny = R.groundAt(x, z, y + 0.5)
    if (Math.abs(ny - y) > worst.step) worst = { step: Math.abs(ny - y), at: s }
    y = ny
  }
  return worst
}

// ── the exported continent: both mouths already meet their road, the fit moves nothing
{
  const R = region(false), t = R.meta.network!.tunnels![0]
  ok(Math.abs(mouthGround(R, t, 0) - t.pts[0][2]) <= FIT_TOL && Math.abs(mouthGround(R, t, 1) - t.pts[t.pts.length - 1][2]) <= FIT_TOL, 'export: both mouths meet the road')
  ok(fitBoreMouths(R).length === 0, 'export: the fit moves nothing')
  ok(worstStep(R, 1).step < 0.6 && worstStep(R, 0).step < 0.6, `export: walking out either mouth is smooth (${worstStep(R, 1).step.toFixed(2)} / ${worstStep(R, 0).step.toFixed(2)} m)`)
}

// ── Alex's published sculpt, UNFITTED: the east mouth is under the ground (the glitch this fixes)
const U = region(true), tU = U.meta.network!.tunnels![0]
const eastRise = mouthGround(U, tU, 1) - tU.pts[tU.pts.length - 1][2]
ok(eastRise > 3, `published: the east mouth's road is ${eastRise.toFixed(2)} m over the bore's floor (the glitch)`)
ok(worstStep(U, 1).step > 2, `published, unfitted: walking out east drops/climbs ${worstStep(U, 1).step.toFixed(2)} m in one step`)
const caveU = buildCavern(U)

// ── Alex's published sculpt, FITTED
const F = region(true), tF = F.meta.network!.tunnels![0], lenF = lenOf(F)
const before = tF.pts.map(p => p[2])
const fits = fitBoreMouths(F)
ok(fits.length === 1 && fits[0].end === 1 && fits[0].tunnel === tF.id, `published: the fit moves the east mouth only (${JSON.stringify(fits.map(f => ({ end: f.end, rise: +f.rise.toFixed(2), ramp: +f.ramp.toFixed(0) })))})`)
ok(Math.abs(mouthGround(F, tF, 1) - tF.pts[tF.pts.length - 1][2]) <= 0.05, 'fitted: the east mouth\'s floor = the road\'s ground')
ok(tF.pts[0][2] === before[0], 'fitted: the west mouth untouched')
// the ramp's grade: no worse than the bore's own + the added cap
let maxAdded = 0
{ let c = 0; for (let k = 1; k < tF.pts.length; k++) { const L = Math.hypot(tF.pts[k][0] - tF.pts[k - 1][0], tF.pts[k][1] - tF.pts[k - 1][1]); c += L; if (L > 0.5) maxAdded = Math.max(maxAdded, Math.abs((tF.pts[k][2] - before[k]) - (tF.pts[k - 1][2] - before[k - 1])) / L) } }
ok(maxAdded <= MAX_ADDED_GRADE + 0.01, `fitted: the ramp adds at most ${(maxAdded * 100).toFixed(1)}% grade`)
ok(worstStep(F, 1).step < 0.6 && worstStep(F, 0).step < 0.6, `fitted: walking out either mouth is smooth (${worstStep(F, 1).step.toFixed(2)} / ${worstStep(F, 0).step.toFixed(2)} m per 0.5 m)`)
// the hill stays a roof over the fitted bore wherever it was one (no crown poking out of Alex's ground past the mouth cut)
{
  let poke = 0
  for (let s = 0; s <= lenF; s += 2.5) { const b = boreAt(tF, s), cov = F.heightAt(b.x, b.z) - b.y; if (cov > 0.5 && cov < TUNNEL_H - 2 && Math.min(s, lenF - s) > 40) poke++ }
  ok(poke === 0, `fitted: no stretch away from the mouths where the crown breaks the ground (${poke})`)
}
// the market (cavern.ts) is not moved: same door, same floor, still deep in the hill
const caveF = buildCavern(F)
ok(!!caveU && !!caveF && caveF.doorS[0] === caveU.doorS[0] && caveF.side === caveU.side && Math.abs(caveF.y - caveU.y) < 1e-6, `fitted: the Passage market's side door + floor unchanged (s ${caveF?.doorS[0].toFixed(1)}, y ${caveF?.y.toFixed(2)})`)
if (caveF) {
  let thin = Infinity
  for (let k = 0; k < caveF.mask.length; k++) if (caveF.mask[k]) { const x = caveF.x0 + ((k % caveF.nx) + 0.5) * 0.75, z = caveF.z0 + (Math.floor(k / caveF.nx) + 0.5) * 0.75; thin = Math.min(thin, F.heightAt(x, z) - caveF.y - caveF.roof[k]) }
  ok(thin > 8, `fitted: the market's roof stays ${thin.toFixed(1)} m under Alex's ground`)
  const door = boreAt(tF, (caveF.doorS[0] + caveF.doorS[1]) / 2)
  ok(Math.abs(F.groundAt(door.x, door.z, caveF.y + 0.5) - caveF.y) < 0.05, 'fitted: the bore floor at the side door = the market floor (walk straight in)')
}
// idempotent: a second fit (a re-render, a second load path) moves nothing
ok(fitBoreMouths(F).length === 0, 'fitted: a second fit moves nothing')

// ── M448 s2: the blue patch left of the east portal (d-passage-mouth.jpg) = holed terrain quads in FRONT of the portal. The
// stations below are the page's (continent/page.tsx Tunnels: 2.5 m-ish steps along each segment, the last point excluded); the
// portal at each mouth stands at the station nearest the outermost hole's reach (hole s + 0.75 cell), as the page places it.
ok(nearestStation([{ s: 0 }, { s: 2.2 }, { s: 4.4 }, { s: 6.6 }, { s: 8.8 }], 8.7) === 4 && nearestStation([{ s: 0 }, { s: 3 }], -5) === 0, 'nearestStation: by real distance, not s / 2.5')
const mouthsOf = (R: Region, byIndex: boolean) => {
  const t = R.meta.network!.tunnels![0], st: { s: number }[] = []
  let acc = 0
  for (let k = 0; k < t.pts.length - 1; k++) { const L = Math.hypot(t.pts[k + 1][0] - t.pts[k][0], t.pts[k + 1][1] - t.pts[k][1]) || 1, n = Math.max(1, Math.round(L / 2.5)); for (let i = 0; i < n; i++) st.push({ s: acc + L * i / n }); acc += L }
  const { cell, sizeX, sizeZ, nx, nz } = R.meta, holes: number[] = []
  let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity
  for (const p of t.pts) { xa = Math.min(xa, p[0]); xb = Math.max(xb, p[0]); za = Math.min(za, p[1]); zb = Math.max(zb, p[1]) }
  for (let j = Math.max(0, Math.floor((za - 20 + sizeZ / 2) / cell)); j <= Math.min(nz - 2, Math.ceil((zb + 20 + sizeZ / 2) / cell)); j++)
    for (let i = Math.max(0, Math.floor((xa - 20 + sizeX / 2) / cell)); i <= Math.min(nx - 2, Math.ceil((xb + 20 + sizeX / 2) / cell)); i++) { const h = boreHole(R, i, j, i + 1, j + 1); if (h && h.tunnel === t) holes.push(h.s) }
  const len = acc, far = holes.filter(s => s >= len / 2), near = holes.filter(s => s < len / 2)
  const at = (s: number) => byIndex ? st[Math.max(0, Math.min(st.length - 1, Math.round(s / 2.5)))].s : st[nearestStation(st, s)].s
  return { len, east: far.length ? { out: Math.max(...far), portal: at(Math.max(...far) + cell * 0.75) } : null, west: near.length ? { out: Math.min(...near), portal: at(Math.min(...near) - cell * 0.75) } : null }
}
for (const [name, R] of [['export', region(false)], ['v0076 fitted', F]] as const) {
  if (name === 'export') fitBoreMouths(R)
  const m = mouthsOf(R, false), old = mouthsOf(R, true)
  ok(!!m.east && m.east.out - m.east.portal <= 1.5, `${name}: the east portal stands at the outermost hole (hole ${m.east?.out.toFixed(1)}, portal ${m.east?.portal.toFixed(1)}; s / 2.5 put it at ${old.east?.portal.toFixed(1)})`)
  ok(!!m.west && m.west.portal - m.west.out <= 1.5, `${name}: the west portal stands at the outermost hole (hole ${m.west?.out.toFixed(1)}, portal ${m.west?.portal.toFixed(1)})`)
}
// the half-disc past the mouths: no holed quad's centre lies past either end of the bore (v0076: 4 did, up to 5.8 m past the east end)
for (const [name, R] of [['export', region(false)], ['v0076 fitted', F]] as const) {
  const t = R.meta.network!.tunnels![0], q = t.pts, { cell, sizeX, sizeZ, nx, nz } = R.meta
  let worst = -Infinity
  for (let j = 0; j < nz - 1; j++) { const cz = (j + 0.5) * cell - sizeZ / 2; if (Math.abs(cz - q[q.length - 1][1]) > 40 && Math.abs(cz - q[0][1]) > 40) continue
    for (let i = 0; i < nx - 1; i++) { const cx = (i + 0.5) * cell - sizeX / 2; if (Math.hypot(cx - q[q.length - 1][0], cz - q[q.length - 1][1]) > 40 && Math.hypot(cx - q[0][0], cz - q[0][1]) > 40) continue
      if (!boreHole(R, i, j, i + 1, j + 1)) continue
      for (const [a, b] of [[q[q.length - 1], q[q.length - 2]], [q[0], q[1]]]) { const L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; worst = Math.max(worst, ((cx - a[0]) * (a[0] - b[0]) + (cz - a[1]) * (a[1] - b[1])) / L) } } }
  ok(worst <= 0, `${name}: no holed quad centred past a mouth (worst ${worst.toFixed(1)} m past)`)
}
{ const old = mouthsOf(F, true); ok(!!old.east && old.east.out - old.east.portal > 5, `v0076: the old s / 2.5 index left the east portal ${old.east ? (old.east.out - old.east.portal).toFixed(1) : '?'} m inside its outermost hole (the blue patch)`) }

// ── M461: the portal face SEATED (fitBoreMouths seats it): every holed quad at either mouth tops out at SEAT_TOP over the floor, so
// the portal (hole top + 1 m) stands ~10.5 m, not the 46 m spire v0076 drew at the east mouth; the hill's change is local
for (const [name, R] of [['export', region(false)], ['v0076 fitted', F]] as const) {
  if (name === 'export') fitBoreMouths(R)
  const t = R.meta.network!.tunnels![0], q = t.pts, { cell, sizeX, sizeZ, nx, nz } = R.meta, tops = [0, 0]
  for (let j = 0; j < nz - 1; j++) { const cz = (j + 0.5) * cell - sizeZ / 2; if (Math.abs(cz - q[q.length - 1][1]) > 80 && Math.abs(cz - q[0][1]) > 80) continue
    for (let i = 0; i < nx - 1; i++) { const h = boreHole(R, i, j, i + 1, j + 1); if (h && h.tunnel === t) { const w = h.s < h.len / 2 ? 0 : 1; tops[w] = Math.max(tops[w], h.top) } } }
  ok(tops[0] > TUNNEL_H && tops[0] <= SEAT_TOP + 0.1 && tops[1] > TUNNEL_H && tops[1] <= SEAT_TOP + 0.1, `${name}: the holes at both mouths top out at the seat (${tops.map(x => x.toFixed(1)).join(' / ')} m <= ${SEAT_TOP})`)
}
{ const P = region(true), P0 = region(true); fitBoreMouths(P)
  let moved = 0, far = 0; const q = P.meta.network!.tunnels![0].pts, { cell, sizeX, sizeZ, nx } = P.meta
  for (let k = 0; k < P.h.length; k++) if (Math.abs(P.h[k] - P0.h[k]) > 1e-4) { moved++
    const x = (k % nx) * cell - sizeX / 2, z = Math.floor(k / nx) * cell - sizeZ / 2
    if (Math.min(Math.hypot(x - q[0][0], z - q[0][1]), Math.hypot(x - q[q.length - 1][0], z - q[q.length - 1][1])) > SEAT_REACH + 40) far++ }
  ok(moved > 0 && moved < 80 && far === 0, `v0076: the seat moves ${moved} grid vertices, none past ${SEAT_REACH + 40} m from a mouth`)
  ok(seatBoreMouths(P).length === 0, 'seated once per height grid (a second call moves nothing)') }

console.log(`passage-fit: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
