// BETA M301 s1: the SCULPT BENCH's base pieces + saved offsets (Alex 11-29: "sculpt a body piece from a simple pill").
//
// ★ FIXED TOPOLOGY. A piece is a welded capsule ("pill") built here, the same vertex order every time: sculpting only MOVES
//   vertices, it never adds or removes one, so a sculpt saves as per-vertex OFFSETS (open/shared/sculpts.json) and stays
//   riggable. Change PILL (rings / segments / size) and every saved offset means a different vertex: bump PILL_ID instead,
//   and the parser drops a saved piece whose base id differs (a stale sculpt is ignored, never smeared over the wrong verts).
//
// ★ MORPH-TARGET READY (the in-game slice): base positions + offsets = the sculpted shape, same index order. In three.js that is
//   `geo.morphAttributes.position = [offsetsAttr]` with `geo.morphTargetsRelative = true` and `mesh.morphTargetInfluences = [1]`
//   (or bake: position += offset once at load). The pill is centred on its own origin, Y up, +Z = the front, so fitting it to the
//   keeper's torso is one scale + one parent (body group) and the offsets ride along in piece space.
//
// The brush math lives beside it (sculpt-brush.ts); the bench is dev/keeper-body/sculpt-bench.tsx; the owner route is
// /shimmer/save-sculpt.

/** the base pill: 70 rows pole to pole x 96 around = 69 rings x 96 + 2 poles = 6626 vertices, 13248 triangles. Square quads:
 *  3.2 cm along the surface both ways on a 1 m wide pill (the bench shows it enlarged). */
export const PILL = { radius: 0.5, half: 0.35, rows: 70, segs: 96 } as const
export const PILL_ID = 'pill-70x96-r0.5-h0.35'
/** M301 s2: three pieces. The torso = the pill; the SCARF (top) and the BELT (bottom) = closed bands round it (BANDS below), each
 *  its own fixed topology, saved under its own key. */
export const SCULPT_PIECES = ['torso', 'scarf', 'belt', 'shoes'] as const
/** M301 s3: the bands (scarf + belt) vs the shoe pair */
export type BandPiece = 'scarf' | 'belt'
export type SculptPiece = typeof SCULPT_PIECES[number]
/** a check's scratch key for a piece (zz-check-torso ...): the checks save ONLY these, never Alex's own keys; the game reads only
 *  the plain piece keys */
export const CHECK_PREFIX = 'zz-check-'
export type SculptKey = SculptPiece | `${typeof CHECK_PREFIX}${SculptPiece}`
export const pieceOf = (k: string): SculptPiece | null => {
  const p = k.startsWith(CHECK_PREFIX) ? k.slice(CHECK_PREFIX.length) : k
  return (SCULPT_PIECES as readonly string[]).includes(p) ? p as SculptPiece : null
}
export const isPiece = (v: unknown): v is SculptKey => typeof v === 'string' && pieceOf(v) !== null
/** one saved offset: [vertex index, dx, dy, dz] (piece space, metres) */
export type Offset = [number, number, number, number]
/** M301 s4: a piece's TRANSFORM (position xyz, scale xyz, rotation yaw / pitch / roll in degrees): the offsets live in the piece's
 *  LOCAL space, the transform places it, so moving / sizing / turning after sculpting keeps the carved detail. No xf = DEFAULT_XF. */
export type Xform = { p: [number, number, number]; s: [number, number, number]; r: [number, number, number] }
export type SavedPiece = { base: string; offsets: Offset[]; xf?: Xform }
export type SculptFile = Partial<Record<SculptKey, SavedPiece>>
/** the largest offset a vertex may carry (the save route clamps; a pill is 1 m wide) */
export const MAX_OFFSET = 1.5

export type Pill = {
  /** xyz per vertex */
  pos: Float32Array
  /** three vertex indices per triangle, wound outward (counter-clockwise seen from outside) */
  index: Uint32Array
  count: number
  /** mirror[i] = the vertex at (-x, y, z): exact (segment k pairs with -k) */
  mirror: Int32Array
  /** each vertex's ring neighbours (CSR: nbr.slice(nbrStart[i], nbrStart[i + 1])) */
  nbrStart: Int32Array
  nbr: Int32Array
}

/** the capsule's profile (y, r) at arc-length u in [0, 1] from the top pole: even spacing along the surface, caps and wall alike */
export function profileAt(u: number, p = PILL): [number, number] {
  const cap = (Math.PI / 2) * p.radius, L = 2 * cap + 2 * p.half, s = u * L
  if (s <= cap) { const a = s / p.radius; return [p.half + p.radius * Math.cos(a), p.radius * Math.sin(a)] }
  if (s <= cap + 2 * p.half) return [p.half - (s - cap), p.radius]
  const a = (L - s) / p.radius
  return [-p.half - p.radius * Math.cos(a), p.radius * Math.sin(a)]
}

