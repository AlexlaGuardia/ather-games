// WEND, the old Moglin trader at the ATC counter (BETA M385 s3; CANON design-briefs/wend.md, Magii 1ea9183, lock-for-AFK:
// Alex yays the sheet -> LOCKED). Built on the ONE Moglin body (moglin-figure.ts buildMoglinLook + MOGLIN_KIT), dressed the way
// the Glade's five are (characters/moonwell-folk.md › Look in the game): one layer of clothing, fur showing, no metal, no tail,
// never grey. Pure geometry; faces +Z, feet at y 0, the wearer's left is +x.
// The brief's points: a little shorter, round-shouldered, soft-bellied; age WITHOUT grey (pale oatmeal / cream-buff fur, long
// soft eyebrow tufts, a slight stoop, small round glass spectacles on a cord); a long faded moss-green knitted cardigan-coat
// with big wooden toggles + deep pockets, a cord belt, a string of wooden counting beads at the belt, a pencil stub behind one
// ear, bare feet. Palette: oatmeal, faded moss, warm wood, a little cream. NO purple (Benji's), NO teal (the Burrfolk's).
// Pose: both paws flat on the counter, leaning in a little, head tipped (WEND_POSE, read by wend-model.tsx).
import * as THREE from 'three'
import { turn, tube, band, type Prof, type V3, type Mould } from './friend-figure'
import { buildMoglinLook, MOGLIN_KIT as K, type MoglinFigure, type MoglinLookSpec } from './moglin-figure'
import { moglinDialGen } from './moglin-dials'
/** Wend's cord ring, the spectacle rims and cords, the pencil tip: built per figure build and merged by Mould (never drawn as themselves) */
function ringGeo(r: number, t: number, rs: number, ts: number) { return new THREE.TorusGeometry(r, t, rs, ts) }
function cordGeo(pts: THREE.Vector3[], seg: number, r: number, rs: number, closed = false) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), seg, r, rs, closed) }
function coneGeo(r: number, h: number, seg: number) { return new THREE.ConeGeometry(r, h, seg) }

export const WEND_COLOR = {
  fur: '#dcc39b',      // pale oatmeal / cream-buff (warm, never white-grey, never silver)
  light: '#f7ecd4',    // the cream mask + belly, a little cream
  wisp: '#efdfc0',     // the thin wispy fur on the brow + cheeks, the eyebrow tufts
  eye: '#4a2e1c',      // slow kind dark eyes
  cloth: '#8e9a66',    // the cardigan-coat: moss green gone soft (yellow-green, nowhere near teal)
  clothDark: '#6f7a4c', // its knit ribs + stitches
  toggle: '#7a5230',   // big wooden toggles
  cord: '#a8855c',     // the cord belt, the spectacles' cord
  bead: '#9a6a3c', beadLight: '#c79c66',   // the wooden counting beads
  rim: '#6a4428',      // the spectacles' rims: horn / wood (no metal)
  glass: '#fbf6ea',    // the glint on the hand-blown glass
  pencil: '#d9a85a', pencilTip: '#4a3424',
} as const

/** the brief's pose, read by the model (rig numbers, not geometry): paws on the counter, a lean, the head tipped */
export const WEND_POSE = { scale: 0.93, lean: 0.12, tip: 0.16, paws: { pitch: -2.1, roll: 0.16 } } as const

/** what the brief asks for, on the sheet */
export const WEND_NOTES = [
  'the one Moglin body, a little shorter (x0.93), round-shouldered, soft belly',
  'old without grey: oatmeal / cream-buff fur, long eyebrow tufts, a stoop',
  'small round glass spectacles (horn rims) on a cord',
  'long faded moss-green knitted cardigan-coat, wooden toggles, deep pockets',
  'cord belt, wooden counting beads, a pencil behind his right ear',
  'bare feet; no metal, no tail, no purple, no teal, no grey',
  'paws flat on the counter, leaning in, head tipped',
] as const

