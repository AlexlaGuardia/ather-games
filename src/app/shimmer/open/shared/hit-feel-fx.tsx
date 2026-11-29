'use client'
// BETA M291 (sprites, 2026-11-29): HIT FEEL, the live half (the pure half + the WHY is hit-feel.ts).
//
// HF is the one runtime (one combat layer at a time). The combat layer calls HF.give() for a hit the keeper landed and HF.take()
// for a hit the keeper took, and sets HF.now to the r3f clock every frame. Bodies read HF.poseTime(id, t) for their pose clock
// (holds through a hit-stop) and call flashMesh() to swap in a lit twin of their material for the flash.
// <HitFeelLayer/> (inside the Canvas) owns the shake and the damage numbers:
//   - SHAKE is camera.setViewOffset (a screen-space shift of the projection): it never moves the camera, so the keeper's aim,
//     the controller's state and every raycast stay exactly where they were; clearViewOffset() hands the camera back untouched.
//   - NUMBERS are a fixed pool of numMax DOM spans over the canvas (0 draw calls, no allocation per hit: a span's text and
//     transform are rewritten in place).
// The PUFF is one emit into the shared pool (fx-pool.ts): no new draw call beyond the pool's one.
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { cleanHitFeel, feelAt, flashAt, HIT_FEEL, hitFeelOn, moveFeel, numberAt, Shaker, SlotRing, StopClocks, stopFor, type HitFeel, type MoveFeel } from './hit-feel'
import { fxPoolFor } from './fx-pool'

type Num = { at: number; x: number; y: number; z: number; text: string; side: 'give' | 'take'; head: boolean; live: boolean; life: number; rise: number }

class HitFeelRuntime {
  f: HitFeel = { ...HIT_FEEL }
  on = true
  reduce = false
  now = 0
  readonly stops = new StopClocks()
  readonly shaker = new Shaker()
  private flashAtT = new Map<number, { at: number; ms: number; k: number }>()
  /** M292 s2: the move whose window is open (its saved hit feel owns the hits given inside it) */
  move: MoveFeel | null = null
  nums: Num[] = []
  ring = new SlotRing(0)
  scene: THREE.Scene | null = null
  /** what the checks read (__hitFeel): counts and the last hit, never used by the game */
  stats = { gives: 0, takes: 0, puffs: 0, lastGive: null as null | { id: number; dmg: number; stopMs: number; at: number; shakePx: number; flash: number; move: string }, lastTake: null as null | { dmg: number; at: number } }