/** vertex 0 = top pole, then ring by ring (ring r = 1..rows-1, segment k = 0..segs-1 at angle 2πk/segs from +Z toward +X), last = bottom pole */
export function buildPill(p = PILL): Pill {
  const rings = p.rows - 1, S = p.segs, count = rings * S + 2
  const pos = new Float32Array(count * 3)
  const vi = (r: number, k: number) => 1 + (r - 1) * S + (((k % S) + S) % S)
  pos.set([0, p.half + p.radius, 0], 0)
  for (let r = 1; r <= rings; r++) {
    const [y, rad] = profileAt(r / p.rows, p)
    for (let k = 0; k < S; k++) {
      const a = (2 * Math.PI * k) / S, i = vi(r, k)
      pos[i * 3] = rad * Math.sin(a); pos[i * 3 + 1] = y; pos[i * 3 + 2] = rad * Math.cos(a)
    }
  }
  const bot = count - 1
  pos.set([0, -p.half - p.radius, 0], bot * 3)
  const tris: number[] = []
  // angle runs +Z -> +X: seen from outside (+Z looking at the front), k+1 lies to the right, so (top, a, b) with b = k+1 below...
  for (let k = 0; k < S; k++) tris.push(0, vi(1, k), vi(1, k + 1))
  for (let r = 1; r < rings; r++) for (let k = 0; k < S; k++) {
    const a = vi(r, k), b = vi(r, k + 1), c = vi(r + 1, k), d = vi(r + 1, k + 1)
    tris.push(a, c, d, a, d, b)
  }
  for (let k = 0; k < S; k++) tris.push(bot, vi(rings, k + 1), vi(rings, k))
  const index = new Uint32Array(tris)
  const mirror = new Int32Array(count)
  mirror[0] = 0; mirror[bot] = bot
  // x = sin(a), z = cos(a): (-x, z) is angle -a, i.e. k -> -k
  for (let r = 1; r <= rings; r++) for (let k = 0; k < S; k++) mirror[vi(r, k)] = vi(r, -k)
  return withTopology(pos, index, mirror)
}

/** the ring-neighbour lists (smooth reads them) for a mesh with a fixed vertex order */
function withTopology(pos: Float32Array, index: Uint32Array, mirror: Int32Array): Pill {
  const count = pos.length / 3
  const sets: Set<number>[] = Array.from({ length: count }, () => new Set<number>())
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]]
    sets[a].add(b).add(c); sets[b].add(a).add(c); sets[c].add(a).add(b)
  }
  const nbrStart = new Int32Array(count + 1)
  for (let i = 0; i < count; i++) nbrStart[i + 1] = nbrStart[i] + sets[i].size
  const nbr = new Int32Array(nbrStart[count])
  for (let i = 0; i < count; i++) nbr.set([...sets[i]].sort((x, y) => x - y), nbrStart[i])
  return { pos, index, count, mirror, nbrStart, nbr }
}

const r4 = (v: number) => Math.round(v * 1e4) / 1e4 || 0

/** the offsets between a sculpted position array and the base (only the vertices that moved, rounded to 0.1 mm) */
export function offsetsOf(pos: ArrayLike<number>, base: ArrayLike<number>): Offset[] {
  const out: Offset[] = []
  for (let i = 0; i * 3 < base.length; i++) {
    const d = [r4(pos[i * 3] - base[i * 3]), r4(pos[i * 3 + 1] - base[i * 3 + 1]), r4(pos[i * 3 + 2] - base[i * 3 + 2])]
    if (d[0] || d[1] || d[2]) out.push([i, d[0], d[1], d[2]])
  }
  return out
}

/** base + offsets: a fresh position array (an offset past the vertex count is skipped) */
export function applyOffsets(base: Float32Array, offsets: readonly Offset[]): Float32Array {
  const pos = new Float32Array(base)
  const n = base.length / 3
  for (const [i, dx, dy, dz] of offsets) if (i >= 0 && i < n) { pos[i * 3] += dx; pos[i * 3 + 1] += dy; pos[i * 3 + 2] += dz }
  return pos
}

const clampO = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? r4(Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, n))) : 0 }

