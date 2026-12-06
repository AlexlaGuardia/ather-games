// M486 s1 BUILDINGS LEVEL THE GROUND (world/nyx-ground.ts) on Alex's CURRENT sculpt (nyx-edits.json), in the game's order
// (his published layer, the Station's cut, then the pads):
//   · per pad, the ground anywhere under its footprint is within ±0.05 m of its base (the street at the door step)
//   · the pad laid on the leveled ground is the full slab at base + PAD_H: no ramp, not sunk, not shifted, not trimmed
//   · the bank adds no step: every grid step it touched is no steeper than the ground's own step there or the road tool's
//     bank slope (CUT / FILL) over that run, and it never fills ground under water outside the core
//   · the walk in from the street to every pad's step: no 0.25 m stride rises over 0.5 m
//   · the Station's terrace (station-cut.ts) is still level at its own line
//   npx tsx src/app/shimmer/world/nyx-ground.test.ts            (MUT=1..4 = mutations, each must go red)
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../open/region'
import { doorsCached } from '../open/business/doors'
import { setNyxClear } from './nyx-clear'
import { cleanEdits } from '../open/ather/wilds-edits'
import { applyNyxLayer } from './nyx-builder'
import { foundationOf, padGround, PAD_H, walkInStep } from './nyx-foundations'
import { padSite, levelSites, levelMouthPads, mouthGuard, coreVertices, nearBore, boreKeep, BORE_KEEP, outsideSite, ringed, ringOf, cellTouches, stationKeep, RING_MAX, BANK_SLOPE, WATER, MOUTH_FADE, MOUTH_TOL, type PadSite, type Keep } from './nyx-ground'
import { fitBoreMouths, mouthGround } from '../open/continent/passage-fit'
import { cutStationFor, toW, CUT_RECTS } from '../open/continent/station-cut'
import { ROAD_DEFAULTS } from '../open/ather/road-level'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }
const MUT = Number(process.env.MUT ?? 0)

// the ring on its own: his ground moved by the core's offset, faded out by a smoothstep (added grade <= the road bank's slope)
ok(BANK_SLOPE === ROAD_DEFAULTS.bankSlope && ringOf(0.1) === ROAD_DEFAULTS.bank, "the ring: the road tool's bank slope, at least its bank width")
ok(ringed(20, -3, 0, 9) === 17 && ringed(20, -3, 9, 9) === 20 && Math.abs(ringed(20, -3, 4.5, 9) - 18.5) < 1e-9, 'the ring carries the offset out and fades it (half at mid-ring)')
{ let worst = 0; const d = 4, B = ringOf(d); for (let r = 0; r < B; r += 0.01) worst = Math.max(worst, Math.abs(ringed(0, d, r + 0.01, B) - ringed(0, d, r, B)) / 0.01); ok(worst <= BANK_SLOPE + 1e-3, `the fade adds at most the bank slope to the grade (${worst.toFixed(3)})`) }
ok(ringed(-3, 2, 1, 9) === -3, 'a lake in the ring is never filled')
{ const S: PadSite = { key: 't', x: 0, z: 0, ex: 1, ez: 0, fx: 0, fz: 1, u0: -2, u1: 2, v0: -2, v1: 2, level: 0, shift: 0 }
  ok(cellTouches(S, 1, 1, 5) && cellTouches(S, -7, -2, 5) && !cellTouches(S, 2.5, 0, 5) && !cellTouches(S, -8, -8, 5), 'cellTouches: squares on / off a pad') }

