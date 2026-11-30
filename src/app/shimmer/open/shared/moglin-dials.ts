// THE MOGLIN DIALS (BETA M303 s1, Alex 11-29: "hook up the moglin bench so that we can tweak these a bit ... settle on one style
// that all npcs follow"). Pure. Every Moglin is ONE body since M299 s4 (moglin-figure.ts); these dials tune that body for every
// Moglin at once: the Glade's five in their looks and every plain coat. The owner moves them on the Moglin Bench (dev/moglins)
// and saves them to moglin-dials.json through /shimmer/save-moglin-dials.
// ★ DEFAULTS ARE TODAY'S BODY EXACTLY: a multiplier at 1 and an offset at 0 leave every vertex where it was (the M299 s4 geometry
//   pins in moglin-figure.test.ts hold at the defaults), so an empty file changes nothing.
// ★ SHAPE, NEVER DENSITY: a dial moves vertices or joints; no dial changes a segment count, so the triangle count stays M299 s4's.
// Two kinds: `shape` dials are baked into the geometry when a figure is built (moglin-figure.ts reads them); `joint` dials scale
// / turn / lift the rig's joint groups at draw time (moglin-model.tsx), which the skinned meshes follow.
// ⚠ A SAVE IS LIVE IN THE GAME AT THE NEXT DEPLOY (the JSON is imported by the bundle); the bench reads the file live.
import saved from './moglin-dials.json'

export type MoglinDialKind = 'shape' | 'joint'
export interface MoglinDial { key: string; label: string; kind: MoglinDialKind; min: number; max: number; step: number; def: number; note: string }

/** every dial, in the bench's order. `def` is today's body. */
export const MOGLIN_DIALS = [
  // ── head + face ──
  { key: 'head', label: 'Head size', kind: 'joint', min: 0.7, max: 1.4, step: 0.01, def: 1, note: 'the head, face and ears together' },
  { key: 'headLift', label: 'Neck', kind: 'joint', min: -0.06, max: 0.08, step: 0.002, def: 0, note: 'm, the head up / down on the body' },
  { key: 'eye', label: 'Eye size', kind: 'shape', min: 0.6, max: 1.4, step: 0.01, def: 1, note: 'the eyes and their pale surround' },
  { key: 'eyeGap', label: 'Eye spacing', kind: 'shape', min: -0.15, max: 0.2, step: 0.005, def: 0, note: 'each eye round the head from the middle' },
  { key: 'eyeLift', label: 'Eye height', kind: 'shape', min: -0.15, max: 0.15, step: 0.005, def: 0, note: 'the eyes up / down the face' },
  { key: 'muzzle', label: 'Muzzle', kind: 'shape', min: 0, max: 3, step: 0.05, def: 1, note: '0 = a flat face, more = a longer snout (the nose and mouth ride it)' },
  { key: 'ear', label: 'Ear size', kind: 'joint', min: 0.5, max: 1.6, step: 0.01, def: 1, note: '' },
  { key: 'earAngle', label: 'Ear spread', kind: 'joint', min: -0.6, max: 0.6, step: 0.01, def: 0, note: 'rad, more = ears out to the side, less = upright' },
  // ── body + limbs ──
  { key: 'girth', label: 'Body girth', kind: 'shape', min: 0.8, max: 1.3, step: 0.01, def: 1, note: 'the torso round; clothes, arms and legs follow it' },
  { key: 'belly', label: 'Belly patch', kind: 'shape', min: 0.5, max: 1.5, step: 0.01, def: 1, note: 'the cream belly, side to side (plain coats)' },
  { key: 'armLen', label: 'Arm length', kind: 'joint', min: 0.6, max: 1.6, step: 0.01, def: 1, note: '' },
  { key: 'armW', label: 'Arm thickness', kind: 'joint', min: 0.6, max: 1.6, step: 0.01, def: 1, note: '' },
  { key: 'legLen', label: 'Leg length', kind: 'joint', min: 0.6, max: 1.8, step: 0.01, def: 1, note: 'the body rides up with them; feet stay on the ground' },
  { key: 'legW', label: 'Leg thickness', kind: 'joint', min: 0.6, max: 1.6, step: 0.01, def: 1, note: '' },
  // ── the line ──
  { key: 'ink', label: 'Outline', kind: 'shape', min: 0.3, max: 2.5, step: 0.05, def: 1, note: 'the ink hull thickness, every part' },
] as const satisfies readonly MoglinDial[]

