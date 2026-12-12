// BETA M493 s14b: THE THRONE'S REAL FIGURES. The sprites lane's glbs (public/open/guards/{seren,cade,wren,suit}.glb, shared/puppet-guards.ts)
// replace s14's placeholder box figures (crucible-guard-figures.ts). Draw budget:
//   - the Three: one dressed clone each (dressGuard: toon + ink + the flake uniform), the gun of their throne slot on 'hand-r' (armGuard).
//   - the 14 suits: asleep / awake / down suits are INSTANCED: the suit's rest pose (its parts + the gun it carries, the ink hull as a
//     second geometry group) baked into ONE geometry per gun (SUIT_GUNS = 5 guns -> 5 instanced meshes, 2 draws each) + one for the stands.
//   - a WAKING suit is a real clone playing the glb's 'wake' clip (WAKE_POOL of them, reused): the motion is the clip's, not a tween.
// Uses three only (no React): crucible-view.tsx mounts these.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GUARD_IDS, SUIT_ID, guardUrl, dressGuard, armGuard, SUIT_NODES, WAKE_CLIP, GUARD_INK, GUARD_SOCKET, type GuardId, type DressedGuard } from '../shared/puppet-guards'
import { inkHull } from '../shared/hand-model'

/** how many suits can play the wake clip at once (more waking together fall back to the instanced pose, stepped as before) */
export const WAKE_POOL = 3

export interface ThroneModels {
  guards: Record<GuardId, THREE.Object3D>   // the glb scenes (clone before use)
  suit: THREE.Object3D; wake: THREE.AnimationClip | null
  urls: string[]
}
let loading: Promise<ThroneModels> | null = null
/** load the four glbs once per page */
export function loadThroneModels(): Promise<ThroneModels> {
  if (loading) return loading
  const loader = new GLTFLoader(), ids = [...GUARD_IDS, SUIT_ID] as const
  loading = Promise.all(ids.map(id => loader.loadAsync(guardUrl(id)))).then(gs => {
    const guards = {} as Record<GuardId, THREE.Object3D>
    GUARD_IDS.forEach((id, i) => { guards[id] = gs[i].scene })
    const s = gs[ids.length - 1]
    return { guards, suit: s.scene, wake: wakeClipOf(s.animations), urls: ids.map(id => guardUrl(id)) }
  })
  loading.catch(() => { loading = null })
  return loading
}

/** the suit's wake as ONE clip. The glb (s2, bce06ab52) carries it as SIX actions all named 'wake', one per node (suit translation, arms,
 *  head, legs): find(name) took only the first, so the suit slid off its stand with its limbs frozen. Merge every 'wake' track. */
export function wakeClipOf(anims: THREE.AnimationClip[]): THREE.AnimationClip | null {
  const w = anims.filter(a => a.name === WAKE_CLIP)
  if (!w.length) return null
  if (w.length === 1) return w[0]
  return new THREE.AnimationClip(WAKE_CLIP, Math.max(...w.map(a => a.duration)), w.flatMap(a => a.tracks))
}

/** one of the Three, dressed and armed with its slot's gun; s14c: its right arm split off at the shoulder (an AimRig) so it can raise the gun */
export function throneGuard(m: ThroneModels, id: GuardId, gunId: string): DressedGuard & { gun: THREE.Object3D | null; rig: AimRig | null; aimW: number } {
  const root = m.guards[id].clone(true)
  const rig = splitArm(root)   // BEFORE dressing: the arm's meshes get their own toon + ink + the figure's one wound field
  const d = dressGuard(root)
  d.root.name = `m493-guard-${id}`
  return { ...d, gun: armGuard(d.root, gunId), rig, aimW: 0 }
}

// ── s14c: THE AIM POSE (review s14b: 'the Guards stand idle like NPCs'). A construct with a target turns to it (the root's yaw) and raises the
// gun on its right arm: the arm turns at the shoulder so the arm points at the target, the hand turns so the gun's barrel (hand-r +z, the
// keeper's socket convention) points at it too; a round kicks it up (recoil). The suit's arm is its own node ('arm-r'); the Three are one
// merged body each, so their right arm is cut out of it at load (splitArm: the triangles round the shoulder -> hand line).
export interface AimRig { pivot: THREE.Object3D; hand: THREE.Object3D; pivotRest: THREE.Quaternion; handRest: THREE.Quaternion }
/** the cut: triangles whose centre lies within ARM_R of the shoulder -> hand line (from ARM_T0 along it to ARM_PAST beyond the hand) */
export const ARM_R = 0.085, ARM_T0 = 0.06, ARM_PAST = 0.14
/** the shoulder, in the figure's frame: x on the gun side, y this fraction of the figure's height */
export const SHOULDER_X = -0.22, SHOULDER_K = 0.795
/** the recoil: a round kicks the aim up this much (rad) and it settles over RECOIL_S game s */
export const RECOIL = 0.32, RECOIL_S = 0.16
export const recoilKick = (sinceShot: number) => sinceShot >= 0 && sinceShot < RECOIL_S ? RECOIL * (1 - sinceShot / RECOIL_S) : 0

