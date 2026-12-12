// BETA M132 s2: one rigged spirit's BODY: her own bones, ONE skeleton shared by every part (the loader makes one per mesh),
// her own mixer, the glb's geometry shared by all her kind. No trot here: step() is told what to play.
import * as THREE from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { flapCycles } from './spirit-fly'   // M173
import { makeClipOffsets } from '../shared/anim-offsets'   // M296 s2: the animation editor's saved clips
import { RIG_CLIPS, STAND, airCycles, fadeWeights, idleVariant, gaitCycles, strideLen, type RigClip, type RigLook } from './spirit-rig'

export type RigMats = { skin: THREE.Material; glow: THREE.Material | null; halo: THREE.Material; eye: THREE.Material; /** M250: the glow part's outline (null = none: energy has no solid edge); default halo */ glowHalo?: THREE.Material | null
  /** M314 s2 (Arcet): her own LAMP, when her glow part holds ghost copies first and her lamp after them (glb primitive extras ghostIndices): drawn
   *  as its own mesh 'lamp' (+ 'lampHull' in halo) with this solid material, so only the copies are see-through */ lamp?: THREE.Material | null
  /** M314 s2 (Arcet): a depth-only pass of the ghost part, drawn after her opaque body ('<part>Depth', renderOrder 1), so each see-through copy shows
   *  only its FRONT surface: without it the triangles behind it that draw first blend through as shards */ ghostDepth?: THREE.Material | null }
/** BETA M250 (Alex 11-28): an element motif reads as ENERGY, not a solid prop. A glow look with `energy` draws its part see-through and
 *  additive (no depth write, no outline hull) and CRACKLES: a strike every few twelfths of a second over a low flicker, opacity with it.
 *  Without `energy` the part keeps the slow sine pulse every glow had. */
export type GlowSpec = { lo: number; hi: number; hz: number; energy?: boolean; /** M314: a ghost of her (see-through, normal blending, no pulse) */ ghost?: number }
const hash = (x: number) => { const v = Math.sin(x * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) }
export function glowAt(G: GlowSpec, t: number): { i: number; o: number } {
  const s = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * G.hz)
  if (G.ghost !== undefined) return { i: G.lo, o: G.ghost }   // M314: a ghost holds still: her own light, her see-through
  if (!G.energy) return { i: G.lo + (G.hi - G.lo) * s, o: 1 }
  const k = Math.floor(t * 12), f = hash(k) > 0.78 ? 1 : 0.3 + 0.4 * hash(k + 0.5)
  return { i: G.lo + (G.hi - G.lo) * Math.max(0.6 * s, f), o: 0.4 + 0.45 * f }
}
export const ENERGY_OPACITY = 0.6
export function energize(m: THREE.Material) { m.transparent = true; m.opacity = ENERGY_OPACITY; m.depthWrite = false; m.blending = THREE.AdditiveBlending; return m }
/** M314 (Alex 11-30 'her own colours, see-through'): her idle copies are a GHOST of her: her own colours at `op`, normal blending (additive washed
 *  them to taupe over the floor), no outline. It WRITES depth: without it the gallery's see-through floor, drawn after her, darkened the copies
 *  (11-30b pixel check), and each copy reads as one see-through body (its far side hidden) */
export function ghostify(m: THREE.Material, op: number) { m.transparent = true; m.opacity = op; m.depthWrite = true; m.blending = THREE.NormalBlending; return m }
export type RigGltf = { scene: THREE.Object3D; animations: THREE.AnimationClip[] }
/** everything the game must be able to count to 0 again */
export const rigCount = { live: 0, made: 0, disposed: 0 }

