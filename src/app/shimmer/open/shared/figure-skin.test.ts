// BETA M299 s2: npx tsx src/app/shimmer/open/shared/figure-skin.test.ts
// The skinned figures draw EXACTLY what the per-joint meshes drew: for Greg (standing + seated, posed mid-wave / mid-stride, a
// blink, a turned head) and each friend (merged keeper, walking, head turned), every triangle of every material lands on the same
// world-space corners in the same order (so the same winding), with the same lit normal and the same colour. And the calls fall.
import * as THREE from 'three'
import { gregFigure } from './greg-figure'
import { poseFolk, type FolkAction } from './folk-model'
import { readFileSync } from 'fs'
import { FIGURE_BONES, FIGURE_SKINNED_CALLS, figureSkinned, figureSphere, jointSkeleton, jointSkinned, skinMergedKeeper } from './figure-skin'
import type { JointName } from './friend-figure'
import { FRIEND_IDS } from './friend-figure'
import { FRIEND_LOOKS, friendProportions } from './friend-looks'
import { buildKeeper, poseKeeper } from './keeper-figure'
import { mergeKeeper, meshCount, KEEPER_MOVERS } from './keeper-merge'
import { MOGLIN_BONES, MOGLIN_DRAW_ORDER, MOGLIN_PARENT, moglinSkinned } from './figure-skin'
import { MOGLIN_LOOKS, MOGLIN_LOOK_CALLS, moglinFigure, plainMoglinFigure, holdPose, type MoglinFigure, type MoglinJoint } from './moglin-figure'
import { moglinPose, FUR_TONES, type MoglinAction } from './moglin-model'

let pass = 0
// greg-model.tsx is a client file (React): read its splay off the source
const GREG_SPLAY = Number(/GREG_SPLAY = ([\d.]+)/.exec(readFileSync(new URL('./greg-model.tsx', import.meta.url), 'utf8'))![1])
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

type Tri = { p: number[]; n: number[] | null; c: number[] | null }
const V = new THREE.Vector3(), Nn = new THREE.Vector3(), NM = new THREE.Matrix3(), REL = new THREE.Matrix4(), BM = new THREE.Matrix4()
/** every triangle of a plain mesh, world space (its normal through the mesh's normal matrix, as the shader does) */
function plainTris(m: THREE.Mesh): Tri[] {
  const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index
  NM.getNormalMatrix(m.matrixWorld)
  const out: Tri[] = [], cnt = I ? I.count : P.count
  for (let t = 0; t < cnt; t += 3) {
    const tri: Tri = { p: [], n: N ? [] : null, c: C ? [] : null }
    for (let e = 0; e < 3; e++) {
      const k = I ? I.getX(t + e) : t + e
      V.fromBufferAttribute(P as THREE.BufferAttribute, k).applyMatrix4(m.matrixWorld); tri.p.push(V.x, V.y, V.z)
      if (N) { Nn.fromBufferAttribute(N as THREE.BufferAttribute, k).applyMatrix3(NM).normalize(); tri.n!.push(Nn.x, Nn.y, Nn.z) }
      if (C) tri.c!.push(C.getX(k), C.getY(k), C.getZ(k))
    }
    out.push(tri)
  }
  return out
}
/** every triangle of a skinned mesh, world space, skinned the way three's shader skins it (rigid: one bone, weight 1) */
function skinTris(m: THREE.SkinnedMesh): Tri[] {
  const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index!, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight
  NM.getNormalMatrix(m.matrixWorld)
  const out: Tri[] = []
  for (let t = 0; t < I.count; t += 3) {
    const tri: Tri = { p: [], n: N ? [] : null, c: C ? [] : null }
    for (let e = 0; e < 3; e++) {
      const k = I.getX(t + e)
      ok(SW.getX(k) === 1 && SW.getY(k) === 0, 'rigid weights')
      V.fromBufferAttribute(P as THREE.BufferAttribute, k); m.applyBoneTransform(k, V); V.applyMatrix4(m.matrixWorld); tri.p.push(V.x, V.y, V.z)
      if (N) {   // objectNormal = mat3(bindMatrixInverse * boneMatrix * bindMatrix) * normal, then the normal matrix
        const b = m.skeleton.bones[SI.getX(k)]
        BM.multiplyMatrices(b.matrixWorld, m.skeleton.boneInverses[SI.getX(k)]); REL.multiplyMatrices(m.bindMatrixInverse, BM).multiply(m.bindMatrix)
        Nn.fromBufferAttribute(N as THREE.BufferAttribute, k).applyMatrix3(new THREE.Matrix3().setFromMatrix4(REL)).applyMatrix3(NM).normalize(); tri.n!.push(Nn.x, Nn.y, Nn.z)
      }
      if (C) tri.c!.push(C.getX(k), C.getY(k), C.getZ(k))
    }
    out.push(tri)
  }
  return out
}
function same(name: string, a: Tri[], b: Tri[], useN = true) {
  ok(a.length === b.length && a.length > 0, `${name}: ${a.length} triangles before, ${b.length} after`)
  let worst = 0, bad = 0
  for (let t = 0; t < Math.min(a.length, b.length); t++) {
    const x = a[t], y = b[t]
    for (let i = 0; i < 9; i++) worst = Math.max(worst, Math.abs(x.p[i] - y.p[i]))
    if (useN && x.n && y.n) for (let i = 0; i < 9; i++) if (Math.abs(x.n[i] - y.n[i]) > 1e-4) bad++
    if (x.c && y.c) for (let i = 0; i < 9; i++) if (Math.abs(x.c[i] - y.c[i]) > 1e-6) bad++
    if (!!x.c !== !!y.c) bad++
  }
  ok(worst < 1e-5, `${name}: every corner in place (worst ${worst.toExponential(2)} m)`)
  ok(bad === 0, `${name}: normals + colours identical (${bad} off)`)
}