  /** M292 s2: a cast of a move with its own saved hit feel (move-fx-view.ts) */
  castMove(key: string, f: HitFeel, dur: number) { this.move = moveFeel(key, f, this.now, dur) }
  /** the feel a hit given now uses (the move's in its window, else the global table) */
  feelNow(): Readonly<HitFeel> { return feelAt(this.f, this.move, this.now) }
  setNumMax(n: number) {
    if (this.nums.length === n) return
    this.nums = Array.from({ length: n }, () => ({ at: -9, x: 0, y: 0, z: 0, text: '', side: 'give' as const, head: false, live: false, life: 700, rise: 42 }))
    this.ring = new SlotRing(n)
  }
  /** the keeper landed a hit on target `id` at (x,y,z) */
  give(id: number, x: number, y: number, z: number, dmg: number, killed: boolean, head = false) {
    if (!this.on) return
    const f = this.feelNow(), now = this.now, ms = stopFor(f, killed)
    this.stops.stop(id, now, ms / 1000)
    this.flashAtT.set(id, { at: now, ms: f.flashMs, k: f.flash })
    this.shaker.kick(now * 1000, f.shakeMs, this.reduce ? 0 : f.shakePx)
    this.number(x, y, z, dmg, 'give', head, f)
    if (this.scene && f.puffDensity > 0) { fxPoolFor(this.scene).emit('puff', { x, y, z, scale: f.puffScale, density: f.puffDensity }); this.stats.puffs++ }
    this.stats.gives++; this.stats.lastGive = { id, dmg, stopMs: ms, at: now, shakePx: this.reduce ? 0 : f.shakePx, flash: f.flash, move: f === this.f ? '' : this.move?.key ?? '' }
  }
  /** the keeper took a hit: the LIGHTER version (no stop, smaller + shorter shake, a number low on the screen) */
  take(dmg: number) {
    if (!this.on) return
    const f = this.f, now = this.now
    this.shaker.kick(now * 1000, f.takeShakeMs, this.reduce ? 0 : f.takeShakePx)
    this.number(0, 0, 0, dmg, 'take', false, f)
    this.stats.takes++; this.stats.lastTake = { dmg, at: now }
  }
  private number(x: number, y: number, z: number, dmg: number, side: 'give' | 'take', head: boolean, f: Readonly<HitFeel>) {
    const r = Math.round(dmg); if (!(r > 0)) return
    const k = this.ring.next(); if (k < 0) return
    const N = this.nums[k]; N.at = this.now; N.x = x; N.y = y; N.z = z; N.text = String(r); N.side = side; N.head = head; N.live = true; N.life = f.numLifeMs; N.rise = f.numRisePx
  }
  /** a target's pose clock: holds still through its hit-stop */
  poseTime(id: number, t: number) { return this.on ? this.stops.time(id, t) : t }
  /** is target `id` inside its hit-stop right now (the sim holds it) */
  stopped(id: number) { return this.on && this.stops.stopped(id, this.now) }
  flashLevel(id: number) { const a = this.flashAtT.get(id); return a === undefined || !this.on ? 0 : flashAt((this.now - a.at) * 1000, a.ms, a.k) }
  forget(id: number) { this.stops.forget(id); this.flashAtT.delete(id) }
}
export const HF = new HitFeelRuntime()

// the flash: one lit twin per shared material (same type + defines = the same program, no compile), copied from its base each
// flash frame (the base's env intensity moves with the hour)
const twins = new WeakMap<THREE.Material, THREE.MeshStandardMaterial>()
const FLASH_TONE = new THREE.Color(0.9, 0.92, 1)
export function flashMesh(mesh: THREE.Mesh | null | undefined, base: THREE.MeshStandardMaterial, id: number) {
  if (!mesh) return
  const k = HF.flashLevel(id)
  if (k <= 0) { if (mesh.material !== base) mesh.material = base; return }
  let t = twins.get(base); if (!t) { t = base.clone(); twins.set(base, t) }
  t.copy(base); t.emissive.setRGB(base.emissive.r + FLASH_TONE.r * k, base.emissive.g + FLASH_TONE.g * k, base.emissive.b + FLASH_TONE.b * k)
  if (mesh.material !== t) mesh.material = t
}

const NUM_CSS = 'position:absolute;left:0;top:0;pointer-events:none;font:800 15px/1 system-ui,sans-serif;letter-spacing:.5px;'
  + 'text-shadow:0 1px 0 #000,0 0 3px #000,0 0 6px rgba(0,0,0,.6);will-change:transform,opacity;opacity:0;white-space:nowrap'
const COLOUR = { give: '#fff2c4', head: '#ffd36a', take: '#ff9a8a' }