/** the save route's clean: integer index in range, finite clamped deltas, one per vertex (the last wins), zeros dropped, sorted */
export function cleanOffsets(raw: unknown, count = buildPillCount()): Offset[] {
  if (!Array.isArray(raw)) return []
  const m = new Map<number, Offset>()
  for (const o of raw) {
    if (!Array.isArray(o) || o.length !== 4) continue
    const i = Number(o[0])
    if (!Number.isInteger(i) || i < 0 || i >= count) continue
    const d: Offset = [i, clampO(o[1]), clampO(o[2]), clampO(o[3])]
    if (d[1] || d[2] || d[3]) m.set(i, d); else m.delete(i)
  }
  return [...m.values()].sort((a, b) => a[0] - b[0])
}

export function buildPillCount(p = PILL) { return (p.rows - 1) * p.segs + 2 }

/** the file as the bench + game read it: known pieces on today's base only */
export function parseSculpts(raw: unknown): SculptFile {
  const out: SculptFile = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const piece = pieceOf(k)
    if (!piece || !v || typeof v !== 'object') continue
    const s = v as Record<string, unknown>
    if (s.base !== baseIdOf(piece)) continue
    const sp: SavedPiece = { base: baseIdOf(piece), offsets: cleanOffsets(s.offsets, countOf(piece)) }
    if (piece !== 'torso' && s.xf !== undefined) sp.xf = cleanXf(s.xf, piece)
    out[k as SculptKey] = sp
  }
  return out
}

/** M301 s4 MIGRATION (never drop his work): the save route rewrites the whole file, so every entry the parser does not take is KEPT
 *  verbatim. A piece saved on an OLD base (the s2 scarf / belt bands, the s3 shoe) is kept under `<key>.old-<its base>` (the
 *  game + bench ignore it; nothing is lost); anything else unknown keeps its own key. */
export function splitSculpts(raw: unknown): { known: SculptFile; keep: Record<string, unknown> } {
  const known = parseSculpts(raw), keep: Record<string, unknown> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { known, keep }
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k in known) continue
    const piece = pieceOf(k), base = v && typeof v === 'object' ? (v as { base?: unknown }).base : undefined
    const nk = piece && typeof base === 'string' ? `${k}.old-${base}` : k
    if (!(nk in keep)) keep[nk] = v
  }
  return { known, keep }
}

// ── M301 s2: THE SCARF + BELT BANDS ─────────────────────────────────────────────────────────────────────────────────────
// A band = a closed ring (a torus with an oval cross-section) round the pill's axis: SEGS around (the pill's 96, so segment k
// pairs with -k across the X mirror like the pill) x CROSS round its section. Vertex k * CROSS + j: angle a = 2πk/SEGS from +Z
// toward +X, section angle b = 2πj/CROSS (b = 0 outermost, b = π/2 the top edge). Its BASE sits a gap outside the PLAIN pill
// (analytic, so the base and its id never change); the bench starts an unsaved band CONFORMED to the sculpted torso
// (conformBand: the same band, each vertex pushed out to just past the torso along its own ray), and that conform is part of
// what Save keeps as offsets.
export const BAND_SEGS = PILL.segs, BAND_CROSS = 16
export type BandSpec = { y: number; h: number; t: number; gap: number }
/** y = the band's centre height on the pill, h = half its height, t = half its thickness, gap = clearance off the torso */
export const BANDS: Record<'scarf' | 'belt', BandSpec> = {
  scarf: { y: 0.52, h: 0.1, t: 0.035, gap: 0.012 },
  belt: { y: -0.26, h: 0.065, t: 0.028, gap: 0.01 },
}
const bandId = (k: 'scarf' | 'belt') => { const b = BANDS[k]; return `band-${k}-${BAND_SEGS}x${BAND_CROSS}-y${b.y}-h${b.h}-t${b.t}-g${b.gap}` }
/** the s2 band ids (LEGACY since s4: an old band save is kept under a renamed key, splitSculpts) */
export const legacyBandId = bandId
/** M301 s4: the torso = the pill; scarf / belt / shoes = a BLOB (BLOBS below) */
export const baseIdOf = (piece: SculptPiece) => piece === 'torso' ? PILL_ID : blobId(piece)
export const countOf = (piece: SculptPiece) => piece === 'torso' ? buildPillCount() : blobCount(piece)

/** the plain pill's radius at height y (0 past the poles) */
export function pillRadiusAt(y: number, p = PILL): number {
  const a = Math.abs(y)
  if (a <= p.half) return p.radius
  const d = a - p.half
  return d >= p.radius ? 0 : Math.sqrt(p.radius * p.radius - d * d)
}

