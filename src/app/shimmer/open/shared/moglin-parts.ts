// THE PLAIN MOGLIN AS DATA, MERGED (BETA M293 s2, 2026-11-29). The chibi/plush Moglin (moglin-model.tsx) was ~35 meshes a
// Moglin (+10 shadow casters): the 4 settlement Moglins were ~176 of the Wilds' 302 draw calls at 1280. Same parts, same
// colours, same joints: every part is baked into its JOINT's local frame and the whole Moglin is merged into THREE skinned
// meshes (lit / unlit / blush), each vertex riding its one joint rigidly (skinWeight 1). The joints are still the rig's own
// groups (moglin-model.tsx poses them exactly as before), handed to the mesh as its skeleton. Lit parts keep their own
// roughness through a per-vertex `rough` attribute. Pure: no React, so the tests can build it.
//
// Garb props (apron, satchel, staff, vial, tool belt) stay ordinary meshes in moglin-model.tsx (few, and the vial glows).
import * as THREE from 'three'

export type MoglinBuildId = 'plush' | 'chibi'
export type MoglinTone = { id: string; fur: string; light: string }

/** Proportions per build (metres; a Moglin is ~0.91 m, the keeper ~1.8). */
export const BUILD = {
  plush: { hip: 0.17, torsoY: 0.33, torsoR: 0.2, headPivot: 0.52, headR: 0.2, earS: 1, legL: 0.12, armL: 0.13, s: 1 },
  chibi: { hip: 0.13, torsoY: 0.26, torsoR: 0.16, headPivot: 0.41, headR: 0.26, earS: 1.15, legL: 0.08, armL: 0.1, s: 1 },
} as const

export const PINK = '#f0a3a0', EAR_IN = '#ee9a92', EYE = '#1d1410', NOSE = '#e98282', WHISKER = '#3a2a20', SMILE = '#7a2e2a', GLINT = '#ffffff'

/** the skeleton, in this order (moglin-model.tsx hands its joint groups over in the same order) */
export const MOGLIN_JOINTS = ['body', 'legL', 'legR', 'armL', 'armR', 'head', 'earL', 'earR', 'eyes'] as const
export type MoglinJointId = (typeof MOGLIN_JOINTS)[number]
/** lit, unlit, blush: a plain Moglin's draw calls (+1 shadow pass for the lit one) */
export const MOGLIN_MERGED_CALLS = 3

type V3 = readonly [number, number, number]
export type MoglinPart = {
  j: MoglinJointId
  /** std = MeshStandardMaterial, unlit = MeshBasicMaterial, blush = MeshBasicMaterial transparent 0.55 */
  k: 'std' | 'unlit' | 'blush'
  g: () => THREE.BufferGeometry
  p: V3; r?: V3; s?: V3
  c: string
  /** std only: its roughness (the old material's) */
  ro?: number
}

/** Every part of the plain Moglin, in its joint's frame: the same geometry, place, colour and roughness as the meshes the
 *  model drew one by one before M293 s2 (head-joint parts carry the old inner group's lift, H * 0.92). */
