// ── M288: the low horizon wisps, the one cloud form canon allows in the open sky ─────────────
// Canon (athernyx 33ea370, world/ather.md Boundary, ruled by Alex + Magii 2026-11-29): "nothing else
// is in the sky, save one form: thin low cloud wisps near the horizon walls, never overhead; the
// open sky stays empty".
//
// The dome shader (day-night.tsx `wisps()`) builds its band mask FROM these numbers (interpolated
// into SKY_FRAG), so there is no hand-kept GLSL copy to drift. `up` is the view direction's y,
// i.e. sin(elevation): 0 at the horizon, 1 straight up.
//
// They sit just over the HorizonRing (cloud-edge.tsx M24, ~470 m out, its banks top out within a
// few degrees of the horizon): the ring is the wall, the wisps are its thin breath above it.
export const WISP = {
  /** Below this the ring (and the fog) own the view; the wisps start just above. */
  bottom: 0.015,
  /** How far the band takes to fade in above `bottom`. */
  rise: 0.05,
  /** Full strength until here (~7 deg), then the fade out begins. */
  peak: 0.12,
  /** EXACTLY zero from here up (~17.5 deg). Everything above is open sky, by construction. */
  top: 0.3,
  /** Max cover over the sky colour at density 1: thin, the sky shows through. */
  alpha: 0.55,
  /** Seconds for the field to turn once round the horizon: a slow even drift, never a scroll. */
  driftS: 3600,
} as const

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** The band mask the shader applies, 0..1 (same formula as the GLSL). */
export function wispBand(up: number): number {
  return smooth(WISP.bottom, WISP.bottom + WISP.rise, up) * (1 - smooth(WISP.peak, WISP.top, up))
}

/** Parse the `?wisps=` knob: off/0 = none (the shader skips the noise entirely), 0..2 = density. */
export function parseWisps(raw: string | null): number {
  if (raw === null || raw === '') return 1
  if (raw === 'off' || raw === 'none') return 0
  const n = Number(raw)
  return Number.isFinite(n) ? Math.min(2, Math.max(0, n)) : 1
}

/** The density this page starts with (the low-end knob). Default 1. */
export function wispDensity(): number {
  if (typeof window === 'undefined') return 1
  try { return parseWisps(new URLSearchParams(window.location.search).get('wisps')) } catch { return 1 }
}
