// BETA M290 (play, 2026-11-29): THE SHARED GPU PARTICLE POOL, three.js half. The pure half (presets, declared params, the ring,
// the burst writer) is fx-pool-core.ts; read its header for the motion model.
//
// fxPoolFor(scene) gives the scene's ONE pool (made on first use, added to that scene; the spirit panel's own Canvas gets its
// own). It is ONE THREE.Points = ONE draw call however many bursts are live, and ZERO calls once the last particle has died
// (it hides itself). Every particle is placed by the vertex shader from its start state + the clock: no per-particle CPU work
// per frame, no allocation per burst (the buffers are made once at the quality-scaled cap; a burst writes its slots and
// uploads only that range). Full = the oldest slots are reused.
//
// Anchors: a burst can ride a moving thing (an evolving spirit walking): pool.anchor() hands out a slot, the owner sets its
// world position once a frame, and the burst's positions are relative to it. Slot 0 is the world origin.
//
// Art-medium law: living things stay LIVE GLOW. Additive, no depth write, emissive per particle.
import * as THREE from 'three'
import { capForTier, compile, fillBurst, FX_PRESETS, FxRing, makeArrays, type FxArrays, type FxEmit, type FxPreset, type FxTier } from './fx-pool-core'
import { loadGfx } from '../../play3d/gfx'

const ANCHORS = 8

const VERT = `uniform float uT; uniform float uVH; uniform vec3 uAnc[${ANCHORS}];
attribute vec4 aPol; attribute vec4 aMot; attribute vec4 aLife; attribute vec4 aC0; attribute vec4 aC1; attribute vec4 aExt;
varying vec4 vC; varying float vHard;
void main() {
  float age = uT - aLife.x;
  if (age < 0.0 || age > aLife.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vC = vec4(0.0); vHard = 0.0; return; }
  float k = age / aLife.y, e = k * k * (3.0 - 2.0 * k), conv = 1.0 - aMot.w * e;
  float r = aPol.w + (aPol.y - aPol.w) * conv + aMot.x * age, ang = aPol.x + aMot.z * age;
  vec3 p = uAnc[int(aExt.w + 0.5)] + position + vec3(cos(ang) * r, aPol.z * conv + aMot.y * age - 0.5 * aExt.x * age * age, sin(ang) * r);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // three's PointsMaterial size attenuation (size * bufferHeight / 2 / depth), so a ported PointsMaterial keeps its size
  gl_PointSize = mix(aLife.z, aLife.w, k) * uVH * 0.5 / max(0.05, -mv.z);
  vC = vec4(mix(aC0.rgb, aC1.rgb, k) * aExt.y, mix(aC0.a, aC1.a, e));
  vHard = aExt.z;
}`
const FRAG = `varying vec4 vC; varying float vHard;
void main() {
  if (vC.a < 0.003) discard;
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float soft = d > 1.0 ? 0.0 : (1.0 - d) * (1.0 - d) * 1.4 + step(d, 0.25) * 0.6;
  float m = mix(soft, 1.0, vHard);
  if (m < 0.002) discard;
  gl_FragColor = vec4(vC.rgb, vC.a * m);
}`

// The pool's clock (s). window.__fxNow (a number, seconds) pins it: the look strips step a pinned moment frame by frame, and the
// M292 workbench's timeline scrubs it. Unset = the real clock.
const clock = () => { const w = typeof window !== 'undefined' ? (window as unknown as { __fxNow?: unknown }).__fxNow : undefined
  return typeof w === 'number' ? w : performance.now() / 1000 }

function detectTier(): FxTier {
  if (typeof window === 'undefined') return 'mid'
  if (loadGfx().shadows === 'off') return 'low'
  const phone = window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 700
  return phone ? 'mid' : 'high'
}

export class FxPool {
  readonly points: THREE.Points
  readonly ring: FxRing
  readonly tier: FxTier
  private A: FxArrays
  private attrs: THREE.BufferAttribute[]
  private u: { uT: { value: number }; uVH: { value: number }; uAnc: { value: THREE.Vector3[] } }
  private anchorsUsed = new Uint8Array(ANCHORS)
  private seed = 0x9e3779b9
  private vs = new THREE.Vector2()
  /** counters for the stress hook / checks */
  stats = { bursts: 0, particles: 0, uploads: 0 }