// the geometry once per glb: colours read as sRGB (as the unrigged model's `lin`), and a welded normal for the hull, so the
// hull does not crack where the sculpt splits a vertex
type Geos = Record<string, THREE.BufferGeometry>
const cache = new WeakMap<THREE.Object3D, { geos: Geos; ext: { part: string; i: number }[]; low: number[] }>()
function prepare(scene: THREE.Object3D, glowPart?: string) {
  const had = cache.get(scene); if (had) return had
  const geos: Geos = {}, ext: { part: string; i: number; p: number[] }[] = []
  for (const part of ['body', 'eyes', ...(glowPart ? [glowPart] : [])]) {
    const m = scene.getObjectByName(part) as THREE.SkinnedMesh | undefined; if (!m) continue
    const g = m.geometry.clone(), a = g.getAttribute('color'), n = g.getAttribute('normal'), pos = g.getAttribute('position')
    if (a && part !== 'eyes') {
      const out = new Float32Array(a.count * 3), c = new THREE.Color()
      for (let i = 0; i < a.count; i++) { c.setRGB(a.getX(i), a.getY(i), a.getZ(i), THREE.SRGBColorSpace); out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b }
      g.setAttribute('color', new THREE.BufferAttribute(out, 3))
    }
    if (n) {
      const sum = new Map<string, THREE.Vector3>(), key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`
      for (let i = 0; i < n.count; i++) { const k = key(i), s = sum.get(k) ?? new THREE.Vector3(); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); sum.set(k, s) }
      for (const s of sum.values()) s.normalize()
      const out = new Float32Array(n.count * 3)
      for (let i = 0; i < n.count; i++) sum.get(key(i))!.toArray(out, i * 3)
      g.setAttribute('hullN', new THREE.BufferAttribute(out, 3))
    }
    for (let i = 0; i < pos.count; i++) ext.push({ part, i, p: [pos.getX(i), pos.getY(i), pos.getZ(i)] })
    geos[part] = g
    // M314 s2 (Arcet 12-12): her glow part = her ghost copies (the first ghostIndices indices) + her own lamp after them. Split the index in two
    // over the SAME attributes (a vertex index means the same vertex in both): `${part}Lamp` = her lamp, drawn solid by makeRigBody
    const gi = g.userData?.ghostIndices as number | undefined, ix = g.getIndex()
    if (part === glowPart && gi && ix && gi < ix.count) {
      const lg = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) lg.setAttribute(k, a)
      lg.setIndex(new THREE.BufferAttribute((ix.array as Uint16Array | Uint32Array).slice(gi), 1)); g.setIndex(new THREE.BufferAttribute((ix.array as Uint16Array | Uint32Array).slice(0, gi), 1))
      geos[`${part}Lamp`] = lg
    }
  }
  // the few dozen vertices her measured box hangs on (nose, frill tops, tail tip, soles), so the probe need not skin 4k points
  const pick = new Map<string, { part: string; i: number }>()
  for (const k of [0, 1, 2]) for (const s of [1, -1]) [...ext].sort((a, b) => s * (b.p[k] - a.p[k])).slice(0, 30).forEach(e => pick.set(`${e.part}${e.i}`, { part: e.part, i: e.i }))
  // what can reach the ground while two clips are blended: each bone's own outermost body vertices (not the head or the ears)
  const bm = scene.getObjectByName('body') as THREE.SkinnedMesh, bg = geos.body, si = bg.getAttribute('skinIndex'), sw = bg.getAttribute('skinWeight'), bp = bg.getAttribute('position')
  const own: number[][] = bm.skeleton.bones.map(() => [])
  for (let i = 0; i < bp.count; i++) { let k = 0; for (let j = 1; j < 4; j++) if (sw.getComponent(i, j) > sw.getComponent(i, k)) k = j; own[si.getComponent(i, k)].push(i) }
  const low = new Set<number>()
  own.forEach((vs, b) => { if (!vs.length || /head|ear/.test(bm.skeleton.bones[b].name)) return
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) { let best = vs[0], bd = -Infinity
      for (const i of vs) { const d = x * bp.getX(i) + y * bp.getY(i) + z * bp.getZ(i); if (d > bd) { bd = d; best = i } } low.add(best) } })
  const out = { geos, ext: [...pick.values()], low: [...low] }
  cache.set(scene, out); return out
}

/** the hull's shader line: out along the welded normal, before skinning (a mesh scale is cancelled on a skinned mesh) */
export function hullPush(m: THREE.Material, width: number) {
  m.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec3 hullN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += hullN * ${width.toFixed(4)};`) }
  m.customProgramCacheKey = () => `rigHull${width.toFixed(4)}`
}

