// BETA M301 s1: the sculpt bench's pill + brush math. Run: npx tsx src/app/shimmer/open/shared/sculpt.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import { PILL, PILL_ID, applyOffsets, buildPill, buildPillCount, cleanOffsets, offsetsOf, parseSculpts, profileAt } from './sculpt'
import { SculptHistory, applyDab, areaNormal, dabWeights, falloff, roughness, vertexNormals, type V3 } from './sculpt-brush'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-5) => Math.abs(a - b) <= e

const pill = buildPill()
const N = pill.count
ok(N === 6626 && N === buildPillCount(), `pill: 6626 vertices (got ${N})`)
ok(pill.index.length === 13248 * 3, `pill: 13248 triangles (got ${pill.index.length / 3})`)
ok(buildPill().pos.every((v, i) => v === pill.pos[i]), 'pill: the same vertices every build (fixed topology)')
// every triangle wound outward: its normal points away from the axis
const vn = vertexNormals(pill.pos, pill.index, N)
let outward = 0
for (let i = 0; i < N; i++) {
  const x = pill.pos[i * 3], y = pill.pos[i * 3 + 1], z = pill.pos[i * 3 + 2]
  const cy = Math.max(-PILL.half, Math.min(PILL.half, y))
  if (vn[i * 3] * x + vn[i * 3 + 1] * (y - cy) + vn[i * 3 + 2] * z > 0) outward++
}
ok(outward === N, `normals: all point outward (${outward}/${N})`)
// every vertex on the capsule surface
let onSurf = 0
for (let i = 0; i < N; i++) {
  const x = pill.pos[i * 3], y = pill.pos[i * 3 + 1], z = pill.pos[i * 3 + 2]
  const cy = Math.max(-PILL.half, Math.min(PILL.half, y))
  if (near(Math.hypot(x, y - cy, z), PILL.radius, 1e-5)) onSurf++
}
ok(onSurf === N, `pill: every vertex on the capsule (${onSurf}/${N})`)
ok(near(profileAt(0)[0], PILL.half + PILL.radius) && near(profileAt(1)[0], -PILL.half - PILL.radius) && near(profileAt(0.5)[0], 0), 'profile: pole, pole, equator')
// mirror: exact (-x, y, z) and an involution
let mOk = 0
for (let i = 0; i < N; i++) {
  const m = pill.mirror[i]
  if (pill.mirror[m] === i && near(pill.pos[m * 3], -pill.pos[i * 3]) && near(pill.pos[m * 3 + 1], pill.pos[i * 3 + 1]) && near(pill.pos[m * 3 + 2], pill.pos[i * 3 + 2])) mOk++
}
ok(mOk === N, `mirror: every vertex pairs with its (-x) twin (${mOk}/${N})`)
// neighbours: a ring vertex has 6 (grid), poles have 72
ok(pill.nbrStart[1] - pill.nbrStart[0] === PILL.segs, 'nbr: the pole touches every first-ring vertex')
ok(pill.nbrStart[N / 2 + 1] - pill.nbrStart[N / 2] === 6, 'nbr: a wall vertex has 6')

// falloff
ok(falloff(0) === 1 && falloff(1) === 0 && falloff(2) === 0 && near(falloff(0.5), 0.5), 'falloff: 1 centre, 0.5 half, 0 rim')
ok(falloff(0.2) > falloff(0.4) && falloff(0.4) > falloff(0.8), 'falloff: falls off')
ok(near(falloff(0.25), 0.84375) && falloff(0.05) > 0.99 && falloff(0.95) < 0.01, 'falloff: smooth (flat at the centre and the rim, not a cone)')

// a front point (on +Z, off-centre to +X so the mirror is elsewhere)
const idxNear = (p: V3) => { let b = 0, bd = Infinity; for (let i = 0; i < N; i++) { const d = (pill.pos[i * 3] - p[0]) ** 2 + (pill.pos[i * 3 + 1] - p[1]) ** 2 + (pill.pos[i * 3 + 2] - p[2]) ** 2; if (d < bd) { bd = d; b = i } } return b }
const a = Math.PI / 4
const P: V3 = [PILL.radius * Math.sin(a), 0.1, PILL.radius * Math.cos(a)]
const Nrm: V3 = [Math.sin(a), 0, Math.cos(a)]
const centre = idxNear(P)
const R = 0.15