const G = 0.5   // the coat's open front (rad each side of the middle): fur shows at the chest

const LOOK: MoglinLookSpec = { wide: 1.08, stride: 0.55, holds: WEND_POSE.paws, dress: (m: Mould, P: Prof) => {
  const C = WEND_COLOR
  // the soft cream belly (the plain Moglin's), wider: a body that has stood behind a counter a long time
  m.add(turn(K.slice(P, 0.12, 0.4, 0.003), -0.95, 0.95, 8), C.light, [0, 0, 0], [1, 1, K.ZS], [0, 0, 0], false)
  // the long coat: the body's slice from the hip to the neck + a long skirt to the shins, open in front
  const TOP = K.slice(P, 0.2, 0.392, 0.016), SKIRT: Prof = [[0.222, 0.045], [0.214, 0.1], [0.2, 0.16], [radAtTop(TOP) , 0.205]]
  K.cloth(m, TOP, C.cloth, G, Math.PI * 2 - G); K.cloth(m, SKIRT, C.cloth, G * 0.7, Math.PI * 2 - G * 0.7)
  // the knit: rib rows round the hem + the yoke, and the front bands' ribs
  K.stitch(m, SKIRT, 0.058, C.clothDark, G * 0.7 + 0.05, Math.PI * 2 - G * 0.7 - 0.05, 36)
  K.stitch(m, SKIRT, 0.074, C.clothDark, G * 0.7 + 0.05, Math.PI * 2 - G * 0.7 - 0.05, 36)
  K.stitch(m, TOP, 0.365, C.clothDark, G + 0.06, Math.PI * 2 - G - 0.06, 26)
  // the shawl collar rolled round the neck and down the front edges
  m.add(turn(K.slice(P, 0.33, 0.405, 0.03), G - 0.08, Math.PI * 2 - G + 0.08, 16), C.cloth, [0, 0, 0], [1, 1, K.ZS])
  // rolled sleeve caps at the shoulders (the arms' fur shows below them)
  for (const s of [-1, 1]) K.ball(m, C.cloth, [s * 0.15 * 1.08, 0.352, 0.012], [0.058, 0.05, 0.058])
  // the big wooden toggles on his left front edge, their cord loops on the right
  for (const y of [0.315, 0.26]) {
    K.toggle(m, C.toggle, K.at(P, G + 0.06, y, 0.03)); const q = K.at(P, -G - 0.05, y, 0.026)
    m.add(ringGeo(0.016, 0.004, 4, 8), C.cord, q, [1.2, 0.8, 1], [0, -G, 0], false)
  }
  // deep pockets on the skirt, a stitched lip on each
  for (const s of [-1, 1]) { const p = K.at(SKIRT, s * 1.05, 0.13, 0.006); m.add(K.ROUND, C.cloth, p, [0.06, 0.05, 0.01], [-0.12, s * 1.05, 0]); m.add(K.NUB, C.clothDark, [p[0], p[1] + 0.045, p[2]], [0.05, 0.004, 0.006], [0, s * 1.05, 0], false) }
  // the cord belt over the coat, knotted at his left front, its ends hanging
  m.add(band(K.grow(P, 1, 0.022), K.ZS, () => 0.205, 0.016, 0.012, 20), C.cord)
  const kn = K.at(P, 0.3, 0.205, 0.04); K.ball(m, C.cord, kn, [0.016, 0.016, 0.014]); K.tassel(m, C.cord, kn, 0.06, 0.05); K.tassel(m, C.cord, [kn[0] + 0.03, kn[1], kn[2] - 0.004], 0.045, -0.1)
  // the counting beads: a string looped from the belt at his right hip, wood in two tones
  const b0 = K.at(P, -0.85, 0.2, 0.05), b1 = K.at(P, -1.35, 0.2, 0.05)
  for (let k = 0; k <= 12; k++) { const u = k / 12, sag = Math.sin(u * Math.PI) * 0.085
    K.ball(m, k % 4 === 0 ? C.beadLight : C.bead, [b0[0] + (b1[0] - b0[0]) * u, b0[1] - sag, b0[2] + (b1[2] - b0[2]) * u + Math.sin(u * Math.PI) * 0.015], [0.0125, 0.0125, 0.0125]) }
  K.ball(m, C.bead, [b1[0], b1[1] - 0.025, b1[2]], [0.015, 0.02, 0.015])
}, head: (m: Mould) => {
  const C = WEND_COLOR, { EA, EB, K: k } = K.headEye()
  for (const s of [-1, 1]) {
    // long soft eyebrow tufts over the eyes, swept out and down a little
    for (const [da, len] of [[-0.12, 0.09], [0.02, 0.12], [0.16, 0.13]] as const) K.lock(m, C.wisp, K.S(s * (EA + da * k), EB + 0.34 * k, -0.015), [s * 0.95, 0.35 - da, 0.35], len, 0.045)
    // a thin wisp on each cheek
    K.lock(m, C.wisp, K.S(s * 1.25, -0.12, -0.02), [s, -0.4, 0.1], 0.085, 0.035)
    // the spectacles: a small round horn rim round each eye, a glint on the glass
    const ring: THREE.Vector3[] = []
    for (let q = 0; q < 14; q++) { const th = q / 14 * Math.PI * 2; ring.push(new THREE.Vector3(...K.S(s * EA + Math.cos(th) * 0.25 * k, EB + 0.02 + Math.sin(th) * 0.29 * k, 0.028))) }
    m.add(cordGeo(ring, 18, 0.0055, 4, true), C.rim, undefined, undefined, undefined, false)
    K.ball(m, C.glass, K.S(s * (EA - 0.1 * k), EB + 0.17 * k, 0.03), [0.016, 0.01, 0.004], undefined, false)
    // the arm of each to behind the ear, and the cord from there down to the nape
    const arm = [K.S(s * (EA + 0.25 * k), EB + 0.02, 0.026), K.S(s * 1.2, 0.08, 0.02), K.S(s * 1.65, 0.1, 0.01)].map(v => new THREE.Vector3(...v))
    m.add(cordGeo(arm, 6, 0.005, 4), C.rim, undefined, undefined, undefined, false)
    const cord = [K.S(s * 1.65, 0.1, 0.01), K.S(s * 2.2, -0.45, 0.02), K.S(Math.PI, -0.85, 0.03)].map(v => new THREE.Vector3(...v))
    m.add(cordGeo(cord, 8, 0.0035, 3), C.cord, undefined, undefined, undefined, false)
  }
  K.ball(m, C.rim, K.S(0, EB + 0.03, 0.03), [0.02, 0.006, 0.006], undefined, false)   // the bridge
  // a pencil stub behind his RIGHT ear (-x), tip forward-down
  const pp = K.S(-1.3, 0.2, 0.02), tilt: V3 = [1.2, 0, 0.6]
  m.add(tube([[0.011, -0.06], [0.011, 0.05]], 6), C.pencil, pp, [1, 1, 1], tilt)
  const tip = new THREE.Vector3(0, 0.06, 0).applyEuler(new THREE.Euler(...tilt)).add(new THREE.Vector3(...pp))
  m.add(coneGeo(0.011, 0.024, 6), C.pencilTip, [tip.x, tip.y, tip.z], [1, 1, 1], tilt, false)
} }
function radAtTop(p: Prof) { return p[0][0] }

let made: MoglinFigure | null = null, gen = -1
/** Wend's figure, built once a page (again after a Moglin Bench dial change) */
export function wendFigure(): MoglinFigure {
  if (!made || gen !== moglinDialGen()) { gen = moglinDialGen(); made = buildMoglinLook({ fur: WEND_COLOR.fur, light: WEND_COLOR.light, eye: WEND_COLOR.eye }, LOOK) }
  return made
}
