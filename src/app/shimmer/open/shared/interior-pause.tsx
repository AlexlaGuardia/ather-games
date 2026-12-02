'use client'
// ── M359 perf: lives INSIDE the world's <Canvas>. While any interior is held (shared/interior-mode.ts) the world's root sleeps: no
// useFrame, no draw. window.__interior = { on, tags, frames } for checks (frames = world frames ticked; it stands still while paused).
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { interiorOn, interiorTags, subscribeInterior, syncPause, interiorPauseAllowed, type PausableRoot } from './interior-mode'

export function InteriorPause() {
  const get = useThree(s => s.get)
  const frames = useRef(0)
  useFrame(() => { frames.current++ })
  useEffect(() => {
    const allowed = interiorPauseAllowed(window.location.search)
    let saved: number | null = null
    // the world's canvas is hidden too while paused (its last frame would only be composited under the opaque interior)
    const apply = () => { saved = syncPause(get() as unknown as PausableRoot, allowed && interiorOn(), saved); get().gl.domElement.style.visibility = saved !== null ? 'hidden' : '' }
    apply()
    const un = subscribeInterior(apply)
    ;(window as unknown as { __interior?: unknown }).__interior = { on: () => interiorOn(), paused: () => saved !== null, tags: interiorTags, frames: () => frames.current, allowed }
    return () => {
      un(); saved = syncPause(get() as unknown as PausableRoot, false, saved); get().gl.domElement.style.visibility = ''
      delete (window as unknown as { __interior?: unknown }).__interior
    }
  }, [get])
  return null
}
