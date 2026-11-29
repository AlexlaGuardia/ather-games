// BETA M302 (Alex 11-29: "start the BAKE-DOWN"): a LIGHT game version of each sculpted piece. The bench pieces are dense on
// purpose (the torso pill 6626 verts / 13248 tris, the scarf + belt blobs 4514 / 9024) so he can carve; the game wears a baked copy:
// NEAR ~1-2k tris (quality slider) and FAR ~300-500 tris (beyond FAR_M).
//
// How: QUADRIC-ERROR edge collapse (Garland + Heckbert 1997): every vertex carries the sum of its faces' plane quadrics; the
// cheapest edge (the one whose merged vertex sits closest to all those planes) collapses first, so flat areas go first and the
// silhouette + big forms stay. A collapse is refused if it would fold a face over (normal flip) or pinch the surface (link rule).
// BOUNDARY vertices never move: a boundary vertex only merges into its boundary neighbour, onto that neighbour's exact position.
// MIRROR: a piece sculpted with X-mirror is decimated as its +X HALF (cut on the mirror plane, the cut = a locked boundary on x = 0)
// and the half is mirrored back and welded on the plane, so the bake is EXACTLY symmetric. A piece whose sides differ (mirror off
// while sculpting) is decimated whole instead (bakePiece says which).
// It runs in the piece's LOCAL space (scarf / belt: before their transform), so the saved transform + the torso fit apply after,
// exactly as for the dense piece. The keeper is a rigid-group rig (each part rides a group: torso / scarf / belt ride 'body'),
// so a baked piece is "skinned" to the same group the dense one rides: the keeper builder puts it in the same place.
// Pure (no three): the unit test (sculpt-bake.test.ts) and the bench (dev/keeper-body/sculpt-bake-panel.tsx) both run it.

export type BakeMesh = { pos: Float32Array; index: Uint32Array }
export type StoredMesh = { pos: number[]; index: number[] }
/** one baked piece as sculpts-baked.json keeps it (pos rounded to 0.1 mm, LOCAL space) */
export type BakedPiece = { src: string; q: number; near: StoredMesh; far: StoredMesh; sym: boolean; sil: number }
export type BakedFile = { use: boolean; pieces: Record<string, BakedPiece> }

/** the quality slider (0..1) -> tri targets. 0.5 (default) = 1500 near / 400 far */
export const BAKE_Q = { def: 0.5, nearMin: 600, nearMax: 2400, farMin: 250, farMax: 550 } as const
export const nearTarget = (q: number) => Math.round(BAKE_Q.nearMin + clamp01(q) * (BAKE_Q.nearMax - BAKE_Q.nearMin))
export const farTarget = (q: number) => Math.round(BAKE_Q.farMin + clamp01(q) * (BAKE_Q.farMax - BAKE_Q.farMin))
/** beyond this many metres from the camera the owner's keeper wears the FAR bake */
export const FAR_M = 30
/** sides closer than this (local units; the pill is 1 wide) count as mirrored */
export const SYM_TOL = 0.004
/** the most tris a stored bake may carry (the save route refuses more) */
export const MAX_BAKE_TRIS = 4000
const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : BAKE_Q.def)

// ── quadrics: symmetric 4x4 as 10 numbers [a2 ab ac ad b2 bc bd c2 cd d2] ──
function addPlane(Q: Float64Array, o: number, a: number, b: number, c: number, d: number, w: number) {
  Q[o] += w * a * a; Q[o + 1] += w * a * b; Q[o + 2] += w * a * c; Q[o + 3] += w * a * d
  Q[o + 4] += w * b * b; Q[o + 5] += w * b * c; Q[o + 6] += w * b * d
  Q[o + 7] += w * c * c; Q[o + 8] += w * c * d; Q[o + 9] += w * d * d
}
function qErr(q: ArrayLike<number>, x: number, y: number, z: number) {
  return q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]
}

/** merge vertices closer than eps (seams): returns the welded mesh (degenerate faces dropped) */
export function weld(pos: ArrayLike<number>, index: ArrayLike<number>, eps = 1e-6): BakeMesh {
  const key = (i: number) => `${Math.round(pos[i * 3] / eps)},${Math.round(pos[i * 3 + 1] / eps)},${Math.round(pos[i * 3 + 2] / eps)}`
  const at = new Map<string, number>(), remap = new Int32Array(pos.length / 3), out: number[] = []
  for (let i = 0; i < remap.length; i++) { const k = key(i); let j = at.get(k); if (j === undefined) { j = at.size; at.set(k, j); out.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) } remap[i] = j }
  const tris: number[] = []
  for (let t = 0; t < index.length; t += 3) {
    const a = remap[index[t]], b = remap[index[t + 1]], c = remap[index[t + 2]]
    if (a !== b && b !== c && a !== c) tris.push(a, b, c)
  }
  return { pos: new Float32Array(out), index: new Uint32Array(tris) }
}

