// BETA M301 s4: scarf / belt / shoes start as BIG BLOBS placed by a TRANSFORM (move / size / turn); the carve lives in the piece's
// LOCAL space; old-base saves are kept under a renamed key (never dropped); "Hug torso"; the keeper wears the transformed piece.
// Run: npx tsx src/app/shimmer/open/shared/sculpt-blob.test.ts
import * as THREE from 'three'
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  BLOBS, CHECK_PREFIX, DEFAULT_XF, PILL_ID, SHOE_ID, applyFit, applyOffsets, applyXf, baseIdOf, blobCount, boundsOf, buildPiece, buildPill,
  cleanXf, countOf, fitOf, legacyBandId, offsetsOf, parseSculpts, pillRadiusAt, sameXf, splitSculpts, torsoRadiusGrid, unapplyXfAt,
  xfMatrix, xfRotation, type Xform,
} from './sculpt'
import { HUG_GAP, applyDab, type V3 } from './sculpt-brush'
import { wearFrom } from './sculpt-wear'
import { TORSO_R } from './keeper-bodies'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const maxDiff = (a: ArrayLike<number>, b: ArrayLike<number>) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m }

// ── the blobs: fixed topology, closed + outward, exact X mirror, horizontal, BIGGER than the piece they become ──
for (const pc of ['scarf', 'belt', 'shoes'] as const) {
  const b = buildPiece(pc), N = blobCount(pc), spec = BLOBS[pc]
  ok(b.count === N && countOf(pc) === N && N === (spec.rows - 1) * spec.segs + 2, `${pc}: ${N} vertices`)
  ok(buildPiece(pc).pos.every((v, i) => v === b.pos[i]), `${pc}: the same vertices every build`)
  ok(baseIdOf(pc).startsWith(`blob-${spec.axis}-`), `${pc}: blob base id ${baseIdOf(pc)}`)
  let vol = 0
  const P = b.pos
  for (let t = 0; t < b.index.length; t += 3) {
    const [a, c, d] = [b.index[t] * 3, b.index[t + 1] * 3, b.index[t + 2] * 3]
    vol += (P[a] * (P[c + 1] * P[d + 2] - P[c + 2] * P[d + 1]) - P[a + 1] * (P[c] * P[d + 2] - P[c + 2] * P[d]) + P[a + 2] * (P[c] * P[d + 1] - P[c + 1] * P[d])) / 6
  }
  const want = Math.PI * spec.radius ** 2 * (2 * spec.half + (4 / 3) * spec.radius)
  ok(vol > 0.97 * want && vol < 1.001 * want, `${pc}: wound outward, the capsule's volume (${vol.toFixed(4)} / ${want.toFixed(4)})`)
  let mir = true, self = 0
  for (let i = 0; i < N; i++) { const m = b.mirror[i]; if (m === i && Math.abs(P[i * 3]) > 1e-6) self++; if (Math.abs(P[m * 3] + P[i * 3]) > 1e-5 || Math.abs(P[m * 3 + 1] - P[i * 3 + 1]) > 1e-5 || Math.abs(P[m * 3 + 2] - P[i * 3 + 2]) > 1e-5) mir = false }
  ok(mir && self === 0, `${pc}: mirror[i] sits at (-x, y, z) for every vertex`)
  const bb = boundsOf(P), long = spec.axis === 'x' ? bb[3] - bb[0] : bb[5] - bb[2]
  ok(long > bb[4] - bb[1] + 0.3, `${pc}: lies on its side (long axis ${spec.axis} ${long.toFixed(2)} > height ${(bb[4] - bb[1]).toFixed(2)})`)
}
{
  // the scarf + belt blobs at their default transform enclose the plain torso at their height: bigger than the piece, carve down
  const pill = buildPill()
  for (const pc of ['scarf', 'belt'] as const) {
    const F = applyXf(buildPiece(pc).pos, DEFAULT_XF[pc]), y = DEFAULT_XF[pc].p[1]
    let minR = Infinity
    for (let i = 0; i < F.length; i += 3) if (Math.abs(F[i + 1] - y) < 0.01) minR = Math.min(minR, Math.hypot(F[i], F[i + 2]))
    ok(minR > pillRadiusAt(y) + 0.01, `${pc}: the default blob rings the torso at y ${y} (inner ${minR.toFixed(3)} > torso ${pillRadiusAt(y).toFixed(3)})`)
    void pill
  }
  const sh = boundsOf(applyXf(buildPiece('shoes').pos, DEFAULT_XF.shoes))
  ok(sh[0] < -0.22 && sh[3] > 0.22 && sh[2] < -0.3 && sh[5] > 0.3 && Math.abs(sh[1] + 0.105) < 1e-3, `shoes: the default blob covers the old shoe box, sole on the sole (${sh.map(v => v.toFixed(3)).join(',')})`)
}

