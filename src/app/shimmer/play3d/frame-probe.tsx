'use client'
// The frame instrument: three.js's renderer.info + the JS heap, sampled every half second into a ref.
// Extracted from GfxPanel.tsx (BETA M283) so the open world's owner perf gauge reads the SAME numbers as play3d's
// graphics panel, instead of a second copy drifting from the first. GfxPanel re-exports it.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export type FrameStats = {
  fps: number; worstMs: number; spikes: number; dpr: number
  // ── Leak detection ────────────────────────────────────────────────────────────────────────────
  // Alex's lag arrives "after a while", which is the signature of something GROWING, not of a
  // scene that is simply too heavy — that would stutter from the first second. These are three.js's
  // own accounting plus the JS heap, with a baseline captured on the first sample so DRIFT is
  // visible rather than an absolute nobody can calibrate against. Geometries/textures/programs
  // climbing while you stand still is a leak and a code bug. All flat while frames get worse is
  // the GPU genuinely being out of room, and only then is it a hardware conversation.
  geometries: number; textures: number; programs: number
  calls: number; triangles: number
  heapMB: number
  /** First-sample values — the "what did we start at" column. */
  base: { geometries: number; textures: number; programs: number; heapMB: number } | null
}

// A frame slower than this reads as a hitch rather than a slow-but-smooth frame. 50ms = 20fps
// instantaneous; below that the eye stops reading motion and starts reading a stutter.
export const SPIKE_MS = 50
const WINDOW_S = 0.5

/**
 * Mount INSIDE the Canvas. Writes frame stats into the shared ref; never sets React state, so
 * measuring the render loop cannot itself perturb the render loop. The panel polls the ref.
 */
export function FrameProbe({ statsRef }: { statsRef: React.RefObject<FrameStats> }) {
  const acc = useRef({ frames: 0, t: 0, worst: 0, spikes: 0 })
  const baseRef = useRef<FrameStats['base']>(null)
  useFrame((state, dt) => {
    const a = acc.current
    a.frames++
    a.t += dt
    const ms = dt * 1000
    if (ms > a.worst) a.worst = ms
    if (ms > SPIKE_MS) a.spikes++
    if (a.t >= WINDOW_S) {
      const info = state.gl.info
      // Chrome-only and not in TS's DOM lib. Absent elsewhere, which is fine — the three.js
      // counters are the load-bearing ones and they work everywhere.
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
      const heapMB = mem ? mem.usedJSHeapSize / 1048576 : 0
      const geometries = info.memory.geometries
      const textures = info.memory.textures
      const programs = info.programs?.length ?? 0
      // Baseline on the first full sample, not at mount — the scene is still streaming in at mount,
      // so a mount-time baseline would count normal warm-up as a leak.
      if (!baseRef.current) baseRef.current = { geometries, textures, programs, heapMB }
      statsRef.current = {
        fps: a.frames / a.t,
        worstMs: a.worst,
        spikes: a.spikes / a.t,          // spikes per second — comparable across window lengths
        dpr: state.gl.getPixelRatio(),   // reads what AdaptiveDpr actually settled on, not what we asked for
        geometries, textures, programs,
        calls: info.render.calls,        // per-frame; three.js resets these each frame
        triangles: info.render.triangles,
        heapMB,
        base: baseRef.current,
      }
      a.frames = 0; a.t = 0; a.worst = 0; a.spikes = 0
    }
  })
  return null
}

