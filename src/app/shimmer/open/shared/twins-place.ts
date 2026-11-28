// M266 (Alex 11-28: the Twins "needs new sliders for the placement of each of the twins.. rn they are mashed together"): WHERE EACH
// GUN OF THE PAIR SITS, dialled on the bench (/shimmer/dev/guns, Twins). Each twin has its own offset (x right, y up, z back, metres)
// and turn (yaw about y, pitch about x, roll about z, radians), about its own grip. All zero = the pair as drawn before (the right gun
// at the grip, the left TWINS.gap to its left), so nothing moves until a slider does. Saved to this browser (TWINS_PLACE_KEY, a device
// key: keeper-local.test DEVICE_KEYS) and copied with "Copy values"; Jin bakes the numbers on Alex's word (TWINS_PLACE_BAKED). PURE.
// ⚠ The Twins are BENCH ONLY (gun-bench BENCH_ONLY_GUNS): nothing in the open world draws them yet. Whatever draws the pair (the bench
//   today, the two-gun rig when the Twins go live) composes it through placeTwins, so it reads the same numbers.
import type { Part } from './gun-kit'
import type { BuiltModel } from './gun-build'
import { TWINS } from './gun-kit-twins'

export interface TwinPlace { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }
export type TwinsPlace = { left: TwinPlace; right: TwinPlace }
export type TwinKey = keyof TwinPlace
export const TWIN_ZERO: TwinPlace = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }
export const TWIN_DIALS: { k: TwinKey; label: string; min: number; max: number; step: number }[] = [
  { k: 'x', label: 'x (right)', min: -0.2, max: 0.2, step: 0.002 },
  { k: 'y', label: 'y (up)', min: -0.15, max: 0.15, step: 0.002 },
  { k: 'z', label: 'z (back)', min: -0.2, max: 0.2, step: 0.002 },
  { k: 'yaw', label: 'yaw', min: -1.6, max: 1.6, step: 0.01 },
  { k: 'pitch', label: 'pitch', min: -1.6, max: 1.6, step: 0.01 },
  { k: 'roll', label: 'roll', min: -3.1, max: 3.1, step: 0.01 },
]
/** what everyone gets (Alex's pastes land here); empty = the pair as drawn before M266 */
export const TWINS_PLACE_BAKED: TwinsPlace = { left: { ...TWIN_ZERO }, right: { ...TWIN_ZERO } }

const clamp = (k: TwinKey, v: unknown, def: number): number => {
  const d = TWIN_DIALS.find(x => x.k === k)!, n = typeof v === 'number' && Number.isFinite(v) ? v : def
  return Math.max(d.min, Math.min(d.max, n))
}
/** a saved (or pasted) placement, both twins, every dial present and in range (a missing one = the baked number) */
export function cleanTwinsPlace(p: unknown): TwinsPlace {
  const o = (p && typeof p === 'object' ? p : {}) as Record<string, Record<string, unknown> | undefined>
  const side = (s: 'left' | 'right'): TwinPlace => Object.fromEntries(TWIN_DIALS.map(d => [d.k, clamp(d.k, o[s]?.[d.k], TWINS_PLACE_BAKED[s][d.k])])) as unknown as TwinPlace
  return { left: side('left'), right: side('right') }
}
export const isPlaceZero = (p: TwinsPlace) => (['left', 'right'] as const).every(s => TWIN_DIALS.every(d => p[s][d.k] === 0))

// ── saved on this browser ──
export const TWINS_PLACE_KEY = 'open:twins-place.v1'
export function loadTwinsPlace(): TwinsPlace {
  try { const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(TWINS_PLACE_KEY); return cleanTwinsPlace(raw ? JSON.parse(raw) : null) }
  catch { return cleanTwinsPlace(null) }
}
/** save (null = back to the baked placement: the key is removed) */
export function saveTwinsPlace(p: TwinsPlace | null): TwinsPlace {
  try { if (p) localStorage.setItem(TWINS_PLACE_KEY, JSON.stringify(cleanTwinsPlace(p))); else localStorage.removeItem(TWINS_PLACE_KEY) } catch { /* private window */ }
  return p ? cleanTwinsPlace(p) : cleanTwinsPlace(null)
}

