// BETA M513 s2 (Alex 12-09 picked concept B, docs/looks/m513-s1-2026-12-08/B-poses.jpg): THE KEEPER'S HANDS AS A MODEL, the
// stitched leather mitt, the DEFAULT since s5 (Alex 12-09); ?hands=0 brings back the oval mittens.
// Built in code from the SAME per-joint rig as the s1 concept renders (tools/art/m513/hand_blockout_bpy.py, style B), not from
// a Meshy mesh (an image model pulls the fused flipper back into five fingers): a rounded palm with the glove's seat on its
// back and today's cord-whipped cuff at its base, then four digits on two joints each:
//   thumb (2 joints) · index (2) · middle (2) · ring + pinky fused as ONE flat 'flipper' (2).
// Each segment is a capsule with a pale saddle-stitch ring round its middle. A pose is a table of joint angles (HAND_POSES:
// rest, grip, point, peace, thumbs); the rig is posed, then BAKED to one geometry per part (glove / stitch / cuff / cord / gem)
// in the caller's frame, so a body's hand stays one merged mover (keeper-merge) and the first-person hand stays three meshes.
// Built synchronously (no asset fetch), so buildKeeper / buildHand stay synchronous and nothing races a load.
//
// MODEL FRAME (the bpy blockout's, kept so the two pose tables read the same): palm faces -Y, the back (the seat) +Y, fingers
// +Z, the thumb +X (a RIGHT hand); one unit = the palm's width. A joint's euler is Blender's XYZ mode (three's 'ZYX' order):
// +X curls a digit toward the palm, +Y spreads it.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type HandPoseId = 'rest' | 'grip' | 'point' | 'peace' | 'thumbs' | 'cradle'
export const HAND_POSE_IDS: readonly HandPoseId[] = ['rest', 'grip', 'point', 'peace', 'thumbs']   // the sheet's five; 'cradle' (s7) is a first-person support grip, not a sheet pose
export type Digit = 'index' | 'middle' | 'flipper' | 'thumb'
export const DIGITS: readonly Digit[] = ['index', 'middle', 'flipper', 'thumb']
/** a finger: [root curl, tip curl, root spread] (deg); the thumb: [root x, root y, root z, tip curl] (deg) */
export interface HandPose { index: [number, number, number]; middle: [number, number, number]; flipper: [number, number, number]; thumb: [number, number, number, number]
  /** M513 s3: the whole hand turned about the model Y (the palm's normal), deg: a thumbs-up turns its fist on its side so the thumb rides
   *  the fingers' axis ("up" in every fingers-up frame); s2's sheet drew it fingers-up and the thumb read sideways */
  turn?: number }

/** ★ The pose table (the s1 blockout's POSES, word for word, so the concept sheet Alex picked from IS these hands). */
export const HAND_POSES: Record<HandPoseId, HandPose> = {
  rest:   { index: [8, 6, 7],    middle: [6, 6, 0],    flipper: [10, 8, -8],  thumb: [5, 55, 0, 8] },
  grip:   { index: [55, 50, 0],  middle: [95, 100, 0], flipper: [95, 100, 0], thumb: [35, -35, 0, 25] },
  point:  { index: [0, 0, 0],    middle: [92, 105, 0], flipper: [92, 105, 0], thumb: [40, -60, 0, 20] },
  peace:  { index: [0, 0, 13],   middle: [0, 0, -13],  flipper: [92, 105, 0], thumb: [45, -70, 0, 15] },
  thumbs: { index: [92, 105, 0], middle: [92, 105, 0], flipper: [92, 105, 0], thumb: [0, 82, 0, 0], turn: -90 },   // s3: the fist on its side, thumb up
  // s7 (Alex 12-09: the Backbone's support fist read as punching the gun): an OPEN cup, palm up under the fore-end, the fingers half
  // curled so they rise round the gun's far side (a fist's tight hole is ~1.5 cm; a handguard is ~6 cm across)
  // s8: a looser cup (was 50-60 / 45-55: the curled tips stacked into a row of knuckles on the gun's side, review 12-09)
  cradle: { index: [42, 36, 4], middle: [46, 40, 0], flipper: [50, 44, -4], thumb: [15, -15, 0, 10] },
}

