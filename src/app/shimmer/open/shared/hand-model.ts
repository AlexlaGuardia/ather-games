// BETA M513 s2 (Alex 12-09 picked concept B, docs/looks/m513-s1-2026-12-08/B-poses.jpg): THE KEEPER'S HANDS AS A MODEL, the
// stitched leather mitt, behind ?hands=model (the oval mittens stay the default until Alex flips; revert = flag off).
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

export type HandPoseId = 'rest' | 'grip' | 'point' | 'peace' | 'thumbs'
export const HAND_POSE_IDS: readonly HandPoseId[] = ['rest', 'grip', 'point', 'peace', 'thumbs']
export type Digit = 'index' | 'middle' | 'flipper' | 'thumb'
export const DIGITS: readonly Digit[] = ['index', 'middle', 'flipper', 'thumb']
/** a finger: [root curl, tip curl, root spread] (deg); the thumb: [root x, root y, root z, tip curl] (deg) */
export interface HandPose { index: [number, number, number]; middle: [number, number, number]; flipper: [number, number, number]; thumb: [number, number, number, number] }

/** ★ The pose table (the s1 blockout's POSES, word for word, so the concept sheet Alex picked from IS these hands). */
export const HAND_POSES: Record<HandPoseId, HandPose> = {
  rest:   { index: [8, 6, 7],    middle: [6, 6, 0],    flipper: [10, 8, -8],  thumb: [5, 55, 0, 8] },
  grip:   { index: [55, 50, 0],  middle: [95, 100, 0], flipper: [95, 100, 0], thumb: [35, -35, 0, 25] },
  point:  { index: [0, 0, 0],    middle: [92, 105, 0], flipper: [92, 105, 0], thumb: [40, -60, 0, 20] },
  peace:  { index: [0, 0, 13],   middle: [0, 0, -13],  flipper: [92, 105, 0], thumb: [45, -70, 0, 15] },
  thumbs: { index: [92, 105, 0], middle: [92, 105, 0], flipper: [92, 105, 0], thumb: [0, 82, 0, 0] },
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
const RADIAL = 10, CAPSEG = 3

/** ?hands=model (the row's flag). `search` for tests; the page's own URL otherwise. */
export function handsModelOn(search?: string): boolean {
  const s = search ?? (typeof location === 'undefined' ? '' : location.search)
  try { return new URLSearchParams(s).get('hands') === 'model' } catch { return false }
}

const D = THREE.MathUtils.degToRad
function joint(name: string, parent: THREE.Object3D, p: [number, number, number]): THREE.Group {
  const g = new THREE.Group(); g.name = name; g.position.set(...p); g.rotation.order = 'ZYX'; parent.add(g); return g
}
function piece(parent: THREE.Object3D, geo: THREE.BufferGeometry, part: HandPart): THREE.Mesh {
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

export type BakedHand = Record<HandPart, THREE.BufferGeometry> & { tris: number }
const BAKES = new Map<string, BakedHand>()
/** The posed hand as ONE geometry per part, in `frame` (cached by key; callers share the geometries, never dispose them). */
export function bakeHand(poseId: HandPoseId, frame: THREE.Matrix4, key: string): BakedHand {
  const k = `${poseId}|${key}`, hit = BAKES.get(k); if (hit) return hit
  const rig = buildHandRig(); poseHandRig(rig, HAND_POSES[poseId])
  const flip = frame.determinant() < 0
  const parts: Record<HandPart, THREE.BufferGeometry[]> = { glove: [], stitch: [], cuff: [], cord: [], gem: [] }
  rig.root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return
    let g = m.geometry.clone()
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(frame, m.matrixWorld))
    if (flip) g = flipWinding(g)
    g.deleteAttribute('uv')
    parts[m.userData.part as HandPart].push(g)
  })
  const out = {} as BakedHand; let tris = 0
  for (const p of HAND_PARTS) {
    const list = parts[p], allIdx = list.every(g => !!g.index)
    const geo = mergeGeometries(allIdx ? list : list.map(g => g.index ? g.toNonIndexed() : g), false)!
    out[p] = geo; tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3
  }
  out.tris = tris
  rig.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose() })
  BAKES.set(k, out); return out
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
