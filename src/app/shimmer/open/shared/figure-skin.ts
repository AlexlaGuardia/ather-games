// BETA M299 s2 (Glade draw calls): a figure that was one mesh per JOINT per material (GregModel: toon + ink per joint + face +
// eyes = 14 draws; a merged keeper friend: toon / ink / flat on the root + 5 movers = 14-18) becomes ONE skinned mesh per
// material, whose skeleton IS the figure's own joint groups (the M293 s2 moglin-parts trick): every vertex rides its one joint
// rigidly (skinWeight 1), the vertices stay in that joint's local frame (bind = identity, bone inverses identity), so the rig's
// pose code is untouched and nothing moves. Pure (no React): the tests build it.
import * as THREE from 'three'
import type { FriendFigure, FriendJoint, JointName } from './friend-figure'
import type { MoglinFigure, MoglinJoint } from './moglin-figure'

export interface SkinPart {
  geo: THREE.BufferGeometry; bone: number
  /** the skin shader turns a normal by the bone's matrix, not its inverse-transpose: under a bone with a non-uniform scale S the
   *  normal is stored pre-multiplied by S^-2 (this vector), so R S (S^-2 n) = R S^-1 n = what the normal matrix gave (the shader
   *  normalises). Valid while that bone's scale stays put (poseKeeper only moves, the face only turns). */
  nScale?: readonly [number, number, number]
}

/** Parts in order -> one indexed geometry: position (+ normal, + color when every part has them), skinIndex/skinWeight rigid on
 *  the part's bone. Triangles keep their order and winding (a non-indexed part gets 0..n-1). */
export function skinMerge(parts: SkinPart[]): THREE.BufferGeometry {
  const hasN = parts.every(p => !!p.geo.attributes.normal), hasC = parts.every(p => !!p.geo.attributes.color)
  let nv = 0, ni = 0
  for (const p of parts) { nv += p.geo.attributes.position.count; ni += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count }
  const pos = new Float32Array(nv * 3), nor = hasN ? new Float32Array(nv * 3) : null, col = hasC ? new Float32Array(nv * 3) : null
  const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni)
  let v = 0, i = 0
  for (const p of parts) {
    const P = p.geo.attributes.position, N = p.geo.attributes.normal, C = p.geo.attributes.color, n = P.count, ns = p.nScale
    for (let k = 0; k < n; k++) {
      pos[(v + k) * 3] = P.getX(k); pos[(v + k) * 3 + 1] = P.getY(k); pos[(v + k) * 3 + 2] = P.getZ(k)
      if (nor) {
        let x = N.getX(k), y = N.getY(k), z = N.getZ(k)
        if (ns) { x *= ns[0]; y *= ns[1]; z *= ns[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l }
        nor[(v + k) * 3] = x; nor[(v + k) * 3 + 1] = y; nor[(v + k) * 3 + 2] = z
      }
      if (col) { col[(v + k) * 3] = C.getX(k); col[(v + k) * 3 + 1] = C.getY(k); col[(v + k) * 3 + 2] = C.getZ(k) }
      si[(v + k) * 4] = p.bone; sw[(v + k) * 4] = 1
    }
    if (p.geo.index) { const I = p.geo.index; for (let k = 0; k < I.count; k++) idx[i++] = v + I.getX(k) }
    else for (let k = 0; k < n; k++) idx[i++] = v + k
    v += n
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4))
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  return g
}

/** a skeleton whose bones are the rig's own groups (identity inverses: the vertices are already joint-local) */
export const jointSkeleton = (bones: THREE.Object3D[]) => new THREE.Skeleton(bones as unknown as THREE.Bone[], bones.map(() => new THREE.Matrix4()))
/** one skinned draw, bound with identity (attached mode: three re-derives bindMatrixInverse from where the mesh hangs) */
export function jointSkinned(geo: THREE.BufferGeometry, mat: THREE.Material, skel: THREE.Skeleton, sphere: THREE.Sphere) {
  const m = new THREE.SkinnedMesh(geo, mat)
  m.bind(skel, new THREE.Matrix4()); m.boundingSphere = sphere
  return m
}

