// BETA M409 s1 (sprites, 2026-12-03): MOVE SHAPE LAYERS, pure half (no three, no react: tsx tests it, the save route cleans
// with it). Alex 12-03: particles alone do not give moves enough room; TWO shapes, no more:
//  · RING  (shockwave): a flat glowing ring that grows from the impact point to `radius` over `grow` s, `thickness` wide, a bright
//          rim, fading out. `afterBeam` = it starts where the beam lands (on the target, `delay` s in). Where the move has an AREA in
//          the engine, THAT number is the radius (move-fx.ts shapeRadius): the ring is the hit area.
//  · DOME  (cloud): 8-12 soft billboard puffs in a dome, `radius`, lingering `duration` s, `churn` speed, `density` (puff count),
//          colour. A LOOK only: the gameplay behind it is the keeper cast's own (play3d/cast.ts `hides`, Hush / Monsoon Veil).
// ★ M409 s2 (Alex 12-04: "the cloud was for the keeper ... keep the spirits from having moves that would hinder the player in a
//   fight"): SPIRIT moves take the RING only, never a cloud (shapeKindsFor); KEEPER moves take either. No spirit move hides or blinds.
// Every knob is DECLARED (SHAPE_PARAMS) so the Move Workbench generates its sliders, like FX_PARAMS. A move entry with no `shape`
// plays exactly what it did before.

export const SHAPE_KINDS = ['ring', 'dome'] as const
export type ShapeKind = typeof SHAPE_KINDS[number]
export interface RingShape { kind: 'ring'; radius: number; grow: number; thickness: number; color: string; rim: number; fade: number; afterBeam: boolean; delay: number }
/** ★ M443 THE PUFF FAMILY (Alex 12-05 at the Move Bench, on Hush: "make it a family that we can adjust ... the puff sliders should
 *  let me control it like the motes"): the knobs of ONE soft puff, declared ONCE (PUFF_PARAMS) and carried by EVERY shape that draws
 *  puffs (PUFF_SHAPES): the cloud dome, and the same cloud laid along a LINE wall (puff + Line: a mist wall, puffLineSeat). The
 *  defaults are the numbers the dome shader had hard-coded, so a saved cloud with none of these keys looks exactly as it did.
 *  Sizes are in units of the shape's REACH: the dome's radius, or half a line's width. */
export interface PuffKnobs { puffSize: number; puffRange: number; rise: number; bob: number; drift: number; fadeIn: number; fadeOut: number; softness: number }
export interface DomeShape extends PuffKnobs { kind: 'dome'; radius: number; duration: number; churn: number; density: number; color: string; opacity: number }
export type MoveShape = RingShape | DomeShape
/** the shapes a move key may carry: `spirit:` = ring only (a spirit move never hinders the player: no cloud); `keeper:` = both */
export const shapeKindsFor = (key: string): readonly ShapeKind[] => key.startsWith('spirit:') ? ['ring'] : SHAPE_KINDS

type NumSpec = { key: string; kind: 'num' | 'int'; min: number; max: number; step: number; label: string }
type ColSpec = { key: 'color'; kind: 'color'; label: string }
type BoolSpec = { key: string; kind: 'bool'; label: string }
export type ShapeParamSpec = NumSpec | ColSpec | BoolSpec

