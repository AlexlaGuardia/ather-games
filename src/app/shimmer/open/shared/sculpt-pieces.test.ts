// BETA M301 s2: the sculpt bench's SCARF + BELT bands, the lock rule, per-piece saves, and the fit onto the keeper (the owner's
// dev skin). Run: npx tsx src/app/shimmer/open/shared/sculpt-pieces.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  BANDS, BAND_CROSS, BAND_SEGS, CHECK_PREFIX, PILL_ID, SCULPT_PIECES, applyFit, applyOffsets, baseIdOf, buildBand, buildPiece, buildPill,
  cleanOffsets, conformBand, countOf, dabActive, fitOf, isPiece, offsetsOf, parseSculpts, pieceOf, pillRadiusAt, radialHit, type SculptPiece,
} from './sculpt'
import { applyDab, type V3 } from './sculpt-brush'
import { wearFrom } from './sculpt-wear'
import { TORSO_R } from './keeper-bodies'
import { buildKeeper } from './keeper-figure'
import { mergeKeeper } from './keeper-merge'
import { DEFAULT_LOOK } from './keeper-look'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── the bands: fixed topology, closed, outward, mirror-paired, just outside the plain pill ──
for (const pc of ['scarf', 'belt'] as const) {
  const b = buildBand(pc), N = BAND_SEGS * BAND_CROSS
  ok(b.count === N, `${pc} (legacy s2 band): ${N} vertices (got ${b.count})`)
  ok(buildBand(pc).pos.every((v, i) => v === b.pos[i]), `${pc}: the same vertices every build`)
  ok(b.index.length === N * 6, `${pc}: 2 triangles per quad, closed both ways`)
  // signed volume > 0 = every triangle wound outward (a closed torus)
  let vol = 0
  for (let t = 0; t < b.index.length; t += 3) {
    const [a, c, d] = [b.index[t] * 3, b.index[t + 1] * 3, b.index[t + 2] * 3]
    const P = b.pos
    vol += (P[a] * (P[c + 1] * P[d + 2] - P[c + 2] * P[d + 1]) - P[a + 1] * (P[c] * P[d + 2] - P[c + 2] * P[d]) + P[a + 2] * (P[c] * P[d + 1] - P[c + 1] * P[d])) / 6
  }
  ok(vol > 0, `${pc}: wound outward (signed volume ${vol.toFixed(5)})`)
  let mirOk = true
  for (let i = 0; i < N; i++) { const m = b.mirror[i]; if (Math.abs(b.pos[m * 3] + b.pos[i * 3]) > 1e-6 || Math.abs(b.pos[m * 3 + 1] - b.pos[i * 3 + 1]) > 1e-6 || Math.abs(b.pos[m * 3 + 2] - b.pos[i * 3 + 2]) > 1e-6) mirOk = false }
  ok(mirOk, `${pc}: mirror[i] sits at (-x, y, z)`)
  // every vertex outside the plain pill by at least the gap
  let inside = 0
  for (let i = 0; i < N; i++) { const x = b.pos[i * 3], y = b.pos[i * 3 + 1], z = b.pos[i * 3 + 2]; if (Math.hypot(x, z) < pillRadiusAt(y) + BANDS[pc].gap - 1e-6) inside++ }
  ok(inside === 0, `${pc}: no vertex inside the pill + gap (${inside})`)
  ok(b.nbrStart[N] > 0 && b.nbr.length === b.nbrStart[N], `${pc}: ring neighbours built`)
}
ok(BANDS.scarf.y > 0.35 && BANDS.belt.y < 0, 'the scarf sits at the top, the belt at the waist')
ok(baseIdOf('torso') === PILL_ID && baseIdOf('scarf').startsWith('blob-x') && baseIdOf('shoes').startsWith('blob-z'), 'M301 s4: torso = the pill, scarf / belt / shoes = blobs')