/** a band's vertices: radiusAt(a, y) = the surface it sits on (the plain pill for the base, the sculpted torso to conform) */
export function bandPositions(spec: BandSpec, radiusAt: (a: number, y: number) => number): Float32Array {
  const pos = new Float32Array(BAND_SEGS * BAND_CROSS * 3)
  for (let k = 0; k < BAND_SEGS; k++) {
    const a = (2 * Math.PI * k) / BAND_SEGS, sa = Math.sin(a), ca = Math.cos(a)
    for (let j = 0; j < BAND_CROSS; j++) {
      const b = (2 * Math.PI * j) / BAND_CROSS, y = spec.y + spec.h * Math.sin(b)
      const rad = radiusAt(a, y) + spec.gap + spec.t + spec.t * Math.cos(b), i = (k * BAND_CROSS + j) * 3
      pos[i] = rad * sa; pos[i + 1] = y; pos[i + 2] = rad * ca
    }
  }
  return pos
}

export function buildBand(piece: 'scarf' | 'belt'): Pill {
  const S = BAND_SEGS, C = BAND_CROSS
  const pos = bandPositions(BANDS[piece], (_a, y) => pillRadiusAt(y))
  const vi = (k: number, j: number) => (((k % S) + S) % S) * C + (((j % C) + C) % C)
  const tris: number[] = []
  // d/da runs round +Y (front -> +X), d/db runs up the outer face: (da x db) points out, so (k,j) (k+1,j) (k+1,j+1) faces out
  for (let k = 0; k < S; k++) for (let j = 0; j < C; j++) tris.push(vi(k, j), vi(k + 1, j), vi(k + 1, j + 1), vi(k, j), vi(k + 1, j + 1), vi(k, j + 1))
  const mirror = new Int32Array(S * C)
  for (let k = 0; k < S; k++) for (let j = 0; j < C; j++) mirror[vi(k, j)] = vi(-k, j)
  return withTopology(pos, new Uint32Array(tris), mirror)
}

/** a piece's base mesh (fixed topology: the vertex order a saved piece's offsets index) */
export const buildPiece = (piece: SculptPiece): Pill => piece === 'torso' ? buildPill() : buildBlob(piece)

/** the farthest hit of the ray from (0, y, 0) along (sin a, 0, cos a) on a triangle mesh (null = it misses) */
export function radialHit(pos: ArrayLike<number>, index: ArrayLike<number>, a: number, y: number, yr?: Float32Array): number | null {
  const dx = Math.sin(a), dz = Math.cos(a)
  let best: number | null = null
  for (let t = 0, f = 0; t < index.length; t += 3, f++) {
    if (yr && (y < yr[f * 2] || y > yr[f * 2 + 1])) continue
    const i0 = index[t] * 3, i1 = index[t + 1] * 3, i2 = index[t + 2] * 3
    // Moller-Trumbore with the ray origin (0, y, 0), direction (dx, 0, dz)
    const e1x = pos[i1] - pos[i0], e1y = pos[i1 + 1] - pos[i0 + 1], e1z = pos[i1 + 2] - pos[i0 + 2]
    const e2x = pos[i2] - pos[i0], e2y = pos[i2 + 1] - pos[i0 + 1], e2z = pos[i2 + 2] - pos[i0 + 2]
    const px = -e2y * dz, py = dz * e2x - dx * e2z, pz = dx * e2y
    const det = e1x * px + e1y * py + e1z * pz
    if (Math.abs(det) < 1e-12) continue
    const inv = 1 / det, sx = -pos[i0], sy = y - pos[i0 + 1], sz = -pos[i0 + 2]
    const u = (sx * px + sy * py + sz * pz) * inv
    if (u < -1e-6 || u > 1 + 1e-6) continue   // a hair of slack: the band's rays run exactly down the pill's seams
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x
    const v = (dx * qx + dz * qz) * inv
    if (v < -1e-6 || u + v > 1 + 1e-6) continue
    const d = (e2x * qx + e2y * qy + e2z * qz) * inv
    if (d > 0 && (best === null || d > best)) best = d
  }
  return best
}

/** the band's vertices sat just outside a SCULPTED torso (pos + index of the torso piece): each vertex on its own ray; a ray that
 *  misses the torso (past its top) keeps the plain pill's radius */
