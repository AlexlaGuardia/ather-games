'use client'
// BETA M292 s1: THE GAME PLAYS A SAVED MOVE LOOK. use-casts.ts announces every cast that went off (`ather-cast`, { moveId });
// this hook (mounted by open-hands.tsx, which already owns the casting glove and the camera) looks the move up in the moves JSON
// the Move Workbench saves (move-fx.ts savedMoveFx) and fires its burst through the scene's ONE shared FX pool (fx-pool.ts):
// at the right glove ('hand'), or out along the aim ('target', AIM_DIST ahead of the eye).
// ★ A MOVE WITH NO SAVED ENTRY FIRES NOTHING NEW: the cast keeps exactly the flash it always had.
// window.__moveFx = { last, fired } for the checks (reading only).
import { useEffect } from 'react'
import * as THREE from 'three'
import { fxPoolFor } from './fx-pool'
import { savedMoveFx, shapeRadius, spiritCastsIn, type CastLogEvent } from './move-fx'
import { shapeLayerFor } from './move-shape'
import { HF } from './hit-feel-fx'

export const CAST_EVENT = 'ather-cast'
/** where a 'target' move plays: this far along the aim (the bench's target dummy stands 6 m out) */
export const AIM_DIST = 6
export interface CastEventDetail { moveId: string }
export const announceCast = (moveId: string) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<CastEventDetail>(CAST_EVENT, { detail: { moveId } }))
}

type Last = { key: string; count: number; base: string; at: string; particles: number }
type W = Window & { __moveFx?: { last: Last | null; fired: number; spirit?: { seen: string[]; fired: number; last: Last | null; shapes?: number } } }

export function useMoveFx(scene: THREE.Scene, camera: THREE.Camera, hand: (out: THREE.Vector3) => THREE.Vector3) {
  useEffect(() => {
    const w = window as W
    w.__moveFx = w.__moveFx ?? { last: null, fired: 0 }
    const at = new THREE.Vector3(), fwd = new THREE.Vector3()
    const on = (ev: Event) => {
      const id = (ev as CustomEvent<CastEventDetail>).detail?.moveId
      const key = `keeper:${id}`, e = id ? savedMoveFx(key) : null
      if (!e) return
      if (e.hit) HF.castMove(key, e.hit, e.dur)   // s2: its hits use its own saved hit feel while it plays
      if (e.at === 'hand') hand(at)
      else { camera.getWorldDirection(fwd); at.copy(camera.position).addScaledVector(fwd, AIM_DIST) }
      const pool = fxPoolFor(scene), p0 = pool.stats.particles
      pool.emit(e.fx, { x: at.x, y: at.y, z: at.z, scale: e.scale })
      const st = w.__moveFx!
      st.fired++; st.last = { key, count: e.fx.count, base: e.base, at: e.at, particles: pool.stats.particles - p0 }
    }
    window.addEventListener(CAST_EVENT, on)
    return () => window.removeEventListener(CAST_EVENT, on)
  }, [scene, camera, hand])
}

/** s2: SPIRIT MOVES. The Clash ring (clash-ring.tsx) calls this every frame with the bout's growing engine log: each NEW spirit
 *  cast whose move has a saved entry fires its burst from her (`from(side)`), or on her foe for a 'target' move, through the
 *  ring scene's one shared pool. Unsaved moves fire nothing new. Returns the log length it has read up to.
 *  M409: an entry with a SHAPE also plays it on the floor (`ground` y): a RING on the foe when 'after beam', else where the burst
 *  plays; a DOME where the burst plays. Radius = move-fx shapeRadius (the move's engine area for a ring, where it has one). */
export function fireSpiritCasts(scene: THREE.Scene, log: readonly CastLogEvent[], read: number, at: (side: 0 | 1, out: THREE.Vector3) => THREE.Vector3, ground = 0): number {
  if (log.length <= read) return log.length
  const w = window as W
  const st = (w.__moveFx = w.__moveFx ?? { last: null, fired: 0 }).spirit ??= { seen: [], fired: 0, last: null }
  for (const c of spiritCastsIn(log, read)) {
    if (st.seen.length < 40) st.seen.push(c.key)
    const e = savedMoveFx(c.key); if (!e) continue
    const p = at(e.at === 'hand' ? c.side : ((1 - c.side) as 0 | 1), new THREE.Vector3())
    const pool = fxPoolFor(scene), p0 = pool.stats.particles
    pool.emit(e.fx, { x: p.x, y: p.y, z: p.z, scale: e.scale })
    st.fired++; st.last = { key: c.key, count: e.fx.count, base: e.base, at: e.at, particles: pool.stats.particles - p0 }
    if (e.shape) {
      const q = e.shape.kind === 'ring' && e.shape.afterBeam ? at((1 - c.side) as 0 | 1, new THREE.Vector3()) : p
      shapeLayerFor(scene).play(e.shape, q.x, ground, q.z, shapeRadius(c.key, e.shape))
      st.shapes = (st.shapes ?? 0) + 1
    }
  }
  return log.length
}