/** ★ The bone map: digit -> its two joint nodes (root, tip), the names the rig's groups carry (a probe / the tuner finds them). */
export const HAND_BONES: Record<Digit, readonly [string, string]> = {
  index: ['index-1', 'index-2'], middle: ['middle-1', 'middle-2'], flipper: ['flipper-1', 'flipper-2'], thumb: ['thumb-1', 'thumb-2'],
}

/** style B's sizes (hand_blockout_bpy.py K['B'] times the base digit table). x, z = the root joint on the palm; sx = x stretch */
const B = { r: 1.08, L: 1.0, th: 1.05, palm: [1.02, 0.46, 0.98] as const, bevel: 0.2 }
const FINGER: Record<Exclude<Digit, 'thumb'>, { x: number; z: number; r: number; L1: number; L2: number; sx: number }> = {
  index:   { x: 0.27,  z: 0.42, r: 0.13,  L1: 0.36, L2: 0.30, sx: 1 },
  middle:  { x: 0.0,   z: 0.45, r: 0.135, L1: 0.40, L2: 0.32, sx: 1 },
  flipper: { x: -0.33, z: 0.40, r: 0.13,  L1: 0.30, L2: 0.25, sx: 1.75 },
}
/** the parts, one merged geometry each; colours = today's glove / cuff / cord (open-hands C) + the stitch */
export type HandPart = 'glove' | 'stitch' | 'cuff' | 'cord' | 'gem'
export const HAND_PARTS: readonly HandPart[] = ['glove', 'stitch', 'cuff', 'cord', 'gem']
export const HAND_COLORS: Record<Exclude<HandPart, 'glove' | 'gem'>, string> = { stitch: '#e0cfa6', cuff: '#b9a582', cord: '#7a5a35' }