// ── the transform: applyXf == the matrix the bench draws == three's Euler 'YXZ' ──
const XF: Xform = { p: [0.1, -0.2, 0.05], s: [1.4, 0.6, 0.9], r: [30, -15, 50] }
{
  const v = [0.3, -0.1, 0.25], a = applyXf(v, XF)
  const m = new THREE.Matrix4().fromArray(xfMatrix(XF)), b = new THREE.Vector3(...v).applyMatrix4(m)
  ok(maxDiff(a, [b.x, b.y, b.z]) < 1e-6, 'xf: applyXf = xfMatrix (what the bench draws)')
  const o = new THREE.Object3D(); o.position.set(...XF.p); o.scale.set(...XF.s)
  o.rotation.set((XF.r[1] * Math.PI) / 180, (XF.r[0] * Math.PI) / 180, (XF.r[2] * Math.PI) / 180, 'YXZ'); o.updateMatrix()
  const c = new THREE.Vector3(...v).applyMatrix4(o.matrix)
  ok(maxDiff(a, [c.x, c.y, c.z]) < 1e-6, 'xf: yaw / pitch / roll = three Euler YXZ')
  const back = unapplyXfAt(xfRotation(XF), XF, a[0], a[1], a[2])
  ok(maxDiff(back, v) < 1e-6, 'xf: unapply is the exact inverse')
  ok(maxDiff(applyXf(v, DEFAULT_XF.torso), new Float32Array(v)) === 0, 'xf: the identity leaves a (float32) vertex bit-identical')
}

// ── LOCAL-SPACE OFFSETS: carve, then move / size / turn: the offsets are unchanged, the carve rides the transform ──
{
  const pc = 'scarf', b = buildPiece(pc), L = new Float32Array(b.pos), xf0 = DEFAULT_XF[pc]
  // a dab in the PLACED space, written back to local (exactly what the bench does), only moved vertices
  const F = applyXf(L, xf0), before = new Float32Array(F)
  const p: V3 = [0, xf0.p[1], 0.6]   // the blob's front at its default placement
  const moved = applyDab(F, b, { kind: 'push', p, n: [0, 0, 1], r: 0.2, s: 1, mirror: true })
  const R = xfRotation(xf0)
  let untouchedSame = true, wrote = 0
  for (let i = 0; i < F.length; i += 3) {
    if (F[i] === before[i] && F[i + 1] === before[i + 1] && F[i + 2] === before[i + 2]) { if (L[i] !== b.pos[i] || L[i + 1] !== b.pos[i + 1] || L[i + 2] !== b.pos[i + 2]) untouchedSame = false; continue }
    const v = unapplyXfAt(R, xf0, F[i], F[i + 1], F[i + 2]); L[i] = v[0]; L[i + 1] = v[1]; L[i + 2] = v[2]; wrote++
  }
  ok(moved > 20 && wrote > 20 && untouchedSame, `carve: a placed-space push writes back ${wrote} local vertices, the rest bit-identical`)
  ok(maxDiff(applyXf(L, xf0), F) < 1e-5, 'carve: local back through the transform = the carved placed shape')
  const off = offsetsOf(L, b.pos)
  const xf1: Xform = { p: [0.05, 0.6, -0.1], s: [0.7, 0.3, 0.8], r: [20, 10, -5] }
  // moving the piece touches only its transform: the local positions (so the saved offsets) are the same numbers
  const L1 = applyOffsets(b.pos, off)
  ok(JSON.stringify(offsetsOf(L1, b.pos)) === JSON.stringify(off), `transform: the ${off.length} carved offsets are unchanged after a move / size / turn`)
  const P1 = applyXf(L1, xf1), P0 = applyXf(applyOffsets(b.pos, []), xf1)
  let dent = 0; for (let i = 0; i < P1.length; i++) dent = Math.max(dent, Math.abs(P1[i] - P0[i]))
  ok(dent > 0.005, `transform: the carve shows at the new place / size (max ${dent.toFixed(4)} off the plain blob there)`)
  // mirror: the X-mirrored carve stays symmetric in local space
  let sym = 0; for (let i = 0; i < b.count; i++) { const m = b.mirror[i]; sym = Math.max(sym, Math.abs(L[i * 3] + L[m * 3]), Math.abs(L[i * 3 + 1] - L[m * 3 + 1]), Math.abs(L[i * 3 + 2] - L[m * 3 + 2])) }
  ok(sym < 1e-5, `carve: X mirror keeps the blob symmetric (${sym.toExponential(1)})`)
}