export const DOME_MIN_PUFFS = 8, DOME_MAX_PUFFS = 24   // M443: up to 24 (a long mist line needs more than 12; Hush keeps its 12)
/** ★ M443: the puff knobs, declared once. Every shape in PUFF_SHAPES carries all of them (the bench builds their sliders). */
export const PUFF_PARAMS: readonly NumSpec[] = [
  { key: 'puffSize', kind: 'num', min: 0.1, max: 3, step: 0.05, label: 'puff size (x reach)' },
  { key: 'puffRange', kind: 'num', min: 0, max: 1, step: 0.01, label: 'puff size range (+/-)' },
  { key: 'rise', kind: 'num', min: 0, max: 2, step: 0.05, label: 'puff rise (m/s)' },
  { key: 'bob', kind: 'num', min: 0, max: 0.5, step: 0.01, label: 'puff bob (x reach)' },
  { key: 'drift', kind: 'num', min: 0, max: 1, step: 0.01, label: 'puff drift (x reach)' },
  { key: 'fadeIn', kind: 'num', min: 0, max: 3, step: 0.05, label: 'puff fade in (s)' },
  { key: 'fadeOut', kind: 'num', min: 0.05, max: 5, step: 0.05, label: 'puff fade out (s)' },
  { key: 'softness', kind: 'num', min: 0.25, max: 3, step: 0.05, label: 'puff softness' },
]
/** the puff defaults = the dome shader's old hard-coded numbers (size 0.9 x radius +/- 0.15, bob 0.05, in 0.35 s, out 0.8 s, (1-d^2)^2) */
export const PUFF_DEFAULTS: Readonly<PuffKnobs> = { puffSize: 0.9, puffRange: 0.15, rise: 0, bob: 0.05, drift: 0, fadeIn: 0.35, fadeOut: 0.8, softness: 1 }
/** every shape kind that draws puffs: each carries PUFF_PARAMS */
export const PUFF_SHAPES: readonly ShapeKind[] = ['dome']
/** every shape knob, declared with its bounds (the bench builds the sliders from this) */
export const SHAPE_PARAMS: Readonly<Record<ShapeKind, readonly ShapeParamSpec[]>> = {
  ring: [
    { key: 'radius', kind: 'num', min: 0.3, max: 12, step: 0.05, label: 'radius (m)' },
    { key: 'grow', kind: 'num', min: 0.05, max: 3, step: 0.05, label: 'grow (s)' },
    { key: 'thickness', kind: 'num', min: 0.02, max: 2, step: 0.01, label: 'thickness (m)' },
    { key: 'color', kind: 'color', label: 'colour' },
    { key: 'rim', kind: 'num', min: 0, max: 4, step: 0.05, label: 'rim brightness' },
    { key: 'fade', kind: 'num', min: 0.05, max: 3, step: 0.05, label: 'fade out (s)' },
    { key: 'afterBeam', kind: 'bool', label: 'after beam (starts where it lands)' },
    { key: 'delay', kind: 'num', min: 0, max: 2, step: 0.05, label: 'beam travel (s)' },
  ],
  dome: [
    { key: 'radius', kind: 'num', min: 0.5, max: 10, step: 0.05, label: 'radius (m)' },
    { key: 'duration', kind: 'num', min: 0.5, max: 20, step: 0.1, label: 'lingers (s)' },
    { key: 'churn', kind: 'num', min: 0, max: 3, step: 0.05, label: 'churn speed' },
    { key: 'density', kind: 'int', min: DOME_MIN_PUFFS, max: DOME_MAX_PUFFS, step: 1, label: 'puffs' },
    { key: 'color', kind: 'color', label: 'colour' },
    { key: 'opacity', kind: 'num', min: 0.05, max: 1, step: 0.01, label: 'opacity' },
    ...PUFF_PARAMS,
  ],
}

export const SHAPE_DEFAULTS: Readonly<{ ring: RingShape; dome: DomeShape }> = {
  ring: { kind: 'ring', radius: 2.5, grow: 0.45, thickness: 0.25, color: '#9fd8ff', rim: 1.6, fade: 0.5, afterBeam: true, delay: 0.25 },
  dome: { kind: 'dome', radius: 3, duration: 6, churn: 0.6, density: 10, color: '#e4eaef', opacity: 0.6, ...PUFF_DEFAULTS },
}

const HEX = /^#[0-9a-f]{6}$/i
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** untrusted -> an in-bounds shape, or undefined (no shape = the move plays as before). A bad field keeps its default. */
/** `key` (a move key) narrows the kinds to shapeKindsFor(key): a cloud on a spirit move is dropped. */
export function cleanShape(raw: unknown, key?: string): MoveShape | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  if (r.kind !== 'ring' && r.kind !== 'dome') return undefined
  if (key !== undefined && !shapeKindsFor(key).includes(r.kind)) return undefined
  const out = { ...SHAPE_DEFAULTS[r.kind] } as unknown as Record<string, unknown>
  for (const s of SHAPE_PARAMS[r.kind]) {
    const v = r[s.key]
    if (s.kind === 'num' || s.kind === 'int') { if (typeof v === 'number' && Number.isFinite(v)) out[s.key] = clamp(s.kind === 'int' ? Math.round(v) : v, s.min, s.max) }
    else if (s.kind === 'color') { if (typeof v === 'string' && HEX.test(v)) out.color = v.toLowerCase() }
    else if (typeof v === 'boolean') out[s.key] = v
  }
  return out as unknown as MoveShape
}

