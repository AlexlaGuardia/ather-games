// ── BETA M286 s2: BAKED AMBIENT OCCLUSION in the code-built geometry. Zero runtime: no SSAO, no extra pass, no texture. At BUILD
// time each vertex colour is darkened where the piece meets the ground (a falloff over `radius` metres above `groundY`) and, a
// little, where its face looks down (undersides of crowns, rails, rock overhangs). The darkening is a WARM darker shade, never grey
// (art law: living things keep their colour): the multiplier at full occlusion keeps more red than blue, so saturation holds.
// One shared helper; every builder calls it once on its finished geometry. `?ao=0` turns it off (compare), `?ao=<0..1>` sets the
// strength (Alex's look call). Pure: no React, so tests build it.
import * as THREE from 'three'

/** the default strength (0 = off, 1 = the full warm multiplier at the ground line). Alex's look call: before/after sheet m286s2. */
export const AO_STRENGTH = 0.55
/** rgb multiplier at FULL occlusion: darker, and warmer (blue drops most), so a darkened face never reads grey */
export const AO_WARM: readonly [number, number, number] = [0.62, 0.5, 0.4]

export type AOOpts = {
  /** the ground line in the geometry's own frame (default 0: every builder stands its foot at y 0) */
  groundY?: number
  /** how far above the ground the contact shade reaches (metres, in the geometry's frame) */
  radius: number
  /** override the strength (default: aoStrength(), i.e. the URL or AO_STRENGTH) */
  strength?: number
  /** how much a face looking straight down darkens, 0..1 of the strength (default 0.3; 0 = ground contact only) */
  under?: number
  /** vertices to leave as they are (a gem's lit crystal, aGlow 1: only its rock base takes the shade) */
  skip?: (i: number) => boolean
}

/** `?ao=` parse: undefined = not set; 0 = off; a number is clamped to 0..1 */
export function parseAO(search: string): number | undefined {
  const m = /[?&]ao=([^&]*)/.exec(search); if (!m || m[1] === '') return undefined
  const v = Number(m[1]); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : undefined
}
/** the strength in force: the page URL's ?ao= or AO_STRENGTH (no window = server/tests: the constant) */
export function aoStrength(): number {
  try { if (typeof window !== 'undefined') return parseAO(window.location.search) ?? AO_STRENGTH } catch { /* no URL */ }
  return AO_STRENGTH
}

const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
/** 0..1 occlusion at a point: full at (and under) the ground line, gone at `radius` above it; plus the downward-face term */
export function aoAmount(y: number, ny: number, o: AOOpts): number {
  const ground = 1 - smooth((y - (o.groundY ?? 0)) / Math.max(1e-6, o.radius))
  const under = Math.max(0, -ny) * (o.under ?? 0.3)
  return Math.min(1, ground + under)
}

/** Darken `g`'s colour attribute in place (and return it). No colour attribute = untouched. Runs once per geometry (userData.ao). */
export function bakeAO<G extends THREE.BufferGeometry>(g: G, o: AOOpts): G {
  const s = o.strength ?? aoStrength()
  const col = g.getAttribute('color') as THREE.BufferAttribute | undefined
  if (!(s > 0) || !col || g.userData.ao !== undefined) return g
  if (!g.getAttribute('normal')) g.computeVertexNormals()
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal')
  for (let i = 0; i < pos.count; i++) {
    if (o.skip?.(i)) continue
    const a = aoAmount(pos.getY(i), nor.getY(i), o) * s
    if (a <= 0) continue
    col.setXYZ(i, col.getX(i) * (1 + (AO_WARM[0] - 1) * a), col.getY(i) * (1 + (AO_WARM[1] - 1) * a), col.getZ(i) * (1 + (AO_WARM[2] - 1) * a))
  }
  col.needsUpdate = true
  g.userData.ao = s
  try { if (typeof window !== 'undefined') { const w = window as unknown as { __bakeAO?: { strength: number; n: number } }; (w.__bakeAO ??= { strength: s, n: 0 }).n++ } } catch { /* probe only */ }
  return g
}
