// BETA M283: the pure half of the owner perf gauge (perf-gauge.tsx): the toggle key, the key filter, the readout rows.
import type { FrameStats } from '../../play3d/frame-probe'

export const GAUGE_KEY = 'Backquote'

/** True when the key event should toggle the gauge: the gauge key, not a repeat, not typed into a field. */
export function isGaugeToggle(e: { code: string; repeat?: boolean; target?: EventTarget | null }): boolean {
  if (e.code !== GAUGE_KEY || e.repeat) return false
  const t = e.target as { tagName?: string; isContentEditable?: boolean } | null
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return false
  return true
}

const n0 = (v: number) => (v >= 10000 ? `${(v / 1000).toFixed(0)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0))
/** The gauge's rows, label + value, from one FrameStats sample (pure; the test reads it). */
export function gaugeRows(s: FrameStats | null): [string, string][] {
  if (!s) return [['fps', '...']]
  return [
    ['fps', s.fps.toFixed(0)],
    ['worst', `${s.worstMs.toFixed(0)} ms`],
    ['calls', n0(s.calls)],
    ['tris', n0(s.triangles)],
    ['geo', String(s.geometries)],
    ['tex', String(s.textures)],
    ['prog', String(s.programs)],
    ['heap', s.heapMB ? `${s.heapMB.toFixed(0)} MB` : 'n/a'],
    ['dpr', s.dpr.toFixed(2)],
  ]
}