export function conformBand(piece: BandPiece, torsoPos: ArrayLike<number>, torsoIndex: ArrayLike<number>): Float32Array {
  const nf = torsoIndex.length / 3, yr = new Float32Array(nf * 2)
  for (let f = 0; f < nf; f++) {
    const a = torsoPos[torsoIndex[f * 3] * 3 + 1], b = torsoPos[torsoIndex[f * 3 + 1] * 3 + 1], c = torsoPos[torsoIndex[f * 3 + 2] * 3 + 1]
    yr[f * 2] = Math.min(a, b, c); yr[f * 2 + 1] = Math.max(a, b, c)
  }
  return bandPositions(BANDS[piece], (a, y) => radialHit(torsoPos, torsoIndex, a, y, yr) ?? pillRadiusAt(y))
}

/** the lock rule (M301 s2): a dab lands on the ACTIVE piece only. `apply` is the brush (sculpt-brush applyDab); every other
 *  piece is never handed to it. Returns the vertices moved. */
export function dabActive<T>(pieces: Partial<Record<SculptPiece, T>>, active: SculptPiece, apply: (target: T) => number): number {
  const target = pieces[active]
  return target === undefined ? 0 : apply(target)
}

// ── M301 s2: FITTING THE SCULPT ONTO THE KEEPER ─────────────────────────────────────────────────────────────────────────
// The keeper's torso (keeper-figure.ts) is a UNIT outline: widest radius TORSO_R, height 0..1, scaled by the dials into the
// 'body' group. The sculpt is fitted into the same unit box from the SCULPTED TORSO's bounds: its height maps onto 0..1 (the
// bottom on 0), its widest |x| onto TORSO_R, z by the same factor as x (his front-to-back proportion kept; the pill's axis stays
// the keeper's axis). The scarf + belt ride the SAME transform, so they sit on the fitted torso exactly as on the bench.
export type Fit = { sx: number; sy: number; ty: number }
export function fitOf(torsoPos: ArrayLike<number>, torsoR: number): Fit {
  let y0 = Infinity, y1 = -Infinity, w = 0
  for (let i = 0; i < torsoPos.length; i += 3) {
    const y = torsoPos[i + 1]; if (y < y0) y0 = y; if (y > y1) y1 = y
    const x = Math.abs(torsoPos[i]); if (x > w) w = x
  }
  const sy = 1 / Math.max(1e-6, y1 - y0)
  return { sx: torsoR / Math.max(1e-6, w), sy, ty: -y0 * sy }
}
export function applyFit(pos: ArrayLike<number>, f: Fit): Float32Array {
  const out = new Float32Array(pos.length)
  for (let i = 0; i < pos.length; i += 3) { out[i] = pos[i] * f.sx; out[i + 1] = pos[i + 1] * f.sy + f.ty; out[i + 2] = pos[i + 2] * f.sx }
  return out
}

// ── M301 s3: THE SHOES (a mirrored PAIR of one shape) ───────────────────────────────────────────────────────────────────
// ONE shoe = a welded rounded block, the pill's lat-long topology (vertex 0 the top pole, ring by ring, segment k at angle 2πk/segs
// from +Z (the toe) toward +X, last the sole's pole), so segment k pairs with -k across its own X like the pill. It is the LEFT
// shoe (the keeper's 'foot-l' sits at +X). The RIGHT shoe is NOT a second mesh to sculpt: it is the same vertices drawn through an
// X mirror (scale -1), so a stroke on either shoe moves the one shape and both feet follow; it saves ONCE ('shoes').
// Shape: a superellipsoid (boxy, rounded), a flatter sole, the top dropping toward the toe. Its box is exactly ±hx, ±hy, ±hz.
export const SHOE = { hx: 0.22, hy: 0.105, hz: 0.3, rows: 32, segs: 48 } as const
export const SHOE_ID = `shoe-${SHOE.rows}x${SHOE.segs}-${SHOE.hx}-${SHOE.hy}-${SHOE.hz}`
export const shoeCount = () => (SHOE.rows - 1) * SHOE.segs + 2
/** the shoe's base box in the FOOT's units (the keeper's foot is the unit sphere scaled per axis: keeper-figure.ts): the sole on the
 *  foot's sole (-1), the top above the foot, 20% wider + longer than the foot so it covers it. With the foot's dials (0.11, 0.045,
 *  0.15) x these, one bench unit is 0.6 m on every axis: what he sculpts is the shape he wears. */
export const SHOE_FOOT = { x: 1.2, z: 1.2, top: 1.8 } as const
const spow = (c: number, e: number) => Math.sign(c) * Math.abs(c) ** e