  constructor(tier: FxTier = detectTier()) {
    this.tier = tier
    const cap = capForTier(tier)
    this.ring = new FxRing(cap)
    this.A = makeArrays(cap)
    const g = new THREE.BufferGeometry()
    const mk = (a: Float32Array, n: number) => { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b }
    this.attrs = [mk(this.A.org, 3), mk(this.A.pol, 4), mk(this.A.mot, 4), mk(this.A.life, 4), mk(this.A.c0, 4), mk(this.A.c1, 4), mk(this.A.ext, 4)]
    ;['position', 'aPol', 'aMot', 'aLife', 'aC0', 'aC1', 'aExt'].forEach((k, i) => g.setAttribute(k, this.attrs[i]))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6)
    this.u = { uT: { value: 0 }, uVH: { value: 800 }, uAnc: { value: Array.from({ length: ANCHORS }, () => new THREE.Vector3()) } }
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    const pts = new THREE.Points(g, mat)
    pts.name = 'fx-pool'; pts.frustumCulled = false; pts.renderOrder = 12; pts.visible = false
    pts.onBeforeRender = (renderer) => {
      const now = clock()
      this.u.uT.value = now
      renderer.getDrawingBufferSize(this.vs); this.u.uVH.value = this.vs.y
      if (now > this.ring.deathMax) pts.visible = false   // the last particle is gone: zero draw calls from the next frame
    }
    this.points = pts
    this.anchorsUsed[0] = 1
  }

  private rnd = () => { let t = (this.seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

  /** fire one burst; returns its id (for kill) */
  emit(preset: FxPreset | string, e: FxEmit): number {
    const p = typeof preset === 'string' ? FX_PRESETS[preset] : preset
    if (!p) return 0
    const n = Math.max(0, Math.min(this.ring.cap, Math.round(p.count * (e.density ?? 1))))
    if (n === 0) return 0
    const now = clock(), id = this.ring.take(n), start = this.ring.lastStart
    const dmax = fillBurst(this.A, this.ring.cap, start, n, compile(p), e, now, this.rnd)
    if (dmax > this.ring.deathMax) this.ring.deathMax = dmax
    this.upload(start, n)
    this.points.visible = true
    this.stats.bursts++; this.stats.particles += n
    return id
  }

  private upload(start: number, n: number) {
    for (const [s, c] of this.ring.runs(start, n)) for (const a of this.attrs) { a.addUpdateRange(s * a.itemSize, c * a.itemSize); a.needsUpdate = true }
    this.stats.uploads++
  }

  /** end a burst now (its slots that were not reused since) */
  kill(id: number) {
    if (!id) return
    const o = this.ring.owner, L = this.A.life
    let lo = -1, hi = -1
    for (let s = 0; s < o.length; s++) if (o[s] === id) { L[s * 4] = -1e9; if (lo < 0) lo = s; hi = s }
    if (lo >= 0) this.upload(lo, hi - lo + 1)
  }

  /** a moving anchor slot (0 when none is free: the burst then stays where it was fired) */
  anchor(): number { for (let i = 1; i < ANCHORS; i++) if (!this.anchorsUsed[i]) { this.anchorsUsed[i] = 1; return i } return 0 }
  setAnchor(i: number, x: number, y: number, z: number) { if (i > 0) this.u.uAnc.value[i].set(x, y, z) }
  anchorAt(i: number): THREE.Vector3 { return this.u.uAnc.value[i] }
  freeAnchor(i: number) { if (i > 0) { this.anchorsUsed[i] = 0; this.u.uAnc.value[i].set(0, 0, 0) } }

  /** particles alive right now (CPU count, for the stress hook / cost meter; not used per frame) */
  live(): number { const now = clock(), L = this.A.life; let n = 0; for (let s = 0; s < this.ring.cap; s++) { const a = now - L[s * 4]; if (a >= 0 && a <= L[s * 4 + 1]) n++ } return n }
}

const pools = new WeakMap<THREE.Scene, FxPool>()
/** the scene's one pool (made + added on first use) */
export function fxPoolFor(scene: THREE.Scene): FxPool {
  let p = pools.get(scene)
  if (!p) { p = new FxPool(); scene.add(p.points); pools.set(scene, p) }
  return p
}

/** Owner/dev stress (window.__ather.fxStress while the perf gauge is on): `perFrame` bursts of every starter preset in turn,
 *  in front of the camera, for `seconds`. Resolves with what was fired and the pool's cap. */
export function fxStress(scene: THREE.Scene, camera: THREE.Camera, perFrame = 20, seconds = 4): Promise<{ bursts: number; particles: number; cap: number; tier: FxTier; liveAtEnd: number }> {
  const pool = fxPoolFor(scene), names = ['burst', 'swirl', 'ring', 'puff', 'sparks', 'mana-motes'], fwd = new THREE.Vector3(), at = new THREE.Vector3()
  const b0 = pool.stats.bursts, p0 = pool.stats.particles, end = performance.now() + seconds * 1000
  let i = 0
  return new Promise(res => {
    const step = () => {
      camera.getWorldDirection(fwd); at.copy(camera.position).addScaledVector(fwd, 5)
      for (let k = 0; k < perFrame; k++, i++) pool.emit(names[i % names.length], { x: at.x + Math.sin(i * 1.7) * 2, y: at.y + Math.cos(i * 2.3) * 1, z: at.z + Math.sin(i * 0.9) * 2, scale: 0.6 })
      if (performance.now() < end) requestAnimationFrame(step)
      else res({ bursts: pool.stats.bursts - b0, particles: pool.stats.particles - p0, cap: pool.ring.cap, tier: pool.tier, liveAtEnd: pool.live() })
    }
    requestAnimationFrame(step)
  })
}