/** the boundary vertices (on an edge with one face) */
export function boundaryVerts(index: ArrayLike<number>, n: number): Uint8Array {
  const cnt = new Map<number, number>()
  const ek = (a: number, b: number) => (a < b ? a * n + b : b * n + a)
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) { const k = ek(index[t + e], index[t + ((e + 1) % 3)]); cnt.set(k, (cnt.get(k) ?? 0) + 1) }
  const out = new Uint8Array(n)
  for (const [k, c] of cnt) if (c === 1) { out[Math.floor(k / n)] = 1; out[k % n] = 1 }
  return out
}

/** quadric-error decimation to at most `target` triangles (or as close as the rules allow). Boundary vertices stay put. */
export function decimate(pos: ArrayLike<number>, index: ArrayLike<number>, target: number): BakeMesh {
  const n = pos.length / 3, P = Float64Array.from(pos), F = Uint32Array.from(index), nf = F.length / 3
  const faceAlive = new Uint8Array(nf).fill(1)
  const vf: Set<number>[] = Array.from({ length: n }, () => new Set<number>())
  for (let f = 0; f < nf; f++) for (let e = 0; e < 3; e++) vf[F[f * 3 + e]].add(f)
  const Q = new Float64Array(n * 10)
  for (let f = 0; f < nf; f++) {
    const [a, b, c] = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]]
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2]
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const len = Math.hypot(nx, ny, nz); if (len < 1e-14) continue
    nx /= len; ny /= len; nz /= len
    const d = -(nx * P[a * 3] + ny * P[a * 3 + 1] + nz * P[a * 3 + 2]), area = len / 2
    for (const v of [a, b, c]) addPlane(Q, v * 10, nx, ny, nz, d, area)
  }
  const border = boundaryVerts(F, n)
  // boundary edges also carry a stiff plane through the edge, square to its face (Garland's boundary rule): a corner of the outline
  // is costly to round off, a straight run of it is free
  {
    const ek = (a: number, b: number) => (a < b ? a * n + b : b * n + a), cnt = new Map<number, number>(), fOf = new Map<number, number>()
    for (let f = 0; f < nf; f++) for (let e = 0; e < 3; e++) { const k = ek(F[f * 3 + e], F[f * 3 + ((e + 1) % 3)]); cnt.set(k, (cnt.get(k) ?? 0) + 1); fOf.set(k, f) }
    for (const [k, c] of cnt) {
      if (c !== 1) continue
      const a = Math.floor(k / n), b = k % n, f = fOf.get(k)!, [i, j, l] = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]]
      const ux = P[j * 3] - P[i * 3], uy = P[j * 3 + 1] - P[i * 3 + 1], uz = P[j * 3 + 2] - P[i * 3 + 2]
      const vx = P[l * 3] - P[i * 3], vy = P[l * 3 + 1] - P[i * 3 + 1], vz = P[l * 3 + 2] - P[i * 3 + 2]
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx
      const ex = P[b * 3] - P[a * 3], ey = P[b * 3 + 1] - P[a * 3 + 1], ez = P[b * 3 + 2] - P[a * 3 + 2]
      let px = ey * fz - ez * fy, py = ez * fx - ex * fz, pz = ex * fy - ey * fx
      const pl = Math.hypot(px, py, pz); if (pl < 1e-14) continue
      px /= pl; py /= pl; pz /= pl
      const d = -(px * P[a * 3] + py * P[a * 3 + 1] + pz * P[a * 3 + 2]), w = 100 * (ex * ex + ey * ey + ez * ez)
      addPlane(Q, a * 10, px, py, pz, d, w); addPlane(Q, b * 10, px, py, pz, d, w)
    }
  }
  const alive = new Uint8Array(n).fill(1), stamp = new Uint32Array(n)
  let live = nf
  const nbrs = (v: number) => { const s = new Set<number>(); for (const f of vf[v]) for (let e = 0; e < 3; e++) { const w = F[f * 3 + e]; if (w !== v) s.add(w) } return s }
  const shared = (a: number, b: number) => { let k = 0; for (const f of vf[a]) if (vf[b].has(f)) k++; return k }
  // the merged vertex for edge a-b and its error
  const qs = new Float64Array(10)
  const place = (a: number, b: number): [number, number, number, number] | null => {
    for (let i = 0; i < 10; i++) qs[i] = Q[a * 10 + i] + Q[b * 10 + i]
    const pa: [number, number, number] = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], pb: [number, number, number] = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]]
    const cands: [number, number, number][] = []
    if (border[a] && border[b]) { if (shared(a, b) !== 1) return null; cands.push(pa, pb) }   // along the boundary only, onto an end
    else if (border[a]) cands.push(pa)
    else if (border[b]) cands.push(pb)
    else {
      // solve the 3x3 (Cramer); fall back to the ends + midpoint
      const A = [qs[0], qs[1], qs[2], qs[1], qs[4], qs[5], qs[2], qs[5], qs[7]], r = [-qs[3], -qs[6], -qs[8]]
      const det = A[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * A[7] - A[4] * A[6])
      const el = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2])
      if (Math.abs(det) > 1e-12) {
        const dx = r[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (r[1] * A[8] - A[5] * r[2]) + A[2] * (r[1] * A[7] - A[4] * r[2])
        const dy = A[0] * (r[1] * A[8] - A[5] * r[2]) - r[0] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * r[2] - r[1] * A[6])
        const dz = A[0] * (A[4] * r[2] - r[1] * A[7]) - A[1] * (A[3] * r[2] - r[1] * A[6]) + r[0] * (A[3] * A[7] - A[4] * A[6])
        const v: [number, number, number] = [dx / det, dy / det, dz / det]
        const m = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2]
        if (Math.hypot(v[0] - m[0], v[1] - m[1], v[2] - m[2]) < el * 2) cands.push(v)   // a far-flung optimum = ill-conditioned
      }
      cands.push(pa, pb, [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2])
    }
    let best: [number, number, number, number] | null = null
    for (const c of cands) { const e = Math.max(0, qErr(qs, c[0], c[1], c[2])); if (!best || e < best[3]) best = [c[0], c[1], c[2], e] }
    if (best) best[3] += 1e-9 * ((pa[0] - pb[0]) ** 2 + (pa[1] - pb[1]) ** 2 + (pa[2] - pb[2]) ** 2)   // ties: shorter first
    return best
  }
  // a binary min-heap of [cost, a, b, stampA, stampB]
  const heap: [number, number, number, number, number][] = []
  const push = (it: [number, number, number, number, number]) => {
    heap.push(it); let i = heap.length - 1
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p }
  }
  const pop = () => {
    const top = heap[0], last = heap.pop()!
    if (heap.length) {
      heap[0] = last; let i = 0
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m }
    }
    return top
  }
  const consider = (a: number, b: number) => { const pl = place(a, b); if (pl) push([pl[3], a, b, stamp[a], stamp[b]]) }
  const seen = new Set<number>()
  for (let f = 0; f < nf; f++) for (let e = 0; e < 3; e++) {
    const a = F[f * 3 + e], b = F[f * 3 + ((e + 1) % 3)], k = a < b ? a * n + b : b * n + a
    if (!seen.has(k)) { seen.add(k); consider(Math.min(a, b), Math.max(a, b)) }
  }
  const faceN = (f: number, sub: number, with_: number, nx?: number, ny?: number, nz?: number): [number, number, number] => {
    const v = [0, 1, 2].map(e => F[f * 3 + e])
    const p = v.map(w => (w === sub && nx !== undefined ? [nx, ny!, nz!] : [P[w * 3], P[w * 3 + 1], P[w * 3 + 2]]))
    void with_
    const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2], vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2]
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
  }
  while (live > target && heap.length) {
    const [, a, b, sa, sb] = pop()
    if (!alive[a] || !alive[b] || stamp[a] !== sa || stamp[b] !== sb) continue
    const pl = place(a, b); if (!pl) continue
    // link rule: the shared neighbours of a and b are exactly the far corners of their shared faces
    const na = nbrs(a), nb = nbrs(b); if (!na.has(b)) continue
    let common = 0; for (const w of na) if (nb.has(w)) common++
    const sh = shared(a, b); if (common !== sh || sh === 0) continue
    // flip rule: no face round a or b (but the shared ones) may turn over or collapse to a sliver
    let bad = false
    for (const v of [a, b]) for (const f of vf[v]) {
      if (vf[a].has(f) && vf[b].has(f)) continue
      const n0 = faceN(f, v, 0), n1 = faceN(f, v, 0, pl[0], pl[1], pl[2])
      const l0 = Math.hypot(...n0), l1 = Math.hypot(...n1)
      if (l1 < 1e-14 || (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2]) / (l0 * l1 || 1) < 0.2) { bad = true; break }
    }
    if (bad) continue
    // collapse b into a
    P[a * 3] = pl[0]; P[a * 3 + 1] = pl[1]; P[a * 3 + 2] = pl[2]
    for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i]
    for (const f of vf[b]) {
      if (vf[a].has(f)) { faceAlive[f] = 0; live--; for (let e = 0; e < 3; e++) { const w = F[f * 3 + e]; if (w !== a && w !== b) vf[w].delete(f) } vf[a].delete(f) }
      else { for (let e = 0; e < 3; e++) if (F[f * 3 + e] === b) F[f * 3 + e] = a; vf[a].add(f) }
    }
    vf[b].clear(); alive[b] = 0
    border[a] = border[a] | border[b]
    stamp[a]++
    for (const w of nbrs(a)) { stamp[w]++; }
    for (const w of nbrs(a)) consider(Math.min(a, w), Math.max(a, w))
    // the neighbours' other edges changed cost only through stamps: re-offer them
    for (const w of nbrs(a)) for (const x of nbrs(w)) if (x !== a) consider(Math.min(w, x), Math.max(w, x))
  }
  // compact
  const remap = new Int32Array(n).fill(-1), outP: number[] = [], outI: number[] = []
  for (let f = 0; f < nf; f++) if (faceAlive[f]) for (let e = 0; e < 3; e++) {
    const v = F[f * 3 + e]
    if (remap[v] < 0) { remap[v] = outP.length / 3; outP.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]) }
    outI.push(remap[v])
  }
  return { pos: new Float32Array(outP), index: new Uint32Array(outI) }
}

