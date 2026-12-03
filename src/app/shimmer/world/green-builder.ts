// ── THE HOME GREEN AS A BUILDER MAP (BETA M272 s1b, hub 11-29: "Green Creative map before more trees") ──
// The Glade's trick (glade-builder.ts), the Dash floor's size (dash-builder.ts): ONE virtual tile laid over the keeper's Green, the
// same shape a Wilds tile has, so the World Builder's whole engine (Fly, Scenery mode, the draft store, publish / roll back) works on
// it unchanged. The Green stands at plot.ts GATE (-D, D) in EVERY keeper's frame (cluster.ts: each sees it to their south-west), so
// one layer in that frame is the same Green for every keeper, solo or in a cluster, at home or visiting.
// SCENERY ONLY: the game reads the layer's `props` (the decor Alex places: Pearlwood first, M272 s2) and nothing else; the Green's
// ground is the meadow's, fixed. The gate, the Chordstone, the lamps and the landing spots (M188 / M208) are KEEP-OUTS: the editor
// refuses a piece over one and the game drops it, so nothing ever buries them or stands where a keeper lands. Pure; green-builder.test.ts.
import type { BrushTile } from '../open/ather/wilds-edits'
import { clusterFrame, clusterGround } from '../open/ather/cluster'
import { plotHeightAt, GATE, CHORDSTONE, GATE_TRUNKS, GATE_TRUNK_R, GREEN_LAMPS } from '../open/ather/plot'
import { QUARTER_SPOTS, FREE_SPOTS } from '../open/ather/green-landing'
import { cleanProps, type Prop } from './builder-props'
import { SCENERY_BY, placeableOn } from '../open/ather/scenery'
import { cleanGroundPaint, GP_CELL, type GroundPaint } from '../open/ather/ground-paint'   // M367 s2

export const GREEN_LAYER_TILE = 'green'
export const GREEN_CELL = 2
export const GREEN_N = 65                                  // 64 cells x 2 m = 128 m: the Green's square (64 m) and the meadow round it
export const GREEN_SIZE = (GREEN_N - 1) * GREEN_CELL
export const GREEN_TILE_CENTER = { x: GATE.x, z: GATE.z }
/** no sea on the Green: the editor's water line sits far under the meadow */
export const GREEN_WATER_Y = -20
export const GREEN_BRUSH_TILE: BrushTile = { name: GREEN_LAYER_TILE, ox: GREEN_TILE_CENTER.x, oz: GREEN_TILE_CENTER.z, nx: GREEN_N, nz: GREEN_N, cell: GREEN_CELL, sizeX: GREEN_SIZE, sizeZ: GREEN_SIZE }

/** the Green's ground as a solo keeper walks it (my island + the meadow round the square; a mate's island never reaches this tile) */
const SOLO = clusterFrame(null, [])
export function greenGround(x: number, z: number): number { return Math.max(plotHeightAt(x, z), clusterGround(SOLO, x, z)) }

/** the bare Green: the meadow's heights at every vertex (the editor's Base shape); a vertex with no ground is flagged (none expected) */
export function sampleGreenBase(ground: (x: number, z: number) => number = greenGround): { h: Float32Array; voidV: Uint8Array; voided: Uint8Array } {
  const h = new Float32Array(GREEN_N * GREEN_N), voidV = new Uint8Array(GREEN_N * GREEN_N), voided = new Uint8Array((GREEN_N - 1) * (GREEN_N - 1))
  for (let j = 0; j < GREEN_N; j++) for (let i = 0; i < GREEN_N; i++) {
    const x = GREEN_TILE_CENTER.x - GREEN_SIZE / 2 + i * GREEN_CELL, z = GREEN_TILE_CENTER.z - GREEN_SIZE / 2 + j * GREEN_CELL, y = ground(x, z)
    if (Number.isFinite(y)) h[j * GREEN_N + i] = y; else { h[j * GREEN_N + i] = GREEN_WATER_Y - 10; voidV[j * GREEN_N + i] = 1 }
  }
  return { h, voidV, voided }
}