export function moglinParts(build: MoglinBuildId, tone: MoglinTone): MoglinPart[] {
  const B = BUILD[build], H = B.headR, L = H * 0.92, R = B.torsoR
  const fur = (p: Omit<MoglinPart, 'k' | 'c' | 'ro'>): MoglinPart => ({ ...p, k: 'std', c: tone.fur, ro: 0.95 })
  const light = (p: Omit<MoglinPart, 'k' | 'c' | 'ro'>): MoglinPart => ({ ...p, k: 'std', c: tone.light, ro: 0.95 })
  const out: MoglinPart[] = []
  // legs: pivots at the hips, stubby, with paw-feet
  for (const j of ['legL', 'legR'] as const) {
    out.push(fur({ j, g: () => new THREE.CapsuleGeometry(R * 0.36, B.legL, 4, 10), p: [0, -B.legL / 2, 0] }))
    out.push(light({ j, g: () => new THREE.SphereGeometry(R * 0.38, 12, 8), p: [0, -B.hip + 0.025, 0.03], s: [1, 0.5, 1.3] }))
  }
  // the body: a soft pear, a cream belly
  out.push(fur({ j: 'body', g: () => new THREE.SphereGeometry(R, 18, 14), p: [0, B.torsoY, 0], s: [1, 1.12, 0.92] }))
  out.push(light({ j: 'body', g: () => new THREE.SphereGeometry(R, 16, 12), p: [0, B.torsoY - 0.02, R * 0.42], s: [0.78, 0.92, 0.6] }))
  // arms: pivots at the shoulders, short, paws at the ends
  for (const j of ['armL', 'armR'] as const) {
    out.push(fur({ j, g: () => new THREE.CapsuleGeometry(R * 0.27, B.armL, 4, 10), p: [0, -B.armL / 2, 0] }))
    out.push(fur({ j, g: () => new THREE.SphereGeometry(R * 0.3, 10, 8), p: [0, -B.armL - 0.02, 0] }))
  }
  // the head
  out.push(fur({ j: 'head', g: () => new THREE.SphereGeometry(H, 22, 18), p: [0, L, 0], s: [1.08, 1, 0.95] }))
  // the cream face mask + muzzle
  out.push(light({ j: 'head', g: () => new THREE.SphereGeometry(H * 0.78, 18, 14), p: [0, L - H * 0.22, H * 0.5], s: [1.05, 0.72, 0.62] }))
  for (const sd of [-1, 1]) out.push(light({ j: 'head', g: () => new THREE.SphereGeometry(H * 0.27, 12, 10), p: [sd * H * 0.36, L + H * 0.12, H * 0.66], s: [1, 0.85, 0.5] }))
  // eyes: big, round, dark, a glint (the eyes joint sits at H*0.1 in the head's inner frame; blink scales it)
  for (const sd of [-1, 1]) {
    out.push({ j: 'eyes', k: 'std', g: () => new THREE.SphereGeometry(H * 0.2, 14, 12), p: [sd * H * 0.37, 0, H * 0.83], s: [1, 1.05, 0.6], c: EYE, ro: 0.2 })
    out.push({ j: 'eyes', k: 'unlit', g: () => new THREE.SphereGeometry(H * 0.055, 8, 6), p: [sd * H * 0.37 + H * 0.06, H * 0.08, H * 0.83 + H * 0.1], c: GLINT })
  }
  // nose, smile, blush
  out.push({ j: 'head', k: 'std', g: () => new THREE.SphereGeometry(H * 0.1, 10, 8), p: [0, L - H * 0.12, H * 0.98], s: [1.35, 0.95, 0.9], c: NOSE, ro: 0.5 })
  out.push({ j: 'head', k: 'unlit', g: () => new THREE.TorusGeometry(H * 0.13, H * 0.018, 6, 12, Math.PI), p: [0, L - H * 0.3, H * 0.9], r: [0.25, 0, Math.PI], c: SMILE })
  for (const sd of [-1, 1]) out.push({ j: 'head', k: 'blush', g: () => new THREE.SphereGeometry(H * 0.16, 10, 8), p: [sd * H * 0.6, L - H * 0.15, H * 0.72], r: [0, sd * 0.7, 0], s: [1, 0.75, 0.25], c: PINK })
  // whiskers: three a side, fine
  for (const sd of [-1, 1]) for (const k of [0, 1, 2]) out.push({ j: 'head', k: 'unlit', g: () => new THREE.CylinderGeometry(0.0018, 0.0018, H * 0.75, 3), p: [sd * H * 0.62, L - H * (0.18 + k * 0.07), H * 0.82], r: [0, sd * 0.35, sd * (Math.PI / 2 - 0.12 + k * 0.12)], c: WHISKER })
  // ears: large, ROUNDED (canon), pink inside; the ear joints carry the droop
  for (const j of ['earL', 'earR'] as const) {
    out.push(fur({ j, g: () => new THREE.SphereGeometry(H * 0.62 * B.earS, 18, 14), p: [0, H * 0.52 * B.earS, 0], s: [0.62, 1.05, 0.26] }))
    out.push({ j, k: 'std', g: () => new THREE.SphereGeometry(H * 0.62 * B.earS, 16, 12), p: [0, H * 0.52 * B.earS, H * 0.1], s: [0.46, 0.86, 0.18], c: EAR_IN, ro: 0.9 })
  }
  // the crown tuft
  for (const k of [-1, 0, 1]) out.push(fur({ j: 'head', g: () => new THREE.ConeGeometry(H * 0.06, H * 0.28, 6), p: [k * H * 0.12, L + H * 0.98, H * 0.05], r: [0, 0, -k * 0.35] }))
  return out
}