// ── M513 s4 (Alex 12-09: in first person the mitts read near-BLACK, not the close-up's brown leather) ──
// Two causes: the glove wore the keeper's 'Hands and feet' colour raw (the default, CLOTH[5] #3f3a33, is a near-black brown-grey),
// and the first-person light (a back-lit mitt in the Wilds, the Station's shade, the Crucible's dark air) took what was left.
// The modelled mitt is LEATHER: its colour is the leather brown, DYED by the keeper's colour (a share of it), never darker than a
// floor; and the first-person mitt carries its own glow (FP_LEATHER_GLOW of its colour as emissive), so a lit scene shades it and a
// dark one cannot take it to black. The bodies wear the same leather (the POV matches the body, M29).
export const LEATHER = '#7a5232'
export const LEATHER_DYE = 0.35, LEATHER_MIN_LUM = 0.27, FP_LEATHER_GLOW = 0.45
// all in sRGB hex terms (a paint mix + a perceived floor), NOT three's Color (that holds linear values, where a 0.27 floor is a tan)
const rgbOf = (hex: string) => { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255) }
const lumRgb = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
/** the mitt's leather for a keeper's hands colour (sRGB hex in, sRGB hex out) */
export function leatherOf(accent: string): string {
  const a = rgbOf(accent), c = rgbOf(LEATHER)
  let mix = c.map((v, i) => v + (a[i] - v) * LEATHER_DYE)
  const L = lumRgb(mix); if (L < LEATHER_MIN_LUM) mix = mix.map(v => v * LEATHER_MIN_LUM / Math.max(L, 1e-3))
  return '#' + mix.map(v => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('')
}
/** perceived luminance of an sRGB hex (0..1, the leather floor's measure; tests) */
export const lumOf = (hex: string) => lumRgb(rgbOf(hex))

// ── M513 s4: the BRACELET (the left hand's vessel), modelled ON the cuff: an elliptic band whose inner face lies on the cuff's own
// surface (the cuff is as wide as the palm and half as thick, so s2/s3's round torus stood off it by half its depth: 'floats loose').
// Baked with the hand (so it rides every pose / frame exactly), drawn only where a bracelet is worn (open-hands' left mitt).
export const RING_TUBE = 0.06, RING_COLOR = '#c9a24a'
export function cuffSize(): { a: number; b: number; z: number; len: number } { const [pw, pt, ph] = B.palm; return { a: 0.5 * pw * 1.04, b: 0.5 * pt * 1.15, z: -ph / 2 - 0.02, len: 0.2 } }
const RADIAL = 10, CAPSEG = 3

/** The modelled mitts are ON for everyone (M513 s5, Alex 12-09: the default); ?hands=0 (or ?hands=oval) brings back the oval mittens.
 *  `search` for tests; the page's own URL otherwise. (?hands=model, the s2-s4 flag, still reads as on.) */
export function handsModelOn(search?: string): boolean {
  const s = search ?? (typeof location === 'undefined' ? '' : location.search)
  try { const v = new URLSearchParams(s).get('hands'); return v !== '0' && v !== 'oval' } catch { return true }
}

const D = THREE.MathUtils.degToRad
function joint(name: string, parent: THREE.Object3D, p: [number, number, number]): THREE.Group {
  const g = new THREE.Group(); g.name = name; g.position.set(...p); g.rotation.order = 'ZYX'; parent.add(g); return g
}
function piece(parent: THREE.Object3D, geo: THREE.BufferGeometry, part: HandPart | 'ring'): THREE.Mesh {
  const m = new THREE.Mesh(geo); m.userData.part = part; parent.add(m); return m
}
/** a segment along the joint's local +Z from 0 to L: a capsule, x-stretched for the flipper, with a stitch ring at its middle */
function segment(j: THREE.Group, r: number, L: number, sx: number) {
  const cap = new THREE.CapsuleGeometry(r, L, CAPSEG, RADIAL); cap.rotateX(Math.PI / 2); cap.translate(0, 0, L / 2); cap.scale(sx, 1, 1)
  piece(j, cap, 'glove')
  const st = new THREE.TorusGeometry(r * 1.01, 0.014, 3, 12); st.scale(sx, 1, 1); st.translate(0, 0, L / 2)
  piece(j, st, 'stitch')
}

export interface HandRig { root: THREE.Group; joints: Record<string, THREE.Group> }
/** The rig in the model frame (a right hand), at rest angles 0. Every joint named per HAND_BONES. */
export function buildHandRig(): HandRig {
  const root = new THREE.Group(); root.name = 'hand-model'
  const [pw, pt, ph] = B.palm
  piece(root, new RoundedBoxGeometry(pw, pt, ph, 2, B.bevel), 'glove')
  const gem = new THREE.IcosahedronGeometry(0.12, 0); gem.scale(1, 0.6, 1); gem.translate(0, pt / 2 + 0.02, 0.05); piece(root, gem, 'gem')
  // today's cord-whipped cuff: a short rolled band at the palm's base, two cords round it
  const cuff = new THREE.CylinderGeometry(0.5, 0.5, 0.2, 16); cuff.rotateX(Math.PI / 2); cuff.scale(pw * 1.04, pt * 1.15, 1); cuff.translate(0, 0, -ph / 2 - 0.02); piece(root, cuff, 'cuff')
  for (const dz of [-0.05, 0.05]) { const c = new THREE.TorusGeometry(0.5, 0.03, 4, 16); c.scale(pw * 1.06, pt * 1.22, 1); c.translate(0, 0, -ph / 2 - 0.02 + dz); piece(root, c, 'cord') }
  { // s4: the bracelet, snug: inner semi-axes = the cuff's (a, b) + a hair, so its inner face sits ON the cuff
    const { a, b, z } = cuffSize(), R0 = 0.5, t = RING_TUBE, sx = (a * 1.01) / (R0 - t), sy = (b * 1.01) / (R0 - t)
    const ring = new THREE.TorusGeometry(R0, t, 6, 24); ring.scale(sx, sy, 0.8); ring.translate(0, 0, z); piece(root, ring, 'ring')
  }
  const joints: Record<string, THREE.Group> = {}
  for (const d of ['index', 'middle', 'flipper'] as const) {
    const f = FINGER[d], r = f.r * B.r, L1 = f.L1 * B.L, L2 = f.L2 * B.L
    const j1 = joint(HAND_BONES[d][0], root, [f.x, 0, f.z]); segment(j1, r, L1, f.sx)
    const j2 = joint(HAND_BONES[d][1], j1, [0, 0, L1]); segment(j2, r * 0.95, L2, f.sx)
    joints[j1.name] = j1; joints[j2.name] = j2
  }
  const t1 = joint(HAND_BONES.thumb[0], root, [0.42 * pw, -0.06, -0.12]); segment(t1, 0.13 * B.th, 0.30, 1)
  const t2 = joint(HAND_BONES.thumb[1], t1, [0, 0, 0.30]); segment(t2, 0.12 * B.th, 0.26, 1)
  joints[t1.name] = t1; joints[t2.name] = t2
  return { root, joints }
}

/** Seat a pose's angles on the rig's joints (absolute: nothing accumulates). */
export function poseHandRig(rig: HandRig, pose: HandPose) {
  for (const d of ['index', 'middle', 'flipper'] as const) {
    const [c1, c2, sp] = pose[d], [a, b] = HAND_BONES[d]
    rig.joints[a].rotation.set(D(c1), D(sp), 0); rig.joints[b].rotation.set(D(c2), 0, 0)
  }
  const [tx, ty, tz, tc] = pose.thumb, [a, b] = HAND_BONES.thumb
  rig.joints[a].rotation.set(D(tx), D(ty), D(tz)); rig.joints[b].rotation.set(D(tc), 0, 0)
  rig.root.rotation.set(0, D(pose.turn ?? 0), 0)
  rig.root.updateMatrixWorld(true)
}

/** Where a digit's tip is, model frame, in a pose (the unit test's forward kinematics: does 'point' point?) */
export function tipOf(pose: HandPose, d: Digit): THREE.Vector3 {
  const rig = buildHandRig(); poseHandRig(rig, pose)
  const j2 = rig.joints[HAND_BONES[d][1]]
  const L = d === 'thumb' ? 0.26 : FINGER[d].L2 * B.L
  return new THREE.Vector3(0, 0, L).applyMatrix4(j2.matrixWorld)
}

/** Model frame -> first-person hand frame (open-hands buildHand's): fingers +Y, back of the glove +Z (toward the lens), thumb
 *  -X for the right hand; one unit = `size` m. */
export function fpFrame(side: 1 | -1, size: number): THREE.Matrix4 {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0))
  return new THREE.Matrix4().makeScale(side * size, size, size).multiply(m)
}
/** Model frame -> a keeper body's hand-r frame (the body faces +Z, its right hand at -X): fingers hang -Y, the back of the
 *  glove faces forward and a little out (a 3/4 turn: edge-on, palm-in, the mitt read as a sliver from the front, s2 lobby
 *  shot), the thumb toward the body; the left hand mirrors it. One unit = 1 (the caller's put() scales it). */