// Alex's current sculpt, the game's order: his layer, the Station's cut, then the pads
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
setNyxClear(true)
const L = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(L.meta as never, L.h, cleanEdits(JSON.parse(readFileSync('src/app/shimmer/world/nyx-edits.json', 'utf8'))))
const fits = fitBoreMouths(L)   // the game's order (page.tsx): his layer, the bore fit + portal seat, the Station's cut, the pads
ok(fits.length > 0, `the bore is fitted to his ground (${fits.length} mouth)`)
const cut = cutStationFor(L)
ok(!!cut, 'the Station cut is laid')
const doors = L.meta.places.flatMap(p => doorsCached(L, p.id))
const sites: PadSite[] = []
const skipped: string[] = []
for (const d of doors) { const s = padSite(d, L.heightAt); if (s && !nearBore(L, s)) sites.push(s); else if (s) skipped.push(s.key) }
ok(sites.length === 35 && skipped.join() === 'front:kindled-mug,front:smithy,front:gunshop:rune-hold', `35 pads level their ground in the first pass; the three by the Passage's east mouth go in the second (s2) (${skipped.join()})`)
const nearSites = doors.map(d => padSite(d, L.heightAt)).filter((s): s is PadSite => !!s && nearBore(L, s))
const before = Float32Array.from(L.h)
const terrace = () => { if (!cut) return 0; const F = cut.frame, [s0, s1, t0, t1] = CUT_RECTS[0]; let w = 0
  for (let s = s0; s <= s1; s += 1) for (let t = t0; t <= t1; t += 1) { const [x, z] = toW(F, s, t); w = Math.max(w, Math.abs(L.heightAt(x, z) - F.level)) } return w }
const terraceBefore = terrace()
const { nx, nz, cell, sizeX, sizeZ } = L.meta, hx = sizeX / 2, hz = sizeZ / 2
const vk = (x: number, z: number) => Math.round((z + hz) / cell) * nx + Math.round((x + hx) / cell)
if (MUT === 1) for (const s of sites) s.v1 -= 2                         // the leveled site loses its apron
const guardBefore = (() => { const g = mouthGuard(L); return (k: number) => { const i = k % nx; return g(i * cell - hx, ((k - i) / nx) * cell - hz) } })()
const fitBefore = (L.meta.network?.tunnels ?? []).map(t => [mouthGround(L, t, 0), mouthGround(L, t, 1)])
const cored = new Set<number>()
const reps = levelSites(L, sites, boreKeep(L, MUT === 4 ? undefined : stationKeep(cut, L)), undefined, cored)
// s2: the three mouth pads, the mouth-aware second pass (MUT=5: no fade, MUT=6: no guard)
const mouth = MUT === 5 || MUT === 6
  ? (() => { const g = mouthGuard(L), sk = stationKeep(cut, L); const k2: Keep = MUT === 6 ? sk : (x, z) => (g(x, z) < 0 ? NaN : sk(x, z)); return { sites: nearSites, kept: [] as string[], reps: levelSites(L, nearSites, k2, undefined, cored) } })()
  : levelMouthPads(L, nearSites, cored, stationKeep(cut, L))
ok(mouth.sites.length === 3 && mouth.kept.length === 0, `s2: the Mug, the Smithy and Rune Hold's gun shop level their ground (${mouth.sites.map(s => s.key).join()}; kept ${mouth.kept.join() || 'none'})`)
ok(nearSites.every(S => coreVertices(L, S).length > 0), 'every mouth pad has a core')
sites.push(...mouth.sites); reps.push(...mouth.reps)
if (MUT === 2) for (const s of sites.slice(0, 5)) L.h[vk(s.x, s.z)] += 0.3   // a bump under a pad
if (MUT === 3) for (const s of sites.slice(0, 8)) { const x = s.x + s.fx * (s.v1 + cell + 2), z = s.z + s.fz * (s.v1 + cell + 2); L.h[vk(x, z)] = before[vk(x, z)] + 9 }   // a wall raised in a bank

// 1. the ground under every pad is its level (±0.05), sampled every 0.25 m
let worstFlat = 0
for (const S of sites) {
  let w = 0
  for (let u = S.u0; u <= S.u1 + 1e-9; u += 0.25) for (let v = S.v0; v <= S.v1 + 1e-9; v += 0.25) w = Math.max(w, Math.abs(L.heightAt(S.x + S.ex * u + S.fx * v, S.z + S.ez * u + S.fz * v) - S.level))
  worstFlat = Math.max(worstFlat, w)
  ok(w <= 0.05, `${S.key}: ground under the pad within 0.05 m of its level (worst ${w.toFixed(3)})`)
}

