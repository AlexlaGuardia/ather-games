'use client'
// ── BETA M310: Auto quality, the frame half (rules in quality.ts) ─────────────────────────────────────────────────────────────
// useAutoQuality() runs inside the Wilds Canvas: it reads the renderer string once (the GPU seed), then feeds every frame's dt to
// feedAuto while the pick is Auto and no ?quality pin is set. A verdict is stored (settings) and every tier reader updates live.
import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { feedAuto, newAutoGov, qualityTier, setAutoVerdict, setGpu, weakRenderer, parseQuality, gpu, type AutoGov } from './quality'
import { getSettings } from './settings'

type Probe = { pick: string; tier: string; gpu: string; weak: boolean; verdicts: string[]; judging: boolean }

export function useAutoQuality() {
  const gl = useThree(s => s.gl)
  const gov = useMemo<{ g: AutoGov | null }>(() => ({ g: null }), [])
  useEffect(() => {
    let name = ''
    try { const c = gl.getContext(), ext = c.getExtension('WEBGL_debug_renderer_info'); name = String(c.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : c.RENDERER) ?? '') } catch { /* no context info */ }
    setGpu(name)
    const s = getSettings(), pinned = typeof location !== 'undefined' && parseQuality(location.search) !== null
    const judge = s.quality === 'auto' && !pinned && !(s.autoTier && s.autoGpu === name)   // a verdict for this GPU stands
    gov.g = judge ? newAutoGov(qualityTier(), weakRenderer(name), performance.now() / 1000) : null
    const w = window as unknown as { __quality?: Probe }
    w.__quality = { pick: s.quality, tier: qualityTier(), gpu: name, weak: weakRenderer(name), verdicts: [], judging: judge }
  }, [gl, gov])
  useFrame((_, dt) => {
    const g = gov.g; if (!g) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    const v = feedAuto(g, dt, performance.now() / 1000)
    if (!v) return
    setAutoVerdict(v)
    const p = (window as unknown as { __quality?: Probe }).__quality
    if (p) { p.verdicts.push(v); p.tier = qualityTier(); p.gpu = gpu(); p.judging = !g.done }
    if (g.done) gov.g = null
  })
}