// ── the conform: a radial ray finds the sculpted torso; the conformed band clears it ──
const pill = buildPill()
{
  const r = radialHit(pill.pos, pill.index, 0.3, 0, undefined)
  ok(r !== null && Math.abs(r - 0.5) < 0.002, `radial hit: the plain pill's wall at r 0.5 (got ${r})`)
  ok(radialHit(pill.pos, pill.index, 0, 0.95) === null, 'radial hit: past the top pole it misses')
  // a fat torso: every vertex pushed out 10 %
  const fat = new Float32Array(pill.pos); for (let i = 0; i < fat.length; i += 3) { fat[i] *= 1.1; fat[i + 2] *= 1.1 }
  const c = conformBand('belt', fat, pill.index), b = buildBand('belt')
  let minOut = Infinity
  for (let i = 0; i < b.count; i++) { const rr = Math.hypot(c[i * 3], c[i * 3 + 2]); minOut = Math.min(minOut, rr - 0.55) }
  ok(minOut >= BANDS.belt.gap - 0.003, `conform: the belt clears a fatter torso (min clearance ${minOut.toFixed(4)})`)
  // two shells (the pill + a 1.2x copy): the band sits outside the OUTER one (the farthest hit)
  const two = new Float32Array(pill.pos.length * 2); two.set(pill.pos); for (let i = 0; i < pill.pos.length; i++) two[pill.pos.length + i] = pill.pos[i] * 1.2
  const idx2 = new Uint32Array(pill.index.length * 2); idx2.set(pill.index); for (let i = 0; i < pill.index.length; i++) idx2[pill.index.length + i] = pill.index[i] + pill.count
  const r2 = radialHit(two, idx2, 0.3, 0)
  ok(r2 !== null && Math.abs(r2 - 0.6) < 0.003, `radial hit: the farthest surface (got ${r2})`)
  const plain = conformBand('belt', pill.pos, pill.index)
  let d = 0; for (let i = 0; i < plain.length; i++) d = Math.max(d, Math.abs(plain[i] - b.pos[i]))
  ok(d < 0.003, `conform: on the plain pill it is the base band (max diff ${d.toFixed(4)})`)
}

// ── ★ THE LOCK RULE: a dab on the active piece never moves another piece (bit-identical) ──
{
  const pieces = Object.fromEntries(SCULPT_PIECES.map(pc => [pc, new Float32Array(buildPiece(pc).pos)])) as Record<SculptPiece, Float32Array>
  const before = Object.fromEntries(SCULPT_PIECES.map(pc => [pc, new Float32Array(pieces[pc])])) as Record<SculptPiece, Float32Array>
  const scarf = buildPiece('scarf'), i0 = 5 * BAND_CROSS
  const p: V3 = [scarf.pos[i0 * 3], scarf.pos[i0 * 3 + 1], scarf.pos[i0 * 3 + 2]], n: V3 = [Math.sin(0), 0, Math.cos(0)]
  // a big brush that also reaches the torso's surface: only the scarf may move
  const moved = dabActive(pieces, 'scarf', pos => applyDab(pos, scarf, { kind: 'pull', p, n, r: 0.4, s: 1, mirror: true }))
  ok(moved > 0, `lock: the active scarf moved (${moved} vertices)`)
  ok(pieces.torso.every((v, i) => Object.is(v, before.torso[i])), 'lock: brushing the scarf leaves every torso vertex bit-identical')
  ok(pieces.belt.every((v, i) => Object.is(v, before.belt[i])), 'lock: brushing the scarf leaves every belt vertex bit-identical')
  ok(pieces.scarf.some((v, i) => v !== before.scarf[i]), 'lock: the scarf itself changed')
  const t2 = dabActive(pieces, 'belt', pos => applyDab(pos, buildPiece('belt'), { kind: 'push', p: [0, -0.26, 0.55], n: [0, 0, 1], r: 0.3, s: 1, mirror: false }))
  ok(t2 > 0 && pieces.torso.every((v, i) => Object.is(v, before.torso[i])), 'lock: brushing the belt leaves the torso bit-identical')
  ok(dabActive({}, 'torso', () => 99) === 0, 'lock: a missing active piece moves nothing')
}

// ── per-piece saves: keys, bases, counts, check keys ──
{
  ok(isPiece('scarf') && isPiece('belt') && isPiece(`${CHECK_PREFIX}torso`) && !isPiece('arm') && !isPiece(`${CHECK_PREFIX}arm`), 'keys: the three pieces + their check keys only')
  ok(pieceOf(`${CHECK_PREFIX}belt`) === 'belt' && pieceOf('torso') === 'torso', 'keys: a check key maps onto its piece')
  const N = countOf('scarf')
  ok(cleanOffsets([[N - 1, 0.1, 0, 0], [N, 0.1, 0, 0]], N).length === 1, 'save: a band offset past its vertex count is dropped')
  const f = parseSculpts({
    torso: { base: PILL_ID, offsets: [[0, 0.1, 0, 0]] },
    scarf: { base: baseIdOf('scarf'), offsets: [[3, 0, 0.01, 0]] },
    belt: { base: PILL_ID, offsets: [[3, 0, 0.01, 0]] },   // the wrong base: dropped
    [`${CHECK_PREFIX}scarf`]: { base: baseIdOf('scarf'), offsets: [[4, 0, 0.02, 0]] },
  })
  ok(!!f.torso && !!f.scarf && !f.belt && !!f[`${CHECK_PREFIX}scarf`], `parse: each piece on its own base (${Object.keys(f).join(',')})`)
  ok(parseSculpts({ belt: { base: baseIdOf('belt'), offsets: [[N, 0.1, 0, 0], [2, 0.1, 0, 0]] } }).belt!.offsets.length === 1, 'parse: a band offset past the band\'s vertex count is dropped')
  const b = buildBand('belt'), s = new Float32Array(b.pos); s[7] += 0.02
  const off = offsetsOf(s, b.pos), back = applyOffsets(b.pos, off)
  ok(off.length === 1 && Math.abs(back[7] - s[7]) < 6e-5, 'save: a band round-trips as offsets')
}

