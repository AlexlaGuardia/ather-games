// BETA M509 s2: the lens pre-warm's queue key. s1 queued one object per MATERIAL (~460 in the Wilds) and the queue had not drained
// (148 left) when the first ADS came ~6 game s after the draw. What the driver builds on the first draw into the lens target is a
// PIPELINE: shader program x vertex layout x blend / depth / cull state x target format. Objects that share all of that share the
// pipeline, so one representative per key warms the rest (three shares a program across materials with one cache key).
import type * as THREE from 'three'

type Props = { get: (m: object) => { currentProgram?: { cacheKey?: string } } | undefined }

/** the program a material last drew with on screen (three's cache key), or null when it has not drawn yet */
const progKey = (m: THREE.Material, props: Props | null): string | null => props?.get(m)?.currentProgram?.cacheKey ?? null

/** the vertex layout: attribute names + item size + type + normalized (sorted), indexed or not; the pipeline's input layout */
export const layoutKey = (g: THREE.BufferGeometry | undefined): string => {
  if (!g?.attributes) return '-'
  const a = Object.keys(g.attributes).sort().map(n => {
    const x = g.attributes[n] as THREE.BufferAttribute
    return `${n}${x.itemSize}${x.normalized ? 'n' : ''}${(x.array as unknown as { constructor: { name: string } })?.constructor?.name ?? ''}`
  })
  return `${a.join('.')}|${g.index ? 'i' : '-'}`
}

/** fixed-function state a material sets (part of the pipeline on D3D / Vulkan-style drivers) */
const stateKey = (m: THREE.Material): string =>
  `${m.blending}${m.transparent ? 't' : ''}${m.side}${m.depthTest ? 'd' : ''}${m.depthWrite ? 'w' : ''}${m.colorWrite ? 'c' : ''}${m.premultipliedAlpha ? 'p' : ''}`

/**
 * The warm queue's dedupe key for one drawable. Objects with the same key need ONE warm draw between them.
 * A material that has not drawn on screen yet (no program) keys by its own uuid, so it is never merged on a guess.
 */
export function lensWarmKey(o: THREE.Object3D, props: Props | null): string {
  const x = o as THREE.Mesh
  const mats = (Array.isArray(x.material) ? x.material : [x.material]) as THREE.Material[]
  const flags = `${(o as THREE.InstancedMesh).isInstancedMesh ? 1 : 0}${(o as THREE.SkinnedMesh).isSkinnedMesh ? 1 : 0}${x.morphTargetInfluences ? 1 : 0}${(o as THREE.Points).isPoints ? 'P' : (o as THREE.Line).isLine ? 'L' : (o as THREE.Sprite).isSprite ? 'S' : 'M'}`
  const m = mats.map(t => `${progKey(t, props) ?? `u:${t.uuid}`}#${stateKey(t)}`).join(',')
  return `${m}:${flags}:${layoutKey(x.geometry)}`
}

// ── BETA M509 s3: the lens warm UNDER THE ARRIVAL VEIL (fp-gun.tsx LENS_VEIL). The page raises the veil state while its veil is up;
// the warm drains there, and the veil may lift once the warm is idle, or once the page's own pieces are in and the lens has held
// it LENS_VEIL_HOLD_MS more (the veil never waits on the lens for long). Pure: the clock comes in as `now`.
export const LENS_VEIL_HOLD_MS = 1000
export interface VeilState { on: boolean; t0: number; settledAt: number; owns: boolean | null; idle: number; warmed: number; frames: number
  last: null | { ms: number; holdMs: number; warmed: number; frames: number; owns: boolean } }
export const newVeil = (): VeilState => ({ on: false, t0: 0, settledAt: 0, owns: null, idle: 0, warmed: 0, frames: 0, last: null })
export function veilUp(v: VeilState, now: number) { Object.assign(v, { on: true, t0: now, settledAt: 0, owns: null, idle: 0, warmed: 0, frames: 0 }) }
export function veilDown(v: VeilState, now: number) {
  if (!v.on) return
  v.on = false
  v.last = { ms: Math.round(now - v.t0), holdMs: Math.round(v.settledAt ? Math.max(0, now - v.settledAt) : 0), warmed: v.warmed, frames: v.frames, owns: !!v.owns }
}
/** may the veil lift as far as the lens is concerned. Yes when: no veil, the warm is off, the keeper carries no lens gun, the
 *  queue drained 3 frames ago (the driver's build lands a frame or two after the draw), or the page `settled` LENS_VEIL_HOLD_MS ago.
 *  Not yet when the keeper's lens gun is still unknown (the warm's first veiled frame decides it). */
export function veilMayLift(v: VeilState, warmOn: boolean, settled: boolean, now: number): boolean {
  if (!v.on || !warmOn || v.owns === false) return true
  if (settled && !v.settledAt) v.settledAt = now
  if (v.settledAt && now - v.settledAt > LENS_VEIL_HOLD_MS) return true
  return v.owns === true && v.idle >= 3
}