export type MoglinMerged = Record<MoglinPart['k'], THREE.BufferGeometry>

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color()
/** merge parts into one indexed geometry: position, normal, color (linear, as THREE.Color holds it), skinIndex/skinWeight
 *  (rigid, the part's joint), and `rough` when lit */
export function mergeParts(parts: MoglinPart[], rough: boolean): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], ro: number[] = [], idx: number[] = []
  for (const part of parts) {
    const g = part.g()
    M.compose(P.set(...part.p), Q.setFromEuler(E.set(...(part.r ?? [0, 0, 0]))), S.set(...(part.s ?? [1, 1, 1])))
    g.applyMatrix4(M)
    const base = pos.length / 3, gp = g.attributes.position, gn = g.attributes.normal
    C.set(part.c)
    const ji = MOGLIN_JOINTS.indexOf(part.j)
    for (let i = 0; i < gp.count; i++) {
      pos.push(gp.getX(i), gp.getY(i), gp.getZ(i)); nor.push(gn.getX(i), gn.getY(i), gn.getZ(i))
      col.push(C.r, C.g, C.b); si.push(ji, 0, 0, 0); sw.push(1, 0, 0, 0)
      if (rough) ro.push(part.ro ?? 1)
    }
    const gi = g.index!
    for (let i = 0; i < gi.count; i++) idx.push(base + gi.getX(i))
    g.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4))
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4))
  if (rough) out.setAttribute('rough', new THREE.Float32BufferAttribute(ro, 1))
  out.setIndex(idx)
  return out
}

const CACHE = new Map<string, MoglinMerged>()
/** the merged Moglin for a build + coat, built once and shared by every Moglin wearing it (never disposed) */
export function moglinMerged(build: MoglinBuildId, tone: MoglinTone): MoglinMerged {
  const key = `${build}|${tone.fur}|${tone.light}`
  let m = CACHE.get(key)
  if (!m) {
    const parts = moglinParts(build, tone)
    m = { std: mergeParts(parts.filter(p => p.k === 'std'), true), unlit: mergeParts(parts.filter(p => p.k === 'unlit'), false), blush: mergeParts(parts.filter(p => p.k === 'blush'), false) }
    CACHE.set(key, m)
  }
  return m
}

/** a bounding sphere in the Moglin's own frame (feet at 0), loose enough for every pose: the skinned meshes cull on it */
export const moglinSphere = (build: MoglinBuildId) => { const B = BUILD[build], top = B.headPivot + B.headR * 2.6; return new THREE.Sphere(new THREE.Vector3(0, top / 2, 0), top * 0.75) }

let mats: { std: THREE.MeshStandardMaterial; unlit: THREE.MeshBasicMaterial; blush: THREE.MeshBasicMaterial } | null = null
/** the three shared materials (white x vertex colour = the old per-part colours; lit takes its roughness per vertex) */
export function moglinMats() {
  if (mats) return mats
  const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  std.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float rough;\nvarying float vRough;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvRough = rough;')
    sh.fragmentShader = 'varying float vRough;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRough;')
  }
  std.customProgramCacheKey = () => 'moglin-vertex-rough'
  mats = { std, unlit: new THREE.MeshBasicMaterial({ vertexColors: true }), blush: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }) }
  return mats
}