export const BODY_TURN = -0.6
export function bodyFrame(side: 1 | -1): THREE.Matrix4 {
  const m = new THREE.Matrix4().makeRotationY(BODY_TURN).multiply(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)))
  // the hand's centre (palm + fingers + cuff) sits on the origin, where the oval's centre was
  m.multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.35))
  return side === 1 ? m : new THREE.Matrix4().makeScale(-1, 1, 1).multiply(m)
}

// ── M513 s3: THE GRIP FIT. The grip pose closes the fist round a handle that runs along the model X (thumb side to flipper side)
//    through FIST_HOLE (forward kinematics, test 6: between the palm and the curled middle finger). gripQuat turns the first-person
//    hand (fpFrame) so that handle axis lies along the gun's: the TRIGGER hand (right) on the pistol grip, handle up, the back of the
//    mitt out to the right, fingers round the front; the SUPPORT hand (left) on the handguard's left side, fingers over its top,
//    thumb back along the barrel, the back of the mitt out to the left (to the lens). fp-gun places it per gun (GunTune MR_* / ML_*:
//    the tune's own nudges + turn on top, set per gun in GUN_MODEL_FIT, live on the gun bench). Held frame = fp-gun's: the gun
//    points -Z, up +Y, right +X.
export const FIST_HOLE: readonly [number, number, number] = [0, -0.3, 0.28]
export type GripRole = 'trigger' | 'support' | 'cradle'
// ── M513 s7: THE CRADLE (Alex 12-09, on the s6 Backbone shot: the support hand is a FIST punching the gun's side; it should be PALM
//    UP under the fore-end, fingers curled up round it, holding the gun up). The 'cradle' pose's palm lies under the handguard: the
//    back of the mitt faces DOWN (a little to the right), the fingers run across under the gun to its LEFT side (the lens's side)
//    and curl UP round it, so the lens sees four leather fingers hugging the gun; the heel, thumb and cuff tuck under / behind it
//    on the right (bench tries: fingers to the far side hid the whole hand and left only the cuff's end, a disc, facing the lens).
//    Its anchor is CRADLE_SEAT (the palm's face, mid palm), not the fist's hole: it goes on the gun's underside at the foregrip.
export const CRADLE_SEAT: readonly [number, number, number] = [0, -0.25, 0]
export const CRADLE_BACK: readonly [number, number, number] = [0.3, -0.95, 0]
/** the hand's rotation in the held frame (the hand group's quaternion), before the per-gun turn */
export function gripQuat(role: GripRole): THREE.Quaternion {
  // columns = where the FP frame's X / Y / Z go. FP (fpFrame): X = -thumb (right) / +thumb (left), Y = fingers, Z = the back.
  const m = new THREE.Matrix4()
  if (role === 'trigger') m.makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0))
  else if (role === 'support') {
    // s3 shots: palm on the handguard's left side, the fingers up and over its top, the thumb back along it, the wrist down: the
    // back of the mitt faces the lens (up-left of the gun) and the cuff is seen side-on (cradled from below, it was end-on, a disc)
    const back = new THREE.Vector3(-0.95, 0.3, 0).normalize(), thumb = new THREE.Vector3(0, 0, 1)
    m.makeBasis(thumb, new THREE.Vector3().crossVectors(back, thumb), back)
  } else {   // s7: palm up under the fore-end (left hand: FP X = the thumb): back down-right, fingers left (to the lens), thumb back
    const back = new THREE.Vector3(...CRADLE_BACK).normalize(), fingers = new THREE.Vector3(back.y, -back.x, 0)
    m.makeBasis(new THREE.Vector3().crossVectors(fingers, back), fingers, back)
  }
  return new THREE.Quaternion().setFromRotationMatrix(m)
}
/** The hand group's pose so FIST_HOLE sits on `anchor` (held frame, m): pos = anchor + nudge - turn*Q*fp(hole)*size.
 *  fit = [dx, dy, dz, pitch, yaw, roll] (m, rad; the turn is applied in the held frame, about the handle). */
