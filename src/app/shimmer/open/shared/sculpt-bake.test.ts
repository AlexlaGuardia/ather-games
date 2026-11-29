// BETA M302: the sculpt BAKE-DOWN (sculpt-bake.ts). Decimation keeps the boundary + the X mirror, hits its tri target, keeps a
// closed outward manifold, keeps the silhouette; the stored form round-trips; the keeper wears a baked piece on the SAME group as
// the dense one (the keeper's rig = rigid groups: that is its skinning); Alex's real saves bake inside the targets.
// Run: npx tsx src/app/shimmer/open/shared/sculpt-bake.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import { BAKE_Q, MAX_BAKE_TRIS, asymmetry, bakePiece, boundaryVerts, cleanStored, decimate, decimateMirrored, farTarget, fromStored, nearTarget, parseBaked, silhouetteDiff, srcOf, toStored, weld, type BakeMesh } from './sculpt-bake'
import { applyOffsets, buildPiece, parseSculpts, type SculptPiece } from './sculpt'
import { wearFrom, wearBaked } from './sculpt-wear'
import { buildKeeper } from './keeper-figure'
import { DEFAULT_LOOK } from './keeper-look'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const tris = (m: BakeMesh) => m.index.length / 3

/** closed + manifold: every edge has exactly 2 faces, used once each way (consistent winding); volume > 0 = outward */
function manifold(m: BakeMesh): { closed: boolean; vol: number; degenerate: number; nan: boolean } {
  const n = m.pos.length / 3, dir = new Map<number, number>()
  let closed = true, vol = 0, degenerate = 0
  for (let t = 0; t < m.index.length; t += 3) {
    const v = [m.index[t], m.index[t + 1], m.index[t + 2]]
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) degenerate++
    for (let e = 0; e < 3; e++) { const k = v[e] * n + v[(e + 1) % 3]; dir.set(k, (dir.get(k) ?? 0) + 1) }
    const [a, b, c] = v.map(i => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]])
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
  }
  for (const [k, c] of dir) { const a = Math.floor(k / n), b = k % n; if (c !== 1 || dir.get(b * n + a) !== 1) { closed = false; break } }
  return { closed, vol, degenerate, nan: m.pos.some(v => !Number.isFinite(v)) }
}
/** the largest distance from a mesh vertex to its mirror's nearest vertex (0 = exactly X-symmetric) */
function mirrorGap(m: BakeMesh): number {
  const key = (x: number, y: number, z: number) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`
  const s = new Set<string>(); for (let i = 0; i < m.pos.length; i += 3) s.add(key(m.pos[i], m.pos[i + 1], m.pos[i + 2]))
  let miss = 0; for (let i = 0; i < m.pos.length; i += 3) if (!s.has(key(-m.pos[i], m.pos[i + 1], m.pos[i + 2]))) miss++
  return miss
}

// ── a plain pill + a lumpy pill: target, closed, outward, symmetric ──
const pill = buildPiece('torso')
const lumpy = new Float32Array(pill.pos)
for (let i = 0; i < pill.count; i++) {   // a symmetric lump on the chest + a dent on the back (|x| so both sides match)
  const x = Math.abs(lumpy[i * 3]), y = lumpy[i * 3 + 1], z = lumpy[i * 3 + 2]
  const k = Math.exp(-((x - 0.2) ** 2 + (y - 0.2) ** 2) / 0.02) * (z > 1e-6 ? 0.12 : -0.08)
  lumpy[i * 3 + 2] += k
}
ok(asymmetry(pill.pos, pill.mirror) < 1e-6, 'base pill is X-symmetric')
ok(asymmetry(lumpy, pill.mirror) < 1e-5, `lumpy pill is X-symmetric (${asymmetry(lumpy, pill.mirror)})`)
for (const [name, pos] of [['plain', pill.pos], ['lumpy', lumpy]] as const) {
  const src = { pos, index: pill.index }
  for (const t of [nearTarget(BAKE_Q.def), farTarget(BAKE_Q.def)]) {
    const m = decimateMirrored(pos, pill.pos, pill.index, pill.mirror, t), mf = manifold(m)
    ok(Math.abs(tris(m) - t) <= t * 0.1, `${name} mirrored -> ${t}: ${tris(m)} tris (within 10%)`)
    ok(mf.closed && mf.degenerate === 0 && !mf.nan, `${name} mirrored ${t}: closed manifold, no slivers (closed ${mf.closed}, degenerate ${mf.degenerate})`)
    ok(mf.vol > 0, `${name} mirrored ${t}: outward (vol ${mf.vol.toFixed(4)})`)
    ok(mirrorGap(m) === 0, `${name} mirrored ${t}: exactly X-symmetric (${mirrorGap(m)} unmatched)`)
    const sil = silhouetteDiff(src, m)
    ok(sil.max < (t > 1000 ? 0.02 : 0.05), `${name} ${t}: silhouette diff ${sil.max.toFixed(4)} (x ${sil.x.toFixed(4)} y ${sil.y.toFixed(4)} z ${sil.z.toFixed(4)})`)
  }
  const whole = decimate(pos, pill.index, 1500), wm = manifold(whole)
  ok(Math.abs(tris(whole) - 1500) <= 150 && wm.closed && wm.vol > 0, `${name} whole -> 1500: ${tris(whole)} tris, closed ${wm.closed}`)
}
// no face folds over: every baked face of the lumpy pill faces outward (normal . radial > 0), even pushed to 120 tris
for (const t of [1500, 400, 120]) {
  const m = decimate(lumpy, pill.index, t)
  let flipped = 0
  for (let f = 0; f < m.index.length; f += 3) {
    const [a, b, c] = [0, 1, 2].map(e => { const k = m.index[f + e] * 3; return [m.pos[k], m.pos[k + 1], m.pos[k + 2]] })
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const cy = (a[1] + b[1] + c[1]) / 3, core = Math.max(-0.35, Math.min(0.35, cy))   // the pill's axis segment
    const r = [(a[0] + b[0] + c[0]) / 3, cy - core, (a[2] + b[2] + c[2]) / 3]
    if (n[0] * r[0] + n[1] * r[1] + n[2] * r[2] <= 0) flipped++
  }
  ok(flipped === 0, `lumpy -> ${t}: no folded faces (${flipped})`)
}
// the volume stays close (big forms kept)
{
  const d = manifold({ pos: lumpy, index: pill.index }).vol, b = manifold(decimateMirrored(lumpy, pill.pos, pill.index, pill.mirror, 1500)).vol
  ok(Math.abs(b - d) / d < 0.02, `lumpy volume kept within 2% (${d.toFixed(4)} -> ${b.toFixed(4)})`)
}

// ── an OPEN patch: boundary vertices never move, the boundary stays the rectangle ──
{
  const N = 40, pos: number[] = [], index: number[] = []
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.push(i / N, j / N, 0.15 * Math.sin(i / 5) * Math.cos(j / 7) * (i > 0 && i < N && j > 0 && j < N ? 1 : 0))
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; index.push(a, b, d, a, d, c) }
  const before = new Set<string>()
  const bv = boundaryVerts(index, pos.length / 3)
  for (let v = 0; v < bv.length; v++) if (bv[v]) before.add(`${Math.fround(pos[v * 3])},${Math.fround(pos[v * 3 + 1])},${Math.fround(pos[v * 3 + 2])}`)
  const m = decimate(Float32Array.from(pos), Uint32Array.from(index), 300)
  const after = boundaryVerts(m.index, m.pos.length / 3)
  let moved = 0, nb = 0
  for (let v = 0; v < after.length; v++) if (after[v]) { nb++; if (!before.has(`${m.pos[v * 3]},${m.pos[v * 3 + 1]},${m.pos[v * 3 + 2]}`)) moved++ }
  ok(nb > 0 && moved === 0, `open patch: ${nb} boundary vertices, every one an original boundary point (${moved} moved)`)
  ok(tris(m) <= 330, `open patch -> 300: ${tris(m)} tris`)
  // pushed hard (most of the boundary must merge too): still only original boundary points on the boundary
  const hard = decimate(Float32Array.from(pos), Uint32Array.from(index), 24), hb = boundaryVerts(hard.index, hard.pos.length / 3)
  let hm = 0; for (let v = 0; v < hb.length; v++) if (hb[v] && !before.has(`${hard.pos[v * 3]},${hard.pos[v * 3 + 1]},${hard.pos[v * 3 + 2]}`)) hm++
  ok(hm === 0, `open patch -> 24 tris (${tris(hard)}): boundary still original points (${hm} moved)`)
  // the outline's area is the full unit square: the corners survive
  const has = (x: number, y: number) => { for (let v = 0; v < m.pos.length / 3; v++) if (Math.abs(m.pos[v * 3] - x) < 1e-6 && Math.abs(m.pos[v * 3 + 1] - y) < 1e-6) return true; return false }
  ok(has(0, 0) && has(1, 0) && has(0, 1) && has(1, 1), 'open patch: the 4 corners kept')
}

// ── weld: a seam split into two copies welds back ──
{
  const w = weld([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], [0, 1, 2, 3, 4, 5])
  ok(w.pos.length === 12 && w.index.length === 6, `weld: 6 vertices -> ${w.pos.length / 3}`)
}

// ── the stored form + route clean ──
{
  const b = bakePiece(lumpy, pill.pos, pill.index, pill.mirror)
  const s = toStored(b.near), back = fromStored(s)
  ok(back.index.length === b.near.index.length && back.pos.every((v, i) => Math.abs(v - b.near.pos[i]) <= 5.1e-5), 'stored form round-trips (0.1 mm)')
  ok(cleanStored(s) !== null, 'route clean accepts a bake')
  ok(cleanStored({ pos: s.pos, index: [...s.index.slice(0, -3), 0, 1, s.pos.length / 3] }) === null, 'route clean refuses an out-of-range index')
  ok(cleanStored({ pos: [...s.pos.slice(0, -1), NaN], index: s.index }) === null, 'route clean refuses a NaN')
  ok(cleanStored({ pos: [0, 0, 0, 1, 0, 0, 0, 1, 0], index: Array(3 * (MAX_BAKE_TRIS + 1)).fill(0).map((_, i) => i % 3) }) === null, 'route clean refuses too many tris')
  const pb = parseBaked({ use: true, pieces: { torso: { src: 'x', q: 0.5, near: s, far: toStored(b.far), sym: true, sil: b.sil }, junk: { src: 1 } } })
  ok(pb.use && !!pb.pieces.torso && !pb.pieces.junk, 'parseBaked keeps the good piece, drops junk')
  ok(srcOf({ a: 1 }) !== srcOf({ a: 2 }) && srcOf({ a: 1 }) === srcOf({ a: 1 }), 'srcOf: a fingerprint of the dense save')
}

// ── Alex's real saves (sculpts.json): each bakes inside the targets, symmetric where mirrored, silhouette kept ──
const raw = JSON.parse(readFileSync(join(__dirname, 'sculpts.json'), 'utf-8'))
const saved = parseSculpts(raw)
const baked: Record<string, unknown> = {}
for (const pc of ['torso', 'scarf', 'belt'] as SculptPiece[]) {
  const s = saved[pc]; if (!s) { fails.push(`${pc}: Alex's save missing`); continue }
  const b = buildPiece(pc), pos = applyOffsets(b.pos, s.offsets), r = bakePiece(pos, b.pos, b.index, b.mirror)
  const nt = tris(r.near), ft = tris(r.far)
  ok(nt >= 1000 && nt <= 2000, `Alex's ${pc}: near ${nt} tris (1-2k; dense ${b.index.length / 3})`)
  ok(ft >= 300 && ft <= 500, `Alex's ${pc}: far ${ft} tris (300-500)`)
  ok(manifold(r.near).closed && manifold(r.far).closed, `Alex's ${pc}: near + far closed manifolds`)
  ok(r.sil < 0.03, `Alex's ${pc}: silhouette diff ${r.sil.toFixed(4)} (sym ${r.sym}, asym ${r.asym.toFixed(5)})`)
  console.log(`  ${pc}: dense ${b.index.length / 3} -> near ${nt} / far ${ft} tris, sil ${r.sil.toFixed(4)} far-sil ${silhouetteDiff({ pos, index: b.index }, r.far).max.toFixed(4)}, sym ${r.sym} (asym ${r.asym.toFixed(5)})`)
  baked[pc] = { src: srcOf(s), q: BAKE_Q.def, near: toStored(r.near), far: toStored(r.far), sym: r.sym, sil: r.sil }
}

