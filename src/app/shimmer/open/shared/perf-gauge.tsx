'use client'
// ── BETA M283: THE OWNER'S PERF GAUGE in the open world (Ather side + the Wilds) ─────────────────────────────────────────────
// A small corner readout of what the GPU is actually being asked to do: fps, worst frame, draw calls, triangles, live
// geometries/textures/programs, JS heap. It reads the SAME instrument as play3d's graphics panel (play3d/frame-probe.tsx,
// three.js renderer.info), so a number here and a number there mean the same thing. It exists so a budget (draw calls,
// triangles on screen at 60 fps on the EliteDesk's UHD 630) can be set from readings instead of guesses (M284 waits on it).
//
// Two halves, one module-level switch:
//   <PerfGaugeProbe/> goes INSIDE the Canvas: it mounts FrameProbe only while the gauge is on, so a hidden gauge adds no
//     useFrame callback at all (costs nothing when hidden).
//   <PerfGauge/> goes outside: owner-only. A non-owner never installs the key listener, so the switch can never turn on and
//     neither half mounts anything. The owner toggles it with the Backquote key (`), which nothing else in the open world binds.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useThree } from '@react-three/fiber'
import { FrameProbe, type FrameStats } from '../../play3d/frame-probe'
import { useOwnerFlag } from '../ather/use-owner-flag'
import { gaugeRows, isGaugeToggle } from './perf-gauge-core'
import { sceneBreakdown } from './scene-breakdown'
import { fxStress } from './fx-pool'

let on = false
const subs = new Set<() => void>()
const stats: { current: FrameStats } = { current: null as unknown as FrameStats }
function setOn(v: boolean) { if (on === v) return; on = v; if (!v) stats.current = null as unknown as FrameStats; subs.forEach(f => f()) }
function subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f) } }
const getOn = () => on
const getOff = () => false
export function useGaugeOn(): boolean { return useSyncExternalStore(subscribe, getOn, getOff) }

/** Inside the Canvas. Nothing at all while the gauge is off. */
export function PerfGaugeProbe() {
  const shown = useGaugeOn()
  return shown ? <><FrameProbe statsRef={stats} /><BreakdownProbe /></> : null
}

/** M293: while the gauge is on, window.__ather.breakdown() = who draws what this frame (shared/scene-breakdown.ts). */
function BreakdownProbe() {
  const scene = useThree(s => s.scene), camera = useThree(s => s.camera)
  useEffect(() => {
    const g = window as unknown as { __ather?: Record<string, unknown> }
    // M290: fxStress(perFrame, seconds) = the shared particle pool under load (owner only, gauge on): calls stay +1, heap flat
    g.__ather = { ...(g.__ather ?? {}), breakdown: (depth?: number) => sceneBreakdown(scene, camera, depth),
      fxStress: (perFrame?: number, seconds?: number) => fxStress(scene, camera, perFrame, seconds) }
    return () => { if (g.__ather) { delete g.__ather.breakdown; delete g.__ather.fxStress } }
  }, [scene, camera])
  return null
}

/** Outside the Canvas: the owner's key + the corner readout (polled at 4 Hz, never per frame). */
export function PerfGauge() {
  const owner = useOwnerFlag()
  const shown = useGaugeOn()
  useEffect(() => {
    if (!owner) { setOn(false); return }
    const onKey = (e: KeyboardEvent) => { if (isGaugeToggle(e)) { e.preventDefault(); setOn(!on) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [owner])
  if (!owner || !shown) return null
  return <GaugeBox />
}

function GaugeBox() {
  const [s, setS] = useState<FrameStats | null>(null)
  const last = useRef<FrameStats | null>(null)
  useEffect(() => {
    const t = setInterval(() => { if (stats.current && stats.current !== last.current) { last.current = stats.current; setS(stats.current) } }, 250)
    return () => clearInterval(t)
  }, [])
  return (
    <div data-perf-gauge data-fps={s ? s.fps.toFixed(1) : ''} data-calls={s?.calls ?? ''} data-tris={s?.triangles ?? ''}
      data-geo={s?.geometries ?? ''} data-tex={s?.textures ?? ''} data-heap={s ? s.heapMB.toFixed(0) : ''}
      style={{ position: 'fixed', top: 96, left: 8, /* under the desktop hotbar, above Health */ zIndex: 60, pointerEvents: 'none', padding: '6px 8px', borderRadius: 6,
        background: 'rgba(8,10,14,0.78)', color: '#d8e6d0', font: '11px/1.35 ui-monospace, Menlo, monospace', minWidth: 112 }}>
      {gaugeRows(s).map(([k, v]) => (
        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <span style={{ opacity: 0.6 }}>{k}</span><span>{v}</span>
        </div>
      ))}
    </div>
  )
}