export function gripPlace(side: 1 | -1, role: GripRole, anchor: readonly [number, number, number], size: number, fit: readonly number[], pos: THREE.Vector3, quat: THREE.Quaternion) {
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(fit[3], fit[4], fit[5], 'XYZ'))
  quat.copy(turn).multiply(gripQuat(role))
  const hole = new THREE.Vector3(...(role === 'cradle' ? CRADLE_SEAT : FIST_HOLE)).applyMatrix4(fpFrame(side, size)).applyQuaternion(quat)
  pos.set(anchor[0] + fit[0] - hole.x, anchor[1] + fit[1] - hole.y, anchor[2] + fit[2] - hole.z)
}

/** The gun's half-width (m, its own frame) at a point: the widest box-like part (box / cyl / tube) whose y-z extent holds the point
 *  (a little slack). The support mitt's palm sits on the handguard's LEFT SIDE, so its anchor is the foregrip point moved out by this:
 *  a fat Breacher's mitt sits wider than a thin Repeater's, from the gun's own table. None found = 0.022 (a typical handguard). */
export function halfWidthAt(parts: readonly { o: readonly number[]; s: readonly number[]; shape?: string }[], pt: readonly number[]): number {
  let hw = 0
  for (const p of parts) {
    if (p.shape && p.shape !== 'box' && p.shape !== 'cyl' && p.shape !== 'tube') continue
    if (Math.abs(pt[1] - p.o[1]) <= p.s[1] / 2 + 0.015 && Math.abs(pt[2] - p.o[2]) <= p.s[2] / 2 + 0.01) hw = Math.max(hw, Math.abs(p.o[0]) + p.s[0] / 2)
  }
  return hw || 0.022
}

/** M513 s3: a keeper BODY holding a gun (another player, third person): the right mitt in the grip pose, its fist round the held
 *  gun's handle. keeper-figure-view puts the gun prop's grip at the hand + BODY_GRIP_AT (m), so the fist's hole goes there (in
 *  hand units: / BODY_HAND_SIZE); the handle (model X) stands up, the fingers wrap forward (+Z), the back of the mitt faces out. */
export const BODY_GRIP_AT: readonly [number, number, number] = [0, 0, 0.04]   // held-gun-prop: the grip box sits ~(0, 0, -0.02) off the prop's origin (turned), the prop at the hand + (0, 0.02, 0.06)
export function bodyGripFrame(side: 1 | -1, handSize: number): THREE.Matrix4 {
  // side 1 = the figure's right hand, at -X: the back of the mitt faces -X; the left hand is its mirror
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1))
  if (side === -1) m.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1))
  const hole = new THREE.Vector3(...FIST_HOLE).applyMatrix4(m)
  return new THREE.Matrix4().makeTranslation(BODY_GRIP_AT[0] / handSize - hole.x, BODY_GRIP_AT[1] / handSize - hole.y, BODY_GRIP_AT[2] / handSize - hole.z).multiply(m)
}