/** how far the two sides of a mesh differ (mirror[i] = the vertex at -x): the largest |p_i - reflect(p_mirror[i])| */
export function asymmetry(pos: ArrayLike<number>, mirror: ArrayLike<number>): number {
  let m = 0
  for (let i = 0; i < mirror.length; i++) { const j = mirror[i]; m = Math.max(m, Math.hypot(pos[i * 3] + pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2])) }
  return m
}

/** symmetric decimation: the +X half (sides judged on the BASE positions, where every face lies on one side), symmetrised,
 *  decimated with the cut locked to x = 0, then mirrored back and welded on the plane. Exactly X-symmetric. */
export function decimateMirrored(pos: ArrayLike<number>, basePos: ArrayLike<number>, index: ArrayLike<number>, mirror: ArrayLike<number>, target: number): BakeMesh {
  const n = pos.length / 3, EPS = 1e-7
  const keep: number[] = []
  for (let t = 0; t < index.length; t += 3) {
    const xs = [0, 1, 2].map(e => basePos[index[t + e] * 3])
    if (xs.every(x => x >= -EPS) && xs.some(x => x > EPS)) keep.push(index[t], index[t + 1], index[t + 2])
  }
  const remap = new Int32Array(n).fill(-1), hp: number[] = [], plane: number[] = []
  const hi = keep.map(v => {
    if (remap[v] < 0) {
      remap[v] = hp.length / 3
      const j = mirror[v], onPlane = j === v
      plane.push(onPlane ? 1 : 0)
      hp.push(onPlane ? 0 : (pos[v * 3] - pos[j * 3]) / 2, (pos[v * 3 + 1] + pos[j * 3 + 1]) / 2, (pos[v * 3 + 2] + pos[j * 3 + 2]) / 2)
    }
    return remap[v]
  })
  const half = decimate(hp, hi, Math.max(2, Math.round(target / 2)))
  const hn = half.pos.length / 3, outP = Array.from(half.pos), mi = new Int32Array(hn)
  for (let i = 0; i < hn; i++) {
    if (half.pos[i * 3] === 0) mi[i] = i   // on the plane: shared by both halves (boundary vertices never moved off x = 0)
    else { mi[i] = outP.length / 3; outP.push(-half.pos[i * 3], half.pos[i * 3 + 1], half.pos[i * 3 + 2]) }
  }
  const outI = Array.from(half.index)
  for (let t = 0; t < half.index.length; t += 3) outI.push(mi[half.index[t]], mi[half.index[t + 2]], mi[half.index[t + 1]])   // mirrored = reversed winding
  return { pos: new Float32Array(outP), index: new Uint32Array(outI) }
}

