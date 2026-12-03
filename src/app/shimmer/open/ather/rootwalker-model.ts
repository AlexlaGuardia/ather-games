// ── BETA M131 s2: the Rootwalker's MODEL (body C, Alex 12-03: the upturned root ball carrying its cracked planter) ──────────────────
// The glb (tools/art/m131/rig.py) is one 5k-tri mesh with a per-vertex `_SKIN` = [bone, weight]; the rest of the weight is the
// core's. Here: the geometry made skinnable once, a skeleton per body (13 bones, ROOT_RIG), and the POSE: a pure map from what the
// sim says the body is doing (walking, a SLAM wind-up and strike, a SNATCH reach and pull, SETTLING into the ground) to bone angles.
// Pure three, no react (rootwalker-body.tsx draws it; rootwalker-model.test.ts measures it).
import * as THREE from 'three'
import { ROOT_RIG } from './rootwalker-rig'

export type RootAct = 'walk' | 'slam' | 'snatch' | 'settle'
/** what the view asks of a body this frame. `p` = 0..1 through the act's current phase */
export interface RootPoseIn {
  t: number                 // seconds (its own clock: the gait)
  speed: number             // m/s over the ground (the gait's amplitude: 0 = stands)
  act?: 'slam' | 'snatch'   // the sim's act (h.root.act)
  windup?: number           // 0..1 through the wind-up
  strike?: number           // seconds since the strike (the sim's recover state)
  settle?: number           // 0..1 through settling into the ground (dead)
}

/** the glb's geometry, skinnable: skinIndex/skinWeight from _SKIN, colours as stored (linear), smooth normals */
export function prepareRootGeo(scene: THREE.Object3D): THREE.BufferGeometry {
  let src: THREE.Mesh | undefined
  scene.traverse(o => { if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh })
  if (!src) throw new Error('rootwalker glb: no mesh')
  const g = src.geometry.clone(), sk = g.getAttribute('_skin')
  if (!sk) throw new Error('rootwalker glb: no _SKIN')
  const n = sk.count, idx = new Uint16Array(n * 4), w = new Float32Array(n * 4), nb = ROOT_RIG.bones.length
  for (let i = 0; i < n; i++) {
    const b = Math.round(sk.getX(i)), wb = sk.getY(i)
    if (!(b >= 0 && b < nb)) throw new Error(`rootwalker glb: bone ${b} out of range`)
    idx[i * 4] = b; idx[i * 4 + 1] = 0; w[i * 4] = b === 0 ? 1 : wb; w[i * 4 + 1] = b === 0 ? 0 : 1 - wb
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4))
  g.deleteAttribute('_skin')
  if (!g.getAttribute('normal')) g.computeVertexNormals()
  g.computeBoundingBox(); g.computeBoundingSphere()
  if (g.boundingSphere) g.boundingSphere.radius *= 2.2   // the snatch arm reaches past the rest pose
  return g
}

export interface RootRig { mesh: THREE.SkinnedMesh; bones: THREE.Bone[]; rest: THREE.Quaternion[]; base: THREE.Vector3[]; len: number[] }
const UP = new THREE.Vector3(0, 1, 0)
/** a rest frame whose +z runs down the limb and +x lies flat (so a turn about x lifts / lowers it) */
function restFrame(dir: THREE.Vector3) {
  const z = dir.clone().normalize(), x = new THREE.Vector3().crossVectors(UP, z)
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize()
  const y = new THREE.Vector3().crossVectors(z, x)
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
}
/** one body: its own bones, the shared geometry + material */
export function makeRootRig(geo: THREE.BufferGeometry, mat: THREE.Material): RootRig {
  const B = ROOT_RIG.bones, bones: THREE.Bone[] = [], rest: THREE.Quaternion[] = [], base: THREE.Vector3[] = [], len: number[] = []
  const core = new THREE.Vector3(...B[0].pivot)
  B.forEach((b, i) => {
    const bone = new THREE.Bone(); bone.name = b.name
    const piv = new THREE.Vector3(...b.pivot), end = new THREE.Vector3(...b.end)
    const q = i === 0 ? new THREE.Quaternion() : restFrame(end.clone().sub(piv))
    if (i === 0) bone.position.copy(core)
    else { bone.position.copy(piv).sub(core); bones[0].add(bone) }
    bone.quaternion.copy(q); bones.push(bone); rest.push(q); base.push(bone.position.clone()); len.push(end.distanceTo(piv))
  })
  const mesh = new THREE.SkinnedMesh(geo, mat)
  mesh.add(bones[0]); mesh.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton(bones))
  return { mesh, bones, rest, base, len }
}

