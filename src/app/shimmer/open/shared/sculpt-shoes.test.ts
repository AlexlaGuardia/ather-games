// BETA M301 s3: the sculpt bench's SHOES (a mirrored pair of one shape), the lock rule with four pieces, Fit to feet, and the
// keeper wearing them on both feet in place of its own. Run: npx tsx src/app/shimmer/open/shared/sculpt-shoes.test.ts
import * as THREE from 'three'
import {
  CHECK_PREFIX, PILL_ID, SCULPT_PIECES, SHOE, SHOE_FOOT, SHOE_ID, applyOffsets, baseIdOf, boundsOf, buildPiece, buildShoe, cleanOffsets,
  countOf, dabActive, fitShoeToFeet, isPiece, offsetsOf, parseSculpts, rightShoe, shoeCount, shoeToFoot, type SculptPiece,
} from './sculpt'
import { applyDab, type V3 } from './sculpt-brush'
import { wearFrom } from './sculpt-wear'
import { buildKeeper } from './keeper-figure'
import { mergeKeeper } from './keeper-merge'
import { DEFAULT_LOOK } from './keeper-look'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.from(a).every((v, i) => Object.is(v, b[i]))

// ── the shoe: fixed topology, closed + outward, mirror-paired, its box exactly the base box ──
const shoe = buildShoe(), N = shoeCount()
ok(SCULPT_PIECES.includes('shoes') && isPiece('shoes') && isPiece(`${CHECK_PREFIX}shoes`), 'shoes is a piece (+ its check key)')
ok(shoe.count === N && N === 31 * 48 + 2, `shoe (legacy s3 base): ${N} vertices`)
ok(same(buildShoe().pos, shoe.pos) && same(buildShoe().index, shoe.index), 'shoe: the same vertices + triangles every build')
ok(baseIdOf('shoes') !== SHOE_ID && SHOE_ID !== PILL_ID && SHOE_ID.startsWith('shoe-'), 'shoe: the legacy s3 id is no longer the shoes base (s4 = a blob)')
ok(shoe.index.length === 2 * 48 * 31 * 3, 'shoe: closed (2 triangles per quad, a fan at each pole)')
{
  let vol = 0
  const P = shoe.pos
  for (let t = 0; t < shoe.index.length; t += 3) {
    const [a, c, d] = [shoe.index[t] * 3, shoe.index[t + 1] * 3, shoe.index[t + 2] * 3]
    vol += (P[a] * (P[c + 1] * P[d + 2] - P[c + 2] * P[d + 1]) - P[a + 1] * (P[c] * P[d + 2] - P[c + 2] * P[d]) + P[a + 2] * (P[c] * P[d + 1] - P[c + 1] * P[d])) / 6
  }
  ok(vol > 0.6 * 8 * SHOE.hx * SHOE.hy * SHOE.hz * 0.5, `shoe: wound outward, a solid block (signed volume ${vol.toFixed(5)})`)
  const b = boundsOf(shoe.pos)
  const want = [-SHOE.hx, -SHOE.hy, -SHOE.hz, SHOE.hx, SHOE.hy, SHOE.hz]
  ok(b.every((v, i) => Math.abs(v - want[i]) < 1e-6), `shoe: its box is exactly the base box (${b.map(v => v.toFixed(3)).join(',')})`)
  let mirOk = true
  for (let i = 0; i < N; i++) { const m = shoe.mirror[i]; if (Math.abs(P[m * 3] + P[i * 3]) > 1e-6 || Math.abs(P[m * 3 + 1] - P[i * 3 + 1]) > 1e-6 || Math.abs(P[m * 3 + 2] - P[i * 3 + 2]) > 1e-6) mirOk = false }
  ok(mirOk, 'shoe: mirror[i] sits at (-x, y, z)')
  // a shoe, not a ball: the toe end is lower than the heel end on top, the sole is flat
  let toeTop = -Infinity, heelTop = -Infinity, flatSole = 0
  for (let i = 0; i < N; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]
    if (Math.abs(x) < 0.05 && z > SHOE.hz * 0.6) toeTop = Math.max(toeTop, y)
    if (Math.abs(x) < 0.05 && z < -SHOE.hz * 0.6) heelTop = Math.max(heelTop, y)
    if (y < -SHOE.hy * 0.9) flatSole++
  }
  ok(toeTop < heelTop - 0.01, `shoe: the toe sits lower than the heel (${toeTop.toFixed(3)} < ${heelTop.toFixed(3)})`)
  ok(flatSole > N * 0.15, `shoe: a flat sole (${flatSole} vertices within 10% of the bottom)`)
}