/** silhouette difference: 1 - IoU of the two meshes' orthographic shadows along each axis (res x res over their shared box) */
export function silhouetteDiff(a: BakeMesh, b: BakeMesh, res = 128): { x: number; y: number; z: number; max: number } {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  for (const m of [a, b]) for (let i = 0; i < m.pos.length; i++) { const c = i % 3; lo[c] = Math.min(lo[c], m.pos[i]); hi[c] = Math.max(hi[c], m.pos[i]) }
  const out = { x: 0, y: 0, z: 0, max: 0 }
  for (const [ax, u, v] of [[0, 2, 1], [1, 0, 2], [2, 0, 1]] as const) {
    const s = Math.max(hi[u] - lo[u], hi[v] - lo[v]) || 1
    const raster = (m: BakeMesh) => {
      const g = new Uint8Array(res * res)
      for (let t = 0; t < m.index.length; t += 3) {
        const p = [0, 1, 2].map(e => { const k = m.index[t + e] * 3; return [((m.pos[k + u] - lo[u]) / s) * res, ((m.pos[k + v] - lo[v]) / s) * res] })
        const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]))), x1 = Math.min(res - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0])))
        const y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]))), y1 = Math.min(res - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])))
        const ar = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]); if (Math.abs(ar) < 1e-12) continue
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5
          const w0 = ((p[1][0] - px) * (p[2][1] - py) - (p[2][0] - px) * (p[1][1] - py)) / ar
          const w1 = ((p[2][0] - px) * (p[0][1] - py) - (p[0][0] - px) * (p[2][1] - py)) / ar
          if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) g[y * res + x] = 1
        }
      }
      return g
    }
    const ga = raster(a), gb = raster(b)
    let inter = 0, uni = 0
    for (let i = 0; i < ga.length; i++) { if (ga[i] && gb[i]) inter++; if (ga[i] || gb[i]) uni++ }
    const d = uni ? 1 - inter / uni : 0
    out[(['x', 'y', 'z'] as const)[ax]] = d
  }
  out.max = Math.max(out.x, out.y, out.z)
  return out
}

