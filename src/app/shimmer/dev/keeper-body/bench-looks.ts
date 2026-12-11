// THE BODY BENCH'S TRY-ON OPTIONS (BETA M116c, Alex 11-23: "Let's add it to the char dev tool for me to mess with later").
// The M116b option sheet (docs/looks/keeper-heads-2026-11-23/mouths-and-torso.png, protos heads.ts drawMouth + torso.ts)
// ported for the owner bench ONLY: 5 mouths (M1-M5) and 3 female (Curved) torso shapes (T1-T3), plus the live face sets.
// ★ BENCH ONLY: nothing in the game imports this file. A keeper in the game, the creator or the doll never sees these options;
//   buildKeeper is untouched except that it tags its Mouth-row meshes (userData.mouth) so the bench can swap them.
// The bench's choice per model is saved to data/keeper-bench.json (runtime, gitignored) by /shimmer/save-keeper-bench.
import * as THREE from 'three'
import { buildKeeper, type KeeperBody } from '../../open/shared/keeper-figure'
import { drawKeeperMouth, type HeadShape } from '../../open/shared/keeper-faces'
import { CARTOON } from '../../open/shared/keeper-heads'
import { OPT, type Look } from '../../open/shared/keeper-look'
import { MODELS, type Proportions } from '../../open/shared/keeper-proportions'
import { TORSO_STARTS } from '../../open/shared/keeper-bodies'
import { BELT_FOR_TORSO } from '../../open/shared/keeper-look'

/** index 0 = today (the look's own Mouth row); 1-5 = the sheet's mouths 1-5 */
export const BENCH_MOUTHS = ['Today', '1 Neutral line', '2 Slight smile', '3 Soft full lips', '4 Smirk', '5 Closed calm'] as const
/** M216 s2b: the bench's Torso picker = the six LOCKED torso shapes (keeper-bodies.ts), which replace the M116b T1-T3
 *  try-on (Curved only). Picking one COPIES its starting dials onto the sliders (TORSO_STARTS); the build lays nothing over. */
export const BENCH_TORSOS = OPT.torso
/** M216 s2a: the cartoon heads' STARTING dials, copied onto the sliders when a head is picked, exactly like a torso option:
 *  the head itself bakes none of them (keeper-heads.ts), the sliders stay the only source. Index = Look.head (0 = Classic).
 *  M225 (Alex 11-27 "id like the head to follow classics shape with the 0 on the chin taper"): every cartoon head now
 *  starts on the CLASSIC head (chin taper 0, chin length 0 = the plain round head); only the mouth's start height differs
 *  by letter. The sheet's jaws (A oval, B V, C square, D heart; M216 s2a starts 0.12-0.8) are his to dial in himself. */
const CLASSIC_SHAPE = { jaw: 0, chin: 0 } as const
export const HEAD_STARTS: readonly Partial<Proportions>[] = [
  {},
  { ...CLASSIC_SHAPE, mouthLift: 0.012 }, { ...CLASSIC_SHAPE, mouthLift: 0.012 },
  { ...CLASSIC_SHAPE, mouthLift: 0 }, { ...CLASSIC_SHAPE, mouthLift: 0 },
  { ...CLASSIC_SHAPE, mouthLift: 0.012 }, { ...CLASSIC_SHAPE, mouthLift: 0.012 },
  { ...CLASSIC_SHAPE, mouthLift: -0.008 }, { ...CLASSIC_SHAPE, mouthLift: -0.008 },
]
export const pickHead = (p: Proportions, h: number): Proportions => ({ ...p, ...(HEAD_STARTS[h] ?? {}) })