export function buildShoe(): Pill {
  const { hx, hy, hz, rows, segs: S } = SHOE, rings = rows - 1, count = shoeCount()
  const pos = new Float32Array(count * 3)
  const vi = (r: number, k: number) => 1 + (r - 1) * S + (((k % S) + S) % S)
  const put = (i: number, x0: number, y0: number, z0: number) => {
    const z = hz * spow(z0, 0.6)
    let y = y0 >= 0 ? hy * spow(y0, 0.6) : hy * spow(y0, 0.3)   // a flatter sole
    if (y > 0 && z > 0) y *= 1 - 0.45 * (z / hz) ** 1.5   // the top drops toward the toe
    pos[i * 3] = hx * spow(x0, 0.6); pos[i * 3 + 1] = y; pos[i * 3 + 2] = z
  }
  put(0, 0, 1, 0)
  for (let r = 1; r <= rings; r++) {
    const ph = (Math.PI * r) / rows, sp = Math.sin(ph), cp = Math.cos(ph)
    for (let k = 0; k < S; k++) { const a = (2 * Math.PI * k) / S; put(vi(r, k), sp * Math.sin(a), Math.abs(cp) < 1e-12 ? 0 : cp, sp * Math.cos(a)) }
  }
  const bot = count - 1
  put(bot, 0, -1, 0)
  const tris: number[] = []   // the pill's winding (same parametrisation): outward
  for (let k = 0; k < S; k++) tris.push(0, vi(1, k), vi(1, k + 1))
  for (let r = 1; r < rings; r++) for (let k = 0; k < S; k++) {
    const a = vi(r, k), b = vi(r, k + 1), c = vi(r + 1, k), d = vi(r + 1, k + 1)
    tris.push(a, c, d, a, d, b)
  }
  for (let k = 0; k < S; k++) tris.push(bot, vi(rings, k + 1), vi(rings, k))
  const mirror = new Int32Array(count)
  mirror[0] = 0; mirror[bot] = bot
  for (let r = 1; r <= rings; r++) for (let k = 0; k < S; k++) mirror[vi(r, k)] = vi(r, -k)
  return withTopology(pos, new Uint32Array(tris), mirror)
}

/** the box of a position array: [minX, minY, minZ, maxX, maxY, maxZ] */
export function boundsOf(pos: ArrayLike<number>): [number, number, number, number, number, number] {
  const b: [number, number, number, number, number, number] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  for (let i = 0; i < pos.length; i += 3) for (let c = 0; c < 3; c++) { const v = pos[i + c]; if (v < b[c]) b[c] = v; if (v > b[c + 3]) b[c + 3] = v }
  return b
}

/** "Fit to feet": the sculpted shoe's box mapped back onto the base shoe's box, axis by axis (his detail kept, the size + seat on
 *  the foot restored). The base box IS the foot's cover (SHOE_FOOT), so a fitted shoe always covers the foot. */
export function fitShoeToFeet(pos: ArrayLike<number>): Float32Array {
  const b = boundsOf(pos), base = [-SHOE.hx, -SHOE.hy, -SHOE.hz, SHOE.hx, SHOE.hy, SHOE.hz]
  const out = new Float32Array(pos.length)
  for (let i = 0; i < pos.length; i += 3) for (let c = 0; c < 3; c++) {
    const span = b[c + 3] - b[c]
    out[i + c] = span < 1e-9 ? (base[c] + base[c + 3]) / 2 : base[c] + ((pos[i + c] - b[c]) / span) * (base[c + 3] - base[c])
  }
  return out
}

/** the shoe in the FOOT's unit space (a FIXED map from the bench shoe's base box, never the sculpted box: sculpt it bigger and it
 *  is bigger on the foot). keeper-figure.ts scales it by the foot's own dials, the right foot through an X mirror. */
export function shoeToFoot(pos: ArrayLike<number>): Float32Array {
  const out = new Float32Array(pos.length)
  for (let i = 0; i < pos.length; i += 3) {
    out[i] = (pos[i] / SHOE.hx) * SHOE_FOOT.x
    out[i + 1] = ((pos[i + 1] + SHOE.hy) / (2 * SHOE.hy)) * (SHOE_FOOT.top + 1) - 1
    out[i + 2] = (pos[i + 2] / SHOE.hz) * SHOE_FOOT.z
  }
  return out
}

/** the pair rule (M301 s3): the right shoe is the left one's X mirror, vertex for vertex (what the bench draws, what the keeper wears) */
export function rightShoe(left: ArrayLike<number>): Float32Array {
  const out = new Float32Array(left.length)
  for (let i = 0; i < left.length; i += 3) { out[i] = -left[i]; out[i + 1] = left[i + 1]; out[i + 2] = left[i + 2] }
  return out
}