/** the parts + the bracelet (`ring`, s4: baked with the hand, not counted in `tris`: only a bracelet hand draws it) */
export type BakedHand = Record<HandPart | 'ring', THREE.BufferGeometry> & { tris: number }
const BAKES = new Map<string, BakedHand>()
/** The posed hand as ONE geometry per part, in `frame` (cached by key; callers share the geometries, never dispose them). */
export function bakeHand(poseId: HandPoseId, frame: THREE.Matrix4, key: string): BakedHand {
  const k = `${poseId}|${key}`, hit = BAKES.get(k); if (hit) return hit
  const out = bakeHandPose(HAND_POSES[poseId], frame)
  BAKES.set(k, out); return out
}

// ── M562 s2 (Alex 12-11 eve: "one open/close slider per finger"): a digit's curl, -1 (open flat) .. 0 (the pose as modelled) ..
//    +1 (closed: the grip pose's angles). The fingers keep their spread opening and lose it closing (the grip's is 0); the thumb
//    opens out to the side (root y 80) and closes across like the grip's.
export interface Curls { index: number; middle: number; flipper: number; thumb: number }
const OPEN_THUMB: HandPose['thumb'] = [0, 80, 0, 0]
export function curledPose(base: HandPose, c: Curls): HandPose {
  const lerp = <T extends number[]>(a: T, b: T, t: number) => a.map((v, i) => v + (b[i] - v) * t) as T
  const out: HandPose = { ...base, index: [...base.index], middle: [...base.middle], flipper: [...base.flipper], thumb: [...base.thumb] }
  for (const d of ['index', 'middle', 'flipper'] as const) {
    const t = Math.max(-1, Math.min(1, c[d] || 0)); if (!t) continue
    out[d] = lerp(base[d], t > 0 ? HAND_POSES.grip[d] : [0, 0, base[d][2]] as [number, number, number], Math.abs(t))
  }
  const t = Math.max(-1, Math.min(1, c.thumb || 0))
  if (t) out.thumb = lerp(base.thumb, t > 0 ? HAND_POSES.grip.thumb : OPEN_THUMB, Math.abs(t))
  return out
}
export const curlsZero = (c: Curls) => !c.index && !c.middle && !c.flipper && !c.thumb

/** The posed hand baked in `frame`, UNCACHED (the caller owns the geometries: dispose them when replaced). */
export function bakeHandPose(pose: HandPose, frame: THREE.Matrix4, skin = false): BakedHand {
  const rig = buildHandRig(); poseHandRig(rig, pose)
  const flip = frame.determinant() < 0
  const parts: Record<HandPart | 'ring', THREE.BufferGeometry[]> = { glove: [], stitch: [], cuff: [], cord: [], gem: [], ring: [] }
  rig.root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return
    let g = m.geometry.clone()
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(frame, m.matrixWorld))
    if (flip) g = flipWinding(g)
    g.deleteAttribute('uv')
    if (skin) skinRigid(g, Math.max(0, HAND_SKIN_BONES.indexOf(m.parent!.name as typeof HAND_SKIN_BONES[number])))   // M565 s1
    parts[m.userData.part as HandPart | 'ring'].push(g)
  })
  const out = {} as BakedHand; let tris = 0
  for (const p of HAND_PARTS) {
    const list = parts[p], allIdx = list.every(g => !!g.index)
    const geo = mergeGeometries(allIdx ? list : list.map(g => g.index ? g.toNonIndexed() : g), false)!
    out[p] = geo; tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3
  }
  out.ring = mergeGeometries(parts.ring, false)!
  out.tris = tris
  rig.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose() })
  return out
}

