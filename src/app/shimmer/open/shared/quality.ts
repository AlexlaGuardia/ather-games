// ── BETA M310: QUALITY TIERS (Alex 11-30 OK) ─────────────────────────────────────────────────────────────────────────────────
// One setting in Options > Video: Auto (the default) · Low · High. The 400k tris / 150 calls at 60 fps budget on the UHD 630
// (Alex 11-29) is the LOW floor, and Low is TODAY'S DEFAULTS EXACTLY: no lever moves. High only raises levers that already exist:
//   · trees: every model kind's near radius x HIGH.treeNearMul (node-trees nearROf; ?treenear / ?goldnear still win)
//   · grass: NOT a lever any more. Alex 12-01 ("grass off for everyone wins"): the M285 pin holds on EVERY tier, High included;
//     only the ?grass=blades dev pin mounts it (blade-grass.ts grassMode). LEVERS.high.grass stays false (quality.test.ts guards it).
//   · shadows: the M286 s4 sun shadow map at HIGH.shadowMap (same box, finer texels); shadows stay off if the gfx pick says off
//   · draw distance (s2): the Ather fog (day + night) at x drawMul, and every ring derived from it (ather/draw-range.ts: trees,
//     ground build/drop, nodes, decor, the fog cull) scales with it, read live, so a switch grows / shrinks the rings in place
// Auto starts at Low; after AUTO_WARM s in the Wilds it averages AUTO_WINDOW s of frames: >= AUTO_UP_FPS on a GPU that is not
// known-weak -> High (live); on High a window under AUTO_FLOOR_FPS -> Low (live) and it stays Low for the session (no flicker).
// The verdict is remembered with the renderer string it was made on, so a new GPU re-samples.
// `?quality=low|high` pins the tier for the page (checks; never stored).
// Not a lever: the M286 s5 comic ground (default since M445 12-07, ?ground2=0 = old tiles) runs on BOTH tiers; it reuses the
// calm 16 KB noise + one paint texture, cost measured by scripts/m286s5-comic-check.mts (same-page off/on frame ms).
// PURE apart from the store at the bottom (which reads shared/settings.ts, the open world's per-device settings).
import { useSyncExternalStore } from 'react'
import { getSettings, setSettings, subscribeSettings } from './settings'

export type QualityPick = 'auto' | 'low' | 'high'
export type QualityTier = 'low' | 'high'
export const QUALITY_PICKS: readonly QualityPick[] = ['auto', 'low', 'high']

export interface TierLevers { treeNearMul: number; grass: boolean; shadowMap: number; drawMul: number }
export const LEVERS: Readonly<Record<QualityTier, TierLevers>> = {
  low: { treeNearMul: 1, grass: false, shadowMap: 1024, drawMul: 1 },   // = today: NODE_NEAR_R as is, grass pinned off, SUN_SHADOW.map, DAY.fogFar
  high: { treeNearMul: 2, grass: false, shadowMap: 2048, drawMul: 1.5 },   // s2: the fog 200 -> 300 m by day; grass off (Alex 12-01)
}

export const AUTO_WARM = 8, AUTO_WINDOW = 5, AUTO_UP_FPS = 55, AUTO_FLOOR_FPS = 40, AUTO_MAX_DT = 0.5

/** a GPU that cannot hold High: integrated Intel (the UHD 630), software renderers, phone chips. An empty string is unknown, not weak. */
export function weakRenderer(r: string): boolean {
  return /intel|llvmpipe|swiftshader|softpipe|software|microsoft basic|mali|adreno|powervr|apple gpu/i.test(r)
}

export function parseQuality(search: string): QualityTier | null {
  const v = new URLSearchParams(search).get('quality')
  return v === 'low' || v === 'high' ? v : null
}

/** the tier in force: the url pin, else the pick, else (Auto) the remembered verdict for THIS renderer, else Low */
export function resolveTier(pick: QualityPick, verdict: QualityTier | null, verdictGpu: string, gpu: string, url: QualityTier | null): QualityTier {
  if (url) return url
  if (pick !== 'auto') return pick
  return verdict && verdictGpu === gpu ? verdict : 'low'
}

/** Auto's sampler. feed() one frame; returns the new verdict when it changes, else null */
export interface AutoGov { tier: QualityTier; since: number; acc: number; frames: number; done: boolean; weak: boolean }
export const newAutoGov = (tier: QualityTier, weak: boolean, now: number): AutoGov => ({ tier, since: now, acc: 0, frames: 0, done: false, weak })
export function feedAuto(g: AutoGov, dt: number, now: number): QualityTier | null {
  if (g.done || now - g.since < AUTO_WARM || dt <= 0 || dt > AUTO_MAX_DT) return null
  g.acc += dt; g.frames++
  if (g.acc < AUTO_WINDOW) return null
  const fps = g.frames / g.acc
  g.acc = 0; g.frames = 0
  if (g.tier === 'low') {
    if (!g.weak && fps >= AUTO_UP_FPS) { g.tier = 'high'; g.since = now; return 'high' }   // re-warm: let the new load settle
    g.done = true; return 'low'                                                            // judged: stays Low
  }
  if (fps < AUTO_FLOOR_FPS) { g.tier = 'low'; g.done = true; return 'low' }
  return null
}

// ── the store ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
let gpuName = ''
/** the page's renderer string (WEBGL_debug_renderer_info), set once a GL context exists */
export function setGpu(name: string) { gpuName = name || '' }
export const gpu = () => gpuName
let urlAt: string | null = null, urlPin: QualityTier | null = null   // s2: read every frame by the rings, so parse the url once per change
const urlTier = (): QualityTier | null => { try { if (typeof window === 'undefined') return null; const q = location.search; if (q !== urlAt) { urlAt = q; urlPin = parseQuality(q) } return urlPin } catch { return null } }
export function qualityTier(): QualityTier {
  if (typeof window === 'undefined') return 'low'
  const s = getSettings()
  return resolveTier(s.quality, s.autoTier, s.autoGpu, gpuName, urlTier())
}
export const levers = (): TierLevers => LEVERS[qualityTier()]
export const useQualityTier = (): QualityTier => useSyncExternalStore(subscribeSettings, qualityTier, () => 'low')
/** Auto's verdict, remembered with the renderer it was made on (only while the pick is Auto) */
export function setAutoVerdict(t: QualityTier) {
  const s = getSettings(); if (s.quality !== 'auto') return
  if (s.autoTier !== t || s.autoGpu !== gpuName) setSettings({ autoTier: t, autoGpu: gpuName })
}
