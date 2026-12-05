// ── M448 THE PASSAGE UNDER ALEX'S SCULPT (Alex 12-05: "the passage need tlc its glitched under the map but still accesable") ──
// The Passage's bore (region.ts RegionTunnel: a centre line with the FLOOR height, exported 11-14) was cut for the exported
// hills: its floor met the road at both mouths. The World Builder sculpts the height grid (nyx v0075 raised the east mouth's
// ground from ~3.8 m to ~8.5 m), but the bore's floor stays where it was exported, so that mouth now opens ~4.7 m UNDER the
// ground: the road runs on at 8.5 m, the car drops into a pit at the portal, and the lining stops short with the terrain
// holed over it. Alex's terrain is never touched here; the bore meets it instead.
//
// fitBoreMouths: for each mouth, the ground the road reaches it on (heightAt a few metres out along the bore's axis); where
// the floor sits more than FIT_TOL off it, the floor is eased to it over a ramp (smoothstep, steepest added grade
// MAX_ADDED_GRADE, never more than MAX_RAMP_FRAC of the bore so the market's side door (cavern.ts, mid-bore) is not moved).
// Mutates the tunnel's pts' y IN PLACE, once, right after the published layer is applied and before anything reads the
// bore (tunnelAt / groundAt / boreAt read pts live; the cavern is built after). Idempotent: a fitted mouth is within tol.
// PURE (no three, no react).

import type { Region, RegionTunnel } from '../region'

export const FIT_TOL = 0.5                 // metres: a mouth this close to its road is left alone (the exported fit)
export const MAX_ADDED_GRADE = 0.07        // the ramp's steepest added slope (smoothstep peaks at 1.5 x rise / length)
export const MIN_RAMP = 30, MAX_RAMP_FRAC = 0.3
const OUT = [4, 8, 12]                     // metres out past the mouth, along the axis: where the road meets it

export interface MouthFit { tunnel: string; end: 0 | 1; was: number; to: number; rise: number; ramp: number }

const cum = (t: RegionTunnel) => { const c = [0]; for (let k = 1; k < t.pts.length; k++) c.push(c[k - 1] + Math.hypot(t.pts[k][0] - t.pts[k - 1][0], t.pts[k][1] - t.pts[k - 1][1])); return c }

/** the ground the road meets a mouth on: the median of heightAt a few metres out along the bore's axis */
export function mouthGround(R: Pick<Region, 'heightAt'>, t: RegionTunnel, end: 0 | 1): number {
  const p = t.pts, a = end === 0 ? p[0] : p[p.length - 1], b = end === 0 ? p[1] : p[p.length - 2]
  const L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ux = (a[0] - b[0]) / L, uz = (a[1] - b[1]) / L   // outward
  const hs = OUT.map(m => R.heightAt(a[0] + ux * m, a[1] + uz * m)).sort((x, y) => x - y)
  return hs[1]
}

/** Fit every bore's mouths to the ground the road reaches them on (in place). Returns what moved. */
export function fitBoreMouths(R: Pick<Region, 'heightAt' | 'meta'>): MouthFit[] {
  const out: MouthFit[] = []
  for (const t of R.meta.network?.tunnels ?? []) {
    if (t.pts.length < 2) continue
    const c = cum(t), len = c[c.length - 1]
    for (const end of [0, 1] as const) {
      const k0 = end === 0 ? 0 : t.pts.length - 1, was = t.pts[k0][2], to = mouthGround(R, t, end), rise = to - was
      if (!Number.isFinite(to) || Math.abs(rise) <= FIT_TOL) continue
      const ramp = Math.min(len * MAX_RAMP_FRAC, Math.max(MIN_RAMP, (1.5 * Math.abs(rise)) / MAX_ADDED_GRADE))
      for (let k = 0; k < t.pts.length; k++) {
        const d = end === 0 ? c[k] : len - c[k]                  // metres in from this mouth
        if (d >= ramp) continue
        const f = 1 - d / ramp, w = f * f * (3 - 2 * f)          // 1 at the mouth, 0 at the ramp's foot
        t.pts[k][2] += rise * w
      }
      out.push({ tunnel: t.id, end, was, to, rise, ramp })
    }
  }
  return out
}