// PULL: moves outward along THE NORMAL AT THE CLICK, not world-up
{
  const pos = new Float32Array(pill.pos)
  applyDab(pos, pill, { kind: 'pull', p: P, n: Nrm, r: R, s: 1, mirror: false })
  const d: V3 = [pos[centre * 3] - pill.pos[centre * 3], pos[centre * 3 + 1] - pill.pos[centre * 3 + 1], pos[centre * 3 + 2] - pill.pos[centre * 3 + 2]]
  const len = Math.hypot(...d)
  ok(len > 0.005, `pull: the centre moves (${len.toFixed(4)})`)
  ok((d[0] * Nrm[0] + d[1] * Nrm[1] + d[2] * Nrm[2]) / len > 0.999, 'pull: along +normal')
  ok(Math.abs(d[1]) < 1e-6, 'pull: not world-up')
  const far = idxNear([0, 0.1, -PILL.radius])
  ok(pos[far * 3 + 2] === pill.pos[far * 3 + 2], 'pull: the back is untouched')
  const mc = pill.mirror[centre]
  ok(pos[mc * 3] === pill.pos[mc * 3] && pos[mc * 3 + 2] === pill.pos[mc * 3 + 2], 'pull, mirror off: the twin is untouched')
}
// PUSH: inward
{
  const pos = new Float32Array(pill.pos)
  applyDab(pos, pill, { kind: 'push', p: P, n: Nrm, r: R, s: 1, mirror: false })
  const d: V3 = [pos[centre * 3] - pill.pos[centre * 3], pos[centre * 3 + 1] - pill.pos[centre * 3 + 1], pos[centre * 3 + 2] - pill.pos[centre * 3 + 2]]
  ok((d[0] * Nrm[0] + d[1] * Nrm[1] + d[2] * Nrm[2]) / Math.hypot(...d) < -0.999, 'push: along -normal')
}
// MIRROR: the twin moves by the mirrored displacement; result exactly symmetric
const pulled = new Float32Array(pill.pos)
for (let s = 0; s < 4; s++) applyDab(pulled, pill, { kind: 'pull', p: P, n: Nrm, r: R, s: 1, mirror: true })
{
  const mc = pill.mirror[centre]
  const dx = pulled[centre * 3] - pill.pos[centre * 3], mdx = pulled[mc * 3] - pill.pos[mc * 3]
  ok(dx > 0.01 && near(mdx, -dx, 1e-6), `mirror: the twin moves out the other way (${dx.toFixed(4)} / ${mdx.toFixed(4)})`)
  let sym = 0
  for (let i = 0; i < N; i++) { const m = pill.mirror[i]; if (near(pulled[m * 3], -pulled[i * 3], 1e-5) && near(pulled[m * 3 + 1], pulled[i * 3 + 1], 1e-5) && near(pulled[m * 3 + 2], pulled[i * 3 + 2], 1e-5)) sym++ }
  ok(sym === N, `mirror: the whole pill stays symmetric (${sym}/${N})`)
  // a midline dab does not double up: mirror on == mirror off when p.x = 0
  const mid: V3 = [0, 0, PILL.radius]
  const p1 = new Float32Array(pill.pos), p2 = new Float32Array(pill.pos)
  applyDab(p1, pill, { kind: 'pull', p: mid, n: [0, 0, 1], r: R, s: 1, mirror: true })
  applyDab(p2, pill, { kind: 'pull', p: mid, n: [0, 0, 1], r: R, s: 1, mirror: false })
  ok(p1.every((v, i) => v === p2[i]), 'mirror: a midline dab is not applied twice')
  // overlapping halves near the midline: each vertex takes ONE dab (max weight), never the sum
  const pn: V3 = [0.04, 0, Math.sqrt(PILL.radius ** 2 - 0.0016)]
  const ws = dabWeights(pill.pos, N, { p: pn, r: R, mirror: true })
  ok(ws.every(h => h.w <= 1) && new Set(ws.map(h => h.i)).size === ws.length, 'mirror: one weight per vertex at the overlap')
}
// SMOOTH: roughness down in the brush, nothing outside it moves
{
  const zone = dabWeights(pulled, N, { p: P, r: R * 1.6, mirror: false }).map(h => h.i)
  const before = roughness(pulled, pill, zone)
  const pos = new Float32Array(pulled)
  for (let s = 0; s < 3; s++) applyDab(pos, pill, { kind: 'smooth', p: P, n: Nrm, r: R * 1.6, s: 0.8, mirror: false })
  const after = roughness(pos, pill, zone)
  ok(after < before * 0.8, `smooth: roughness down (${before.toFixed(5)} -> ${after.toFixed(5)})`)
  const back = idxNear([0, 0.1, -PILL.radius])
  ok(pos[back * 3 + 2] === pulled[back * 3 + 2], 'smooth: outside the brush is untouched')
  const base = new Float32Array(pill.pos); const cyl = idxNear([0, 0, PILL.radius])
  applyDab(base, pill, { kind: 'smooth', p: [0, 0, PILL.radius], n: [0, 0, 1], r: 0.05, s: 1, mirror: false })
  ok(Math.hypot(base[cyl * 3] - pill.pos[cyl * 3], base[cyl * 3 + 1] - pill.pos[cyl * 3 + 1]) < 1e-6, 'smooth: no sideways slide on an even wall')
}
// FLATTEN: heights off the clicked plane shrink toward 0; pull the bump, flatten on its flank -> spread down
{
  const plane = { p: P, n: Nrm }
  const zone = dabWeights(pulled, N, { p: P, r: R, mirror: false }).map(h => h.i)
  const spread = (pos: Float32Array) => { let s = 0; for (const i of zone) { const h = (pos[i * 3] - P[0]) * Nrm[0] + (pos[i * 3 + 1] - P[1]) * Nrm[1] + (pos[i * 3 + 2] - P[2]) * Nrm[2]; s += h * h } return Math.sqrt(s / zone.length) }
  const pos = new Float32Array(pulled)
  const b = spread(pos)
  for (let s = 0; s < 3; s++) applyDab(pos, pill, { kind: 'flatten', p: P, n: Nrm, r: R, s: 0.8, mirror: false, plane })
  const after = spread(pos)
  ok(after < b * 0.5, `flatten: distance to the plane down (${b.toFixed(5)} -> ${after.toFixed(5)})`)
  // a vertex ON the plane does not move
  const flat = new Float32Array(pill.pos)
  applyDab(flat, pill, { kind: 'flatten', p: [pill.pos[centre * 3], pill.pos[centre * 3 + 1], pill.pos[centre * 3 + 2]], n: Nrm, r: R, s: 1, mirror: false })
  ok(near(flat[centre * 3], pill.pos[centre * 3]) && near(flat[centre * 3 + 2], pill.pos[centre * 3 + 2]), 'flatten: the clicked point stays put')
  // flatten moves along the PLANE normal: a dent comes UP
  const dent = new Float32Array(pill.pos)
  applyDab(dent, pill, { kind: 'push', p: P, n: Nrm, r: R, s: 1, mirror: false })
  const h0 = (dent[centre * 3] - P[0]) * Nrm[0] + (dent[centre * 3 + 2] - P[2]) * Nrm[2]
  applyDab(dent, pill, { kind: 'flatten', p: P, n: Nrm, r: R * 2, s: 1, mirror: false, plane })
  const h1 = (dent[centre * 3] - P[0]) * Nrm[0] + (dent[centre * 3 + 2] - P[2]) * Nrm[2]
  ok(h0 < 0 && Math.abs(h1) < Math.abs(h0) * 0.2, `flatten: a dent comes up to the plane (${h0.toFixed(4)} -> ${h1.toFixed(4)})`)
}
// area normal: on the round wall at P it is the radial direction
{
  const an = areaNormal(pill.pos, vn, N, P, R, [0, 1, 0])
  ok(an[0] * Nrm[0] + an[1] * Nrm[1] + an[2] * Nrm[2] > 0.995, 'area normal: radial on the wall')
}
// offsets: round trip, sparse, clean
{
  const off = offsetsOf(pulled, pill.pos)
  ok(off.length > 20 && off.length < N / 4, `offsets: sparse (${off.length} moved)`)
  const back = applyOffsets(pill.pos, off)
  let maxErr = 0; for (let i = 0; i < back.length; i++) maxErr = Math.max(maxErr, Math.abs(back[i] - pulled[i]))
  ok(maxErr < 6e-5, `offsets: base + offsets = the sculpt (max err ${maxErr.toExponential(1)})`)
  ok(offsetsOf(pill.pos, pill.pos).length === 0, 'offsets: an untouched pill saves nothing')
  const c = cleanOffsets([[3, 0.1, 0, 0], [3, 0.2, 0, 0], [-1, 1, 1, 1], [N, 1, 1, 1], [1.5, 1, 1, 1], [4, 0, 0, 0], [5, 'x', 9, NaN], 'junk', [2, 0.123456, 0, 0]])
  ok(JSON.stringify(c) === JSON.stringify([[2, 0.1235, 0, 0], [3, 0.2, 0, 0], [5, 0, 1.5, 0]]), `clean: range, last-wins, clamp, rounding, sort (${JSON.stringify(c)})`)
  const f = parseSculpts({ torso: { base: PILL_ID, offsets: [[0, 0.1, 0, 0]] }, arm: { base: PILL_ID, offsets: [] } })
  ok(Object.keys(f).join() === 'torso' && f.torso!.offsets.length === 1, 'parse: known pieces only')
  ok(!parseSculpts({ torso: { base: 'pill-old', offsets: [[0, 0.1, 0, 0]] } }).torso, 'parse: a sculpt on another base is dropped')
  const file = JSON.parse(readFileSync(join(__dirname, 'sculpts.json'), 'utf-8'))
  ok(file && typeof file === 'object' && !Array.isArray(file), 'sculpts.json: an object the parser reads')
}
// history
{
  const h = new SculptHistory(3)
  const pos = new Float32Array([0, 0, 0])
  for (let s = 1; s <= 4; s++) { h.push(pos); pos[0] = s }
  ok(h.depth === 3, 'history: capped')
  let r = h.undo(pos)!; pos.set(r); ok(pos[0] === 3, 'history: undo restores the step before')
  r = h.undo(pos)!; pos.set(r); ok(pos[0] === 2, 'history: undo twice')
  r = h.redo(pos)!; pos.set(r); ok(pos[0] === 3, 'history: redo')
  h.push(pos); ok(!h.canRedo, 'history: a new stroke drops redo')
}

console.log(`sculpt: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