// ── M565 s1 (Alex 12-12: "more sliders per key ... the hands specifically, so i can update the running animations to our new
//    hands"): A BODY MITT THE CLIPS POSE PER FRAME. The keeper's hand is baked ONCE (as before) but each vertex keeps the joint
//    it rode on (skinIndex, weight 1: the segments are rigid), and keeper-merge turns the hand mover's merged meshes into
//    SkinnedMeshes over 9 bones (palm + the 8 joints). A clip's finger curls then re-seat 9 bone matrices on a joint-only rig
//    (curledPose -> poseHandRig -> bone = rel * frame * joint): no geometry rebake, the same 2 draws per hand as the merged mitt.
//    Curls are -1 open .. 0 as modelled (the bake's own pose) .. +1 closed, the M562 convention (curledPose).
export const HAND_SKIN_BONES = ['hand-model', ...DIGITS.flatMap(d => HAND_BONES[d])] as const
function skinRigid(g: THREE.BufferGeometry, bone: number) {
  const n = g.attributes.position.count, idx = new Uint16Array(n * 4), w = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) { idx[i * 4] = bone; w[i * 4] = 1 }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4))
}
/** bakeHand with per-vertex joint indices (cached apart from the plain bake) */
export function bakeHandSkinned(poseId: HandPoseId, frame: THREE.Matrix4, key: string): BakedHand {
  const k = `skin|${poseId}|${key}`, hit = BAKES.get(k); if (hit) return hit
  const out = bakeHandPose(HAND_POSES[poseId], frame, true)
  BAKES.set(k, out); return out
}
/** what bodyHand leaves on a skinnable hand group (userData.handBake), for keeper-merge to rig it */
export interface HandBake { frame: THREE.Matrix4; base: HandPoseId }
/** a skinned mitt's live state (the hand group's userData.handSkin) */
export interface HandSkin { rig: HandRig; bones: THREE.Bone[]; bind: THREE.Matrix4[]; relF: THREE.Matrix4; base: HandPose; c: [number, number, number, number]; skel: THREE.Skeleton }
export type Curl4 = [number, number, number, number]
function seatHandBones(s: HandSkin, pose: HandPose) {
  poseHandRig(s.rig, pose)
  HAND_SKIN_BONES.forEach((n, i) => { const b = s.bones[i]; b.matrix.multiplyMatrices(s.relF, i ? s.rig.joints[n].matrixWorld : s.rig.root.matrixWorld); b.matrixWorldNeedsUpdate = true })
}
/** keeper-merge: a merged hand geometry (it carries skinIndex) -> a SkinnedMesh on the hand group `own`; `rel` = the parts' own
 *  transform in the group (put()'s scale + tilt). The bones are made once per group (both meshes, toon + ink, share them). */
export function skinHandMesh(own: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, rel: THREE.Matrix4): THREE.SkinnedMesh {
  let s = own.userData.handSkin as HandSkin | undefined
  if (!s) {
    const hb = own.userData.handBake as HandBake
    const rig = buildHandRig(); rig.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose() })   // the joints only
    const bones = HAND_SKIN_BONES.map(n => { const b = new THREE.Bone(); b.name = `${own.name}:${n}`; b.matrixAutoUpdate = false; own.add(b); return b })
    s = { rig, bones, bind: [], relF: rel.clone().multiply(hb.frame), base: HAND_POSES[hb.base], c: [0, 0, 0, 0], skel: null as unknown as THREE.Skeleton }
    seatHandBones(s, s.base); s.bind = bones.map(b => b.matrix.clone())
    own.updateMatrixWorld(true)
    s.skel = new THREE.Skeleton(bones)   // inverses from the bones as built = the bake's own pose
    own.userData.handSkin = s
  }
  const m = new THREE.SkinnedMesh(geo, mat); own.add(m); m.updateMatrixWorld(true); m.bind(s.skel, m.matrixWorld)
  m.computeBoundingSphere(); if (m.boundingSphere) m.boundingSphere.radius *= 1.6   // room for the fingers to open
  return m
}
/** Seat a skinned mitt's fingers: c = [index, middle, ring + pinky, thumb], -1 open .. 0 the bake's pose .. +1 closed. Cheap when
 *  nothing changed (the last curls are kept); false = not a skinned mitt (the oval, or a figure built without handRig). */
