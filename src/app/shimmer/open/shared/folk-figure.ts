// THE FOLK, ON THE NPC BUILDER (BETA M303 s2, Alex 11-29: "settle on one style that all npcs follow"). Every unnamed Alkin
// folk (door clerks, smiths, multiplayer rigs) is ONE body, Greg's builder (friend-figure.ts Mould: a merged vertex-coloured
// toon mesh + an ink hull a joint, drawn as FIGURE_SKINNED_CALLS skinned draws), where FolkModel used to pay two draws a part.
// Variety is coat colour + garb (vest / apron / hat / beard), never a new body. The NPC STYLE RULES (row M303): the one ink
// line (moglin-dials.ts npcInkT, the bench's Outline dial), flat toon on vertex colours, face + eyes on the unlit pass laid on
// the head, layered eyes that blink (poseFolk squashes the eyes group), blush, a few hair locks for a soft edge, warm cloth.
// Faces +Z, feet at y 0, the wearer's left is +x. Proportions keep the old rig's crown + eye line (FOLK_HEIGHT / FOLK_EYE_Y).
import * as THREE from 'three'
import { Mould, tube, radAt, band, ROUND, LOCK, CAP, boot, ears, face, hand, done, type FriendFigure, type FriendJoint, type Prof } from './friend-figure'
import { npcInkT } from './moglin-dials'
import type { FolkLook } from './folk-model'

export interface FolkFigure extends FriendFigure { sit: { legL: FriendJoint; legR: FriendJoint } }
/** the folk frame (m): head centre, hip, shoulder, depth squash of the torso, leg + arm offsets */
export const FOLK_FRAME = { HY: 1.47, HIP: 0.66, SH: 1.215, ZS: 0.82, LEG_X: 0.1, ARM_X: 0.235, RX: 0.2, RY: 0.22 } as const
/** how far ahead of the hip a seated knee is */
export const FOLK_KNEE = 0.42
/** the one folk torso: a soft barrel, shoulders drawn in to the neck */
export const FOLK_TORSO: Prof = [[0.17, 0.6], [0.19, 0.7], [0.2, 0.86], [0.198, 1.02], [0.188, 1.14], [0.15, 1.235], [0.09, 1.285], [0.05, 1.3]]
/** a plain box for the millimetre marks (stitches): 12 triangles where the soft box is 192 */
const NUB = new THREE.BoxGeometry(2, 2, 2)
const BLUSH = '#e0907a', TOGGLE = '#5a3a24', STITCH = '#3a2a1c'
/** BETA M535 s2 (Hollis, option A "bent over a casing"; Alex 12-10): the work pose's numbers (rad), shared by poseFolk (folk-model.tsx)
 *  and the casing's place in the body mould, so the held part sits where the two mittens meet. LEAN tips the torso forward from
 *  the hip (the legs counter it), HEAD pitches it down to the work, ARM pitches both arms forward, IN swings them in. LIFT = the
 *  lean + head while he looks up in a talk (he straightens, the part stays in his hands). The rig has no elbows (6 joints). */
export const FOLK_WORK = { LEAN: 0.3, HEAD: 0.42, ARM: -0.8, IN: -0.5, LIFT_LEAN: 0.05, LIFT_HEAD: -0.06 } as const
/** a hand's centre in the body frame for an arm (s: armR +1, armL -1) at pitch a and swing-in i (poseFolk's armX rotation + the splay) */
export function folkHandAt(s: 1 | -1, a: number, i: number, splay = 0.12): [number, number, number] {
  const { ARM_X, SH } = FOLK_FRAME, L = 0.575, th = s * (i + splay)   // the arm group's z turn: s*i (outer) + s*splay (inner)
  const x = L * Math.sin(th), y = -L * Math.cos(th)
  return [s * ARM_X + x, SH + y * Math.cos(a), y * Math.sin(a)]
}
/** M535 s3 (review 12-10: "the casing is a small grey lump"): the casing's drum, radius R and height H (m). s2's was 0.066 x 0.1. */
export const FOLK_CASING = { R: 0.1, H: 0.18 } as const
/** where the casing sits in the body frame: on the two hands of the work pose (they cradle its foot), a little ahead of them.
 *  M535 s3: up by most of its half-height, so the bigger drum rests on the mittens instead of swallowing them */