export type RigBody = ReturnType<typeof makeRigBody>
export function makeRigBody(gltf: RigGltf, rig: RigLook, mats: RigMats, glowPart?: string, /** M296 s2: her rig name ('spirit:vulnyx-rigged'): her saved offset clips play on her own */ animRig?: string) {
  const { geos, ext, low } = prepare(gltf.scene, glowPart)
  const src = clone(gltf.scene), b0 = src.getObjectByName('body') as THREE.SkinnedMesh
  const bones = b0.skeleton.bones, skeleton = new THREE.Skeleton(bones, b0.skeleton.boneInverses.map(m => m.clone()))
  const root = new THREE.Group(), boneRoot = bones.find(b => !bones.includes(b.parent as THREE.Bone))!
  root.add(boneRoot)
  const C = rig.cull, id = new THREE.Matrix4(), ball = C ? new THREE.Sphere(new THREE.Vector3(...C.c), C.r) : new THREE.Sphere(new THREE.Vector3(0, 0.45, -0.4), 1.5), meshes: Record<string, THREE.SkinnedMesh> = {}
  const add = (name: string, part: string, mat: THREE.Material | null) => {
    if (!geos[part] || !mat) return
    const m = new THREE.SkinnedMesh(geos[part], mat); m.name = name; m.bind(skeleton, id)
    m.boundingSphere = ball; m.boundingBox = C ? new THREE.Box3(new THREE.Vector3(...C.min), new THREE.Vector3(...C.max)) : new THREE.Box3(new THREE.Vector3(-1, -0.05, -1.6), new THREE.Vector3(1, 1.15, 0.8))   // any clip's reach: never culled by the rest pose
    root.add(m); meshes[name] = m
  }
  add('body', 'body', mats.skin); add('bodyHull', 'body', mats.halo)
  if (glowPart) { add(glowPart, glowPart, mats.glow); add(`${glowPart}Hull`, glowPart, mats.glowHalo === undefined ? mats.halo : mats.glowHalo) }
  if (glowPart && mats.ghostDepth) { add(`${glowPart}Depth`, glowPart, mats.ghostDepth); if (meshes[`${glowPart}Depth`]) meshes[`${glowPart}Depth`].renderOrder = 1 }
  if (glowPart && mats.lamp) { add('lamp', `${glowPart}Lamp`, mats.lamp); add('lampHull', `${glowPart}Lamp`, mats.halo) }   // M314 s2: her own lamp, solid + outlined as before the copies
  add('eyes', 'eyes', mats.eye)
  const mixer = new THREE.AnimationMixer(root), act = {} as Record<RigClip, THREE.AnimationAction>
  const has = RIG_CLIPS.filter(c => gltf.animations.some(x => x.name === c))
  for (const c of has) { const a = mixer.clipAction(gltf.animations.find(x => x.name === c)!); a.play(); a.setEffectiveWeight(c === 'idle' ? 1 : 0); act[c] = a }
  act.walk.timeScale = act.run.timeScale = 0   // their time is set by the ground she covers
  // M314: her idle variants (`idle_<x>`), swapped in at an idle loop seam (spirit-rig idleVariant); iv = the one playing, -1 = plain idle
  const vars = gltf.animations.filter(x => /^idle_/.test(x.name)).map(c => { const a = mixer.clipAction(c); a.play(); a.enabled = false; a.setEffectiveWeight(0); return a })
  let iv = -1, loops = 0, it = 0
  // M296 s2: the clips saved for her rig in the animation editor, bound to her bones once (null = none saved: no work per frame)
  const off = animRig ? makeClipOffsets(animRig, has, n => bones.find(b => b.name === n)) : null, actList = Object.entries(act)
  const neck = bones.find(b => b.name === rig.neck)!, head = bones.find(b => b.name === rig.head)!, nq = neck.quaternion.clone(), hq = head.quaternion.clone()
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3()
  let w: Record<RigClip, number> = { ...STAND }, phase = 0, want: RigClip = 'idle', rate = 0, capped = false, dead = false, lift = 0
  const inv = new THREE.Matrix4()
  rigCount.live++; rigCount.made++
  return {
    root, skeleton, mixer, meshes, bones,
    /** moved = signed metres her feet cover this frame; look / sniff / tilt turn the neck and head on top of the clip;
     *  air = she is off the ground (a perch hop): the run clip reaches by time (M132 12-01, airCycles) */
    step(dt: number, clip: RigClip, moved: number, h: number, o: { look: number; sniff: number; tilt: number; air?: boolean }) {
      want = clip; w = fadeWeights(w, clip, dt)
      const gait = clip === 'run' || clip === 'walk' ? clip : w.run > w.walk ? 'run' : 'walk'
      const air = airCycles(!!o.air, clip, moved, dt, act.run.getClip().duration)
      const hov = rig.hover && (clip === 'walk' || clip === 'run' || w.walk + w.run > 0) ? rig.hover : null   // M173 s2: a hoverer's wings, by time
      const g = hov ? { cycles: flapCycles(hov, Math.abs(moved) / Math.max(dt, 1e-3), rig.clipV[gait] * h, act[gait].getClip().duration, dt), capped: false }
        : rig.fly && gait === 'run' ? { cycles: flapCycles(rig.fly, Math.abs(moved) / Math.max(dt, 1e-3), rig.clipV.run * h, act.run.getClip().duration, dt), capped: false }   // M173: wings, not feet
        : air !== null ? { cycles: air, capped: false } : gaitCycles(moved, dt, strideLen(rig.clipV[gait], act[gait].getClip().duration, h), rig.cadence)
      phase = ((phase + g.cycles) % 1 + 1) % 1; capped = g.capped; rate = dt > 0 ? g.cycles * act[gait].getClip().duration / dt : 0
      for (const c of has) { const on = w[c] > 0 && !(c === 'idle' && iv >= 0); act[c].enabled = on; act[c].setEffectiveWeight(on ? w[c] : 0) }
      vars.forEach((a, i) => { const on = i === iv && w.idle > 0; a.enabled = on; a.setEffectiveWeight(on ? w.idle : 0) })
      act.walk.time = phase * act.walk.getClip().duration; act.run.time = phase * act.run.getClip().duration
      neck.quaternion.copy(nq); head.quaternion.copy(hq)   // the mixer writes a bone only when its track changed: take last frame's turn off first
      off?.before()
      mixer.update(dt)
      nq.copy(neck.quaternion); hq.copy(head.quaternion)
      if (vars.length && w.idle > 0) { const t = (iv < 0 ? act.idle : vars[iv]).time   // a wrap = one idle loop done: pick the next
        if (t < it) { const nx = idleVariant(++loops, vars.length); if (nx !== iv) { (nx < 0 ? act.idle : vars[nx]).time = t; iv = nx } }
        it = t }
      off?.after(iv < 0 ? actList : actList.map(([n, a]) => [n, n === 'idle' ? vars[iv] : a] as [string, THREE.AnimationAction]))   // her saved idle offsets ride the variant
      if (Math.abs(o.look) + Math.abs(o.sniff) + Math.abs(o.tilt) > 1e-3) {
        neck.quaternion.multiply(q.setFromEuler(e.set(0.3 * o.sniff, 0.45 * o.look, 0)))
        head.quaternion.multiply(q.setFromEuler(e.set(0.3 * o.sniff, 0.4 * o.look, 0.38 * o.tilt)))
      }
      // GROUND KEEP: every clip stands on the ground, the in-betweens of two do not (bones turned half way sink a paw up to 5 cm):
      // while two are mixed her lowest point is put back on it. Not measured (0) while one clip plays alone.
      lift = 0
      if (has.filter(c => w[c] > 0).length > 1) {
        root.position.y = 0; root.updateWorldMatrix(true, false); root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert(); let y = 0
        for (const i of low) y = Math.min(y, this.at('body', i, v).applyMatrix4(inv).y)
        lift = -y
      }
      root.position.y = lift
    },
    state: () => ({ clip: want, w: { ...w }, phase, rate, capped, lift, idle: iv < 0 ? 'idle' : vars[iv].getClip().name }),
    /** her drawn box in root space x h (hull included), squared to her own axes: what the checks measure */
    size(h: number) {
      root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), lo = new THREE.Vector3(9, 9, 9), hi = new THREE.Vector3(-9, -9, -9)
      for (const { part, i } of ext) { this.at(part, i, v).applyMatrix4(inv); lo.min(v); hi.max(v) }
      return { len: (hi.z - lo.z + 2 * rig.hull) * h, height: (hi.y + rig.hull) * h, low: lo.y * h, z0: lo.z, z1: hi.z }
    },
    /** vertex i of a part in world space, skinned */
    at(part: string, i: number, out: THREE.Vector3) { const m = meshes[part]; out.fromBufferAttribute(m.geometry.getAttribute('position') as THREE.BufferAttribute, i); m.applyBoneTransform(i, out); return out.applyMatrix4(m.matrixWorld) },
    dispose() {
      if (dead) return; dead = true
      off?.dispose(); mixer.stopAllAction(); mixer.uncacheRoot(root); skeleton.dispose(); root.removeFromParent()
      rigCount.live--; rigCount.disposed++
    },
  }
}