export function curlBodyHand(own: THREE.Object3D, c: readonly number[]): boolean {
  const s = own.userData.handSkin as HandSkin | undefined; if (!s) return false
  if (s.c[0] === c[0] && s.c[1] === c[1] && s.c[2] === c[2] && s.c[3] === c[3]) return true
  for (let i = 0; i < 4; i++) s.c[i] = c[i]
  const k: Curls = { index: c[0], middle: c[1], flipper: c[2], thumb: c[3] }
  seatHandBones(s, curlsZero(k) ? s.base : curledPose(s.base, k))
  return true
}
const DQ = new THREE.Quaternion(), DM = new THREE.Matrix4(), DV = new THREE.Vector3(), DS = new THREE.Vector3()
/** the checks' reading: each bone's turn away from the bake's pose (deg), off the bone matrices the GPU skins with */
export function handBoneDeg(own: THREE.Object3D): Record<string, number> | null {
  const s = own.userData.handSkin as HandSkin | undefined; if (!s) return null
  const out: Record<string, number> = {}
  HAND_SKIN_BONES.forEach((n, i) => {
    DM.copy(s.bind[i]).invert().premultiply(s.bones[i].matrix).decompose(DV, DQ, DS)
    out[n] = Math.round(THREE.MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(DQ.w)))) * 10) / 10
  })
  return out
}

function flipWinding(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()])
  const a = g.index!.array as ArrayLike<number> & { [i: number]: number }
  for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t }
  g.index!.needsUpdate = true
  return g
}

/** An ink hull for a toon body: the glove pushed out along its normals (a scaled copy would slide off thin fingers). */
export function inkHull(g: THREE.BufferGeometry, k: number): THREE.BufferGeometry {
  const h = g.clone(), p = h.attributes.position, n = h.attributes.normal
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k)
  p.needsUpdate = true; return h
}

// ── the checks' probe (window.__handsModel, only ever filled with the flag on): every model hand built, where, its pose, and
//    whether it is on screen now (attached to a scene, every ancestor visible). WeakRefs: a figure that is dropped is not kept.
const LIVE: WeakRef<THREE.Object3D>[] = []
export function noteHand(o: THREE.Object3D, where: 'fp' | 'body', pose: HandPoseId) {
  o.userData.handModel = pose; o.userData.handWhere = where
  LIVE.push(new WeakRef(o))
}
function shown(o: THREE.Object3D): boolean {
  let n: THREE.Object3D | null = o
  while (n) { if (!n.visible) return false; if ((n as THREE.Scene).isScene) return true; n = n.parent }
  return false
}
if (typeof window !== 'undefined') (window as unknown as { __handsModel?: unknown }).__handsModel = {
  on: () => handsModelOn(),
  /** the five poses side by side (palm row + back row), drawn with three from the game's own baked geometry: the close-up shot */
  sheet: (glove = '#6e4a2c') => poseSheet(glove),
  hands: () => LIVE.map(r => r.deref()).filter((o): o is THREE.Object3D => !!o).map(o => ({ where: o.userData.handWhere as string, pose: o.userData.handModel as string, shown: shown(o), name: o.name })),
}

function poseSheet(glove: string): string {
  const W = 1500, H = 640, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H, false)
  const sc = new THREE.Scene(); sc.background = new THREE.Color('#efe3cc')
  sc.add(new THREE.HemisphereLight('#fff6e8', '#6b5a48', 1.6)); const sun = new THREE.DirectionalLight('#ffffff', 2.2); sun.position.set(2, 4, 6); sc.add(sun)
  const cam = new THREE.OrthographicCamera(-7.6, 7.6, 3.25, -3.25, 0.1, 50); cam.position.set(0, 0, 20)
  const col: Record<HandPart, string> = { glove, stitch: HAND_COLORS.stitch, cuff: HAND_COLORS.cuff, cord: HAND_COLORS.cord, gem: '#7fb6d9' }
  // model frame -> fingers up, palm to the lens (row 1) / the back to the lens (row 2, the first-person side)
  const up = new THREE.Matrix4().makeRotationX(-Math.PI / 2)
  HAND_POSE_IDS.forEach((id, i) => {
    const h = bakeHand(id, up, 'sheet')
    for (const [row, ry] of [[0, -0.35], [1, Math.PI + 0.35]] as const) {
      const g = new THREE.Group(); g.position.set(-6 + i * 3, row ? -1.55 : 1.55, 0); g.rotation.y = ry
      for (const p of HAND_PARTS) g.add(new THREE.Mesh(h[p], new THREE.MeshStandardMaterial({ color: col[p], roughness: p === 'gem' ? 0.3 : 0.7, emissive: p === 'gem' ? new THREE.Color(col.gem) : undefined, emissiveIntensity: p === 'gem' ? 0.6 : 0 })))
      g.scale.setScalar(1.15); sc.add(g)
    }
  })
  r.render(sc, cam); const url = r.domElement.toDataURL('image/png'); r.dispose(); return url
}