/** how long the shape plays (s), from its own start */
export const shapeLife = (s: MoveShape): number => s.kind === 'ring' ? s.grow + s.fade : s.duration
/** when the shape starts (s after the cast) */
export const shapeStart = (s: MoveShape): number => s.kind === 'ring' && s.afterBeam ? s.delay : 0

const ease = (k: number) => 1 - (1 - k) * (1 - k) * (1 - k)   // out-cubic: a shockwave bursts out, then slows
/** the ring at `t` s after the cast: its current radius (m) and alpha (0 before it starts and after it is gone).
 *  Grows 0 -> radius over `grow` (ease-out), then holds the radius while it fades over `fade`. The shader runs the same formula. */
export function ringAt(s: RingShape, radius: number, t: number): { r: number; a: number } {
  const a0 = t - shapeStart(s)
  if (a0 < 0 || a0 > s.grow + s.fade) return { r: 0, a: 0 }
  if (a0 <= s.grow) return { r: radius * ease(a0 / s.grow), a: 1 }
  return { r: radius, a: 1 - (a0 - s.grow) / s.fade }
}

/** the puffs' alpha envelope at `t`: a swell in over `fadeIn`, the linger, a soft fade over the last `fadeOut` s (M443 knobs;
 *  defaults 0.35 / 0.8 = the old fixed numbers). The GPU layer runs the same formula inline. */
export function puffAlpha(s: Pick<DomeShape, 'duration' | 'opacity' | 'fadeIn' | 'fadeOut'>, t: number): number {
  if (t < 0 || t > s.duration) return 0
  const inK = s.fadeIn > 0 ? Math.min(1, t / s.fadeIn) : 1, outK = Math.min(1, (s.duration - t) / Math.max(1e-3, s.fadeOut))
  return Math.min(inK, outK) * s.opacity
}
/** the dome's alpha envelope (kept name): puffAlpha */
export const domeAlpha = (s: DomeShape, t: number): number => puffAlpha(s, t)
/** ★ M443: a puff's diameter (m) at `t`, puff `i`: reach x (puffSize + puffRange x its breathing). The shader runs the same formula. */
export const puffDiameter = (k: Pick<PuffKnobs, 'puffSize' | 'puffRange'>, reach: number, t: number, i: number): number =>
  reach * (k.puffSize + k.puffRange * Math.sin(t * 0.9 + i * 1.7))

/** puff i of n in the dome, at rest (unit dome: x,z in [-1,1], y in [0,1]); golden-angle spread, alternate rings low/high.
 *  Deterministic (no rnd): the shader derives the same seat from the instance index. */
export function puffSeat(i: number, n: number): [number, number, number] {
  const a = i * 2.399, el = (0.1 + 0.75 * ((i * 5) % n) / Math.max(1, n - 1)) * Math.PI / 2
  const rr = Math.cos(el)
  return [Math.cos(a) * rr * 0.8, Math.sin(el) * 0.85, Math.sin(a) * rr * 0.8]
}

/** ★ M443 PUFF + LINE: puff i of n laid along a LINE wall `len` m long and `w` m wide, in the line's own frame (metres):
 *  [along, up, across]. Evenly spaced end to end (each one half a step in from the ends), alternately a little either side of
 *  the axis, raised so the puff's own body sits on the ground. Deterministic (the GPU layer rotates it onto the line's angle). */
export function puffLineSeat(i: number, n: number, len: number, w: number, puffSize = PUFF_DEFAULTS.puffSize): [number, number, number] {
  const k = n <= 1 ? 0.5 : (i + 0.5) / n, reach = w / 2
  return [-len / 2 + len * k, reach * puffSize * 0.5 * (0.8 + 0.4 * ((i * 7) % 3) / 2), (i % 2 ? 1 : -1) * reach * 0.25]
}
/** a line's REACH (the puff size unit): half its width */
export const lineReach = (w: number): number => w / 2

// ── where a dome stands (the bench's preview of the keeper hide: cast.ts owns the real rule) ──────────────────────────────
export interface Dome { x: number; z: number; radius: number }
export const inDome = (d: Dome, x: number, z: number): boolean => (x - d.x) ** 2 + (z - d.z) ** 2 <= d.radius * d.radius
