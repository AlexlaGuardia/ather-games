// ── BETA M285: STYLISED BLADE GRASS (Alex yes 11-29, serb #19868) · ★ s2 WILDS-WIDE + PUBLIC (Alex 11-29 / 11-30) ─────────────
// The look M284's numbers asked for: instanced SOLID blades (3 opaque triangles each, no alpha cards = no overdraw on the UHD 630),
// laid only round the keeper and fading to the ground beyond, swaying in the wind and bending away from the keeper in the vertex
// shader (blade-grass-view.tsx). Independent of ground-cover.tsx (plot-only, off by default: the two never meet). This file is PURE:
// the URL knobs, the auto step-down, the blade's shape and the deterministic lay (walking back finds the same blade). s1 laid it in
// one fixed patch; s2 lays it round the keeper ANYWHERE in the Wilds, on grassy ground only (the view's soil mask, cached a metre).
//
// One draw call whatever stands. Default density ~13k blades in the laid disc = ~40k tris (Wilds budget 400k, ~238k before).

/** blades stand to full height within FADE0 of the keeper and sink into the ground by FADE1 (shader, live keeper position) */
export const FADE0 = 7.5, FADE1 = 12
/** re-lay once the keeper has walked this far; the laid disc is FADE1 + RELAY so a blade is always fully sunk before it is dropped */
export const RELAY = 2
export const LAY_R = FADE1 + RELAY
/** blades per square metre at density 1 */
export const BASE_DENSITY = 22
export const MAX_BLADES = 30000
export const DENSITIES = [0.25, 0.5, 1, 1.5, 2] as const

/** ★ s2: what the ground under a blade is. 0 = no grass roots here (water, pond, rock, shore/sand, path, settlement, the Scald,
 *  the caverns, the void); otherwise the ground's colour family, which the blade fades to and takes its tint from. */
export const SOIL = { none: 0, meadow: 1, woods: 2 } as const
export type Soil = (typeof SOIL)[keyof typeof SOIL]

/** the mask's verdict from what the world says at a point: grass only on meadow / woods ground, outside the Scald and the caverns,
 *  above the water (sea, lake, painted pond) and off every path, settlement, fair and building (`cleared`) */
export function soilFor(biome: number, zone: string, wet: boolean, cleared: boolean): Soil {
  if (wet || cleared || zone === 'arid' || zone === 'caverns') return SOIL.none
  return biome === 2 ? SOIL.meadow : biome === 3 ? SOIL.woods : SOIL.none   // = wilds.ts BIOME.meadow / BIOME.woods (asserted in the test)
}

export type GrassMode = 'off' | 'blades'
/** ★ PINNED (Alex 11-30 05:44: "it doesnt look good as is since its only simulating the grass that would be around the player
 *  lets go ahead and roll the grass back and pin it"): OFF for everyone, owner included; reachable only with ?grass=blades.
 *  (s2 had it on for everyone, b85d3eba; s1 on for the owner.) Revisit only if a ring round the keeper can read right in a web game. */
export function grassMode(search: string): GrassMode {
  return new URLSearchParams(search).get('grass') === 'blades' ? 'blades' : 'off'
}
/** M310: the quality tier's say. An explicit ?grass=blades / ?grass=off is a pin and wins; otherwise the tier decides (High = on). */
export function tierGrassMode(search: string, tierGrass: boolean): GrassMode {
  const v = new URLSearchParams(search).get('grass')
  return v === 'blades' ? 'blades' : v === 'off' ? 'off' : tierGrass ? 'blades' : 'off'
}
/** the low-end knob: ?grassd=0.25|0.5|1|1.5|2 PINS the density (no auto step-down; the gauge runs use it); anything else = null */
export function grassDensity(search: string): number | null {
  const v = Number(new URLSearchParams(search).get('grassd'))
  return (DENSITIES as readonly number[]).includes(v) ? v : null
}

// ── ★ s2: the AUTO STEP-DOWN, so a UHD 630 or a phone never pays for grass blindly ──────────────────────────────────────────────
/** a low quality pick (gfx shadows 'off' or 'low') starts at half density */
export function startDensity(shadows: 'off' | 'low' | 'high'): number { return shadows === 'high' ? 1 : 0.5 }
/** sustained low fps: averaged over GOV_WINDOW s, below GOV_FPS = step down (halve, then off). Nothing is judged in the first
 *  GOV_WARM s (the Wilds streams in with hitches) or for GOV_WARM s after a step (let the cut show), and a hidden tab or a
 *  frame over GOV_MAX_DT (a stall, a tab switch) is not counted. It never steps back up in a session (no flicker). */
export const GOV_FPS = 30, GOV_WINDOW = 5, GOV_WARM = 8, GOV_MAX_DT = 0.5
export interface Gov { d: number; since: number; acc: number; frames: number; steps: number }
export const newGov = (d: number, now: number): Gov => ({ d, since: now, acc: 0, frames: 0, steps: 0 })
/** feed one frame (dt s, now s); returns the density to use (0 = off) */
export function govern(g: Gov, dt: number, now: number): number {
  if (g.d <= 0 || now - g.since < GOV_WARM || dt <= 0 || dt > GOV_MAX_DT) return g.d
  g.acc += dt; g.frames++
  if (g.acc < GOV_WINDOW) return g.d
  const fps = g.frames / g.acc
  g.acc = 0; g.frames = 0
  if (fps < GOV_FPS) { g.d = g.d > 0.25 ? g.d / 2 : 0; if (g.steps >= 1) g.d = 0; g.steps++; g.since = now }
  return g.d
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
 * Lay the blades round (cx, cz): a jittered grid of cells (one blade a cell) inside LAY_R, wherever `soil` says grass roots.
 * Writes 8 floats a blade into `out`: x, y, z, yaw, height, width, hue, soil. Returns the blade count.
 * `ground` answers the height (non-finite = no ground); `soil` answers SOIL (0 = bare: water, path, settlement, Scald ...).
 */
export function layBlades(cx: number, cz: number, density: number, ground: (x: number, z: number) => number,
  soil: (x: number, z: number) => number, out: Float32Array, max = Math.floor(out.length / 8)): number {
  if (!(density > 0)) return 0
  const cell = 1 / Math.sqrt(BASE_DENSITY * density)
  const i0 = Math.floor((cx - LAY_R) / cell), i1 = Math.ceil((cx + LAY_R) / cell)
  const j0 = Math.floor((cz - LAY_R) / cell), j1 = Math.ceil((cz + LAY_R) / cell)
  const r2 = LAY_R * LAY_R
  let n = 0
  for (let j = j0; j <= j1 && n < max; j++) for (let i = i0; i <= i1 && n < max; i++) {
    const x = (i + hash01(i, j, 1)) * cell, z = (j + hash01(i, j, 2)) * cell
    const dx = x - cx, dz = z - cz
    if (dx * dx + dz * dz > r2) continue
    const k = soil(x, z)
    if (!k) continue
    const y = ground(x, z)
    if (!Number.isFinite(y)) continue
    const o = n * 8
    out[o] = x; out[o + 1] = y - 0.02; out[o + 2] = z
    out[o + 3] = hash01(i, j, 3) * Math.PI * 2
    out[o + 4] = 0.32 + 0.3 * hash01(i, j, 4)
    out[o + 5] = 0.06 + 0.035 * hash01(i, j, 5)
    out[o + 6] = hash01(i, j, 6)
    out[o + 7] = k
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