/** shake + damage numbers. Mount once inside the Canvas while the combat layer is up. */
export function HitFeelLayer() {
  const { camera, gl, scene, size } = useThree()
  const spans = useMemo(() => ({ list: [] as HTMLSpanElement[], box: null as HTMLDivElement | null }), [])
  useEffect(() => {
    const w = typeof window !== 'undefined' ? window : null
    HF.on = !!w && hitFeelOn(w.location.search)
    try { HF.reduce = !!w?.matchMedia?.('(prefers-reduced-motion: reduce)').matches } catch { HF.reduce = false }
    try { const q = w && new URLSearchParams(w.location.search).get('hitfeelk'); if (q) HF.f = cleanHitFeel(JSON.parse(q)) } catch { /* bad knob JSON: defaults */ }
    HF.scene = scene
    HF.setNumMax(HF.f.numMax)
    const host = gl.domElement.parentElement
    const box = document.createElement('div'); box.dataset.hitfeel = 'numbers'
    box.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:5'
    for (let i = 0; i < HF.nums.length; i++) { const s = document.createElement('span'); s.style.cssText = NUM_CSS; box.appendChild(s); spans.list.push(s) }
    host?.appendChild(box); spans.box = box
    const dbg = { stats: () => ({ ...HF.stats }), view: () => { const v = (camera as THREE.PerspectiveCamera).view; return v && v.enabled ? { x: v.offsetX, y: v.offsetY } : { x: 0, y: 0 } },
      pose: (id: number) => HF.poseTime(id, HF.now), now: () => HF.now, stopped: (id: number) => HF.stopped(id), flash: (id: number) => HF.flashLevel(id),
      numbers: () => spans.list.filter(s => s.style.opacity !== '0').map(s => s.textContent), knobs: () => ({ ...HF.f }),
      /** M292 s2: the feel a hit given NOW would use + the open move window (read-only) */
      feelNow: () => ({ ...HF.feelNow() }), move: () => (HF.move ? { key: HF.move.key, until: HF.move.until, now: HF.now } : null), on: () => HF.on, reduce: () => HF.reduce,
      pool: () => fxPoolFor(scene).live(),
      /** visible draw objects in the scene (Mesh/Points/Line/Sprite): the hit layer adds none beyond the pool's one Points */
      drawables: () => { let k = 0; scene.traverseVisible(o => { if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) k++ }); return k } }
    ;(window as unknown as { __hitFeel?: object }).__hitFeel = dbg
    return () => {
      box.remove(); spans.list = []; spans.box = null; HF.scene = null
      const cam = camera as THREE.PerspectiveCamera; if (cam.view?.enabled) cam.clearViewOffset()
      delete (window as unknown as { __hitFeel?: object }).__hitFeel
    }
  }, [camera, gl, scene, spans])

  const o = useMemo(() => ({ x: 0, y: 0 }), [])
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }) => {
    HF.now = clock.elapsedTime
    const cam = camera as THREE.PerspectiveCamera
    // shake: a screen-space shift of the projection only
    HF.shaker.read(HF.now * 1000, HF.f.shakeHz, o)   // the Shaker runs in ms (HF.now is seconds)
    if (o.x !== 0 || o.y !== 0) cam.setViewOffset(size.width, size.height, o.x, o.y, size.width, size.height)
    else if (cam.view?.enabled) cam.clearViewOffset()
    // numbers
    for (let i = 0; i < spans.list.length; i++) {
      const N = HF.nums[i], s = spans.list[i]; if (!N || !N.live) continue
      const p = numberAt((HF.now - N.at) * 1000, N.life, N.rise)
      if (!p) { N.live = false; s.style.opacity = '0'; continue }
      let sx: number, sy: number
      if (N.side === 'take') { sx = size.width * 0.5; sy = size.height * 0.64 }
      else {
        v.set(N.x, N.y, N.z).project(cam)
        if (v.z > 1) { s.style.opacity = '0'; continue }   // behind the camera
        sx = (v.x * 0.5 + 0.5) * size.width; sy = (-v.y * 0.5 + 0.5) * size.height
      }
      if (s.textContent !== N.text) s.textContent = N.text
      s.style.color = N.side === 'take' ? COLOUR.take : N.head ? COLOUR.head : COLOUR.give
      s.style.fontSize = N.head ? '19px' : '15px'
      s.style.transform = `translate(${(sx - 8).toFixed(1)}px,${(sy - p.y - 8).toFixed(1)}px)`
      s.style.opacity = p.a.toFixed(2)
    }
  })
  return null
}
