// Vault's distant ridge line (M480), shared by the run canvas and the title backdrop (M470 s2).
import { VW } from './vault'

export function ridgeY(u: number, base: number, amp: number): number {
  return base - amp * (0.55 + 0.3 * Math.sin(u * 0.011) + 0.15 * Math.sin(u * 0.037 + 1.7))
}

// closed (bottom > 0): the fill shape down to `bottom`; open (bottom 0): just the crest line, for the rim stroke
export function drawRidge(ctx: CanvasRenderingContext2D, scroll: number, base: number, amp: number, bottom: number) {
  const STEP = 24
  const u0 = Math.floor(scroll / STEP) * STEP
  ctx.beginPath()
  if (bottom > 0) ctx.moveTo(u0 - scroll - STEP, bottom)
  else ctx.moveTo(u0 - scroll - STEP, ridgeY(u0 - STEP, base, amp))
  for (let u = u0 - STEP; u - scroll <= VW + STEP; u += STEP) ctx.lineTo(u - scroll, ridgeY(u, base, amp))
  if (bottom > 0) { ctx.lineTo(VW + STEP * 2, bottom); ctx.closePath() }
}

// M470 s2: the title backdrop's geometry (canvas units, VW x VH). The title card's own ground lip sits at
// ~y 139 (card.webp); the run's ridges (bases 150 / 172, fade 206, lip 212) are lifted so they stand in the
// empty top band and fade out a few px above the card's lip, like they fade above the run's ground.
export const TITLE_HORIZON = 139
export const TITLE_RIDGE_LIFT = 212 - TITLE_HORIZON + 18 // the run's lip (TOP_BASE 212) onto the card's lip, then a touch higher
export const TITLE_FAR = { base: 150 - TITLE_RIDGE_LIFT, amp: 34 }
export const TITLE_NEAR = { base: 172 - TITLE_RIDGE_LIFT, amp: 20 }
export const TITLE_FADE = 206 - TITLE_RIDGE_LIFT
// the one slow drift (px/s); 0 under reduced motion
export const TITLE_DRIFT_FAR = 3
export const TITLE_DRIFT_NEAR = 8

// the crest's extent over a long span: [highest y, lowest y]
export function crestRange(base: number, amp: number, span = 4000): [number, number] {
  let lo = Infinity, hi = -Infinity
  for (let u = 0; u < span; u += 3) { const y = ridgeY(u, base, amp); if (y < lo) lo = y; if (y > hi) hi = y }
  return [lo, hi]
}