/** how many of a built Twins model's parts are the RIGHT gun's (gun-build twinsKit puts the right gun first, the left after; the
 *  build dials map parts one to one and the Twins take no sight, so the split survives) */
export const RIGHT_PARTS = TWINS.right.parts.length

/** each twin's grip in the built model's frame (its pivot): the right gun's is the model's grip, the left's TWINS.gap to its left */
export function twinPivots(m: Pick<BuiltModel, 'grip' | 'parts'>, gapK = 1): { left: [number, number, number]; right: [number, number, number] } {
  const g = m.grip
  return { right: [g[0], g[1], g[2]], left: [g[0] - TWINS.gap * gapK, g[1], g[2]] }
}

/** the built Twins with each gun moved by its own dials. All zero = the very model passed in. `gapK` = the build's scale x width
 *  (how far the left grip sits from the right one in the built model). The right glove rides the right gun's grip, the left glove
 *  (the model's fore) the left gun's offset, so the hands follow their guns; turns move the gun, not the glove anchor. */
export function placeTwins<M extends BuiltModel>(m: M, p: TwinsPlace, gapK = 1): M {
  if (isPlaceZero(p)) return m
  const piv = twinPivots(m, gapK)
  const move = (part: Part, s: 'left' | 'right'): Part => {
    const t = p[s]
    if (TWIN_DIALS.every(d => t[d.k] === 0)) return part
    return { ...part, xf: { pivot: piv[s], offset: [t.x, t.y, t.z], yaw: t.yaw, pitch: t.pitch, roll: t.roll } }
  }
  const r = p.right, l = p.left
  return { ...m, parts: m.parts.map((q, i) => move(q, i < RIGHT_PARTS ? 'right' : 'left')),
    grip: [m.grip[0] + r.x, m.grip[1] + r.y, m.grip[2] + r.z], fore: [m.fore[0] + l.x, m.fore[1] + l.y, m.fore[2] + l.z] }
}

/** a point in a part's frame after its xf (the same order partGeometry applies: roll z, pitch x, yaw y, about the pivot, then offset) */
export function xfPoint(pt: [number, number, number], xf: NonNullable<Part['xf']>): [number, number, number] {
  let [x, y, z] = [pt[0] - xf.pivot[0], pt[1] - xf.pivot[1], pt[2] - xf.pivot[2]]
  const cr = Math.cos(xf.roll), sr = Math.sin(xf.roll); [x, y] = [x * cr - y * sr, x * sr + y * cr]
  const cp = Math.cos(xf.pitch), sp = Math.sin(xf.pitch); [y, z] = [y * cp - z * sp, y * sp + z * cp]
  const cy = Math.cos(xf.yaw), sy = Math.sin(xf.yaw); [x, z] = [x * cy + z * sy, -x * sy + z * cy]
  return [x + xf.pivot[0] + xf.offset[0], y + xf.pivot[1] + xf.offset[1], z + xf.pivot[2] + xf.offset[2]]
}
/** where each twin's parts sit on average (their centres, after their xf): the bench check reads it to see a dial move ONE twin */
export function twinCentres(m: Pick<BuiltModel, 'parts'>): { left: [number, number, number]; right: [number, number, number] } {
  const avg = (ps: Part[]): [number, number, number] => {
    const c = ps.map(q => (q.xf ? xfPoint(q.o, q.xf) : q.o)), n = c.length || 1
    return [0, 1, 2].map(i => Math.round(c.reduce((a, v) => a + v[i], 0) / n * 1e4) / 1e4) as [number, number, number]
  }
  return { right: avg(m.parts.slice(0, RIGHT_PARTS)), left: avg(m.parts.slice(RIGHT_PARTS)) }
}