/** M216 s2b: torso / scarf / belt = Look.torso / scarfStyle / belt (the locked body set) */
export interface BenchLook { face: number; mouth: number; torso: number; head: number; scarf: number; belt: number }
export const isCurved = (model: string) => model.endsWith('-curved')
/** a model's own starting pick: a Broad model wears A male (torso, scarf, belt), a Curved one A female */
export const defaultBench = (model: string): BenchLook => { const t = isCurved(model) ? 1 : 0; return { face: 0, mouth: 0, torso: t, head: 0, scarf: t, belt: BELT_FOR_TORSO[t] } }
export const DEFAULT_BENCH: BenchLook = defaultBench('medium-broad')
const idx = (v: unknown, n: number) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n ? v : 0
/** one model's bench choice, clamped; a missing / bad torso, scarf or belt takes the model's own (defaultBench). A file from
 *  before s2b (torso = a T1-T3 try-on, no scarf / belt) lands on the model's default body: the T options are retired. */
export function parseBench(model: string, raw: unknown): BenchLook {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, d = defaultBench(model)
  const s2b = o.scarf !== undefined || o.belt !== undefined
  const pick = (v: unknown, n: number, def: number) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n ? v : def
  return { face: idx(o.face, OPT.face.length), mouth: idx(o.mouth, BENCH_MOUTHS.length), torso: s2b ? pick(o.torso, OPT.torso.length, d.torso) : d.torso, head: idx(o.head, OPT.head.length),
    scarf: pick(o.scarf, OPT.scarfStyle.length, d.scarf), belt: pick(o.belt, OPT.belt.length, d.belt) }
}
export function parseBenchFile(raw: unknown): Record<string, BenchLook> {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return Object.fromEntries(MODELS.map(m => [m, parseBench(m, o[m])]))
}
export const sameBench = (a: BenchLook, b: BenchLook) => a.face === b.face && a.mouth === b.mouth && a.torso === b.torso && a.head === b.head && a.scarf === b.scarf && a.belt === b.belt
export const isDefaultBench = (b: BenchLook, model = 'medium-broad') => sameBench(b, defaultBench(model))
/** M216 one source: picking a torso option COPIES its starting dials onto the sliders (they stay the only source, and the
 *  owner moves them freely after); the build itself never lays anything over the sliders. Today (0) leaves them alone. */
export const pickTorso = (p: Proportions, t: number): Proportions => ({ ...p, ...(TORSO_STARTS[t] ?? {}) })

/** mouth height per face (sheet FACES A-D mouthY); Classic sits where today's mouth does */
const MOUTH_Y = [-0.17, -0.2, -0.22, -0.21, -0.24]

/** Draw bench mouth `m` (1-5) on a head group centred at (0,0,0), head size H. Every mesh is tagged userData.mouth.
 *  M548: the drawing is the game's own Mouth row now (keeper-faces.ts drawKeeperMouth, 0-4 = bench 1-5). */
export function drawBenchMouth(g: THREE.Object3D, m: number, H: number, f: HeadShape, skin: string, face: number, lift = 0, head = 0) {
  const my = H * (head > 0 ? CARTOON.mouthY : (MOUTH_Y[face] ?? MOUTH_Y[0])) + lift
  for (const me of drawKeeperMouth(g, m - 1, H, f, skin, my)) me.userData.mouth = true
}

/** The bench's keeper: buildKeeper with the face set / head / torso / scarf / belt picks, then the bench mouth swapped in. */
export function benchKeeper(look: Look, p: Proportions, b: BenchLook): KeeperBody {
  const o: Look = { ...look, face: b.face, head: b.head, torso: b.torso, scarfStyle: b.scarf, belt: b.belt }, k = buildKeeper(o, p)
  if (b.mouth > 0) {
    const head = k.group.getObjectByName('head')!
    for (const c of head.children.filter(c => c.userData.mouth)) head.remove(c)   // a cartoon head's 'mouth' group too
    const r = (v: number) => Math.round(v * 100) / 100   // the head geometry's own rounding, so the mouth sits on it
    drawBenchMouth(head, b.mouth, 0.5 * 1.15, { jaw: r(p.jaw), chin: r(p.chin) }, OPT.skin[o.skin], b.face, p.mouthLift, b.head)
  }
  return k
}