// 2. the pad laid on the leveled ground: at level + PAD_H, no ramp, not sunk, covering its site, step on it, an easy walk in
const byKey = new Map(doors.map(d => [d.key, d]))
for (const S of sites) {
  const f = foundationOf(byKey.get(S.key)!, L.heightAt, S)
  ok(!!f && Math.abs(f.top - (S.level + PAD_H)) < 0.01, `${S.key}: pad top = level + PAD_H (${f && (f.top - S.level).toFixed(3)})`)
  ok(!!f && f.ramp === 0 && !f.sunk, `${S.key}: no ramp, not sunk (ramp ${f?.ramp} sunk ${f?.sunk})`)
  ok(!!f && Math.abs(f.u0 - S.u0) < 1e-6 && Math.abs(f.u1 - S.u1) < 1e-6 && Math.abs(f.v0 - S.v0) < 1e-6 && Math.abs(f.v1 - S.v1) < 1e-6, `${S.key}: the pad is its leveled site, untrimmed (${f && [f.u0 - S.u0, S.u1 - f.u1, f.v0 - S.v0, S.v1 - f.v1].map(x => x.toFixed(2)).join(' ')})`)
  ok(!!f && Math.abs(padGround(f, f.at.x, f.at.z) - f.top) < 1e-6, `${S.key}: the step stands on the pad`)
  const w = f ? walkInStep(f, L.heightAt, f.approach.dx, f.approach.dz, f.approach.from) : 99
  ok(w <= 0.5, `${S.key}: walk in from the street, worst stride ${w.toFixed(2)} m`)
}

// 3. the blend ring adds no step: every grid edge from a leveled vertex out to the ground round it is no steeper than the
// ground's own step there plus the road tool's bank slope over the run (BANK_SLOPE x 5 m). A pad cut into a cliff deeper than
// the widest ring can fade is named, not hidden: CLIFF_PADS
const CLIFF_PADS = new Set((process.env.CLIFFS ?? 'front:kindled-mug').split(',').filter(Boolean))   // s2: the Mug, at the foot of a ~50 m face
{
  let lake = 0
  const core = new Uint8Array(nx * nz), owner = new Map<number, string>(), near = new Map<number, number>()   // a vertex's pad = the nearest
  // a vertex's pad = the nearest one that could have moved it (its report's reach and deepest cut / fill), else the nearest
  sites.forEach((S, n) => { const i0 = Math.floor((S.x - 60 + hx) / cell), j0 = Math.floor((S.z - 60 + hz) / cell)
    for (let j = j0; j <= j0 + 24; j++) for (let i = i0; i <= i0 + 24; i++) { const x = i * cell - hx, z = j * cell - hz, k = j * nx + i
      if (cellTouches(S, x - cell, z - cell, cell) || cellTouches(S, x, z - cell, cell) || cellTouches(S, x - cell, z, cell) || cellTouches(S, x, z, cell)) core[k] = 1
      const o = outsideSite(S, x, z), rank = o + (o <= reps[n].reach + cell * 2 && Math.abs(L.h[k] - before[k]) <= Math.max(reps[n].cut, reps[n].fill) + 1e-3 ? 0 : 1000); if (o < cell * 2 + RING_MAX && rank < (near.get(k) ?? Infinity)) { owner.set(k, S.key); near.set(k, rank) } } })
  const worstBy = new Map<string, number>()
  for (let k = 0; k < nx * nz; k++) {
    if (L.h[k] === before[k]) continue
    const i = k % nx, j = (k - i) / nx
    if (before[k] < WATER && L.h[k] > before[k] && !core[k]) lake++
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue
      const q = jj * nx + ii
      if (core[k] && core[q]) continue                     // inside the level (two pads' cores side by side share one level)
      if ((before[q] < WATER && L.h[q] === before[q]) || (before[k] < WATER && L.h[k] === before[k])) continue   // a shore: the lake bed is never filled
      const now = Math.abs(L.h[q] - L.h[k]), was = Math.abs(before[q] - before[k]), over = now - (was + BANK_SLOPE * cell)
      const key = owner.get(k) ?? owner.get(q) ?? '?'
      if (over > 0.011) worstBy.set(key, Math.max(worstBy.get(key) ?? 0, over))
      if (process.env.WHERE && over > 0.011 && key === process.env.WHERE) console.log('   step', i * cell - hx, j * cell - hz, '->', ii * cell - hx, jj * cell - hz, 'was', before[k].toFixed(2), before[q].toFixed(2), 'now', L.h[k].toFixed(2), L.h[q].toFixed(2), 'core', core[k], core[q])
    }
  }
  for (const [key, w] of worstBy) if (!CLIFF_PADS.has(key)) ok(false, `${key}: the blend ring adds a step ${w.toFixed(2)} m past the ground's own or the road bank's`)
  for (const key of CLIFF_PADS) console.log(`  cliff pad ${key}: its ring's worst added step ${(worstBy.get(key) ?? 0).toFixed(2)} m (a cut face)`)
  ok(lake === 0, `no lake filled outside a core (${lake})`)
}