// ── the keeper wears the baked pieces on the same group as the dense ones; a stale bake (src mismatch) is not worn ──
{
  const dense = wearFrom(raw)!, w = wearBaked(raw, { use: true, pieces: baked as never })!
  ok(!!w && !!w.far, 'wearBaked: near + far sets')
  for (const pc of ['torso', 'scarf', 'belt'] as const) {
    const n = w[pc]!, idx = n.index!.count / 3
    ok(idx >= 1000 && idx <= 2000, `worn baked ${pc}: ${idx} tris`)
    ok(w.far![pc]!.index!.count / 3 <= 500, `worn far ${pc}: ${w.far![pc]!.index!.count / 3} tris`)
    // same fit as the dense piece: the bounding boxes agree
    n.computeBoundingBox(); dense[pc]!.computeBoundingBox()
    const a = n.boundingBox!, d = dense[pc]!.boundingBox!
    const gap = Math.max(...(['x', 'y', 'z'] as const).flatMap(k => [Math.abs(a.min[k] - d.min[k]), Math.abs(a.max[k] - d.max[k])]))
    ok(gap < 0.03, `worn baked ${pc}: same placement as the dense (box gap ${gap.toFixed(4)})`)
  }
  ok(w.baked?.join() === 'torso,scarf,belt', `wearBaked lists the baked pieces (${w.baked?.join()})`)
  const stale = wearBaked(raw, { use: true, pieces: { ...(baked as object), torso: { ...(baked.torso as object), src: 'old' } } as never })!
  ok(stale.torso.index!.count === dense.torso.index!.count && !stale.baked?.includes('torso'), 'a stale torso bake (re-sculpted since) is not worn: dense')
  ok(wearBaked(raw, { use: false, pieces: baked as never }) === null, 'use off: no baked set (the dense wear stands)')
  // the rig: the baked torso / scarf / belt ride the keeper's 'body' group, like the dense ones
  const k = buildKeeper(DEFAULT_LOOK, undefined, { sculpt: w }), body = k.group.getObjectByName('body')!
  const inBody = new Set<string>(); body.traverse(o => { const g = (o as { geometry?: { name?: string } }).geometry; if (g?.name?.startsWith('baked-')) inBody.add(g.name) })
  ok(inBody.size === 3, `buildKeeper: the 3 baked pieces ride the 'body' group (${[...inBody].join()})`)
}

console.log(`sculpt-bake: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log('  FAIL ' + f)
process.exit(fails.length ? 1 : 0)
