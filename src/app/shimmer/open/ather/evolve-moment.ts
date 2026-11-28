// BETA M254 s1 (sprites, 2026-11-28): THE EVOLUTION MOMENT. Alex 11-28: when a base form evolves, one visually appealing moment
// (glow builds / a light shell / a burst, the base swaps to the new form at the peak), then she is LOCKED in the new form.
// This file is the moment's clock + store, PURE (no React, no three): evolve-fx.tsx draws it, spirit-model.tsx holds her old look
// until the peak. A moment is begun ONLY by the two places her save flips her form (spirit-talk.tsx feedSpirit + the panel's
// settleForm), never by a load: a reload draws her new form with no replay (the store is memory only, nothing saved).
// M255 (4ff7eebe) keeps holding: past the peak every drawer shows whatever keeperSpiritLook says (her form), for good.
// The probe: window.__evolveMoment = { plays: {id: n}, swaps: {id: n}, frames: {id: n}, phase: {id: phase} }.

/** the beats, in seconds from the start: the shell builds round her, the PEAK (flash + the swap), the burst, she settles */
export const EVOLVE = { build: 1.3, burst: 0.55, settle: 0.85 } as const
export const EVOLVE_PEAK = EVOLVE.build
export const EVOLVE_TOTAL = EVOLVE.build + EVOLVE.burst + EVOLVE.settle
export type EvolvePhase = 'build' | 'burst' | 'settle' | 'done'

type Moment = { id: string; at: number; el: string | null }
const moments = new Map<string, Moment>()
const subs = new Set<() => void>()
// the look strip's hook (scripts/m254-evolve-anim-check.mts --strip): window.__evolveNow pins the moment's clock so a slow
// (swiftshader) browser can shoot each beat; unset = the real clock. window.__evolveMoment.bump() re-renders the drawers after a step.
const now = () => { const w = typeof window !== 'undefined' ? (window as unknown as { __evolveNow?: unknown }).__evolveNow : undefined
  return typeof w === 'number' ? w : typeof performance !== 'undefined' ? performance.now() : Date.now() }

type Probe = { plays: Record<string, number>; swaps: Record<string, number>; frames: Record<string, number>; phase: Record<string, EvolvePhase>; bump?: () => void }
let srvProbe: Probe | null = null
export const evolveProbe = (): Probe => {
  if (typeof window === 'undefined') return (srvProbe ??= { plays: {}, swaps: {}, frames: {}, phase: {} })
  const w = window as unknown as { __evolveMoment?: Probe }
  return (w.__evolveMoment ??= { plays: {}, swaps: {}, frames: {}, phase: {}, bump: () => { for (const f of subs) f() } })
}

/** `?evofx=0` = no moment (the swap is instant, as before M254) */
let off: boolean | null = null
const disabled = () => (off ??= typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('evofx') === '0')

/** her save just flipped her form (base -> `el`): play the moment once. Call BEFORE the save write, so the re-render it causes
 *  already sees the moment and keeps her old look up to the peak. A second call while one plays is ignored. */
export function beginEvolve(id: string, el: string | null, at = now()): boolean {
  if (disabled() || !id) return false
  const m = moments.get(id)
  if (m && at - m.at < EVOLVE_TOTAL * 1000) return false
  moments.set(id, { id, at, el })
  const p = evolveProbe(); p.plays[id] = (p.plays[id] ?? 0) + 1; p.phase[id] = 'build'
  for (const f of subs) f()
  return true
}

/** seconds into her moment, or null when none plays (never begun, or over) */
export function evolveT(id: string | undefined, at = now()): number | null {
  if (!id) return null
  const m = moments.get(id)
  if (!m) return null
  const t = (at - m.at) / 1000
  if (t >= EVOLVE_TOTAL) { moments.delete(id); evolveProbe().phase[id] = 'done'; return null }
  return t
}
export const evolveEl = (id: string | undefined): string | null => (id ? moments.get(id)?.el ?? null : null)

export function phaseAt(t: number | null): EvolvePhase {
  if (t == null || t >= EVOLVE_TOTAL) return 'done'
  if (t < EVOLVE.build) return 'build'
  if (t < EVOLVE.build + EVOLVE.burst) return 'burst'
  return 'settle'
}

/** her old look stays up while the shell builds; the swap is at the peak */
export const holdsOldLook = (t: number | null): boolean => t != null && t < EVOLVE_PEAK

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => { const c = clamp01(x); return c * c * (3 - 2 * c) }

/** the look of the moment at t (pure numbers evolve-fx.tsx draws):
 *  shell  = the light shell's size (x her height) + opacity: grows and closes round her, bursts outward and fades
 *  core   = the white flash at the peak (0..1)
 *  ring   = the burst ring's size (x her height) + opacity
 *  body   = her model's scale: a shiver + a shrink into the shell, then the new form springs out (overshoot) and settles at 1
 *  motes  = the motes' pull (1 = far out, 0 = at her heart) while the shell builds; they fall loose after */
export function evolveLook(t: number) {
  const b = clamp01(t / EVOLVE.build), u = clamp01((t - EVOLVE.build) / EVOLVE.burst), s = clamp01((t - EVOLVE.build - EVOLVE.burst) / EVOLVE.settle)
  const building = t < EVOLVE.build
  const shellR = building ? 0.75 + 0.25 * smooth(b) : 1 + 1.6 * smooth(u)
  const shellO = building ? 0.85 * smooth(b * 1.15) : 0.85 * (1 - smooth(u))
  const core = building ? Math.pow(b, 6) : 1 - smooth(u * 1.6)
  const ringR = building ? 0 : 0.4 + 2.6 * smooth(u + s * 0.4)
  const ringO = building ? 0 : (1 - smooth(u * 0.6 + s * 0.8)) * 0.9
  const shiver = building ? Math.sin(t * 38) * 0.03 * b : 0
  const body = building ? 1 - 0.18 * smooth(b) + shiver
    : u < 1 ? 0.7 + 0.42 * smooth(u)                                // springs out of the burst
    : 1.12 - 0.12 * smooth(s)                                        // the overshoot settles at 1
  const motes = building ? 1 - smooth(b) : 0
  const glow = building ? smooth(b) : 1 - smooth(u * 0.5 + s * 0.7)  // her own brightness lift (the element's light on her)
  return { shellR, shellO, core, ringR, ringO, body, motes, glow, building }
}

export function subscribeEvolve(f: () => void): () => void { subs.add(f); return () => { subs.delete(f) } }
/** tests only */
export function _resetEvolve() { moments.clear(); subs.clear(); off = null; srvProbe = null }
