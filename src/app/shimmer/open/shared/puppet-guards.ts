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
/** patch size of the flake (1 / metres). s2 (review 12-12: s1's 14 = ~7 cm smooth blobs, at 50% they read as CAMOUFLAGE): 30 = ~3 cm
 *  chips, and a fine second octave (FLAKE_RAG x the frequency, FLAKE_RAG_W of the mix) tears their edges, so a hit reads as DAMAGE. */
export const FLAKE_FREQ = 30
export const FLAKE_RAG = 3.3
export const FLAKE_RAG_W = 0.32
/** mixing two octaves narrows the field round 0.5; stretch it back so a light hit (0.2) still chips, as s1's single octave did */
export const FLAKE_STRETCH = 1.3

// ── the flake mask: a value-noise field over the figure's own (object-space) surface; a point is grey once noise < amount ─────
const fract = (x: number) => x - Math.floor(x)
const hash3 = (x: number, y: number, z: number) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453)
const smooth = (t: number) => t * t * (3 - 2 * t)
/** value noise in [0, 1) at p (lattice units; trilinear over hashed lattice corners). Same maths as the shader's gVal. */
function valueNoise(px: number, py: number, pz: number): number {
  const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz)
  const fx = smooth(px - ix), fy = smooth(py - iy), fz = smooth(pz - iz)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const c = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz)
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), fx), lerp(c(0, 1, 0), c(1, 1, 0), fx), fy),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), fx), lerp(c(0, 1, 1), c(1, 1, 1), fx), fy), fz)
}
/** the flake field (about [0, 1)) at a surface point (metres, object space): the chip octave + the ragged-edge octave. Same as gNoise. */
export function flakeNoise(x: number, y: number, z: number): number {
  const F = FLAKE_FREQ, R = F * FLAKE_RAG
  const n = (1 - FLAKE_RAG_W) * valueNoise(x * F, y * F, z * F) + FLAKE_RAG_W * valueNoise(x * R + 17.3, y * R + 17.3, z * R + 17.3)
  return 0.5 + (n - 0.5) * FLAKE_STRETCH
}
/** is this surface point showing the grey underneath at flake `amount` (0..1)? 0 = never, 1 = always */
export const flakeMask = (x: number, y: number, z: number, amount: number) => amount >= 1 || (amount > 0 && flakeNoise(x, y, z) < amount)

/** s2: a thin darker rim round each chip (the colour's broken edge), so a hit reads as chipped paint, not a pattern. Shader-only. */
export const FLAKE_RIM = 0.035

// ── s3 (review 12-12: s2's 50% = an even chip field over the whole figure = DIGITAL CAMOUFLAGE, Wren worst): the flake CLUSTERS ROUND
// HITS. Each hit is a wound in figure space: the local flake amount is a hump round where the round landed (solid core, thinning out)
// plus a wide faint skirt (a few outlying chips); hits SUM, so neighbours merge into larger bare patches. The chip field above is only
// the TEXTURE the amount cuts through (grey where flakeNoise < amount), so a wound's edge is ragged chips, never a disc. No blood.
/** wound radius (m) = HIT_R0 + HIT_R1 * strength */
export const HIT_R0 = 0.035
export const HIT_R1 = 0.045
/** the core hump's height per unit strength (> WOUND_CAP: a full-strength hit's centre is bare) and the outlying skirt's */
export const HIT_CORE = 1.15
export const HIT_OUT = 0.22
/** the skirt reaches this many core radii */
export const HIT_OUT_R = 2.6
/** the most of the surface that can ever flake (hub 12-12) */
export const FLAKE_CAP = 0.9
/** ...so the local amount never passes the chip field's 88th percentile (flakeNoise quantiles, measured 12-12: q.88 = 0.721, q.90 =
 *  0.740): even a figure shot to pieces keeps ~12% of its colour in specks (the unit test reads the saturated coverage) */