// ── the keep-outs: what M188 / M208 stand on the Green, as discs (m) a piece's footprint may not enter ──
export interface KeepOut { name: string; x: number; z: number; r: number }
/** the gate's ring + its two grown trunks (side ±2.5 m, plot.ts GATE_TRUNKS) */
export const GATE_KEEP_R = 3.4
export const CHORDSTONE_KEEP_R = 1.4
export const LAMP_KEEP_R = 0.7
/** a landing spot: room for the keeper to stand (green-landing.ts: home, the three mates' sides, the four free spots) */
export const LANDING_KEEP_R = 1.5
export const GREEN_KEEP_OUTS: readonly KeepOut[] = [
  { name: 'the gate', x: GATE.x, z: GATE.z, r: GATE_KEEP_R },
  ...GATE_TRUNKS.map(t => ({ name: 'the gate', x: t.x, z: t.z, r: GATE_TRUNK_R + 0.3 })),
  { name: 'the Chordstone', x: CHORDSTONE.x, z: CHORDSTONE.z, r: CHORDSTONE_KEEP_R },
  ...GREEN_LAMPS.map(l => ({ name: 'a lamp', x: l.x, z: l.z, r: LAMP_KEEP_R })),
  ...[...Object.values(QUARTER_SPOTS), ...FREE_SPOTS].map(s => ({ name: 'a landing spot', x: s.x, z: s.z, r: LANDING_KEEP_R })),
]
/** a piece's footprint: a disc round its middle, half its widest side at its scale (a tree's crown counts: a canopy over the gate buries it) */
export function footprintR(p: Pick<Prop, 'k' | 's'>): number {
  const K = SCENERY_BY.get(p.k); if (!K) return 0
  return (Math.max(K.w, K.d) / 2) * (p.s || 1)
}
/** what this piece would stand on (the keep-out's name), or null = clear */
export function greenKeepOut(p: Pick<Prop, 'k' | 's' | 'x' | 'z'>): string | null {
  const r = footprintR(p)
  for (const o of GREEN_KEEP_OUTS) if (Math.hypot(p.x - o.x, p.z - o.z) < o.r + r) return o.name
  return null
}
/** inside the Green's tile (every corner of the footprint's square) */
export function onGreenTile(p: Pick<Prop, 'k' | 's' | 'x' | 'z'>): boolean {
  const r = footprintR(p), h = GREEN_SIZE / 2
  return Math.abs(p.x - GREEN_TILE_CENTER.x) + r <= h && Math.abs(p.z - GREEN_TILE_CENTER.z) + r <= h
}
/** why the editor refuses this piece on the Green (a line for its status), or null */
export function greenRefusal(p: Pick<Prop, 'k' | 's' | 'x' | 'z'>): string | null {
  const label = SCENERY_BY.get(p.k)?.label ?? 'that piece'
  if (!onGreenTile(p)) return `${label}: off the Green`
  const o = greenKeepOut(p); return o ? `${label}: too close to ${o}` : null
}
/** the PUBLISHED Green layer (GET /shimmer/open/green-edits): its pieces, cleaned the builder's way, only what the Green takes, never
 *  one on a keep-out or off the tile (a hand-edited file is simply not drawn there) */
export function greenPublishedProps(raw: unknown): Prop[] {
  return cleanProps(raw).filter(p => placeableOn('green', p.k) && onGreenTile(p) && !greenKeepOut(p))
}
/** M367 s2: the PUBLISHED Green's comic-ground paint (the World Builder's Paint brush on map 'green'), cleaned, only the cells whose
 *  centre lies on the Green's tile (a hand-edited cell anywhere else is simply not sent: the plot round it is not this layer's) */
export function greenPublishedPaint(raw: unknown): GroundPaint {
  const x0 = GREEN_TILE_CENTER.x - GREEN_SIZE / 2, z0 = GREEN_TILE_CENTER.z - GREEN_SIZE / 2, out: GroundPaint = {}
  for (const [k, v] of Object.entries(cleanGroundPaint(raw))) {
    const u = k.indexOf('_'), cx = (+k.slice(0, u) + 0.5) * GP_CELL, cz = (+k.slice(u + 1) + 0.5) * GP_CELL
    if (cx >= x0 && cx <= x0 + GREEN_SIZE && cz >= z0 && cz <= z0 + GREEN_SIZE) out[k] = v
  }
  return out
}