export function folkCasingAt(): [number, number, number] {
  const r = folkHandAt(1, FOLK_WORK.ARM, FOLK_WORK.IN), l = folkHandAt(-1, FOLK_WORK.ARM, FOLK_WORK.IN)
  return [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2 + FOLK_CASING.H / 2 - 0.01, (r[2] + l[2]) / 2 + 0.05]
}

/** M535 s5: a thin strand (a cord) from a to b in a mould, no ink line */
function strand(m: Mould, color: string, a: readonly [number, number, number], b: readonly [number, number, number], w: number) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length()
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
  m.add(NUB, color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [w, len / 2, w], [e.x, e.y, e.z], false)
}
function build(L: FolkLook): FolkFigure {
  const { HY, HIP, SH, ZS, LEG_X, ARM_X, RX, RY } = FOLK_FRAME, T = FOLK_TORSO, ink = npcInkT()
  const body = new Mould(ink), head = new Mould(ink)
  const front = (y: number, out = 0.004) => radAt(T, y) * ZS + out
  body.add(tube(T, 16), L.shirt, [0, 0, 0], [1, 1, ZS])
  body.ball(L.trouser, [0, HIP - 0.04, 0], [0.18, 0.08, 0.16])   // the seat, under the hem
  body.add(tube([[0.07, 1.26], [0.066, 1.36]]), L.skin)   // the neck
  body.add(new THREE.TorusGeometry(1, 0.3, 6, 16), L.shirt, [0, 1.29, -0.01], [0.08, 0.085, 0.065], [Math.PI / 2 - 0.2, 0, 0])   // the collar
  // the belt (leather, a wood toggle), every folk: the waist line the old rig lacked
  body.add(band(T, ZS, () => 0.68, 0.035, 0.01, 18), '#4a3324')
  body.ball(TOGGLE, [0, 0.68, front(0.68, 0.014)], [0.022, 0.018, 0.01])
  if (L.vest) {   // a waistcoat over the shirt: a shell over the chest, its front edge, wood toggles
    const V: Prof = T.filter(([, y]) => y >= 0.7 && y <= 1.2).map(([r, y]) => [r + 0.008, y] as const)
    body.add(tube(V, 16), L.vest, [0, 0, 0], [1, 1, ZS])
    for (const y of [1.08, 0.94, 0.8]) body.ball(TOGGLE, [0.02, y, front(y, 0.012)], [0.013, 0.013, 0.008], undefined, false)
  }
  // M535 s5 (Hollis's ruled look): a WORK vest: pockets (two low, one at the chest the lens cord runs to) and patches sewn on with big stitches
  const onVest = (x: number, y: number, out: number): [number, number, number] => [x, y, Math.sqrt(Math.max(0, (radAt(T, y) + 0.008) ** 2 - x * x)) * ZS + out]
  if (L.vest && L.pockets) for (const [x, y, w, hh] of [[-0.095, 0.79, 0.05, 0.045], [0.095, 0.79, 0.05, 0.045], [-0.1, 1.02, 0.04, 0.036]] as const) {
    const at = onVest(x, y, 0.006), ry = Math.atan2(x, at[2])
    body.add(ROUND, L.vest, at, [w, hh, 0.008], [0, ry, 0])
    body.add(NUB, L.vest, [at[0], y + hh * 0.85, at[2] + 0.006], [w * 1.04, hh * 0.3, 0.008], [0, ry, 0])   // its flap (a plain box: 12 tris)
    for (let k = -1; k <= 1; k++) body.add(NUB, STITCH, [at[0] + k * w * 0.6 * Math.cos(ry), y - hh * 0.75, at[2] + 0.01 - k * w * 0.6 * Math.sin(ry)], [0.008, 0.0025, 0.002], [0, ry, 0], false)
  }
  if (L.vest && L.patch) for (const [x, y, w, hh, rz] of [[0.12, 0.98, 0.045, 0.04, 0.25], [-0.03, 0.72, 0.04, 0.035, -0.15]] as const) {
    const at = onVest(x, y, 0.009), ry = Math.atan2(x, at[2])
    body.add(NUB, L.patch, at, [w, hh, 0.004], [0, ry, rz], false)   // a plain box: a patch is flat cloth
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) body.add(NUB, STITCH, [at[0] + u * w * 0.8 * Math.cos(ry), y + v * hh * 0.8, at[2] + 0.004 - u * w * 0.8 * Math.sin(ry)], [0.007, 0.002, 0.002], [0, ry, rz + (v ? 0 : Math.PI / 2)], false)
  }
  if (L.cord && L.lens) {   // M535 s5: the lens's cord, from his neck down into the chest pocket (the head half runs from the lens to the jaw)
    const p = onVest(-0.1, 1.06, 0.01); strand(body, L.cord, [-FOLK_FRAME.RX * 0.4 - 0.045, FOLK_FRAME.HY - FOLK_FRAME.RY * 0.78, FOLK_FRAME.RX * 0.98 * 0.62], p, 0.0045)   // starts where the head half ends
    body.ball(L.lens, p, [0.012, 0.012, 0.008], undefined, false)   // the brass ring it is tied to
  }
  if (L.apron) {   // a cloth apron: a soft panel from the chest to the knee, a stitch row across the hem, a pocket
    body.add(ROUND, L.apron, [0, 0.82, front(0.82, 0.012)], [0.16, 0.3, 0.012])
    for (let k = -3; k <= 3; k++) body.add(NUB, STITCH, [k * 0.04, 0.56, front(0.82, 0.026)], [0.012, 0.0025, 0.002], undefined, false)
    body.add(ROUND, L.apron, [0.06, 0.74, front(0.82, 0.026)], [0.06, 0.05, 0.006])
  }
  if (L.cloak) {   // M421: a cloak hung from the shoulders down the back, a little flare at the hem
    body.add(ROUND, L.cloak, [0, 0.8, -0.2], [0.2, 0.44, 0.026], [0.09, 0, 0])
  }
  if (L.scarf) {   // M421: a scarf wrapped high round the neck and over the shoulders, one tail down the chest
    body.add(new THREE.TorusGeometry(1, 0.42, 8, 18), L.scarf, [0, 1.275, 0], [0.105, 0.11, 0.095], [Math.PI / 2 - 0.12, 0, 0])
    body.ball(L.scarf, [0, 1.215, -0.02], [0.2, 0.06, 0.15])
    body.add(ROUND, L.scarf, [-0.075, 1.07, front(1.07, 0.03)], [0.048, 0.13, 0.016], [0.08, 0, 0.12])
  }
  if (L.casing) {   // M535 s2: the part he works on, dead grey (rides the torso's lean). s3: bigger, and it reads as a machine part:
    // a drum, two brass seam bands, a gauge on its front (brass rim, pale face, a needle), a pipe stub on top. No glow (canon mana-tech: hidden light)
    const c = folkCasingAt(), { R: r, H: h } = FOLK_CASING, brass = L.lens ?? '#a07a3a'
    body.add(tube([[r * 0.92, -h / 2], [r, -h / 2 + 0.02], [r, h / 2 - 0.02], [r * 0.88, h / 2]], 14), L.casing, c)
    for (const y of [-h / 2 + 0.035, h / 2 - 0.035]) body.add(new THREE.TorusGeometry(1, 0.1, 5, 16), brass, [c[0], c[1] + y, c[2]], [r + 0.004, r + 0.004, r + 0.004], [Math.PI / 2, 0, 0], false)
    body.add(new THREE.TorusGeometry(1, 0.2, 5, 14), brass, [c[0], c[1] + 0.01, c[2] + r + 0.004], [0.048, 0.048, 0.048], [0, 0, 0], false)
    body.add(new THREE.CylinderGeometry(1, 1, 1, 14), '#e8dfc8', [c[0], c[1] + 0.01, c[2] + r - 0.004], [0.042, 0.012, 0.042], [Math.PI / 2, 0, 0], false)
    body.add(NUB, '#2a221b', [c[0] + 0.01, c[1] + 0.02, c[2] + r + 0.004], [0.003, 0.018, 0.002], [0, 0, -0.7], false)
    body.add(tube([[0.026, h / 2], [0.022, h / 2 + 0.05]], 8), '#55534e', c, [1, 1, 1], [0, 0, 0], false)
  }
  if (L.robe) body.add(tube([[0.25, 0.1], [0.23, 0.36], [0.2, HIP + 0.04]], 20), L.shirt)   // a robe's skirt, the legs swing under it
  const leg = (sit: boolean) => () => { const m = new Mould(ink)
    m.add(tube([[0.07, -0.5], [0.08, -0.42], [0.088, -0.2], [0.09, 0], ...(sit ? [] : [[0.08, 0.04] as const])]), L.trouser)
    boot(m, L.boot, -HIP, 0.17, 0.068, [0.078, 0.072, 0.14])
    if (sit) {   // the knee, and the thigh back to the hip
      m.ball(L.trouser, [0, 0.04, 0], [0.09, 0.09, 0.09])
      m.add(tube([[0.09, 0], [0.092, 0.2], [0.088, FOLK_KNEE]]), L.trouser, [0, 0.04, -FOLK_KNEE], [1, 1, 1], [Math.PI / 2, 0, 0])
    }
    return m }
  const arm = (s: number) => { const m = new Mould(ink)   // a sleeve to the wrist, a cuff, a hand
    if (L.rolled) {   // M535 s5: sleeves rolled to the elbow: the sleeve, a fat roll, a bare wiry forearm
      m.add(tube([[0.058, -0.27], [0.064, -0.16], [0.066, 0], [0.05, 0.04], [0.02, 0.055]]), L.shirt)
      m.add(tube([[0.06, -0.31], [0.07, -0.295], [0.071, -0.265], [0.062, -0.25]]), L.shirt)
      m.add(tube([[0.04, -0.52], [0.046, -0.42], [0.05, -0.3]]), L.skin)
    } else {
      m.add(tube([[0.05, -0.5], [0.058, -0.38], [0.064, -0.16], [0.066, 0], [0.05, 0.04], [0.02, 0.055]]), L.shirt)
      m.add(tube([[0.054, -0.53], [0.06, -0.52], [0.06, -0.49], [0.054, -0.48]]), L.vest ?? L.shirt)
    }
    if (L.plates) {   // M421: a light plate over the shoulder cap, a second lame under it
      m.add(CAP(Math.PI * 0.42), L.plates, [0, -0.005, 0], [0.088, 0.07, 0.084], [0, 0, -s * 0.25])
      m.add(CAP(Math.PI * 0.38), L.plates, [0, -0.06, 0], [0.08, 0.055, 0.078], [0, 0, -s * 0.3])
    }
    if (L.bracer) m.add(tube([[0.062, -0.47], [0.069, -0.44], [0.07, -0.34], [0.064, -0.3]]), L.bracer)   // M421: a forearm bracer
    if (L.bracer && L.marks) m.add(tube([[0.0712, -0.405], [0.0712, -0.385]], 12), L.marks, [0, 0, 0], [1, 1, 1], [0, 0, 0], false)   // its rune line, mana-lit
    hand(m, L.skin, -0.575, 0.05, s); return m }
  const F = face(head, { rx: RX, ry: RY, skin: L.skin, hair: L.hair, eye: L.eye ?? '#3a2a20', eyeW: 0.032, eyeH: 0.036, brow: 0.012, lash: !!L.lash, mouth: L.mouth ?? 'smile', nose: 1.2 }, 0.1)
  const rz = RX * 0.98
  for (const s of [-1, 1]) F.on.ball(BLUSH, [s * 0.1, -0.07, rz * 0.86], [0.03, 0.016, 0.006], undefined, false)   // blush
  ears(head, L.skin, RX, -0.01, 1.2)
  if (L.lens) {   // M535 s2: a jeweller's lens screwed into his right eye (signed Unit 3 + 12-10c): a short brass barrel, glass at its end
    const ex = RX * 0.4, ez = rz * 0.93
    head.add(tube([[0.036, 0], [0.034, 0.02], [0.028, 0.05]], 14), L.lens, [-ex, F.ey, ez - 0.006], [1, 1, 1], [Math.PI / 2, 0, 0])
    head.ball('#b9d4d6', [-ex, F.ey, ez + 0.045], [0.026, 0.026, 0.006], undefined, false)
    if (L.cord) strand(head, L.cord, [-ex - 0.034, F.ey - 0.01, ez + 0.02], [-ex - 0.045, -RY * 0.78, rz * 0.62], 0.0045)   // M535 s5: its cord, to the jaw
  }
  // hair: a cap swept back from the brow, full at the sides and nape, a few locks for a soft edge
  head.add(CAP(Math.PI * 0.5), L.hair, [0, 0.03, -0.03], [RX * 1.08, RY * 1.04, RX * 1.1], [-0.5, 0, 0])
  head.ball(L.hair, [0, 0, -0.07], [RX * 1.0, RY * 0.95, RX * 0.8])
  const lock = (a: number, t: number, len: number, w: number, up: number, back: number) => {
    const n = new THREE.Vector3(Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)), dir = n.clone().multiplyScalar(0.45).add(new THREE.Vector3(0, up, -back)).normalize()
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir))
    head.add(LOCK, L.hair, [n.x * RX * 0.95, 0.03 + n.y * RY * 0.95, n.z * RX * 0.95 - 0.03], [w, len, w], [e.x, e.y, e.z])
  }
  for (let k = 0; k < 4; k++) lock(-0.45 + k * 0.3, 0.5, 0.08 + (k % 2) * 0.012, 0.09, 0.35, 0.8)   // off the brow
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) lock(s * (1.7 + k * 0.35), 1.2 + k * 0.12, 0.07, 0.08, -0.15, 0.55)   // over the ears
  for (let k = 0; k < 5; k++) lock(Math.PI - 0.7 + k * 0.35, 1.62, 0.08, 0.09, -1.2, 0.3)   // the nape
  if (L.messy) for (let k = 0; k < 9; k++) lock(-2.6 + k * 0.65, 0.3 + (k % 3) * 0.22, 0.085 + (k * 37 % 5) * 0.01, 0.085, 0.7 + (k % 2) * 0.5, k % 2 ? 0.25 : -0.2)   // M535 s5: messy, every way
  if (L.goggles) {   // M535 s5: goggles pushed up on the brow: a strap round the head (front up, over the hair), two brass cups, a bridge
    const tilt = 0.42, R = 0.212, cy = 0.075, cz = -0.012, brass = L.lens ?? '#a07a3a', fy = cy + R * Math.sin(tilt), fz = cz + R * Math.cos(tilt)
    head.add(new THREE.TorusGeometry(1, 0.06, 5, 26), L.goggles, [0, cy, cz], [R * 1.02, R, R], [Math.PI / 2 - tilt, 0, 0])
    for (const s of [-1, 1]) {
      const x = s * 0.062, z = cz + Math.sqrt(R * R - x * x) * Math.cos(tilt) - 0.004, y = fy - 0.004, ry = Math.atan2(x, z - cz)
      head.add(tube([[0.04, 0], [0.042, 0.014], [0.037, 0.032]], 14), brass, [x, y, z], [1, 1, 1], [Math.PI / 2 - tilt - 0.25, ry, 0])
      head.ball('#9cbcc0', [x + Math.sin(ry) * 0.03, y + 0.014, z + Math.cos(ry) * 0.028], [0.031, 0.031, 0.006], [-tilt - 0.25, ry, 0], false)
    }
    head.add(NUB, brass, [0, fy, fz + 0.012], [0.026, 0.008, 0.008], [-tilt, 0, 0], false)
  }
  if (L.hairLong) {   // M421: long hair falling past the shoulders, uneven (wild), every third lock in the streak colour
    const fall = (a: number, y: number, len: number, w: number, out: number, k: number) => {
      const n = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), dir = new THREE.Vector3(n.x * out, -1, n.z * out * 0.8 - 0.12).normalize()
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir))
      head.add(LOCK, L.streak && k % 3 === 1 ? L.streak : L.hair, [n.x * RX * 0.9, y, n.z * RX * 0.92 - 0.04], [w, len, w * 0.8], [e.x, e.y, e.z])
    }
    for (let k = 0; k < 9; k++) { const a = Math.PI - 1.25 + k * (2.5 / 8); fall(a, 0.02, 0.42 + 0.06 * Math.sin(k * 2.3), 0.13, 0.42 + 0.16 * Math.cos(k * 1.7), k) }   // the back
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) fall(s * (1.38 + k * 0.28), 0.04, 0.32 + k * 0.04, 0.1, 0.5, k + (s > 0 ? 1 : 0))   // framing the face
  }
  if (L.beard) {   // short and full under the jaw
    head.ball(L.hair, [0, -RY * 0.62, 0.05], [RX * 0.85, RY * 0.45, RX * 0.7])
    for (let k = 0; k < 7; k++) { const a = -1.1 + k * 0.366; head.add(LOCK, L.hair, [Math.sin(a) * RX * 0.72, -RY * 0.72, 0.03 + Math.cos(a) * RX * 0.6], [0.07, 0.07, 0.06], [Math.PI - 0.1, 0, Math.sin(a) * 0.35]) }
  }
  const hat = L.hatColor ?? L.shirt
  if (L.hat === 'cap') { head.add(CAP(Math.PI * 0.42), hat, [0, 0.04, -0.01], [RX * 1.14, RY * 1.08, RX * 1.14], [-0.15, 0, 0]); head.add(ROUND, hat, [0, 0.06, RX * 1.02], [0.1, 0.008, 0.06], [0.25, 0, 0]) }
  if (L.hat === 'wide') {   // a wide brim and a pointed crown
    head.add(tube([[RX * 2.1, 0.13], [RX * 2.1, 0.145]], 24), hat)
    head.add(new THREE.ConeGeometry(1, 1, 14), hat, [0, 0.27, -0.01], [RX * 0.95, 0.26, RX * 0.95])
  }
  const f = done(body, head, arm, leg(false), F, HY, HIP, SH, ARM_X, LEG_X, RY)
  const sl = leg(true)
  return { ...f, sit: { legL: sl().joint([-LEG_X, HIP, FOLK_KNEE]), legR: sl().joint([LEG_X, HIP, FOLK_KNEE]) } }
}
const made = new Map<string, FolkFigure>()
/** The figure for a look, built once a page per look (the same look = the same geometry, shared by every folk wearing it). */
export function folkFigure(look: FolkLook): FolkFigure {
  const k = `${JSON.stringify(look)}|${npcInkT()}`
  let f = made.get(k); if (!f) { f = build(look); made.set(k, f) }
  return f
}