export const WOUND_CAP = 0.72
/** below this the amount is treated as untouched (the far tails of every hump would otherwise sprinkle chips everywhere) */
export const WOUND_MIN = 0.02
/** the shader's hit slots; past it a new hit merges into its nearest wound (strength adds) */
export const MAX_HITS = 48
/** a wound: centre in the FIGURE's own space (the dressed root's local frame, metres), strength (1 = one round) */
export interface GuardHit { x: number; y: number; z: number; s: number }
/** the local flake amount at a figure-space point under these hits (0 = untouched .. WOUND_CAP). Same maths as the shader's gWound. */
export function woundAmount(x: number, y: number, z: number, hits: readonly GuardHit[]): number {
  let w = 0
  for (const h of hits) {
    const r = HIT_R0 + HIT_R1 * h.s, d2 = ((x - h.x) ** 2 + (y - h.y) ** 2 + (z - h.z) ** 2) / (r * r)
    w += h.s * (HIT_CORE * Math.exp(-d2) + HIT_OUT * Math.exp(-d2 / (HIT_OUT_R * HIT_OUT_R)))
  }
  return Math.min(w, WOUND_CAP)
}
/** is this figure-space point showing the grey underneath, under these hits? */
export function woundMask(x: number, y: number, z: number, hits: readonly GuardHit[]): boolean {
  const a = woundAmount(x, y, z, hits)
  return a >= WOUND_MIN && flakeNoise(x, y, z) < a
}
/** setFlake(a) (back-compat, s1/s2's one number): a spread of SYNTHETIC hits over the torso + arms first, then the rest, never uniform
 *  noise. n = ceil(a * SYN_HITS) sites, each of strength SYN_S0 + SYN_S1 * a (so a heavy flake's wounds are wider and merge).
 *  Coverage measured 12-12 on the Three: 0.25 = 8-13%, 0.5 = 35-38%, 0.75 = 79-84%, 1 = 87-89% (the cap). */
export const SYN_HITS = 20
export const SYN_S0 = 1.0
export const SYN_S1 = 0.6
/** torso + arms: this band of the figure's height takes the first synthetic hits */
export const SYN_BAND: readonly [number, number] = [0.42, 0.84]
/** area-weighted surface samples of a figure (figure space), deterministic: the hit sites setFlake draws from and coverage() reads */
export function surfaceSamples(root: THREE.Object3D, n = 1500): THREE.Vector3[] {
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert()
  const tris: { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; area: number }[] = []
  root.traverse(o => {
    const m = o as THREE.Mesh
    if (!m.isMesh || m.name.endsWith(':ink') || FACE_NOINK.test((m.material as THREE.Material)?.name ?? '')) return
    for (let a: THREE.Object3D | null = m; a && a !== root; a = a.parent) if (a.name === GUARD_SOCKET || a.name.startsWith('gun:')) return   // never the gun
    const g = m.geometry, pos = g.attributes.position, idx = g.index, M = inv.clone().multiply(m.matrixWorld)
    const nt = (idx ? idx.count : pos.count) / 3
    for (let t = 0; t < nt; t++) {
      const v = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(t * 3 + k) : t * 3 + k).applyMatrix4(M))
      const area = new THREE.Vector3().subVectors(v[1], v[0]).cross(new THREE.Vector3().subVectors(v[2], v[0])).length() / 2
      if (area > 0) tris.push({ a: v[0], b: v[1], c: v[2], area })
    }
  })
  const total = tris.reduce((q, t) => q + t.area, 0), out: THREE.Vector3[] = []
  if (!tris.length) return out
  // stratified by cumulative area, a fixed hash for the in-triangle spot: the same figure always gives the same samples
  let ti = 0, acc = tris[0].area
  for (let i = 0; i < n; i++) {
    const target = (i + 0.5) / n * total
    while (acc < target && ti < tris.length - 1) acc += tris[++ti].area
    const t = tris[ti]; let u = hash3(i, 1.7, 3.1), v = hash3(i, 5.3, 0.9); if (u + v > 1) { u = 1 - u; v = 1 - v }
    out.push(t.a.clone().addScaledVector(new THREE.Vector3().subVectors(t.b, t.a), u).addScaledVector(new THREE.Vector3().subVectors(t.c, t.a), v))
  }
  return out
}
/** n spread-out sites from these samples (farthest-point, from a fixed start): the band (torso + arms) first, then anywhere */
export function spreadSites(samples: readonly THREE.Vector3[], n: number, band = SYN_BAND): THREE.Vector3[] {
  if (!samples.length || n <= 0) return []
  let lo = Infinity, hi = -Infinity
  for (const p of samples) { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y) }
  const inBand = samples.filter(p => p.y > lo + band[0] * (hi - lo) && p.y < lo + band[1] * (hi - lo))
  const nBand = Math.min(n, Math.ceil(n * 0.6))
  const out: THREE.Vector3[] = []
  const pick = (pool: readonly THREE.Vector3[], k: number) => {
    if (!pool.length) return
    const d = pool.map(p => out.reduce((m, q) => Math.min(m, p.distanceToSquared(q)), out.length ? Infinity : 0))
    if (!out.length) { out.push(pool[Math.floor(pool.length * 0.37)]); for (let i = 0; i < pool.length; i++) d[i] = pool[i].distanceToSquared(out[0]); k-- }
    for (; k > 0; k--) {
      let bi = 0; for (let i = 1; i < pool.length; i++) if (d[i] > d[bi]) bi = i
      const s = pool[bi]; out.push(s)
      for (let i = 0; i < pool.length; i++) d[i] = Math.min(d[i], pool[i].distanceToSquared(s))
    }
  }
  pick(inBand.length ? inBand : samples, nBand)
  pick(samples, n - out.length)
  return out
}
const f4 = (v: number) => v.toFixed(4)
const FLAKE_GLSL = /* glsl */`
#define FLAKE_RIM ${f4(FLAKE_RIM)}
#define MAX_HITS ${MAX_HITS}
uniform vec3 uGrey; uniform vec4 uHits[MAX_HITS]; uniform int uHitN; varying vec3 vGuardP;
float gHash(vec3 p) { return fract(sin(p.x * 127.1 + p.y * 311.7 + p.z * 74.7) * 43758.5453); }
float gVal(vec3 p) {
  vec3 i = floor(p); vec3 f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i), gHash(i + vec3(1,0,0)), f.x), mix(gHash(i + vec3(0,1,0)), gHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0,0,1)), gHash(i + vec3(1,0,1)), f.x), mix(gHash(i + vec3(0,1,1)), gHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float gNoise(vec3 q) {
  float n = ${(1 - FLAKE_RAG_W).toFixed(4)} * gVal(q * ${FLAKE_FREQ.toFixed(4)}) + ${FLAKE_RAG_W.toFixed(4)} * gVal(q * ${(FLAKE_FREQ * FLAKE_RAG).toFixed(4)} + 17.3);
  return 0.5 + (n - 0.5) * ${FLAKE_STRETCH.toFixed(4)};
}
float gWound(vec3 p) {
  float w = 0.0;
  for (int i = 0; i < MAX_HITS; i++) {
    if (i >= uHitN) break;
    vec4 h = uHits[i]; vec3 d = p - h.xyz; float r = ${f4(HIT_R0)} + ${f4(HIT_R1)} * h.w; float d2 = dot(d, d) / (r * r);
    w += h.w * (${f4(HIT_CORE)} * exp(-d2) + ${f4(HIT_OUT)} * exp(-d2 / ${f4(HIT_OUT_R * HIT_OUT_R)}));
  }
  return min(w, ${f4(WOUND_CAP)});
}`