// ── the pair rule: the right shoe is the left one's X mirror, vertex for vertex, whatever was sculpted ──
{
  const pos = new Float32Array(shoe.pos)
  applyDab(pos, shoe, { kind: 'pull', p: [0.1, 0.05, 0.2], n: [0.3, 0.6, 0.7], r: 0.12, s: 1, mirror: false })
  const R = rightShoe(pos)
  let mir = true
  for (let i = 0; i < N; i++) if (!Object.is(R[i * 3], -pos[i * 3]) || !Object.is(R[i * 3 + 1], pos[i * 3 + 1]) || !Object.is(R[i * 3 + 2], pos[i * 3 + 2])) mir = false
  ok(mir, 'pair: the right shoe = (-x, y, z) of the sculpted left, every vertex')
  ok(!same(pos, shoe.pos), 'pair: the stroke moved the shoe')
  // no in-shoe mirror: a stroke on the shoe's +x side leaves the -x side alone (the pair is the mirror, not the shoe itself)
  const i = 1 + 15 * 48 + 12   // ring 16 (the widest), segment 12 = +x side
  const p0: V3 = [shoe.pos[i * 3], shoe.pos[i * 3 + 1], shoe.pos[i * 3 + 2]], m = shoe.mirror[i]
  const q = new Float32Array(shoe.pos)
  applyDab(q, shoe, { kind: 'pull', p: p0, n: [1, 0, 0], r: 0.06, s: 1, mirror: false })
  ok(q[i * 3] > shoe.pos[i * 3] + 0.002 && Object.is(q[m * 3], shoe.pos[m * 3]), `pair: the shoe's own -x side is untouched by a +x stroke (${(q[i * 3] - shoe.pos[i * 3]).toFixed(4)})`)
}

// ── the lock rule with four pieces: brushing the shoes leaves torso / scarf / belt bit-identical, and the other way ──
{
  const pieces = Object.fromEntries(SCULPT_PIECES.map(pc => [pc, new Float32Array(buildPiece(pc).pos)])) as Record<SculptPiece, Float32Array>
  const before = Object.fromEntries(SCULPT_PIECES.map(pc => [pc, new Float32Array(pieces[pc])])) as Record<SculptPiece, Float32Array>
  // a huge brush at the origin of every piece's space: it would reach every piece if handed them
  const brush = (pc: SculptPiece) => (pos: Float32Array) => applyDab(pos, buildPiece(pc), { kind: 'pull', p: [0, 0, 0.25], n: [0, 0, 1], r: 0.6, s: 1, mirror: false })
  const moved = dabActive(pieces, 'shoes', brush('shoes'))
  ok(moved > 0 && !same(pieces.shoes, before.shoes), `lock: the active shoes moved (${moved})`)
  ok((['torso', 'scarf', 'belt'] as const).every(pc => same(pieces[pc], before[pc])), 'lock: brushing the shoes leaves torso + scarf + belt bit-identical')
  const sh = new Float32Array(pieces.shoes)
  dabActive(pieces, 'torso', brush('torso'))
  ok(same(pieces.shoes, sh) && !same(pieces.torso, before.torso), 'lock: brushing the torso leaves the shoes bit-identical')
}