// ── the Mould figures (Greg; friend-figure.ts): six joints + the eyes ───────────────────────────────────────────────────────
/** bone order for a Mould figure: its six joints' (inner) groups, then the eyes group (the blink squashes it) */
export const FIGURE_BONES = ['body', 'head', 'armL', 'armR', 'legL', 'legR', 'eyes'] as const
export type FigureBone = (typeof FIGURE_BONES)[number]
/** toon / ink / flat (face lines + eyes): a skinned Mould figure's draw calls */
export const FIGURE_SKINNED_CALLS = 3
export interface FigureSkinned { toon: THREE.BufferGeometry; ink: THREE.BufferGeometry; flat: THREE.BufferGeometry }
const SKINNED = new WeakMap<FriendJoint, FigureSkinned>()   // keyed on the legL joint: standing and seated legs differ
/** The figure's three skinned geometries (built once per figure + legs, shared by every copy; never disposed). `legs` = the
 *  seated pair (GregFigure.sit), else the standing joints. Joint order = Object.keys(f.joints), the order the old JSX drew. */
export function figureSkinned(f: FriendFigure, legs?: { legL: FriendJoint; legR: FriendJoint }): FigureSkinned {
  const J = { ...f.joints, ...(legs ?? {}) } as Record<JointName, FriendJoint>
  let s = SKINNED.get(J.legL)
  if (!s) {
    const names = Object.keys(f.joints) as JointName[], bi = (n: FigureBone) => FIGURE_BONES.indexOf(n)
    s = {
      toon: skinMerge(names.map(n => ({ geo: J[n].toon, bone: bi(n) }))),
      ink: skinMerge(names.map(n => ({ geo: J[n].ink, bone: bi(n) }))),
      flat: skinMerge([{ geo: f.face, bone: bi('head') }, { geo: f.eyes, bone: bi('eyes') }]),
    }
    SKINNED.set(J.legL, s)
  }
  return s
}
/** a sphere round the whole figure in its root's frame, roomy enough for a raised (waving) arm */
export const figureSphere = (crown: number) => new THREE.Sphere(new THREE.Vector3(0, crown * 0.5, 0), crown * 0.5 + 0.7)

// ── BETA M299 s3: the Glade's named Moglins (moglin-figure.ts; MoglinLookModel): toon + ink on eight NESTED joints + face + eyes
// (18 draws) -> the same three skinned draws. The joints nest (legs/arms/head on the body, ears on the head); a bone's world
// matrix carries its parents, so the rigid identity-bind trick holds unchanged.
/** bone order for a named Moglin: its eight joint groups, then the eyes group (the blink squashes it) */
export const MOGLIN_BONES = ['body', 'head', 'earL', 'earR', 'armL', 'armR', 'legL', 'legR', 'eyes'] as const
/** the joints in the order MoglinLookModel drew them (body, its legs + arms, head, its ears): the merged triangle order */
export const MOGLIN_DRAW_ORDER: readonly MoglinJoint[] = ['body', 'legL', 'legR', 'armL', 'armR', 'head', 'earL', 'earR']
/** who hangs on whom (the rest offsets nest) */
export const MOGLIN_PARENT: Readonly<Record<MoglinJoint, MoglinJoint | null>> = { body: null, legL: 'body', legR: 'body', armL: 'body', armR: 'body', head: 'body', earL: 'head', earR: 'head' }
const MOGLIN_SKINNED = new WeakMap<MoglinFigure, FigureSkinned & { sphere: THREE.Sphere }>()
/** a named Moglin's three skinned geometries + a rest sphere in its root frame (built once per look, shared, never disposed) */
export function moglinSkinned(f: MoglinFigure): FigureSkinned & { sphere: THREE.Sphere } {
  let s = MOGLIN_SKINNED.get(f)
  if (!s) {
    const bi = (n: (typeof MOGLIN_BONES)[number]) => MOGLIN_BONES.indexOf(n)
    // rest offsets: a joint's at, plus its parents'
    const off = (n: MoglinJoint): THREE.Vector3 => { const a = new THREE.Vector3(...f.joints[n].at), p = MOGLIN_PARENT[n]; return p ? a.add(off(p)) : a }
    const box = new THREE.Box3(), b = new THREE.Box3()
    for (const n of MOGLIN_DRAW_ORDER) { const g = f.joints[n].ink; g.computeBoundingBox(); box.union(b.copy(g.boundingBox!).translate(off(n))) }
    const sphere = box.getBoundingSphere(new THREE.Sphere()); sphere.radius += 0.3   // a raised (waving) paw, a swung leg
    s = {
      toon: skinMerge(MOGLIN_DRAW_ORDER.map(n => ({ geo: f.joints[n].toon, bone: bi(n) }))),
      ink: skinMerge(MOGLIN_DRAW_ORDER.map(n => ({ geo: f.joints[n].ink, bone: bi(n) }))),
      flat: skinMerge([{ geo: f.face, bone: bi('head') }, { geo: f.eyes, bone: bi('eyes') }]),
      sphere,
    }
    MOGLIN_SKINNED.set(f, s)
  }
  return s
}
/** M303 s1: free a dropped figure's skinned geometries (the Moglin Bench rebuilds the body on a shape-dial change; the game never does) */
export function disposeMoglinSkinned(f: MoglinFigure) {
  const s = MOGLIN_SKINNED.get(f); if (!s) return
  s.toon.dispose(); s.ink.dispose(); s.flat.dispose(); MOGLIN_SKINNED.delete(f)
}

