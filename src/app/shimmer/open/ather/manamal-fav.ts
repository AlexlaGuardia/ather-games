// ── THE FAV ON THE GREEN (BETA M273 s2; Magii RULED 11-29 #19813, athernyx 3d0ede6) ──
// The keeper's fav Mana'mal (shared/companion.ts › favCompanion) idles on the centre Green: VISITING, never settling (no pen,
// bed or house: M273 guard 3). It wanders a ring round the gate, inside the kerb, and never into a keep-out: the gate, its
// trunks, the Chordstone, the lamps and the landing spots (world/green-builder.ts › GREEN_KEEP_OUTS, world-M272's list, read
// not copied) nor a published piece of the Green's scenery (a tree's footprint). Walk to a spot, stand a while, pick another.
// PURE (no three, no React): manamal-fav-view.tsx draws it; manamal-fav.test.ts.
import { GATE } from './plot'
import { GREEN_KEEP_OUTS } from '../../world/green-builder'

export interface Disc { x: number; z: number; r: number }
/** Jin's numbers: the ring round the gate (m; the kerb stands at 11), its body, its stroll, how long it stands */
export const FAV = { rMin: 4.4, rMax: 9.4, bodyR: 0.45, walkV: 0.8, idleMin: 3, idleMax: 9, hop: 5, tries: 48 } as const
export const GREEN_DISCS: readonly Disc[] = GREEN_KEEP_OUTS.map(o => ({ x: o.x, z: o.z, r: o.r }))

/** may its body stand here: inside the ring round the gate, clear of every keep-out and scenery footprint */
export function favClear(x: number, z: number, extra: readonly Disc[] = []): boolean {
  const d = Math.hypot(x - GATE.x, z - GATE.z)
  if (!(d >= FAV.rMin && d <= FAV.rMax)) return false
  for (const o of GREEN_DISCS) if (Math.hypot(x - o.x, z - o.z) < o.r + FAV.bodyR) return false
  for (const o of extra) if (Math.hypot(x - o.x, z - o.z) < o.r + FAV.bodyR) return false
  return true
}
/** every point of the straight walk is clear (0.25 m steps) */
export function walkClear(ax: number, az: number, bx: number, bz: number, extra: readonly Disc[] = []): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25))
  for (let i = 0; i <= n; i++) { const u = i / n; if (!favClear(ax + (bx - ax) * u, az + (bz - az) * u, extra)) return false }
  return true
}
/** a fresh spot on the ring: from `from`, within a short stroll with a clear walk there; with no `from`, anywhere clear */
export function pickSpot(rand: () => number, extra: readonly Disc[] = [], from?: { x: number; z: number }): { x: number; z: number } | null {
  for (let k = 0; k < FAV.tries; k++) {
    let x: number, z: number
    if (from) { const a = rand() * Math.PI * 2, r = 1 + rand() * (FAV.hop - 1); x = from.x + Math.cos(a) * r; z = from.z + Math.sin(a) * r }
    else { const a = rand() * Math.PI * 2, r = FAV.rMin + rand() * (FAV.rMax - FAV.rMin); x = GATE.x + Math.cos(a) * r; z = GATE.z + Math.sin(a) * r }
    if (!favClear(x, z, extra)) continue
    if (from && !walkClear(from.x, from.z, x, z, extra)) continue
    return { x, z }
  }
  return null
}

export interface Fav { x: number; z: number; tx: number; tz: number; wait: number; speed: number; yaw: number }
/** where it starts (a clear spot; null = the Green has no room at all) */
export function startFav(rand: () => number, extra: readonly Disc[] = []): Fav | null {
  const s = pickSpot(rand, extra)
  return s ? { x: s.x, z: s.z, tx: s.x, tz: s.z, wait: FAV.idleMin * rand(), speed: 0, yaw: rand() * Math.PI * 2 } : null
}
/** one frame (dt s, the frame clock): stand out its wait, then stroll to the next spot; a step that would leave clear ground is
 *  never taken (a new spot instead), so it cannot end up in a keep-out even if the scenery changes under it */
export function stepFav(m: Fav, dt: number, rand: () => number, extra: readonly Disc[] = []): Fav {
  if (!favClear(m.x, m.z, extra)) return startFav(rand, extra) ?? m   // a piece was published where it stood: it is elsewhere next
  const n = { ...m }
  if (n.wait > 0) { n.wait -= dt; n.speed = 0; if (n.wait <= 0) { const s = pickSpot(rand, extra, n); if (s) { n.tx = s.x; n.tz = s.z } else n.wait = FAV.idleMin } return n }
  const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz)
  if (d < 0.05) { n.wait = FAV.idleMin + rand() * (FAV.idleMax - FAV.idleMin); n.speed = 0; return n }
  const s = Math.min(d, FAV.walkV * dt), x = n.x + (dx / d) * s, z = n.z + (dz / d) * s
  if (!favClear(x, z, extra)) { n.tx = n.x; n.tz = n.z; n.wait = 0.5; n.speed = 0; return n }
  n.x = x; n.z = z; n.speed = FAV.walkV; n.yaw = Math.atan2(-dx, -dz)   // the nose is -z
  return n
}