// 3b. (s2: was 'nothing within 30 m of a mouth moves'; the mouth pads now level, so the assert is the ground the BORE owns)
// nothing the bore owns moves: the mouth, the road the fit reads out to 12 m, the portal's seated hill (passage-fit.ts); the
// fit still reads the same road at every mouth; a mouth pad's ring fades out before the guard (no vertex within MOUTH_FADE
// of it moved by more than its fade allows)
{ let moved = 0, steep = 0
  const cores = new Set(sites.flatMap(S => coreVertices(L, S)))
  for (let k = 0; k < nx * nz; k++) {
    if (L.h[k] === before[k]) continue
    const g = guardBefore(k), dh = Math.abs(L.h[k] - before[k]), i = k % nx, j = (k - i) / nx
    if (g < 0 && !(cores.has(k) && dh <= MOUTH_TOL + 1e-6)) moved++
    // the guard's edge: a moved vertex beside an unmoved guard vertex adds no step past the ground's own + the bank slope (no cliff pad exempt)
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = (j + dj) * nx + i + di; if (guardBefore(q) < 0 && L.h[q] === before[q] && !cores.has(k) && Math.abs(L.h[q] - L.h[k]) > Math.abs(before[q] - before[k]) + BANK_SLOPE * cell + 0.011) steep++ }
  }
  ok(moved === 0, `no ground the bore owns moved past MOUTH_TOL (a mouth pad's core on the road at the mouth: ${moved} vertices; guard = the fit's road + the portal seat)`)
  ok(steep === 0, `a mouth pad's ring fades out before the guard: no added step at its edge (${steep}; MOUTH_FADE ${MOUTH_FADE} m)`)
  const fitAfter = (L.meta.network?.tunnels ?? []).map(t => [mouthGround(L, t, 0), mouthGround(L, t, 1)])
  ok(fitAfter.every((a, i) => a.every((y, e) => Math.abs(y - fitBefore[i][e]) <= MOUTH_TOL)), `the fit reads the same road at every mouth (${JSON.stringify(fitBefore)} -> ${JSON.stringify(fitAfter)})`)
  void BORE_KEEP }

// 4. the Station's terrace (station-cut.ts: the hall + a metre round it at the cut's level): no pad unlevels it (the cut only
// lowers, so it holds a few hollows under its line: a pad's core may fill one, never cut it or raise it past its line)
if (cut) { const w = terrace(); ok(w <= terraceBefore + 1e-6, `the Station terrace no less level than the cut left it (${terraceBefore.toFixed(3)} -> ${w.toFixed(3)})`) }

console.log(`  ${sites.length} pads leveled; worst flat ${worstFlat.toFixed(3)} m; deepest cut ${Math.max(...reps.map(r => r.cut)).toFixed(2)} m, highest fill ${Math.max(...reps.map(r => r.fill)).toFixed(2)} m`)
if (process.env.LIST) for (const r of reps) console.log(`    ${r.key}: core ${r.core} ring ${r.bank} (reach ${r.reach.toFixed(1)} m), cut ${r.cut.toFixed(2)}, fill ${r.fill.toFixed(2)}`)
console.log(`nyx-ground: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
