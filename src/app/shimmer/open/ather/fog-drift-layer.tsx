'use client'
// BETA M398 s2 (?fog=1): the fold map's drifting fog, one overlay canvas over the 3 km area view (fog-drift.ts paints it).
import { useEffect, useRef } from 'react'
import type { Fog } from './explored'
import { drawDrift, newDriftCache } from './fog-drift'

/** `x0`, `z0` = the view's top-left in fog-world coords (local + tileOff); `span` = metres across (square). */
export function FogDriftLayer({ fog, x0, z0, span }: { fog: Fog; x0: number; z0: number; span: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const live = useRef({ fog, x0, z0, span }); live.current = { fog, x0, z0, span }
  useEffect(() => {
    const c = ref.current; if (!c) return
    const PX = 600; c.width = c.height = PX
    const cache = newDriftCache(), ctx = c.getContext('2d')!
    let id = 0, last = 0
    const tick = (ms: number) => {
      id = requestAnimationFrame(tick)
      if (ms - last < 50) return   // ~20 fps is plenty for a slow drift
      last = ms
      const v = live.current
      ctx.clearRect(0, 0, PX, PX)
      const share = drawDrift(ctx, v.fog, cache, v.x0, v.z0, v.span / PX, ms / 1000)
      c.dataset.fogShare = share.toFixed(3); c.dataset.fogRev = String(v.fog.rev)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])
  return <canvas ref={ref} data-fog-drift="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
}
