// ── M360 s5: THE ROOFTOP BOSS (graybox, ?tower=1; Alex 12-02 day plan 'survivors + boss graybox + STAIRS') ──────────────────────
// After the roof's wave (zone-roof.ts ROOF_HOLLOWS) is cleared, ONE boss rises on the roof. Stand-in: the existing Wilds champion
// (champion.ts + champ2 body, its fight brain, its bar), woken from a node that is no node of the world: `roofboss:<roof id>`.
//   - it is the ROOF HOLDER's to raise and run (zone-champ.ts champZone routes this id to the roof zone, so the M348 hand-over,
//     take-over and draw paths carry it unchanged); every other member draws it and sends their rounds to the holder
//   - drops none, writes nothing to any ledger (no spread / infection / tutorial): the page never hears its events
//   - one per cycle: once it has been up and is gone (fell, or sank home), the roof is DONE until the zone resets = nobody holds
//     the roof and no boss is up; then the next holder raises a fresh wave
// ★ PURE (no React, no three, no socket, no clock). Node test: roof-boss.test.ts.
import { roofWalk, type RoofZone } from './zone-roof'

export const ROOF_BOSS_PREFIX = 'roofboss:'
export const roofBossId = (roofId: string) => ROOF_BOSS_PREFIX + roofId
export const isRoofBoss = (node: string | undefined) => !!node && node.startsWith(ROOF_BOSS_PREFIX)
/** the roof zone id a boss id belongs to */
export const roofOfBoss = (node: string) => node.slice(ROOF_BOSS_PREFIX.length)

/** where it rises: the roof spot a rooftop Hollow may stand on nearest the roof's middle (never the stair hole, never a parapet) */
export function roofBossSpot(r: RoofZone): { x: number; z: number } {
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2
  let best = { x: cx, z: cz }, bd = Infinity
  for (let i = 0; i < r.nx; i++) for (let j = 0; j < r.nz; j++) {
    const x = r.x0 + (i + 0.5) * r.cell, z = r.z0 + (j + 0.5) * r.cell
    // clear of the hole and the edge by a body's width, not just a Hollow's
    if (!roofWalk(r, x, z) || !roofWalk(r, x - 3, z) || !roofWalk(r, x + 3, z) || !roofWalk(r, x, z - 3) || !roofWalk(r, x, z + 3)) continue
    const d = Math.hypot(x - cx, z - cz)
    if (d < bd) { bd = d; best = { x, z } }
  }
  return best
}

export type RoofPhase = 'wave' | 'boss' | 'done'
export interface RoofBossBook { seen: Set<string>; done: Set<string> }
export const newRoofBossBook = (): RoofBossBook => ({ seen: new Set(), done: new Set() })

export interface RoofNow {
  /** I hold the roof (the book's owner; alone: I stand on it) */
  holding: boolean
  /** anybody holds it */
  held: boolean
  /** its wave has been raised this cycle (by me or seen raised by its holder) */
  raised: boolean
  /** rooftop Hollows alive on this page, whoever runs them */
  alive: number
  /** the boss is on this page (mine or drawn) */
  up: boolean
  /** it fell on this page (champ-down heard / mine) */
  fell: boolean
}
export interface RoofStep { phase: RoofPhase; raise: boolean; wake: boolean; reset: boolean }

/** One frame of one roof's wave -> boss -> done. `raise` = top up the wave now (holder only), `wake` = raise the boss now (holder
 *  only), `reset` = the zone reset (forget the wave and the boss; the caller clears its fill + spent). */
export function stepRoofBoss(b: RoofBossBook, roofId: string, s: RoofNow): RoofStep {
  if (!s.held && !s.up) {   // nobody on it: the zone resets
    const had = s.raised || s.fell || b.seen.has(roofId) || b.done.has(roofId)
    b.seen.delete(roofId); b.done.delete(roofId)
    return { phase: 'wave', raise: false, wake: false, reset: had }
  }
  if (s.up) { b.seen.add(roofId); return { phase: 'boss', raise: false, wake: false, reset: false } }
  if (s.fell || b.seen.has(roofId) || b.done.has(roofId)) { b.done.add(roofId); b.seen.delete(roofId); return { phase: 'done', raise: false, wake: false, reset: false } }
  if (s.raised && s.alive === 0) return { phase: 'wave', raise: false, wake: s.holding, reset: false }   // the wave is cleared
  return { phase: 'wave', raise: s.holding, wake: false, reset: false }
}