/** cut the right arm (shoulder -> hand-r) out of a figure's merged body into its own meshes under a shoulder pivot; hand-r moves onto it */
export function splitArm(root: THREE.Object3D): AimRig | null {
  const hand = root.getObjectByName(GUARD_SOCKET); if (!hand) return null
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert()
  const hp = hand.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv)
  const box = new THREE.Box3().setFromObject(root).applyMatrix4(inv)
  const sh = new THREE.Vector3(SHOULDER_X, box.min.y + SHOULDER_K * (box.max.y - box.min.y), 0)
  const dir = hp.clone().sub(sh), len = dir.length(); dir.multiplyScalar(1 / len)
  const meshes: THREE.Mesh[] = []
  root.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh) })
  const pivot = new THREE.Group(); pivot.name = 'arm-r'; pivot.position.copy(sh)
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cm = new THREE.Vector3()
  for (const m of meshes) {
    const g0 = m.geometry, pos = g0.attributes.position
    const idx = g0.index ? Array.from(g0.index.array) : Array.from({ length: pos.count }, (_, i) => i)
    const M = inv.clone().multiply(m.matrixWorld), keep: number[] = [], arm: number[] = []
    for (let i = 0; i + 2 < idx.length; i += 3) {
      a.fromBufferAttribute(pos, idx[i]).applyMatrix4(M); b.fromBufferAttribute(pos, idx[i + 1]).applyMatrix4(M); c.fromBufferAttribute(pos, idx[i + 2]).applyMatrix4(M)
      cm.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(sh)
      const t = cm.dot(dir), perp = Math.sqrt(Math.max(0, cm.lengthSq() - t * t))
      ;(t > ARM_T0 && t < len + ARM_PAST && perp < ARM_R ? arm : keep).push(idx[i], idx[i + 1], idx[i + 2])
    }
    if (!arm.length) continue
    const kg = g0.clone(); kg.setIndex(keep); kg.clearGroups(); m.geometry = kg
    const ag = g0.clone(); ag.setIndex(arm); ag.clearGroups(); ag.applyMatrix4(M); ag.translate(-sh.x, -sh.y, -sh.z)
    const am = new THREE.Mesh(ag, m.material); am.name = `${m.name}:arm`; pivot.add(am)
  }
  root.add(pivot); pivot.updateMatrixWorld(true); pivot.attach(hand)
  return { pivot, hand, pivotRest: pivot.quaternion.clone(), handRest: hand.quaternion.clone() }
}

/** a suit's own arm (the node 'arm-r', hand-r under it) as an AimRig */
export function suitRig(root: THREE.Object3D): AimRig | null {
  const pivot = root.getObjectByName('arm-r'), hand = pivot?.getObjectByName(GUARD_SOCKET)
  return pivot && hand ? { pivot, hand, pivotRest: pivot.quaternion.clone(), handRest: hand.quaternion.clone() } : null
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _d0 = new THREE.Vector3(), _f0 = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1)
/** pose the rig: w 0 = its rest (canon stance), 1 = arm + barrel on `target` (WORLD), kick (rad) lifts the aim (recoil). The figure's root
 *  must already be placed (its world matrix is read). */
export function aimArm(r: AimRig, target: THREE.Vector3 | null, w: number, kick = 0) {
  r.pivot.quaternion.copy(r.pivotRest); r.hand.quaternion.copy(r.handRest)
  if (!target || w <= 0) return
  const par = r.pivot.parent!; par.updateWorldMatrix(true, false)
  const dT = par.worldToLocal(_v.copy(target)).sub(r.pivot.position).normalize()
  if (kick) { dT.y += kick; dT.normalize() }
  _d0.copy(r.hand.position).applyQuaternion(r.pivotRest).normalize()          // the arm's rest line (shoulder -> hand), parent frame
  _f0.copy(_z).applyQuaternion(r.handRest).applyQuaternion(r.pivotRest)       // the barrel's rest direction, parent frame
  _q.setFromUnitVectors(_d0, dT).multiply(r.pivotRest)                          // the arm on the target
  r.pivot.quaternion.slerpQuaternions(r.pivotRest, _q, Math.min(1, w))
  _q2.setFromUnitVectors(_f0, dT).multiply(r.pivotRest).multiply(r.handRest)    // the barrel on the target (parent frame) ...
  _q.copy(r.pivot.quaternion).invert().multiply(_q2)                            // ... as the hand's turn under the posed arm
  r.hand.quaternion.slerpQuaternions(r.handRest, _q, Math.min(1, w))
}
/** the barrel's world direction (hand-r +z): what a check compares with the target */
export const barrelDir = (r: AimRig, out = new THREE.Vector3()) => { r.hand.updateWorldMatrix(true, false); return out.copy(_z).transformDirection(r.hand.matrixWorld) }