const grad = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat)
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t
})()   // the keeper's 3-step toon ramp (keeper-figure.ts)
const INK = new THREE.MeshBasicMaterial({ color: 0x1c1712, side: THREE.BackSide })
export const GUARD_INK = 0.012
/** s2: the face details (doll eyes, mouth line, nose + lids, brows) get NO ink hull: a 12 mm hull round a 4 cm mouth drew a black box, and
 *  round the nose a dark chevron under it that read as a SMILE (review 12-12). puppet_guards.py names them guard-*, eye-*, *-face. */
export const FACE_NOINK = /^guard-|^eye-|-face$/

export interface DressedGuard {
  root: THREE.Object3D
  /** the last setFlake amount (0..1); read-only for callers */
  flake: { value: number }
  /** back-compat (s1/s2): 0..1 = that many SYNTHETIC hits spread over torso + arms (then the rest); replaces the previous setFlake spread,
   *  leaves addHit wounds alone */
  setFlake(a: number): void
  /** s3: a round landed at this WORLD point (strength 1 = one round, clamped 0..3): a ragged grey wound grows round it; hits merge */
  addHit(worldPoint: THREE.Vector3, strength?: number): void
  /** the same with a point already in the figure's own space (the dressed root's local frame) */
  addHitLocal(p: THREE.Vector3, strength?: number): void
  /** heal: drop every addHit wound (setFlake's spread is kept; setFlake(0) drops that) */
  clearHits(): void
  /** every live wound (setFlake's spread + addHit's), figure space */
  hits(): GuardHit[]
  /** the fraction of the figure's surface showing grey now (area-weighted samples; never above FLAKE_CAP) */
  coverage(): number
  tris: number; meshes: number
}

/** Dress a loaded guard (a clone of the glb scene): toon materials on the keeper's ramp, an ink hull per mesh (the keeper's look),
 *  and ONE wound list (uniform array) shared by every mesh of this figure. The suit is dressed the same (its flake does nothing: it is grey). */