// ── Greg: the OLD tree (greg-model.tsx before M299 s2: a toon + an ink mesh per joint, face + eyes on the head) vs the new ──
const f = gregFigure()
const toonM = new THREE.MeshToonMaterial({ vertexColors: true }), inkM = new THREE.MeshBasicMaterial({ color: '#1b140e', side: THREE.BackSide }), flatM = new THREE.MeshBasicMaterial({ vertexColors: true })
function gregTree(sit: boolean, skinned: boolean) {
  const top = new THREE.Group(), root = new THREE.Group(); top.add(root)
  top.position.set(3, 0.4, -2); top.rotation.y = 0.7   // placed in a Glade, turned to the keeper
  const j: Record<string, THREE.Object3D | null> = {}, bone: Record<string, THREE.Object3D> = {}, meshes: Record<'toon' | 'ink' | 'flat', THREE.Mesh[]> = { toon: [], ink: [], flat: [] }
  for (const n of Object.keys(f.joints) as JointName[]) {
    const leg = n === 'legL' || n === 'legR', J = sit && leg ? f.sit[n] : f.joints[n], s = n === 'armL' ? -1 : n === 'armR' ? 1 : 0
    const outer = new THREE.Group(); outer.position.set(...J.at); root.add(outer); j[n] = outer
    const inner = new THREE.Group(); inner.rotation.set(0, 0, s * GREG_SPLAY); outer.add(inner); bone[n] = inner
    if (!skinned) {
      const a = new THREE.Mesh(J.toon, toonM), b = new THREE.Mesh(J.ink, inkM); inner.add(a, b); meshes.toon.push(a); meshes.ink.push(b)
      if (n === 'head') { const fc = new THREE.Mesh(f.face, flatM), ey = new THREE.Mesh(f.eyes, flatM); ey.position.set(...f.eyesAt); inner.add(fc, ey); meshes.flat.push(fc, ey); j.eyes = ey }
    } else if (n === 'head') { const ey = new THREE.Group(); ey.position.set(...f.eyesAt); inner.add(ey); j.eyes = ey; bone.eyes = ey }
  }
  let sk: THREE.SkinnedMesh[] = []
  if (skinned) {
    const skel = jointSkeleton(FIGURE_BONES.map(n => bone[n])), geo = figureSkinned(f, sit ? f.sit : undefined), sph = figureSphere(f.crown)
    sk = [jointSkinned(geo.toon, toonM, skel, sph), jointSkinned(geo.ink, inkM, skel, sph), jointSkinned(geo.flat, flatM, skel, sph)]
    root.add(...sk)
  }
  return { top, root, j, meshes, sk }
}
function poseGreg(T: ReturnType<typeof gregTree>, sit: boolean, action: FolkAction, t: number) {
  poseFolk({ head: T.j.head, body: T.root, eyes: T.j.eyes, armL: T.j.armL, armR: T.j.armR, legL: sit ? null : T.j.legL, legR: sit ? null : T.j.legR } as never, action, t, 0.3)
  T.j.head!.rotation.y += 0.5   // the face turning to the keeper (useNpcFace)
  T.top.updateMatrixWorld(true)
}
for (const sit of [false, true]) for (const [action, t] of [['wave', 1.37], ['walk', 0.81], ['idle', 4.0]] as [FolkAction, number][]) {
  const A = gregTree(sit, false), B = gregTree(sit, true)
  poseGreg(A, sit, action, t); poseGreg(B, sit, action, t)
  const tag = `greg ${sit ? 'sit' : 'stand'} ${action}`
  same(`${tag} toon`, A.meshes.toon.flatMap(plainTris), skinTris(B.sk[0]))
  same(`${tag} ink`, A.meshes.ink.flatMap(plainTris), skinTris(B.sk[1]))
  same(`${tag} face+eyes`, A.meshes.flat.flatMap(plainTris), skinTris(B.sk[2]), false)
  ok(meshCount(A.top) === 14 && meshCount(B.top) === FIGURE_SKINNED_CALLS, `${tag}: 14 draws -> ${meshCount(B.top)}`)
}
// a blink squashes the eyes, not the face lines
{ const A = gregTree(false, false), B = gregTree(false, true); for (const T of [A, B]) { T.j.eyes!.scale.y = 0.15; T.top.updateMatrixWorld(true) }
  same('greg blink', A.meshes.flat.flatMap(plainTris), skinTris(B.sk[2]), false) }