const ix = (name: string) => ROOT_RIG.bones.findIndex(b => b.name === name)
export const BONE = { core: 0, crown: ix('crown'), armL: ix('armL'), armR: ix('armR'), legs: ROOT_RIG.bones.map((b, i) => b.name.startsWith('leg') ? i : -1).filter(i => i >= 0) }
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0)
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion()
const ease = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u) }
/** a limb: its rest frame, then `lift` about its flat axis (negative = up), `swing` about its own up; `stretch` along it */
function limb(r: RootRig, i: number, lift: number, swing = 0, stretch = 1) {
  const b = r.bones[i]; b.quaternion.copy(r.rest[i]).multiply(qa.setFromAxisAngle(AY, swing)).multiply(qb.setFromAxisAngle(AX, lift))
  b.scale.set(1, 1, stretch)
}
/** the slam's strike: the arms come down hard (0.12 s), hold in the ground, then pull out over the recover */
export const STRIKE_SNAP = 0.12
/** what each act last drew (a check reads it: every act played) */
export const ROOT_POSE_SEEN = { walk: 0, slam: 0, snatch: 0, settle: 0 }

/** pose one body for this frame. Returns which act it drew. */
export function poseRoot(r: RootRig, P: RootPoseIn): RootAct {
  const core = r.bones[0], g = Math.min(1, P.speed / 0.9), ph = P.t * 3.4
  let act: RootAct = 'walk', lean = 0.05 * g, roll = Math.sin(ph * 0.5) * 0.07 * g, bob = Math.abs(Math.sin(ph * 0.5)) * 0.05 * g
  let armL = 0, armR = 0, armRStretch = 1, armSwing = Math.sin(ph * 0.5) * 0.12 * g, crownLift = Math.sin(ph * 0.5 - 0.8) * 0.06 * g, sink = 0, flat = 1
  let legLift = (i: number) => { const a = ph + i * (Math.PI * 2 / 9) * 2; return -Math.max(0, Math.sin(a)) * 0.32 * g }   // the roots ripple round: each lifts, sets down
  let legSwing = (i: number) => Math.cos(ph + i * (Math.PI * 2 / 9) * 2) * 0.12 * g
  if (P.settle !== undefined) {
    // it SETTLES: the legs splay flat, the ball sinks and spreads, the crown and its planter tip over, and it is ground
    act = 'settle'; const s = ease(P.settle)
    legLift = () => 0.55 * s; legSwing = () => 0; sink = s * 1.35; flat = 1 - 0.55 * s; lean = 0.35 * s; roll = 0.2 * s; bob = 0
    armL = armR = 0.6 * s; crownLift = 0.9 * s; armSwing = 0
  } else if (P.act === 'slam' && P.strike === undefined) {
    act = 'slam'; const p = ease((P.windup ?? 0) / 0.8)   // the arms are up by 80% of the wind-up and held there: the tell
    armL = armR = -2.35 * p; lean = -0.28 * p; crownLift = -0.25 * p; armSwing = 0
  } else if (P.act === 'slam') {
    act = 'slam'; const k = ease(P.strike! / STRIKE_SNAP), out = ease((P.strike! - 0.9) / 0.6)
    armL = armR = -2.35 + (2.35 + 0.5) * k - 0.5 * out; lean = -0.28 + 0.5 * k - 0.22 * out; crownLift = 0.2 * k * (1 - out); armSwing = 0
  } else if (P.act === 'snatch' && P.strike === undefined) {
    act = 'snatch'; const p = ease(P.windup ?? 0)   // one root arm reaches out, longer and longer
    armR = -1.05 * p; armRStretch = 1 + 2.2 * p; lean = 0.12 * p; armSwing = 0
  } else if (P.act === 'snatch') {
    act = 'snatch'; const k = ease(P.strike! / 0.5)   // the pull: it reels the arm (and the keeper) back in
    armR = -1.05 * (1 - k); armRStretch = 1 + 2.2 * (1 - k); lean = 0.12 * (1 - k); armSwing = 0
  }
  core.position.set(r.base[0].x, r.base[0].y + bob - sink, r.base[0].z)
  core.rotation.set(lean, 0, roll); core.scale.set(1 + (1 - flat) * 0.6, flat, 1 + (1 - flat) * 0.6)
  BONE.legs.forEach((i, k) => limb(r, i, legLift(k), legSwing(k)))
  limb(r, BONE.armL, armL, armSwing); limb(r, BONE.armR, armR, -armSwing, armRStretch)
  limb(r, BONE.crown, crownLift)
  ROOT_POSE_SEEN[act]++
  return act
}