export function dressGuard(root: THREE.Object3D, ink = true): DressedGuard {
  const flake = { value: 0 }, grey = { value: new THREE.Color(CONSTRUCT_GREY) }
  const slots = Array.from({ length: MAX_HITS }, () => new THREE.Vector4())
  const uHits = { value: slots }, uHitN = { value: 0 }
  let synth: GuardHit[] = [], real: GuardHit[] = []
  let samples: THREE.Vector3[] | null = null
  const surf = () => (samples ??= surfaceSamples(root))
  const push = () => {   // setFlake's spread first, then the real wounds; one shared uniform array for the whole figure
    const all = [...synth, ...real].slice(0, MAX_HITS)
    all.forEach((h, i) => slots[i].set(h.x, h.y, h.z, h.s)); uHitN.value = all.length
  }
  let tris = 0, meshes = 0
  const list: THREE.Mesh[] = []
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert()
  root.traverse(o => { if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh) })
  for (const m of list) {
    const src = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial
    const t = new THREE.MeshToonMaterial({ color: src.color?.clone() ?? new THREE.Color('#888'), gradientMap: grad })
    t.name = src.name
    // the wound field lives in FIGURE space (the glb's body node is offset), so each mesh carries its own mesh -> figure matrix
    const toRoot = { value: inv.clone().multiply(m.matrixWorld) }
    t.onBeforeCompile = sh => {
      sh.uniforms.uGrey = grey; sh.uniforms.uHits = uHits; sh.uniforms.uHitN = uHitN; sh.uniforms.uToRoot = toRoot
      sh.vertexShader = 'uniform mat4 uToRoot; varying vec3 vGuardP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGuardP = (uToRoot * vec4(transformed, 1.0)).xyz;')
      sh.fragmentShader = FLAKE_GLSL + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (uHitN > 0) { float wa = gWound(vGuardP); if (wa >= ' + f4(WOUND_MIN) + ') { float gn = gNoise(vGuardP); if (gn < wa) diffuseColor.rgb = uGrey; else if (gn < wa + FLAKE_RIM) diffuseColor.rgb *= 0.42; } }')
    }
    t.customProgramCacheKey = () => 'puppet-guard-wound'
    m.material = t
    const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3
    tris += n; meshes++
    if (ink && g.attributes.normal && !FACE_NOINK.test(t.name)) { const h = new THREE.Mesh(inkHull(g, GUARD_INK), INK); h.name = `${m.name}:ink`; h.raycast = () => {}; m.add(h); tris += n; meshes++ }
  }
  const addHitLocal = (p: THREE.Vector3, strength = 1) => {
    const s = Math.max(0, Math.min(3, strength)); if (!s) return
    if (synth.length + real.length < MAX_HITS) real.push({ x: p.x, y: p.y, z: p.z, s })
    else {   // out of slots: the nearest wound takes it (a bigger, deeper patch)
      let bi = 0, bd = Infinity
      real.forEach((h, i) => { const d = (h.x - p.x) ** 2 + (h.y - p.y) ** 2 + (h.z - p.z) ** 2; if (d < bd) { bd = d; bi = i } })
      if (real.length) real[bi].s = Math.min(3, real[bi].s + s * 0.5)
    }
    push()
  }
  return {
    root, flake, tris, meshes, addHitLocal,
    setFlake: (a: number) => {
      flake.value = Math.max(0, Math.min(1, a))
      const k = flake.value > 0 ? Math.ceil(flake.value * SYN_HITS) : 0, st = SYN_S0 + SYN_S1 * flake.value
      synth = spreadSites(k ? surf() : [], k).map(q => ({ x: q.x, y: q.y, z: q.z, s: st }))
      real = real.slice(0, MAX_HITS - synth.length); push()
    },
    addHit: (wp: THREE.Vector3, strength = 1) => { root.updateWorldMatrix(true, false); addHitLocal(root.worldToLocal(wp.clone()), strength) },
    clearHits: () => { real = []; push() },
    hits: () => [...synth, ...real].slice(0, MAX_HITS).map(h => ({ ...h })),
    coverage: () => {
      const hs = [...synth, ...real].slice(0, MAX_HITS); if (!hs.length) return 0
      const sp = surf(); return sp.filter(q => woundMask(q.x, q.y, q.z, hs)).length / sp.length
    },
  }
}

/** Hang a gun (the player's own, sigil-free) on the guard's 'hand-r', the way keeper-figure-view does on a keeper. */
export function armGuard(root: THREE.Object3D, gunId: string): THREE.Object3D | null {
  const hand = root.getObjectByName(GUARD_SOCKET)
  if (!hand) return null
  for (const c of [...hand.children]) if (c.name.startsWith('gun:')) hand.remove(c)
  const g = gunProp(gunId); g.rotation.y = Math.PI
  hand.add(g); return g
}
