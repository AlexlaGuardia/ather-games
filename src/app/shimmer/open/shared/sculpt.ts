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
export const SCULPT_PIECES = ['torso'] as const
export type SculptPiece = typeof SCULPT_PIECES[number]
export const isPiece = (v: unknown): v is SculptPiece => typeof v === 'string' && (SCULPT_PIECES as readonly string[]).includes(v)
/** one saved offset: [vertex index, dx, dy, dz] (piece space, metres) */
export type Offset = [number, number, number, number]
export type SavedPiece = { base: string; offsets: Offset[] }
export type SculptFile = Partial<Record<SculptPiece, SavedPiece>>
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
    if (!isPiece(k) || !v || typeof v !== 'object') continue
    const s = v as Record<string, unknown>
    if (s.base !== PILL_ID) continue
    out[k] = { base: PILL_ID, offsets: cleanOffsets(s.offsets) }
  }
  return out
}
