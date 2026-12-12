// ── THE PUPPET GUARDS (BETA M493, sprites lane): Seren, Cade, Wren + the waking manalic suit, as glbs the Throne drops in ─────
// Brief: /root/athernyx/CANON/design-briefs/puppet-guards.md (Magii 12-12, 1e5e68d + 7d5f1de). Models: tools/render/puppet_guards.py.
//   - The Three are human-sized, IN COLOUR (never grey: elite-guards.md:180-200), each in its canon stance, held a beat too still.
//   - The suit is GREY and empty (rank and file, the brief's "When the guards turn"); its glb carries one clip, 'wake' (off the stand).
//   - Weapons: the player's own guns, no sigils (Alex 12-12 via hub #26091). A guard's gun = gunProp(id) (held-gun-prop.ts), the same
//     prop a peer keeper's gun is (a peer's sigil is never sent, so it is the sigil-free gun), hung on the node 'hand-r' (the keeper's
//     socket name, keeper-figure.ts bodyHand) turned half round, exactly as keeper-figure-view does it.
//   - The hit tell: "they don't bleed right" (pyramid-zero.md:47): under the surface is the suits' grey construct stuff (RULED 12-12).
//     dressGuard() gives every mesh a toon material with a FLAKE amount: 0 = all colour, 1 = all construct grey, patches in between
//     (flakeMask, the same hash in JS and GLSL). No blood, no red.
// Pure parts (flakeMask, GUARD_*) are node-tested in puppet-guards.test.ts; dressGuard / armGuard need three only (no React).
import * as THREE from 'three'
import { inkHull } from './hand-model'
import { gunProp } from './held-gun-prop'
import { LIVE_FAMILY } from './live-guns'

export const GUARD_IDS = ['seren', 'cade', 'wren'] as const
export type GuardId = typeof GUARD_IDS[number]
export const SUIT_ID = 'suit'
export const guardUrl = (id: GuardId | typeof SUIT_ID) => `/open/guards/${id}.glb`
/** the right-hand socket: the keeper's own name for it (keeper-figure.ts bodyHand) */
export const GUARD_SOCKET = 'hand-r'
/** the suit glb: the stand, the suit (its parts under it) and the clip that steps it off */
export const SUIT_NODES = { stand: 'stand', suit: 'suit', parts: ['torso', 'head', 'arm-l', 'arm-r', 'leg-l', 'leg-r'] } as const
export const WAKE_CLIP = 'wake'
/** ⚠ PLACEHOLDER (the build's call, brief "Boundary"): which of the player's guns each carries. Any LIVE_FAMILY id works. */
export const GUARD_GUN: Record<GuardId | typeof SUIT_ID, typeof LIVE_FAMILY[number]> = { seren: 'lance', cade: 'spitter', wren: 'repeater', suit: 'charred-rifle' }
/** the construct grey under every guard's surface = the suit's plate (tools/render/puppet_guards.py suit-plate) */
export const CONSTRUCT_GREY = '#7a7d80'
/** patch size of the flake (1 / metres): ~7 cm patches on a 1.8 m figure */
export const FLAKE_FREQ = 14

// ── the flake mask: a value-noise field over the figure's own (object-space) surface; a point is grey once noise < amount ─────
const fract = (x: number) => x - Math.floor(x)
const hash3 = (x: number, y: number, z: number) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453)
const smooth = (t: number) => t * t * (3 - 2 * t)
/** value noise in [0, 1) at p * FLAKE_FREQ (trilinear over hashed lattice corners). Same maths as the shader's. */
export function flakeNoise(x: number, y: number, z: number): number {
  const px = x * FLAKE_FREQ, py = y * FLAKE_FREQ, pz = z * FLAKE_FREQ
  const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz)
  const fx = smooth(px - ix), fy = smooth(py - iy), fz = smooth(pz - iz)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const c = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz)
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), fx), lerp(c(0, 1, 0), c(1, 1, 0), fx), fy),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), fx), lerp(c(0, 1, 1), c(1, 1, 1), fx), fy), fz)
}
/** is this surface point showing the grey underneath at flake `amount` (0..1)? 0 = never, 1 = always */
export const flakeMask = (x: number, y: number, z: number, amount: number) => amount >= 1 || (amount > 0 && flakeNoise(x, y, z) < amount)

const FLAKE_GLSL = /* glsl */`
uniform float uFlake; uniform vec3 uGrey; varying vec3 vGuardP;
float gHash(vec3 p) { return fract(sin(p.x * 127.1 + p.y * 311.7 + p.z * 74.7) * 43758.5453); }
float gNoise(vec3 q) {
  vec3 p = q * ${FLAKE_FREQ.toFixed(1)}; vec3 i = floor(p); vec3 f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i), gHash(i + vec3(1,0,0)), f.x), mix(gHash(i + vec3(0,1,0)), gHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0,0,1)), gHash(i + vec3(1,0,1)), f.x), mix(gHash(i + vec3(0,1,1)), gHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`

const grad = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat)
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t
})()   // the keeper's 3-step toon ramp (keeper-figure.ts)
const INK = new THREE.MeshBasicMaterial({ color: 0x1c1712, side: THREE.BackSide })
export const GUARD_INK = 0.012

export interface DressedGuard { root: THREE.Object3D; flake: { value: number }; setFlake(a: number): void; tris: number; meshes: number }

/** Dress a loaded guard (a clone of the glb scene): toon materials on the keeper's ramp, an ink hull per mesh (the keeper's look),
 *  and ONE flake uniform shared by every mesh of this figure. The suit is dressed the same (its flake does nothing: it is grey). */
export function dressGuard(root: THREE.Object3D, ink = true): DressedGuard {
  const flake = { value: 0 }, grey = { value: new THREE.Color(CONSTRUCT_GREY) }
  let tris = 0, meshes = 0
  const list: THREE.Mesh[] = []
  root.traverse(o => { if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh) })
  for (const m of list) {
    const src = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial
    const t = new THREE.MeshToonMaterial({ color: src.color?.clone() ?? new THREE.Color('#888'), gradientMap: grad })
    t.name = src.name
    t.onBeforeCompile = sh => {
      sh.uniforms.uFlake = flake; sh.uniforms.uGrey = grey
      sh.vertexShader = 'varying vec3 vGuardP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGuardP = transformed;')
      sh.fragmentShader = FLAKE_GLSL + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (uFlake >= 1.0 || (uFlake > 0.0 && gNoise(vGuardP) < uFlake)) diffuseColor.rgb = uGrey;')
    }
    t.customProgramCacheKey = () => 'puppet-guard-flake'
    m.material = t
    const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3
    tris += n; meshes++
    if (ink && g.attributes.normal) { const h = new THREE.Mesh(inkHull(g, GUARD_INK), INK); h.name = `${m.name}:ink`; h.raycast = () => {}; m.add(h); tris += n; meshes++ }
  }
  return { root, flake, setFlake: (a: number) => { flake.value = Math.max(0, Math.min(1, a)) }, tris, meshes }
}

/** Hang a gun (the player's own, sigil-free) on the guard's 'hand-r', the way keeper-figure-view does on a keeper. */
export function armGuard(root: THREE.Object3D, gunId: string): THREE.Object3D | null {
  const hand = root.getObjectByName(GUARD_SOCKET)
  if (!hand) return null
  for (const c of [...hand.children]) if (c.name.startsWith('gun:')) hand.remove(c)
  const g = gunProp(gunId); g.rotation.y = Math.PI
  hand.add(g); return g
}