// the sphere holds every posed corner (culling never drops a visible Greg)
{ const B = gregTree(false, true); poseGreg(B, false, 'wave', 1.37); const sph = B.sk[0].boundingSphere!.clone().applyMatrix4(B.root.matrixWorld)
  let out = 0; for (const m of B.sk) for (const tr of skinTris(m)) for (let e = 0; e < 3; e++) if (sph.distanceToPoint(new THREE.Vector3(tr.p[e * 3], tr.p[e * 3 + 1], tr.p[e * 3 + 2])) > 0) out++
  ok(out === 0, `greg's sphere holds the waving figure (${out} corners out)`) }

// ── the friends: merged keeper (per mover per material) vs skinned onto the root + movers ──
for (const who of FRIEND_IDS) {
  const mk = () => { const k = mergeKeeper(buildKeeper(FRIEND_LOOKS[who].look, friendProportions(who), FRIEND_LOOKS[who].dress)); const top = new THREE.Group(); top.position.set(-4, 0.2, 6); top.rotation.y = -1.1; top.add(k.group); return { k, top } }
  const A = mk(), B = mk()
  const before = meshCount(A.top)
  // A's merged meshes per material, in the order the skinning folds them (root's first, then each mover's)
  const order = [A.k.group, ...KEEPER_MOVERS.map(n => A.k.group.getObjectByName(n)).filter((o): o is THREE.Object3D => !!o && o.parent === A.k.group)]
  const byMat = new Map<THREE.Material, THREE.Mesh[]>()
  for (const b of order) for (const c of b.children) { const m = c as THREE.Mesh; if (m.isMesh && m.userData.merged) { const l = byMat.get(m.material as THREE.Material) ?? []; l.push(m); byMat.set(m.material as THREE.Material, l) } }
  skinMergedKeeper(B.k.group, KEEPER_MOVERS)
  const after = meshCount(B.top)
  ok(after === byMat.size && after <= 4 && after < before, `${who}: ${before} draws -> ${after}`)
  for (const T of [A, B]) { poseKeeper(T.k, 2.3, 0.6); T.k.group.getObjectByName('head')!.rotation.set(0.1, 0.45, 0); T.top.updateMatrixWorld(true) }
  const sk = B.k.group.children.filter(c => (c as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh[]
  ok(sk.length === byMat.size, `${who}: one skinned mesh per material`)
  for (const s of sk) {
    const olds = byMat.get(s.material as THREE.Material)
    ok(!!olds, `${who}: skinned material was a merged one`)
    if (olds) same(`${who} ${(s.material as THREE.Material).type}|${(s.material as THREE.Material).side}`, olds.flatMap(plainTris), skinTris(s))
  }
  ok(!!B.k.group.getObjectByName('head') && !!B.k.group.getObjectByName('hand-r'), `${who}: the named movers are still there`)
}

// ── M299 s3: the Glade's named Moglins: the OLD tree (moglin-look-model.tsx before s3: toon + ink per NESTED joint, face + eyes
// on the head) vs the skinned one, posed as MoglinLookModel poses them (holdPose(moglinPose), the face turning the head)
function moglinTree(f: MoglinFigure, skinned: boolean) {
  const top = new THREE.Group(), root = new THREE.Group(); top.add(root)
  top.position.set(-2, 0.3, 5); top.rotation.y = 2.1
  const j: Record<string, THREE.Object3D> = {}, meshes: Record<'toon' | 'ink' | 'flat', THREE.Mesh[]> = { toon: [], ink: [], flat: [] }
  for (const n of MOGLIN_DRAW_ORDER) {   // parents come first in this order
    const g = new THREE.Group(); g.position.set(...f.joints[n].at); (MOGLIN_PARENT[n] ? j[MOGLIN_PARENT[n]!] : root).add(g); j[n] = g
    if (!skinned) { const a = new THREE.Mesh(f.joints[n].toon, toonM), b = new THREE.Mesh(f.joints[n].ink, inkM); g.add(a, b); meshes.toon.push(a); meshes.ink.push(b) }
  }
  if (!skinned) { const fc = new THREE.Mesh(f.face, flatM), ey = new THREE.Mesh(f.eyes, flatM); ey.position.set(...f.eyesAt); j.head.add(fc, ey); meshes.flat.push(fc, ey); j.eyes = ey }
  else { const ey = new THREE.Group(); ey.position.set(...f.eyesAt); j.head.add(ey); j.eyes = ey }
  let sk: THREE.SkinnedMesh[] = []
  if (skinned) {
    const skel = jointSkeleton(MOGLIN_BONES.map(n => j[n])), geo = moglinSkinned(f)
    sk = [jointSkinned(geo.toon, toonM, skel, geo.sphere), jointSkinned(geo.ink, inkM, skel, geo.sphere), jointSkinned(geo.flat, flatM, skel, geo.sphere)]
    root.add(...sk)
  }
  return { f, top, root, j, meshes, sk }
}
function poseMoglin(T: ReturnType<typeof moglinTree>, action: MoglinAction, t: number, blink: number) {
  const p = holdPose(moglinPose(action, t), T.f.holds, action), o = T.j
  o.body.rotation.z = p.roll; o.body.position.y = p.bob
  o.head.rotation.x = p.headPitch; o.head.rotation.z = p.headRoll; o.head.rotation.y = 0.45   // + the face turning
  o.earL.rotation.z = 0.78 + p.earDroop * 0.6; o.earR.rotation.z = -0.78 - p.earDroop * 0.6
  o.armL.rotation.set(p.aL[0], 0, -p.aL[1]); o.armR.rotation.set(p.aR[0], 0, -p.aR[1])
  o.legL.rotation.x = p.lL * T.f.stride; o.legR.rotation.x = p.lR * T.f.stride
  o.eyes.scale.y = blink
  T.top.updateMatrixWorld(true)
}
// M299 s4: the plain Moglins are this body too (two coats), so they ride the same check
const MOGLIN_SET: [string, MoglinFigure][] = [...MOGLIN_LOOKS.map(w => [w, moglinFigure(w)] as [string, MoglinFigure]), ...[FUR_TONES[0], FUR_TONES[4]].map(t => [`plain ${t.id}`, plainMoglinFigure(t)] as [string, MoglinFigure])]
for (const [who, fig] of MOGLIN_SET) for (const [action, t, blink] of [['wave', 1.37, 1], ['walk', 0.81, 0.15], ['idle', 4.0, 1]] as [MoglinAction, number, number][]) {
  const A = moglinTree(fig, false), B = moglinTree(fig, true)
  poseMoglin(A, action, t, blink); poseMoglin(B, action, t, blink)
  const tag = `moglin ${who} ${action}`
  same(`${tag} toon`, A.meshes.toon.flatMap(plainTris), skinTris(B.sk[0]))
  same(`${tag} ink`, A.meshes.ink.flatMap(plainTris), skinTris(B.sk[1]))
  same(`${tag} face+eyes`, A.meshes.flat.flatMap(plainTris), skinTris(B.sk[2]), false)
  ok(meshCount(A.top) === MOGLIN_LOOK_CALLS && meshCount(B.top) === FIGURE_SKINNED_CALLS, `${tag}: ${meshCount(A.top)} draws -> ${meshCount(B.top)}`)
  // the rest sphere holds every posed corner (culling never drops a visible Moglin)
  const sph = B.sk[0].boundingSphere!.clone().applyMatrix4(B.root.matrixWorld)
  let out = 0; for (const m of B.sk) for (const tr of skinTris(m)) for (let e = 0; e < 3; e++) if (sph.distanceToPoint(new THREE.Vector3(tr.p[e * 3], tr.p[e * 3 + 1], tr.p[e * 3 + 2])) > 0) out++
  ok(out === 0, `${tag}: the sphere holds the posed figure (${out} corners out)`)
}
// the view mounts the skinned figure, not the per-joint meshes
// (M299 s4: the rig moved into MoglinModel; MoglinLookModel hands it the look's figure)
{ const src = readFileSync(new URL('./moglin-model.tsx', import.meta.url), 'utf8'), look = readFileSync(new URL('./moglin-look-model.tsx', import.meta.url), 'utf8')
  ok(src.includes('moglinSkinned(f)') && src.includes('figure ?? plainMoglinFigure(tone)') && !/<mesh geometry=\{J\.toon\}/.test(src), 'MoglinModel draws moglinSkinned, plain or named')
  ok(/<MoglinModel figure=\{moglinFigure\(who\)\}/.test(look), 'MoglinLookModel is MoglinModel in its look') }

if (fails.length) { console.error(`figure-skin.test: ${pass} pass, ${fails.length} FAIL`); for (const m of [...new Set(fails)].slice(0, 20)) console.error('  ✗ ' + m); process.exit(1) }
console.log(`figure-skin.test: ${pass} pass`)
