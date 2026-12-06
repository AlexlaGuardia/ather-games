// BETA M398 s2 (?fog=1, default OFF: Alex's look call): FOG OF DISCOVERY that DRIFTS. The walked grid already exists
// (explored.ts, 'ather.fog.v2', 16 m cells, cleared in a 64 m disc as the keeper walks, saved per keeper) and the maps bake a
// STILL cloud over the unwalked cells (tile-picture.ts drawCloud). This layer adds the drift: soft cloud wisps that slide
// over the unwalked land only, drawn on ONE overlay (no tile rebake): per frame = a pattern fill + one masked drawImage.
// The unwalked mask is rebuilt only when the fog's rev (or the view's cell window) changes.
//
// No new save key: the discovery grid IS ather.fog.v2 (one grid, not two that can disagree). seedFog only ADDS walked bits
// (never clears one) round places the keeper has plainly stood: Gregory's waymark (the Wilds' home door) and her own waymarks.

import { FOG_CELL, cellOrigin, isSeenCell, reveal, type Fog } from './explored'

/** ?fog=1 turns the drifting fog on (default off until Alex's look). */
export const fogDriftOn = (search: string): boolean => new URLSearchParams(search).get('fog') === '1'

/** how far round a seed point opens (metres): a waymark's own clearing */
export const SEED_R = 96

/** Reveal a disc round each point (fog-world coords). Additive only. Returns how many points opened anything new. */
export function seedFog(f: Fog, pts: { x: number; z: number }[], r = SEED_R): number {
  let n = 0
  for (const p of pts) if (reveal(f, p.x, p.z, r)) n++   // a NaN point opens nothing (reveal's loop never runs)
  return n
}

/** The cell window covering a world rect (fog-world coords), one cell of margin each side. */
export function cellWindow(x0: number, z0: number, x1: number, z1: number) {
  const cx0 = Math.floor((x0 - cellOrigin.x) / FOG_CELL) - 1, cy0 = Math.floor((z0 - cellOrigin.z) / FOG_CELL) - 1
  const cx1 = Math.ceil((x1 - cellOrigin.x) / FOG_CELL) + 1, cy1 = Math.ceil((z1 - cellOrigin.z) / FOG_CELL) + 1
  return { cx0, cy0, w: cx1 - cx0, h: cy1 - cy0 }
}

/** 1 byte a cell over the window: 255 = unwalked (the drift shows), 0 = walked. Cells off the grid count as unwalked. */
export function unwalkedMask(f: Fog, win: { cx0: number; cy0: number; w: number; h: number }): Uint8Array {
  const m = new Uint8Array(win.w * win.h)
  for (let y = 0; y < win.h; y++) for (let x = 0; x < win.w; x++) if (!isSeenCell(f, win.cx0 + x, win.cy0 + y)) m[y * win.w + x] = 255
  return m
}

/** The drift's offset in metres at time t (seconds): two layers, slow, different headings, so the wisps shear past each other. */
export const DRIFT_V: [number, number][] = [[3.2, 1.1], [-1.7, 2.3]]
export const driftAt = (t: number, k: 0 | 1): [number, number] => [DRIFT_V[k][0] * t, DRIFT_V[k][1] * t]

/** Tileable value noise, 0..1 (period `n` cells of a `per`-px lattice): the wisp texture. Pure, seeded. */
export function wispNoise(size: number, per: number, seed = 7): Float32Array {
  const n = Math.max(1, Math.round(size / per)), g = new Float32Array(n * n)
  // a hashed lattice (prod 12-06: the first cut's 4-cell LCG lattice read as vertical bands; now 5 + 11 cells a tile, hashed)
  for (let i = 0; i < g.length; i++) {
    let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(seed + 0x7f4a7c15, 0x85ebca6b)
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h ^= h >>> 16
    g[i] = (h >>> 0) / 4294967296
  }
  const out = new Float32Array(size * size), sm = (t: number) => t * t * (3 - 2 * t)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = (x / size) * n, fy = (y / size) * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy)
    const a = g[(iy % n) * n + (ix % n)], b = g[(iy % n) * n + ((ix + 1) % n)], c = g[((iy + 1) % n) * n + (ix % n)], d = g[((iy + 1) % n) * n + ((ix + 1) % n)]
    out[y * size + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty
  }
  return out
}

