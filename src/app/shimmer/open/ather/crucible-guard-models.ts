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
import { GUARD_IDS, SUIT_ID, guardUrl, dressGuard, armGuard, SUIT_NODES, WAKE_CLIP, GUARD_INK, type GuardId, type DressedGuard } from '../shared/puppet-guards'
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

/** one of the Three, dressed and armed with its slot's gun */
export function throneGuard(m: ThroneModels, id: GuardId, gunId: string): DressedGuard & { gun: THREE.Object3D | null } {
  const d = dressGuard(m.guards[id].clone(true))
  d.root.name = `m493-guard-${id}`
  return { ...d, gun: armGuard(d.root, gunId) }
}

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

/** the suit at rest, feet at y 0 (the glb's 'suit' node origin), holding `gunId`; group 0 = the body, group 1 = its ink hull */
export function suitBodyGeometry(m: ThroneModels, gunId: string): THREE.BufferGeometry {
  const sc = m.suit.clone(true), suit = sc.getObjectByName(SUIT_NODES.suit)!
  armGuard(suit, gunId)
  const holder = new THREE.Group(); holder.add(suit); suit.position.set(0, 0, 0)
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

export interface WakeSlot { root: THREE.Object3D; mixer: THREE.AnimationMixer; action: THREE.AnimationAction | null; d: DressedGuard; suit: number; gun: string; k: number }
/** a waking suit: a dressed clone of the whole glb minus its stand (the instanced stand stays put), its clip paused, timed by the view */
export function wakeSlot(m: ThroneModels): WakeSlot {
  const sc = m.suit.clone(true)
  const st = sc.getObjectByName(SUIT_NODES.stand); st?.parent?.remove(st)
  const d = dressGuard(sc)
  const mixer = new THREE.AnimationMixer(sc), action = m.wake ? mixer.clipAction(m.wake) : null
  if (action) { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play(); action.paused = true }
  sc.visible = false; sc.name = 'm493-suit-waking'
  return { root: sc, mixer, action, d, suit: -1, gun: '', k: 0 }
}
/** pose a slot at fraction k (0..1) of its wake */
export function poseWake(w: WakeSlot, k: number) {
  if (!w.action) return
  w.action.time = Math.max(0, Math.min(1, k)) * w.action.getClip().duration
  w.mixer.update(0)
}
/** arm the slot's suit with `gunId` (once per assignment) */
export function armWakeSlot(w: WakeSlot, gunId: string) {
  if (w.gun === gunId) return
  armGuard(w.root, gunId)
  w.gun = gunId
}