// ── the fit onto the keeper: height 0..1, widest |x| = TORSO_R ──
{
  const wide = new Float32Array(pill.pos); for (let i = 0; i < wide.length; i += 3) wide[i] *= 1.5
  const fw = applyFit(wide, fitOf(wide, TORSO_R)); let ww = 0; for (let i = 0; i < fw.length; i += 3) ww = Math.max(ww, Math.abs(fw[i]))
  ok(Math.abs(ww - TORSO_R) < 1e-5, `fit: a wider sculpt still fits TORSO_R (${ww.toFixed(5)})`)
  const f = fitOf(pill.pos, TORSO_R), fp = applyFit(pill.pos, f)
  let y0 = Infinity, y1 = -Infinity, w = 0
  for (let i = 0; i < fp.length; i += 3) { y0 = Math.min(y0, fp[i + 1]); y1 = Math.max(y1, fp[i + 1]); w = Math.max(w, Math.abs(fp[i])) }
  ok(Math.abs(y0) < 1e-5 && Math.abs(y1 - 1) < 1e-5, `fit: height 0..1 (${y0.toFixed(5)}..${y1.toFixed(5)})`)
  ok(Math.abs(w - TORSO_R) < 1e-5, `fit: widest |x| = TORSO_R (${w.toFixed(5)})`)
}
// wearFrom: nothing saved = nothing worn; Alex's real file = a torso (+ only the pieces he saved), fitted
{
  ok(wearFrom({}) === null && wearFrom({ scarf: { base: baseIdOf('scarf'), offsets: [[1, 0, 0.01, 0]] } }) === null, 'wear: no torso saved = the shape\'s own torso')
  ok(wearFrom({ [`${CHECK_PREFIX}torso`]: { base: PILL_ID, offsets: [[1, 0, 0.01, 0]] } }) === null, 'wear: a check key is never worn')
  const file = JSON.parse(readFileSync(join(__dirname, 'sculpts.json'), 'utf-8'))
  const w = wearFrom(file)
  if (parseSculpts(file).torso) {
    ok(!!w && w.torso.attributes.position.count === pill.count, `wear: his saved torso is worn (${w?.torso.attributes.position.count} vertices)`)
    w!.torso.computeBoundingBox()
    const bb = w!.torso.boundingBox!
    ok(Math.abs(bb.min.y) < 1e-4 && Math.abs(bb.max.y - 1) < 1e-4, `wear: his torso fitted to the unit height (${bb.min.y.toFixed(4)}..${bb.max.y.toFixed(4)})`)
    ok(!!w!.scarf === !!parseSculpts(file).scarf && !!w!.belt === !!parseSculpts(file).belt, 'wear: a scarf / belt only when saved')
  }
}

// the keeper wears it: the torso + saved bands go in the body; without it the figure is the shape's own
{
  const tPos = applyOffsets(pill.pos, [[100, 0, 0, 0.05]]), sc = buildPiece('scarf')
  const w = wearFrom({ torso: { base: PILL_ID, offsets: [[100, 0, 0, 0.05]] }, scarf: { base: baseIdOf('scarf'), offsets: [[0, 0, 0.01, 0]] } })!
  ok(!!w && !!w.scarf && !w.belt && tPos.length === pill.pos.length && sc.count > 0, 'wear: torso + the saved scarf, no belt')
  const k = buildKeeper(DEFAULT_LOOK, undefined, { sculpt: w })
  const plain = buildKeeper(DEFAULT_LOOK)
  // M302 added baked + tris to the probe: compare the s2 fields
  ok(((u: { torso: number; scarf: number; belt: number; shoes: number }) => JSON.stringify({ torso: u.torso, scarf: u.scarf, belt: u.belt, shoes: u.shoes }))(k.group.userData.sculpt) === JSON.stringify({ torso: pill.count, scarf: sc.count, belt: 0, shoes: 0 }), `keeper: wears the sculpt (${JSON.stringify(k.group.userData.sculpt)})`)
  ok(plain.group.userData.sculpt === undefined, 'keeper: without it, the shape\'s own torso')
  let found = 0; k.group.traverse(o => { if ((o as { geometry?: { name?: string } }).geometry?.name === 'sculpt-torso') found++ })
  ok(found === 2, `keeper: the sculpted torso + its ink hull in the body (${found})`)
  ok(k.height === plain.height && k.headY === plain.headY, 'keeper: head, limbs, height unchanged by the dev skin')
  const m = mergeKeeper(k)
  ok(m.group.userData.sculpt?.torso === pill.count, 'keeper: the merged figure still says what it wears')
}

console.log(`sculpt-pieces: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