// ── clean + parse: a transform saves with the piece; junk is clamped; the torso never carries one ──
{
  const c = cleanXf({ p: [9, 'a', -0.25], s: [0, 10, 1.5], r: [400, -30, null] }, 'belt')
  ok(c.p[0] === 2 && c.p[1] === DEFAULT_XF.belt.p[1] && c.p[2] === -0.25 && c.s[0] === 0.05 && c.s[1] === 4 && c.s[2] === 1.5 && c.r[0] === 180 && c.r[1] === -30 && c.r[2] === 0, `clean: clamped + defaults (${JSON.stringify(c)})`)
  ok(sameXf(cleanXf(undefined, 'scarf'), DEFAULT_XF.scarf), 'clean: no transform = the default')
  const f = parseSculpts({ scarf: { base: baseIdOf('scarf'), offsets: [[3, 0, 0.01, 0]], xf: XF }, torso: { base: PILL_ID, offsets: [[1, 0, 0.01, 0]], xf: XF } })
  ok(!!f.scarf?.xf && sameXf(f.scarf.xf, cleanXf(XF, 'scarf')) && !f.torso?.xf, 'parse: the scarf keeps its transform, the torso has none')
}

// ── MIGRATION: an old-base save is never dropped: kept under <key>.old-<base>; unknown keys kept; today's read ──
{
  const band = { base: legacyBandId('scarf'), offsets: [[1, 0, 0.01, 0]] }, shoe = { base: SHOE_ID, offsets: [[2, 0.01, 0, 0]] }
  const raw = { torso: { base: PILL_ID, offsets: [[1, 0, 0.01, 0]] }, scarf: band, shoes: shoe, belt: { base: baseIdOf('belt'), offsets: [[4, 0, 0, 0.01]] }, 'zz-check-scarf': band, mystery: { a: 1 } }
  const { known, keep } = splitSculpts(raw)
  ok(!!known.torso && !!known.belt && !known.scarf && !known.shoes, `split: today's bases read (${Object.keys(known).join(',')})`)
  ok(JSON.stringify(keep[`scarf.old-${band.base}`]) === JSON.stringify(band) && JSON.stringify(keep[`shoes.old-${SHOE_ID}`]) === JSON.stringify(shoe), 'split: his old band scarf + old shoes kept verbatim under renamed keys')
  ok(!!keep[`${CHECK_PREFIX}scarf.old-${band.base}`] && JSON.stringify(keep.mystery) === '{"a":1}', 'split: check keys + unknown entries kept too')
  // a renamed entry read again stays put (not renamed twice)
  const again = splitSculpts({ ...keep })
  ok(Object.keys(again.keep).sort().join() === Object.keys(keep).sort().join(), 'split: idempotent on its own output')
  const real = JSON.parse(readFileSync(join(__dirname, 'sculpts.json'), 'utf-8'))
  const rs = splitSculpts(real), kept = Object.keys(rs.known).length + Object.keys(rs.keep).length
  ok(kept === Object.keys(real).length && (!real.torso || JSON.stringify(rs.known.torso?.offsets) === JSON.stringify(real.torso.offsets)), `split: Alex's real file loses nothing (${Object.keys(real).join(',')})`)
}

