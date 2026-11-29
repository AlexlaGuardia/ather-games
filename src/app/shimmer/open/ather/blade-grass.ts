// ── BETA M285: STYLISED BLADE GRASS, a test patch in one Wilds corner (Alex yes 11-29, serb #19868) ─────────────────────────
// The look M284's numbers asked for: instanced SOLID blades (3 opaque triangles each, no alpha cards = no overdraw on the UHD 630),
// laid only round the keeper and fading to the ground beyond, swaying in the wind and bending away from the keeper in the vertex
// shader (blade-grass-view.tsx). Independent of ground-cover.tsx. This file is PURE: where the patch is, the URL knobs, the blade's
// shape and the deterministic lay (walking back finds the same blade).
//
// One draw call whatever stands. Default density ~13k blades in the laid disc = ~40k tris (Wilds budget 400k, ~238k before).

/** the patch: open meadow 50 m north of Greg's waymark (the first settlement sits ON the waymark, r 24, so the patch starts past it) */
export const PATCH = { x: -300, z: 250, r: 28, edge: 6 } as const
/** blades stand to full height within FADE0 of the keeper and sink into the ground by FADE1 (shader, live keeper position) */
export const FADE0 = 7.5, FADE1 = 12
/** re-lay once the keeper has walked this far; the laid disc is FADE1 + RELAY so a blade is always fully sunk before it is dropped */
export const RELAY = 2
export const LAY_R = FADE1 + RELAY
/** blades per square metre at density 1 */
export const BASE_DENSITY = 22
export const MAX_BLADES = 30000
export const DENSITIES = [0.25, 0.5, 1, 1.5, 2] as const

export type GrassMode = 'off' | 'blades'
/** owner sees the patch by default (owner preview); anyone with ?grass=blades; ?grass=off hides it */
export function grassMode(search: string, owner: boolean): GrassMode {
  const q = new URLSearchParams(search).get('grass')
  if (q === 'off') return 'off'
  if (q === 'blades') return 'blades'
  return owner ? 'blades' : 'off'
}
/** the low-end knob: ?grassd=0.25|0.5|1|1.5|2 (anything else = 1) */
export function grassDensity(search: string): number {
  const v = Number(new URLSearchParams(search).get('grassd'))
  return (DENSITIES as readonly number[]).includes(v) ? v : 1
}

/** 0 outside the patch, 1 inside its soft edge */
export function patchWeight(x: number, z: number): number {
  const d = Math.hypot(x - PATCH.x, z - PATCH.z)
  if (d >= PATCH.r) return 0
  if (d <= PATCH.r - PATCH.edge) return 1
  return (PATCH.r - d) / PATCH.edge
}

/** one blade: a base quad and a tip triangle in local space (x across the blade, y = 0..1 up its length). 5 verts, 3 tris. */
export const BLADE_POS = new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.55, 0, 0.32, 0.55, 0, 0, 1, 0])
export const BLADE_IDX = [0, 1, 3, 0, 3, 2, 2, 3, 4]
export const BLADE_TRIS = BLADE_IDX.length / 3

/** integer hash -> [0,1) (cell coordinates + salt), so a cell always grows the same blade */
export function hash01(i: number, j: number, s: number): number {
  let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

/**
 * Lay the blades round (cx, cz): a jittered grid of cells (one blade a cell) inside LAY_R and the patch.
 * Writes 8 floats a blade into `out`: x, y, z, yaw, height, width, hue, patch weight. Returns the blade count.
 * `ground` answers the height (non-finite = no ground); `grows` says whether grass may root at a point (biome, path, settlement).
 */
export function layBlades(cx: number, cz: number, density: number, ground: (x: number, z: number) => number,
  grows: (x: number, z: number) => boolean, out: Float32Array, max = Math.floor(out.length / 8)): number {
  if (Math.hypot(cx - PATCH.x, cz - PATCH.z) > PATCH.r + LAY_R) return 0
  const cell = 1 / Math.sqrt(BASE_DENSITY * density)
  const i0 = Math.floor((cx - LAY_R) / cell), i1 = Math.ceil((cx + LAY_R) / cell)
  const j0 = Math.floor((cz - LAY_R) / cell), j1 = Math.ceil((cz + LAY_R) / cell)
  const r2 = LAY_R * LAY_R
  let n = 0
  for (let j = j0; j <= j1 && n < max; j++) for (let i = i0; i <= i1 && n < max; i++) {
    const x = (i + hash01(i, j, 1)) * cell, z = (j + hash01(i, j, 2)) * cell
    const dx = x - cx, dz = z - cz
    if (dx * dx + dz * dz > r2) continue
    const w = patchWeight(x, z)
    if (w <= 0 || !grows(x, z)) continue
    const y = ground(x, z)
    if (!Number.isFinite(y)) continue
    const o = n * 8
    out[o] = x; out[o + 1] = y - 0.02; out[o + 2] = z
    out[o + 3] = hash01(i, j, 3) * Math.PI * 2
    out[o + 4] = 0.32 + 0.3 * hash01(i, j, 4)
    out[o + 5] = 0.06 + 0.035 * hash01(i, j, 5)
    out[o + 6] = hash01(i, j, 6)
    out[o + 7] = w
    n++
  }
  return n
}

/** the trail: the last TRAIL_N footfalls (x, z, time), one each TRAIL_STEP metres walked; blades there lie flat and darken, then recover */
export const TRAIL_N = 12, TRAIL_STEP = 0.6, TRAIL_LIFE = 4
export function pushTrail(trail: Float32Array, head: number, x: number, z: number, t: number): number {
  trail[head * 3] = x; trail[head * 3 + 1] = z; trail[head * 3 + 2] = t
  return (head + 1) % TRAIL_N
}