/** bake the meshes under `root` (world matrices relative to `root`) into one vertex-coloured geometry */
function bake(root: THREE.Object3D, skip?: (o: THREE.Object3D) => boolean): THREE.BufferGeometry {
  root.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), parts: THREE.BufferGeometry[] = []
  const walk = (o: THREE.Object3D) => {
    if (skip?.(o)) return
    const m = o as THREE.Mesh
    if (m.isMesh && !o.name.endsWith(':ink')) {
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      if (!src.attributes.normal) src.computeVertexNormals()
      const groups = src.groups.length ? src.groups : [{ start: 0, count: src.attributes.position.count, materialIndex: 0 }]
      const n = src.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color()
      for (const gr of groups) {
        const mm = mats[gr.materialIndex ?? 0] as THREE.MeshStandardMaterial
        c.copy(mm?.color ?? new THREE.Color('#888'))
        for (let i = gr.start; i < gr.start + gr.count && i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', src.attributes.position.clone()); if (src.attributes.normal) g.setAttribute('normal', src.attributes.normal.clone())
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))
      parts.push(g); src.dispose()
    }
    for (const ch of o.children) walk(ch)
  }
  walk(root)
  const out = mergeGeometries(parts, false)!
  parts.forEach(p => p.dispose())
  return out
}

/** the suit at rest, feet at y 0 (the glb's 'suit' node origin), holding `gunId`; group 0 = the body, group 1 = its ink hull.
 *  s14c aim: the gun raised level, straight ahead (+z): an awake suit hunting draws this one */
export function suitBodyGeometry(m: ThroneModels, gunId: string, aim = false): THREE.BufferGeometry {
  const sc = m.suit.clone(true), suit = sc.getObjectByName(SUIT_NODES.suit)!
  armGuard(suit, gunId)
  const holder = new THREE.Group(); holder.add(suit); suit.position.set(0, 0, 0)
  if (aim) { const rg = suitRig(suit); holder.updateMatrixWorld(true); if (rg) aimArm(rg, rg.pivot.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, 50)), 1) }
  const body = bake(holder), ink = inkHull(body, GUARD_INK)
  for (const k of Object.keys(ink.attributes)) if (k !== 'position' && k !== 'normal') ink.deleteAttribute(k)
  ink.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ink.attributes.position.count * 3), 3))
  const both = mergeGeometries([body, ink], true)!
  body.dispose(); ink.dispose()
  return both
}
/** the stand alone (its base on y 0) */
export function suitStandGeometry(m: ThroneModels): THREE.BufferGeometry {
  const sc = m.suit.clone(true), st = sc.getObjectByName(SUIT_NODES.stand)!
  const holder = new THREE.Group(); holder.add(st)
  return bake(holder)
}
/** the glb's stand height: where the 'suit' node rests (m) */
export const suitStandTop = (m: ThroneModels) => m.suit.getObjectByName(SUIT_NODES.suit)?.position.y ?? 0.22

export interface WakeSlot { root: THREE.Object3D; mixer: THREE.AnimationMixer; action: THREE.AnimationAction | null; d: DressedGuard; suit: number; gun: string; k: number; rig: AimRig | null }
/** a waking suit: a dressed clone of the whole glb minus its stand (the instanced stand stays put), its clip paused, timed by the view */
export function wakeSlot(m: ThroneModels): WakeSlot {
  const sc = m.suit.clone(true)
  const st = sc.getObjectByName(SUIT_NODES.stand); st?.parent?.remove(st)
  const d = dressGuard(sc)
  const mixer = new THREE.AnimationMixer(sc), action = m.wake ? mixer.clipAction(m.wake) : null
  if (action) { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play(); action.paused = true }
  sc.visible = false; sc.name = 'm493-suit-waking'
  return { root: sc, mixer, action, d, suit: -1, gun: '', k: 0, rig: suitRig(sc) }
}
/** pose a slot at fraction k (0..1) of its wake */
export function poseWake(w: WakeSlot, k: number) {
  if (!w.action) return
  w.action.time = Math.max(0, Math.min(1, k)) * w.action.getClip().duration
  w.mixer.update(0)
  if (w.rig) { w.rig.pivotRest.copy(w.rig.pivot.quaternion); w.rig.hand.quaternion.copy(w.rig.handRest) }   // the clip's arm = this frame's rest
}
/** s14c: the gun comes up as the suit wakes: none until WAKE_LIFT0 of the clip, level on `target` by its end */
export const WAKE_LIFT0 = 0.3
export const wakeLift = (k: number) => { const u = Math.max(0, Math.min(1, (k - WAKE_LIFT0) / (1 - WAKE_LIFT0))); return u * u * (3 - 2 * u) }
/** arm the slot's suit with `gunId` (once per assignment) */
export function armWakeSlot(w: WakeSlot, gunId: string) {
  if (w.gun === gunId) return
  armGuard(w.root, gunId)
  w.gun = gunId
}
