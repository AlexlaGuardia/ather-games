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
import { savedMoveFx } from './move-fx'

export const CAST_EVENT = 'ather-cast'
/** where a 'target' move plays: this far along the aim (the bench's target dummy stands 6 m out) */
export const AIM_DIST = 6
export interface CastEventDetail { moveId: string }
export const announceCast = (moveId: string) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<CastEventDetail>(CAST_EVENT, { detail: { moveId } }))
}

type W = Window & { __moveFx?: { last: { key: string; count: number; base: string; at: string; particles: number } | null; fired: number } }

export function useMoveFx(scene: THREE.Scene, camera: THREE.Camera, hand: (out: THREE.Vector3) => THREE.Vector3) {
  useEffect(() => {
    const w = window as W
    w.__moveFx = w.__moveFx ?? { last: null, fired: 0 }
    const at = new THREE.Vector3(), fwd = new THREE.Vector3()
    const on = (ev: Event) => {
      const id = (ev as CustomEvent<CastEventDetail>).detail?.moveId
      const key = `keeper:${id}`, e = id ? savedMoveFx(key) : null
      if (!e) return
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