// ── Fit to feet: the sculpted box back onto the base box, the detail kept ──
{
  const big = new Float32Array(shoe.pos)
  for (let i = 0; i < big.length; i += 3) { big[i] = big[i] * 1.4 + 0.05; big[i + 1] = big[i + 1] * 0.7 - 0.1; big[i + 2] *= 1.25 }
  big[5 * 3 + 1] += 0.03   // a bump
  const f = fitShoeToFeet(big), b = boundsOf(f)
  const want = [-SHOE.hx, -SHOE.hy, -SHOE.hz, SHOE.hx, SHOE.hy, SHOE.hz]
  ok(b.every((v, i) => Math.abs(v - want[i]) < 1e-5), `fit: a stretched, shifted shoe fits back to the base box (${b.map(v => v.toFixed(3)).join(',')})`)
  const fb = fitShoeToFeet(shoe.pos)
  ok(Array.from(fb).every((v, i) => Math.abs(v - shoe.pos[i]) < 1e-6), 'fit: the base shoe is already fitted (a no-op)')
  // the bump survives (relative to its neighbour), so the fit keeps his detail
  const nb = 6
  ok((f[5 * 3 + 1] - f[nb * 3 + 1]) > (fb[5 * 3 + 1] - fb[nb * 3 + 1]) + 0.01, 'fit: his sculpted detail is kept')
}

// ── on the foot: the fixed map (sole on the foot's sole, covering it), one bench unit = the same size on every axis ──
{
  const u = shoeToFoot(shoe.pos), b = boundsOf(u)
  ok(Math.abs(b[1] + 1) < 1e-6 && Math.abs(b[4] - SHOE_FOOT.top) < 1e-6, `foot: sole on the foot's sole (-1), top ${SHOE_FOOT.top} (${b[1].toFixed(3)}..${b[4].toFixed(3)})`)
  ok(b[0] < -1 && b[3] > 1 && b[2] < -1 && b[5] > 1, 'foot: wider + longer than the foot (it covers it)')
  const FOOT = [0.11, 0.045, 0.15]   // keeper-figure.ts foot dials at foot = 1
  const k = [(SHOE_FOOT.x / SHOE.hx) * FOOT[0], ((SHOE_FOOT.top + 1) / (2 * SHOE.hy)) * FOOT[1], (SHOE_FOOT.z / SHOE.hz) * FOOT[2]]
  ok(Math.max(...k) - Math.min(...k) < 1e-6, `foot: what he sculpts is the shape he wears (one bench unit = ${k[0].toFixed(3)} m on x, y, z)`)
  const sculpted = new Float32Array(shoe.pos); for (let i = 0; i < sculpted.length; i++) sculpted[i] *= 1.2
  ok(boundsOf(shoeToFoot(sculpted))[3] > b[3] + 0.1, 'foot: a bigger sculpt is a bigger shoe (the map is fixed, not refitted)')
}

// ── save / parse: the pair saves ONCE, on its own base ──
{
  const pos = new Float32Array(shoe.pos); pos[100 * 3 + 2] += 0.02
  const off = offsetsOf(pos, shoe.pos)
  ok(off.length === 1 && Math.abs(applyOffsets(shoe.pos, off)[302] - pos[302]) < 6e-5, 'save: the shoe round-trips as offsets')
  const f = parseSculpts({ shoes: { base: baseIdOf('shoes'), offsets: off }, [`${CHECK_PREFIX}shoes`]: { base: SHOE_ID, offsets: off } })
  ok(!!f.shoes && !f[`${CHECK_PREFIX}shoes`], 'parse: shoes on the blob base only (the old shoe base not read as today\'s)')
  const NB = countOf('shoes')
  ok(cleanOffsets([[NB, 0.1, 0, 0], [NB - 1, 0.1, 0, 0]], NB).length === 1, 'save: an offset past the shoe count is dropped')
}