// ── M301 s4: THE BLOBS + THE PIECE TRANSFORM ────────────────────────────────────────────────────────────────────────────
// Alex 11-29 17:00: "a pill way bigger than the scarf, like a horizontal torso blob that I could position with sliders and then
// sculpt down to what I want". Scarf, belt AND shoes start as a BIG capsule (the pill's welded lat-long topology, fixed, so
// offsets save as before) laid on its side: the scarf + belt along X (left-right, round the torso), the shoe along Z (heel-toe).
// The bench places it with a TRANSFORM (Xform: move / size / turn); the offsets stay in the blob's LOCAL space.
export type BlobPiece = Exclude<SculptPiece, 'torso'>
export type BlobSpec = { axis: 'x' | 'z'; radius: number; half: number; rows: number; segs: number }
/** scarf / belt: 47 x 96 + 2 = 4514 vertices (4.7 x 3.9 cm quads); the shoe: 39 x 64 + 2 = 2498 */
export const BLOBS: Record<BlobPiece, BlobSpec> = {
  scarf: { axis: 'x', radius: 0.6, half: 0.2, rows: 48, segs: 96 },
  belt: { axis: 'x', radius: 0.6, half: 0.2, rows: 48, segs: 96 },
  shoes: { axis: 'z', radius: 0.2, half: 0.25, rows: 40, segs: 64 },
}
export const blobId = (pc: BlobPiece) => { const b = BLOBS[pc]; return `blob-${b.axis}-${b.rows}x${b.segs}-r${b.radius}-h${b.half}` }
export const blobCount = (pc: BlobPiece) => (BLOBS[pc].rows - 1) * BLOBS[pc].segs + 2
/** where each piece starts (bench / torso space; the shoe in the shoe's own space, sculpt.ts SHOE box): clearly BIGGER than the
 *  final piece, round the torso / over the foot, to carve down */
export const DEFAULT_XF: Record<SculptPiece, Xform> = {
  torso: { p: [0, 0, 0], s: [1, 1, 1], r: [0, 0, 0] },
  scarf: { p: [0, 0.55, 0], s: [1, 0.45, 1], r: [0, 0, 0] },
  belt: { p: [0, -0.3, 0], s: [1.1, 0.38, 1.05], r: [0, 0, 0] },
  shoes: { p: [0, 0.045, 0], s: [1.3, 0.75, 1], r: [0, 0, 0] },   // the blob's bottom on the shoe box's sole
}
export const XF_LIMITS = { p: 2, sMin: 0.05, sMax: 4, r: 180 } as const

/** the blob: the pill builder's capsule (Y axis), turned onto its axis by a proper rotation (winding stays outward); the X mirror
 *  map is found by position (exact: the capsule is symmetric) */
export function buildBlob(pc: BlobPiece): Pill {
  const b = BLOBS[pc], pill = buildPill({ radius: b.radius, half: b.half, rows: b.rows, segs: b.segs } as unknown as typeof PILL)
  const pos = new Float32Array(pill.pos.length)
  for (let i = 0; i < pos.length; i += 3) {
    const x = pill.pos[i], y = pill.pos[i + 1], z = pill.pos[i + 2]
    if (b.axis === 'x') { pos[i] = y; pos[i + 1] = -x; pos[i + 2] = z }   // Rz(-90)
    else { pos[i] = x; pos[i + 1] = -z; pos[i + 2] = y }   // Rx(+90)
  }
  const key = (x: number, y: number, z: number) => `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`
  const at = new Map<string, number>()
  for (let i = 0; i < pill.count; i++) at.set(key(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), i)
  const mirror = new Int32Array(pill.count)
  for (let i = 0; i < pill.count; i++) mirror[i] = at.get(key(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])) ?? i
  return withTopology(pos, pill.index, mirror)
}

const clampN = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? r4(Math.max(lo, Math.min(hi, n))) : d }
/** the save route's clean of a transform: finite, clamped, 0.1 mm / 0.0001 deg; junk = the piece's default */
export function cleanXf(raw: unknown, pc: SculptPiece): Xform {
  const d = DEFAULT_XF[pc], o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const v3 = (a: unknown, lo: number, hi: number, dd: readonly number[]) => [0, 1, 2].map(i => clampN(Array.isArray(a) ? a[i] : undefined, lo, hi, dd[i])) as [number, number, number]
  return { p: v3(o.p, -XF_LIMITS.p, XF_LIMITS.p, d.p), s: v3(o.s, XF_LIMITS.sMin, XF_LIMITS.sMax, d.s), r: v3(o.r, -XF_LIMITS.r, XF_LIMITS.r, d.r) }
}
export const sameXf = (a: Xform, b: Xform) => [0, 1, 2].every(i => a.p[i] === b.p[i] && a.s[i] === b.s[i] && a.r[i] === b.r[i])
export const xfOf = (pc: SculptPiece, saved?: SavedPiece) => saved?.xf ?? DEFAULT_XF[pc]

