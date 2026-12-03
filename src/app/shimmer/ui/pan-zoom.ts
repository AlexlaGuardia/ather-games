// BETA M100: the M map pans + zooms (Alex 11-23: "grab it to move it or scroll to magnify").
// Pure view math, shared by both worlds' maps (open/ather/panels.tsx FoldMap, open/continent/map.tsx).
//
// A view is a scale `k` and a translate (`x`, `y`) in the VIEWPORT's CSS px: content point p shows at p * k + (x, y).
// The content fills the viewport at k = 1, so clamping keeps the picture covering the box: never a gap at an edge.
// Run: npx tsx src/app/shimmer/ui/pan-zoom.test.ts

export interface View { k: number; x: number; y: number }
export const HOME: View = { k: 1, x: 0, y: 0 }
export const MAX_K = 6
/** Pointer travel (CSS px) before a press becomes a drag: under it a press is still a click on a stop. */
export const DRAG_PX = 5

const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Keep the picture covering a w x h box: k in [1, maxK], the translate inside [w - w k, 0]. */
export function clampView(v: View, w: number, h: number, maxK = MAX_K): View {
  const k = clampN(v.k, 1, maxK)
  return { k, x: clampN(v.x, w - w * k, 0), y: clampN(v.y, h - h * k, 0) }
}

/** Zoom by `factor` about the viewport point (px, py): the content under that point stays under it (until a clamp). */
export function zoomAt(v: View, factor: number, px: number, py: number, w: number, h: number, maxK = MAX_K): View {
  const k = clampN(v.k * factor, 1, maxK), r = k / v.k
  return clampView({ k, x: px - (px - v.x) * r, y: py - (py - v.y) * r }, w, h, maxK)
}

export function panBy(v: View, dx: number, dy: number, w: number, h: number, maxK = MAX_K): View {
  return clampView({ k: v.k, x: v.x + dx, y: v.y + dy }, w, h, maxK)
}

/** Wheel delta to a zoom factor: one notch (~100) is about x1.16, a trackpad's small deltas zoom smoothly. */
export const wheelFactor = (deltaY: number, deltaMode = 0) => Math.exp(-(deltaMode === 1 ? deltaY * 33 : deltaY) * 0.0015)

/** Content point -> viewport point (what a marker drawn at a fixed screen size is placed with). */
export const toView = (v: View, cx: number, cy: number): [number, number] => [cx * v.k + v.x, cy * v.k + v.y]
/** Viewport point -> content point (what a tap is tested in). */
export const fromView = (v: View, sx: number, sy: number): [number, number] => [(sx - v.x) / v.k, (sy - v.y) / v.k]

export const isHome = (v: View) => v.k === 1 && v.x === 0 && v.y === 0

// ── BETA M397 (Alex 12-03 "so it looks and feels nicer"): the glide. The wheel eases toward its target zoom, a flung drag
// coasts a little, a double-click centres. Pure steps; ui/pan-zoom-view.tsx runs them per frame when `glide` is on.

/** Ease rate (1/s): each frame closes 1 - exp(-GLIDE_RATE dt) of what is left. ~0.25 s to land a wheel notch. */
export const GLIDE_RATE = 18
/** A release faster than this (CSS px/s) coasts; slower lands where the pointer let go (a careful drag never drifts). */
export const COAST_MIN_FLING = 500
/** Coast speed kept after one second (light inertia: most of it is gone in ~0.3 s). */
export const COAST_KEEP = 0.0005
/** Below this speed (px/s) the coast stops. */
export const COAST_STOP = 12
/** A double-click centres there, zooming in to at least this when the map is still whole (at k=1 nothing can move). */
export const DBL_MIN_K = 2

/** One frame of an eased zoom toward `tk`, the CONTENT point (cx, cy) held under the viewport point (px, py) the whole
 *  way (so a zoom toward the cursor never wanders mid-glide). Lands exactly on `tk` once within 0.1%. */
export function glideZoom(k: number, tk: number, dt: number, px: number, py: number, cx: number, cy: number, w: number, h: number, maxK = MAX_K): View {
  const g = Math.log(tk / k), a = 1 - Math.exp(-GLIDE_RATE * dt)
  const nk = Math.abs(g) < 0.001 ? tk : k * Math.exp(g * a)
  return clampView({ k: nk, x: px - cx * nk, y: py - cy * nk }, w, h, maxK)
}

/** One frame of an eased move toward the view `t` (a double-click's centring). Lands exactly once within 0.25 px. */
export function glideTo(v: View, t: View, dt: number): View {
  const a = 1 - Math.exp(-GLIDE_RATE * dt)
  if (Math.abs(t.x - v.x) < 0.25 && Math.abs(t.y - v.y) < 0.25 && Math.abs(Math.log(t.k / v.k)) < 0.001) return t
  return { k: v.k * Math.exp(Math.log(t.k / v.k) * a), x: v.x + (t.x - v.x) * a, y: v.y + (t.y - v.y) * a }
}

/** The view that puts content point (cx, cy) at the box's centre: zoomed to at least DBL_MIN_K, clamped like any view. */
export function centreOn(v: View, cx: number, cy: number, w: number, h: number, maxK = MAX_K): View {
  const k = Math.min(maxK, Math.max(v.k, DBL_MIN_K))
  return clampView({ k, x: w / 2 - cx * k, y: h / 2 - cy * k }, w, h, maxK)
}

/** Release velocity (px/s) from the last pointer samples [t ms, x, y]: only the last 80 ms count, and a pointer that
 *  rested before letting go (no sample in the last 50 ms) throws nothing. Under COAST_MIN_FLING it is [0, 0]. */
export function flingVelocity(samples: readonly [number, number, number][], upT: number): [number, number] {
  const recent = samples.filter(s => upT - s[0] <= 80)
  if (recent.length < 2 || upT - recent[recent.length - 1][0] > 50) return [0, 0]
  const a = recent[0], b = recent[recent.length - 1], dt = (b[0] - a[0]) / 1000
  if (dt <= 0) return [0, 0]
  const vx = (b[1] - a[1]) / dt, vy = (b[2] - a[2]) / dt
  return Math.hypot(vx, vy) < COAST_MIN_FLING ? [0, 0] : [vx, vy]
}

/** One frame of the coast: the view moves by the speed, the speed decays (COAST_KEEP a second). [view, vx, vy]; a speed
 *  of 0 means it has stopped (under COAST_STOP, or it ran into the edge). */
export function coastStep(v: View, vx: number, vy: number, dt: number, w: number, h: number, maxK = MAX_K): [View, number, number] {
  const nv = panBy(v, vx * dt, vy * dt, w, h, maxK)
  const f = Math.pow(COAST_KEEP, dt)
  let nx = nv.x === v.x ? 0 : vx * f, ny = nv.y === v.y ? 0 : vy * f
  if (Math.hypot(nx, ny) < COAST_STOP) { nx = 0; ny = 0 }
  return [nv, nx, ny]
}