// ── the keeper wears them: both feet, in place of its own, riding each foot group; the right foot = the mirror ──
{
  const blob = buildPiece('shoes'), NB = blob.count
  const torso = { base: PILL_ID, offsets: [[100, 0, 0, 0.05]] }, shoes = { base: baseIdOf('shoes'), offsets: [[1 + 15 * 64 + 12, 0.04, 0, 0]] }
  const w = wearFrom({ torso, shoes })!
  ok(!!w?.shoes && w.shoes.attributes.position.count === NB, `wear: saved shoes worn (${w?.shoes?.attributes.position.count})`)
  ok(!wearFrom({ torso })?.shoes, 'wear: no shoes saved = the keeper\'s own feet')
  ok(!wearFrom({ torso, [`${CHECK_PREFIX}shoes`]: shoes })?.shoes, 'wear: a check key is never worn on the plain path')
  const wc = wearFrom({ [`${CHECK_PREFIX}torso`]: torso, [`${CHECK_PREFIX}shoes`]: shoes, torso: { base: PILL_ID, offsets: [[5, 0, 0.1, 0]] } }, CHECK_PREFIX)
  ok(!!wc?.shoes && !!wc.torso && wc.torso.attributes.position.array[5 * 3 + 1] !== wearFrom({ torso: { base: PILL_ID, offsets: [[5, 0, 0.1, 0]] } })!.torso.attributes.position.array[5 * 3 + 1],
    'wear: the check path (?sculptcheck=1) wears the zz-check saves, not his')
  const k = buildKeeper(DEFAULT_LOOK, undefined, { sculpt: w }), plain = buildKeeper(DEFAULT_LOOK)
  ok(k.group.userData.sculpt?.shoes === NB, `keeper: says it wears the shoes (${JSON.stringify(k.group.userData.sculpt)})`)
  const L = k.group.getObjectByName('foot-l')!, R = k.group.getObjectByName('foot-r')!
  ok(L.userData.shoe === true && R.userData.shoe === true, 'keeper: both feet wear a shoe')
  const geosIn = (o: THREE.Object3D) => { const g: string[] = []; o.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh) g.push(m.geometry.name) }); return g }
  ok(geosIn(L).filter(n => n === 'sculpt-shoes').length === 2 && geosIn(R).filter(n => n === 'sculpt-shoes').length === 2, 'keeper: each foot = the shoe + its ink hull (the sphere foot replaced)')
  const pl = plain.group.getObjectByName('foot-l')!, pr = plain.group.getObjectByName('foot-r')!
  ok(L.position.equals(pl.position) && R.position.equals(pr.position), 'keeper: the shoes stand where the feet stood (same foot groups: the clips move them)')
  ok(k.height === plain.height, 'keeper: height unchanged')
  // after the merge, the right foot's shoe is the left one's X mirror (in their own foot spaces) and still faces out
  const m = mergeKeeper(k)
  const toonOf = (n: string) => { let g: THREE.BufferGeometry | null = null; m.group.getObjectByName(n)!.traverse(c => { const x = c as THREE.Mesh; if (x.isMesh && !(x.material as THREE.Material).side) g ??= x.geometry }); return g! as THREE.BufferGeometry }
  const gl = toonOf('foot-l'), gr = toonOf('foot-r')
  ok(gl.attributes.position.count === blob.index.length && gr.attributes.position.count === blob.index.length, `merge: each foot's merged shoe = the shoe's ${blob.index.length / 3} triangles (${gl.attributes.position.count / 3}, ${gr.attributes.position.count / 3})`)
  const bl = new THREE.Box3().setFromBufferAttribute(gl.attributes.position as THREE.BufferAttribute), brr = new THREE.Box3().setFromBufferAttribute(gr.attributes.position as THREE.BufferAttribute)
  ok(Math.abs(bl.min.x + brr.max.x) < 1e-5 && Math.abs(bl.max.x + brr.min.x) < 1e-5 && Math.abs(bl.max.z - brr.max.z) < 1e-5 && Math.abs(bl.min.y - brr.min.y) < 1e-6, 'merge: the right shoe is the left one mirrored')
  ok(Math.abs(bl.min.y + 0.045 * 1) < 0.02, `merge: the sole sits on the ground (${(bl.min.y + L.position.y).toFixed(4)} m)`)
  // outward after the mirror: the summed (cross . centroid-offset) of the right foot's merged triangles stays positive
  const outward = (g: THREE.BufferGeometry) => { const a = g.attributes.position.array as Float32Array; let v = 0; for (let t = 0; t < a.length; t += 9) v += (a[t] * (a[t + 4] * a[t + 8] - a[t + 5] * a[t + 7]) - a[t + 1] * (a[t + 3] * a[t + 8] - a[t + 5] * a[t + 6]) + a[t + 2] * (a[t + 3] * a[t + 7] - a[t + 4] * a[t + 6])) / 6; return v }
  ok(outward(gl) > 0 && outward(gr) > 0, `merge: both shoes face out (${outward(gl).toExponential(2)}, ${outward(gr).toExponential(2)})`)
}

console.log(`sculpt-shoes: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