/** R = Ry(yaw) . Rx(pitch) . Rz(roll) (three.js Euler order 'YXZ'), row-major 3x3 */
export function xfRotation(xf: Xform): number[] {
  const [y, x, z] = xf.r.map(d => (d * Math.PI) / 180)
  const cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), cz = Math.cos(z), sz = Math.sin(z)
  const Ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy], Rx = [1, 0, 0, 0, cx, -sx, 0, sx, cx], Rz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1]
  const mul = (a: number[], b: number[]) => Array.from({ length: 9 }, (_, k) => { const r = Math.floor(k / 3), c = k % 3; return a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c] })
  return mul(mul(Ry, Rx), Rz)
}
/** the 4x4 (T . R . S) column-major, as three's Matrix4.fromArray reads it (the bench draws the piece with exactly this) */
export function xfMatrix(xf: Xform): number[] {
  const R = xfRotation(xf), m = new Array(16).fill(0)
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] = R[r * 3 + c] * xf.s[c]
  m[12] = xf.p[0]; m[13] = xf.p[1]; m[14] = xf.p[2]; m[15] = 1
  return m
}
/** local -> placed: v' = R (s * v) + p, every vertex */
export function applyXf(pos: ArrayLike<number>, xf: Xform): Float32Array {
  const R = xfRotation(xf), out = new Float32Array(pos.length)
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i] * xf.s[0], y = pos[i + 1] * xf.s[1], z = pos[i + 2] * xf.s[2]
    out[i] = R[0] * x + R[1] * y + R[2] * z + xf.p[0]
    out[i + 1] = R[3] * x + R[4] * y + R[5] * z + xf.p[1]
    out[i + 2] = R[6] * x + R[7] * y + R[8] * z + xf.p[2]
  }
  return out
}
/** placed -> local for ONE vertex (the bench writes a dab back): v = (R^T (v' - p)) / s */
export function unapplyXfAt(R: number[], xf: Xform, x: number, y: number, z: number): [number, number, number] {
  const a = x - xf.p[0], b = y - xf.p[1], c = z - xf.p[2]
  return [(R[0] * a + R[3] * b + R[6] * c) / xf.s[0], (R[1] * a + R[4] * b + R[7] * c) / xf.s[1], (R[2] * a + R[5] * b + R[8] * c) / xf.s[2]]
}

/** M301 s4 "Hug torso": the sculpted torso's radius on a grid of (angle, height) rays, so a brush can pull a blob onto it cheaply.
 *  at(a, y) = the radius there (bilinear; null above / below the torso) */
export function torsoRadiusGrid(torsoPos: ArrayLike<number>, torsoIndex: ArrayLike<number>, na = 96, ny = 72): { at: (a: number, y: number) => number | null } {
  const b = boundsOf(torsoPos), y0 = b[1] + 0.005, y1 = b[4] - 0.005, nf = torsoIndex.length / 3, yr = new Float32Array(nf * 2)
  for (let f = 0; f < nf; f++) {
    const a = torsoPos[torsoIndex[f * 3] * 3 + 1], c = torsoPos[torsoIndex[f * 3 + 1] * 3 + 1], d = torsoPos[torsoIndex[f * 3 + 2] * 3 + 1]
    yr[f * 2] = Math.min(a, c, d); yr[f * 2 + 1] = Math.max(a, c, d)
  }
  const g = new Float32Array(na * ny)
  for (let j = 0; j < ny; j++) for (let k = 0; k < na; k++) g[j * na + k] = radialHit(torsoPos, torsoIndex, (2 * Math.PI * k) / na, y0 + ((y1 - y0) * j) / (ny - 1), yr) ?? 0
  return {
    at: (a, y) => {
      if (y < y0 || y > y1) return null
      const fk = ((((a / (2 * Math.PI)) * na) % na) + na) % na, k0 = Math.floor(fk) % na, k1 = (k0 + 1) % na, tk = fk - Math.floor(fk)
      const fj = ((y - y0) / (y1 - y0)) * (ny - 1), j0 = Math.min(ny - 2, Math.floor(fj)), tj = fj - j0
      const v = (j: number, k: number) => g[j * na + k]
      return (v(j0, k0) * (1 - tk) + v(j0, k1) * tk) * (1 - tj) + (v(j0 + 1, k0) * (1 - tk) + v(j0 + 1, k1) * tk) * tj
    },
  }
}