export type MoglinDialKey = typeof MOGLIN_DIALS[number]['key']
export type MoglinDials = Record<MoglinDialKey, number>
export const DEFAULT_MOGLIN_DIALS: MoglinDials = Object.fromEntries(MOGLIN_DIALS.map(d => [d.key, d.def])) as MoglinDials

/** saved dials, clamped field by field: unknown keys dropped, a missing / bad field takes the default. Never throws. */
export function cleanMoglinDials(raw: unknown): MoglinDials {
  const out = { ...DEFAULT_MOGLIN_DIALS }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const o = raw as Record<string, unknown>
  for (const d of MOGLIN_DIALS) {
    const n = o[d.key]
    if (typeof n === 'number' && Number.isFinite(n)) out[d.key] = Math.min(d.max, Math.max(d.min, n))
  }
  return out
}
/** only the dials that differ from today's body (what the file stores), in dial order */
export function changedMoglinDials(d: MoglinDials): Partial<MoglinDials> {
  const out: Partial<MoglinDials> = {}
  for (const k of MOGLIN_DIALS) if (Math.abs(d[k.key] - k.def) > 1e-9) out[k.key] = d[k.key]
  return out
}
/** the shape dials only, as a cache key (a joint dial never rebuilds geometry) */
export const shapeKey = (d: MoglinDials) => MOGLIN_DIALS.filter(k => k.kind === 'shape').map(k => d[k.key]).join(',')

// ── the live set: the saved file in the game; the bench swaps it while the owner drags ─────────────────────────────────────
let current: MoglinDials = cleanMoglinDials(saved)
let gen = 0
/** the dials every Moglin draws with now */
export const moglinDials = (): MoglinDials => current
/** ★ BETA M303 s2: ONE ink for every NPC (folk, Greg, Moglins): this colour, and the bench's Outline dial times 7.5 mm, the
 *  same line on every figure (moglin-figure.ts, folk-figure.ts, greg-figure.ts read it; friends are keepers, see keeper-figure.ts) */
export const NPC_INK = '#1c1712'
export const npcInkT = (d: MoglinDials = current) => 0.0075 * d.ink
/** bumps whenever the shape dials change (moglin-figure.ts drops its built figures) */
export const moglinDialGen = () => gen
/** the bench's live tweak (the game never calls this: it draws the saved file). Returns whether the geometry must rebuild. */
export function setMoglinDials(d: MoglinDials): boolean {
  const next = cleanMoglinDials(d), rebuild = shapeKey(next) !== shapeKey(current)
  current = next
  if (rebuild) gen++
  return rebuild
}

// ── what the joint dials do to the rig (pure; moglin-model.tsx applies it each frame) ──────────────────────────────────────
/** how far below its hip joint a Moglin's foot sole reaches (m, the leg's toon geometry; moglin-figure.test pins it) */
export const LEG_REACH = 0.115
/** how far above its neck joint the head's crown reaches (m, at head 1: MOGLIN_HEIGHT 0.9092 - the neck at 0.41) */
export const CROWN_REACH = 0.4992
export const NECK_Y = 0.41
/** the body's lift so longer / shorter legs keep the feet on the ground */
export const legLift = (d: MoglinDials) => LEG_REACH * (d.legLen - 1)
/** the Moglin's height with these dials (the talk camera + bubble) */
export const moglinHeight = (d: MoglinDials) => NECK_Y + d.headLift + legLift(d) + CROWN_REACH * d.head
/** the ear joint's z turn (s = -1 left, +1 right) at a droop */
export const earTurn = (d: MoglinDials, s: -1 | 1, droop: number) => -s * (0.78 + d.earAngle + droop * 0.6)