// ── Hug torso: a blob vertex slides onto the torso surface + the gap ──
{
  const pill = buildPill(), grid = torsoRadiusGrid(pill.pos, pill.index)
  const r0 = grid.at(0.3, 0)
  ok(r0 !== null && Math.abs(r0 - 0.5) < 0.002 && grid.at(0, 2) === null, `hug grid: the plain pill's radius 0.5 (${r0?.toFixed(4)}), null above it`)
  const b = buildPiece('belt'), F = applyXf(b.pos, DEFAULT_XF.belt), y = DEFAULT_XF.belt.p[1]
  for (let k = 0; k < 40; k++) applyDab(F, b, { kind: 'hug', p: [0, y, 0.6], n: [0, 0, 1], r: 0.25, s: 1, mirror: true, surface: grid.at })
  let best = Infinity
  for (let i = 0; i < F.length; i += 3) if (Math.abs(F[i]) < 0.02 && F[i + 2] > 0 && Math.abs(F[i + 1] - y) < 0.03) best = Math.min(best, Math.abs(Math.hypot(F[i], F[i + 2]) - (0.5 + HUG_GAP)))
  ok(best < 0.002, `hug: the belt's front hugs the torso + ${HUG_GAP} m (off by ${best.toFixed(4)})`)
  const G = applyXf(b.pos, DEFAULT_XF.belt)
  ok(applyDab(G, b, { kind: 'hug', p: [0, y, 0.6], n: [0, 0, 1], r: 0.25, s: 1, mirror: true }) === 0, 'hug: no torso surface = nothing moves')
}

// ── the keeper wears the TRANSFORMED piece ──
{
  const torso = { base: PILL_ID, offsets: [[100, 0, 0, 0.05]] as [number, number, number, number][] }
  const sc = { base: baseIdOf('scarf'), offsets: [[7, 0, 0.02, 0]] as [number, number, number, number][], xf: XF }
  const w = wearFrom({ torso, scarf: sc })!
  const fit = fitOf(applyOffsets(buildPiece('torso').pos, torso.offsets), TORSO_R)
  const want = applyFit(applyXf(applyOffsets(buildPiece('scarf').pos, sc.offsets), cleanXf(XF, 'scarf')), fit)
  ok(!!w.scarf && maxDiff(w.scarf.attributes.position.array as Float32Array, want) < 1e-6, 'wear: the scarf = its carve, through its transform, through the torso fit')
  const wx = wearFrom({ torso, scarf: { base: baseIdOf('scarf'), offsets: [], xf: XF } })
  ok(!!wx?.scarf, 'wear: a transform-only save (no carve yet) is worn')
  const sh = wearFrom({ torso, shoes: { base: baseIdOf('shoes'), offsets: [], xf: { p: [0, 0.2, 0], s: [1, 1, 1], r: [0, 0, 0] } } })!
  const sd = wearFrom({ torso, shoes: { base: baseIdOf('shoes'), offsets: [], xf: DEFAULT_XF.shoes } })!
  const by = new THREE.Box3().setFromBufferAttribute(sh.shoes!.attributes.position as THREE.BufferAttribute), bd = new THREE.Box3().setFromBufferAttribute(sd.shoes!.attributes.position as THREE.BufferAttribute)
  ok(by.min.y > bd.min.y + 0.1, `wear: moving the shoe up moves it up on the foot (${bd.min.y.toFixed(3)} -> ${by.min.y.toFixed(3)})`)
}

console.log(`sculpt-blob: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