// ── browser: the painter ───────────────────────────────────────────────────────────────────────────────────────────────────
const WISP_PX = 128, WISP_M = 640   // the wisp tile: 128 px standing for 360 m of ground
let wisp: HTMLCanvasElement | null = null
function wispCanvas(): HTMLCanvasElement {
  if (wisp) return wisp
  const c = document.createElement('canvas'); c.width = c.height = WISP_PX
  const a = wispNoise(WISP_PX, 128 / 5, 7), b = wispNoise(WISP_PX, 128 / 11, 19), img = c.getContext('2d')!.createImageData(WISP_PX, WISP_PX)
  for (let i = 0; i < a.length; i++) {
    const v = Math.max(0, Math.min(1, (a[i] * 0.7 + b[i] * 0.3 - 0.38) * 2.4))
    img.data[i * 4] = 236; img.data[i * 4 + 1] = 232; img.data[i * 4 + 2] = 246; img.data[i * 4 + 3] = Math.round(v * 255)
  }
  c.getContext('2d')!.putImageData(img, 0, 0)
  return (wisp = c)
}

export interface DriftCache { key: string; mask: HTMLCanvasElement | null; win: ReturnType<typeof cellWindow> | null; scratch: HTMLCanvasElement | null }
export const newDriftCache = (): DriftCache => ({ key: '', mask: null, win: null, scratch: null })

/** Paint the drift over `ctx` (w x h px) whose top-left is fog-world (x0, z0) at `mpp` metres a pixel, at time t (s).
 *  Returns the share of the view's cells still unwalked (0..1), for checks. */
export function drawDrift(ctx: CanvasRenderingContext2D, f: Fog, cache: DriftCache, x0: number, z0: number, mpp: number, t: number, alpha = 0.55): number {
  const w = ctx.canvas.width, h = ctx.canvas.height
  const win = cellWindow(x0, z0, x0 + w * mpp, z0 + h * mpp), key = `${f.rev}|${win.cx0},${win.cy0},${win.w},${win.h}`
  let share = 0
  if (key !== cache.key || !cache.mask) {
    const m = unwalkedMask(f, win), mc = cache.mask ?? document.createElement('canvas')
    mc.width = win.w; mc.height = win.h
    const id = mc.getContext('2d')!.createImageData(win.w, win.h)
    for (let i = 0; i < m.length; i++) { id.data[i * 4 + 3] = m[i]; if (m[i]) share++ }
    mc.getContext('2d')!.putImageData(id, 0, 0)
    cache.mask = mc; cache.win = win; cache.key = key; mc.dataset.share = String(share / Math.max(1, m.length))
  }
  share = Number(cache.mask.dataset.share ?? 0)
  if (share === 0) return 0
  const sc = cache.scratch ?? (cache.scratch = document.createElement('canvas'))
  if (sc.width !== w || sc.height !== h) { sc.width = w; sc.height = h }
  const sx = sc.getContext('2d')!
  sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, w, h)
  const pat = sx.createPattern(wispCanvas(), 'repeat')!, tilePx = WISP_M / mpp
  for (const k of [0, 1] as const) {
    const [dx, dz] = driftAt(t, k), s = tilePx / WISP_PX * (k ? 0.62 : 1)
    sx.save(); sx.globalAlpha = k ? 0.6 : 1
    sx.setTransform(s, 0, 0, s, ((-x0 + dx) / mpp) % (WISP_PX * s), ((-z0 + dz) / mpp) % (WISP_PX * s))
    sx.fillStyle = pat; sx.fillRect(-WISP_PX * 2, -WISP_PX * 2, w / s + WISP_PX * 4, h / s + WISP_PX * 4)
    sx.restore()
  }
  // keep the wisps on the unwalked cells only (the mask, smoothed, so the edge feathers)
  const cw = cache.win!
  sx.globalCompositeOperation = 'destination-in'; sx.imageSmoothingEnabled = true
  sx.drawImage(cache.mask, (cellOrigin.x + cw.cx0 * FOG_CELL - x0) / mpp, (cellOrigin.z + cw.cy0 * FOG_CELL - z0) / mpp, cw.w * FOG_CELL / mpp, cw.h * FOG_CELL / mpp)
  ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(sc, 0, 0); ctx.restore()
  return share
}