/** bake one piece (LOCAL space): near + far, symmetric when its sides match */
export function bakePiece(pos: Float32Array, basePos: Float32Array, index: Uint32Array, mirror: Int32Array, q: number = BAKE_Q.def): { near: BakeMesh; far: BakeMesh; sym: boolean; asym: number; sil: number } {
  const asym = asymmetry(pos, mirror), sym = asym <= SYM_TOL
  const run = (t: number) => (sym ? decimateMirrored(pos, basePos, index, mirror, t) : decimate(pos, index, t))
  const near = run(nearTarget(q)), far = run(farTarget(q))
  return { near, far, sym, asym, sil: silhouetteDiff({ pos, index }, near).max }
}

const r4 = (v: number) => Math.round(v * 1e4) / 1e4 || 0
export const toStored = (m: BakeMesh): StoredMesh => ({ pos: Array.from(m.pos, r4), index: Array.from(m.index) })
export const fromStored = (s: StoredMesh): BakeMesh => ({ pos: Float32Array.from(s.pos), index: Uint32Array.from(s.index) })

/** a fingerprint of the dense saved piece the bake was made from: a re-sculpt changes it, and a stale bake is not worn */
export function srcOf(saved: unknown): string {
  const s = JSON.stringify(saved ?? null)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return `${s.length.toString(36)}-${h.toString(36)}`
}

/** a stored mesh as the route accepts it: finite clamped positions, whole in-range indices, at most MAX_BAKE_TRIS (else null) */
export function cleanStored(raw: unknown): StoredMesh | null {
  if (!raw || typeof raw !== 'object') return null
  const { pos, index } = raw as { pos?: unknown; index?: unknown }
  if (!Array.isArray(pos) || !Array.isArray(index) || pos.length % 3 || index.length % 3 || !index.length) return null
  if (index.length / 3 > MAX_BAKE_TRIS) return null
  const nv = pos.length / 3
  const p = pos.map(v => Number(v)); if (!p.every(v => Number.isFinite(v) && Math.abs(v) < 10)) return null
  const ix = index.map(v => Number(v)); if (!ix.every(v => Number.isInteger(v) && v >= 0 && v < nv)) return null
  return { pos: p.map(r4), index: ix }
}

/** the baked file as the game + bench read it (junk entries dropped) */
export function parseBaked(raw: unknown): BakedFile {
  const out: BakedFile = { use: false, pieces: {} }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const o = raw as { use?: unknown; pieces?: unknown }
  out.use = o.use === true
  if (o.pieces && typeof o.pieces === 'object') for (const [k, v] of Object.entries(o.pieces as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue
    const b = v as Record<string, unknown>, near = cleanStored(b.near), far = cleanStored(b.far)
    if (!near || !far || typeof b.src !== 'string') continue
    out.pieces[k] = { src: b.src, q: clamp01(Number(b.q)), near, far, sym: b.sym === true, sil: Number.isFinite(Number(b.sil)) ? Number(b.sil) : 0 }
  }
  return out
}