// ── a merged keeper (keeper-merge.ts mergeKeeper): its 'merged' meshes on the root + movers -> one skinned mesh per material ──
/** Skin a MERGED keeper in place: every `userData.merged` mesh hanging on the root or one of `movers` (the parts poseKeeper moves)
 *  is folded into one SkinnedMesh per material on the root, with the root + movers as bones. The named groups stay (poseKeeper,
 *  face turning find them by name). Returns the same group. disposeMergedKeeper frees it (geometry + the skeleton). */
export function skinMergedKeeper(root: THREE.Object3D, movers: readonly string[]): THREE.Object3D {
  const bones = [root, ...movers.map(n => root.getObjectByName(n)).filter((o): o is THREE.Object3D => !!o && o.parent === root)]
  const byMat = new Map<THREE.Material, SkinPart[]>(), old: THREE.Mesh[] = []
  bones.forEach((b, bone) => {
    for (const c of b.children) {
      const m = c as THREE.Mesh
      if (!m.isMesh || !m.userData.merged || (m as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(m.material)) continue
      let list = byMat.get(m.material); if (!list) byMat.set(m.material, list = [])
      const sc = b.scale, uniform = bone === 0 || (Math.abs(sc.x - sc.y) < 1e-9 && Math.abs(sc.y - sc.z) < 1e-9)
      list.push({ geo: m.geometry, bone, ...(uniform ? {} : { nScale: [1 / (sc.x * sc.x), 1 / (sc.y * sc.y), 1 / (sc.z * sc.z)] as const }) }); old.push(m)
    }
  })
  if (!old.length) return root
  // the rest sphere, in the root's frame, padded for the hands' and feet's swing
  root.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), box = new THREE.Box3(), b = new THREE.Box3(), rel = new THREE.Matrix4()
  for (const m of old) { m.geometry.computeBoundingBox(); b.copy(m.geometry.boundingBox!).applyMatrix4(rel.multiplyMatrices(inv, m.matrixWorld)); box.union(b) }
  const sphere = box.getBoundingSphere(new THREE.Sphere()); sphere.radius += 0.3
  const skel = jointSkeleton(bones)
  const made = [...byMat].map(([mat, parts]) => {
    const sm = jointSkinned(skinMerge(parts), mat, skel, sphere)
    sm.name = 'merged'; sm.userData.merged = true; sm.userData.skinned = true
    return sm
  })
  for (const m of old) { m.parent?.remove(m); m.geometry.dispose() }
  root.add(...made)
  root.userData.skeleton = skel
  return root
}
