// M483 — glow sprites. Every canvas shadowBlur glow Atherdash drew per frame (~20-60 a frame) is
// baked ONCE into a small offscreen sprite per (shape, colour, size, blur, dpr) and stamped with
// drawImage; the frame loop sets no shadowBlur. Perf sweep 12-06: shadowBlur held the 800x1200
// desktop canvas at 30 fps on UHD 630.
//
// A sprite holds the SHADOW ALONE (the shape is drawn far off-canvas and shadowOffsetX brings its
// shadow back), so stamping it at the op's globalAlpha and then drawing the shape with no shadow is
// the same composite the shadowed op made: shadow under shape, both at globalAlpha.
// Lines and rect outlines are sliced (caps/corners kept, the middle stretched) so ONE sprite serves
// every length: a moving gate or dash never misses the cache.
//
// shadowBlur is in DEVICE px (the transform does not scale it), so sprites are baked at device scale.

type Sprite = { c: HTMLCanvasElement | OffscreenCanvas; w: number; h: number }
type G2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

// key count is bounded by the quantisation below (~600 at dpr 2 in a long run); a clear-all past MAX is the backstop.
// Too fine a quantisation thrashes: the doors' blur pulses every frame and the 12-06 first cut rebaked all run long.
const MAX = 2500
const cache = new Map<string, Sprite>()
export const glowStats = { bakes: 0, stamps: 0 }
/** legacy = the old per-op shadowBlur path (kept for the look A/B); soft = sprites match a willReadFrequently main canvas */
export const glowMode = { legacy: false, soft: true, off: false } // off: no glow at all (the probe's control)

/** M483 s2 (Alex 12-06 "smooth over sharp"): the backing store never exceeds the 1280@1 size, 400x600 at 1.5 = 600x900,
 *  and CSS scales it up. An 800x1200+ canvas raster/upload held UHD 630 at 30 fps (canvas hidden = 59.9). ?dprcap=off = uncapped A/B. */
export const BACKING_MAX_DPR = 1.5
export function backingDpr(fitDpr: number, cap: number = BACKING_MAX_DPR): number {
  return Math.min(cap, fitDpr)
}

export function glowCacheSize() { return cache.size }
export function clearGlowCache() { cache.clear() }

/** blur quantised finely where it is small (a tiny blur still draws a hard shadow copy, so never 0) */
export function qBlur(b: number): number {
  if (!(b > 0)) return 0
  const s = b < 2 ? 0.25 : b < 8 ? 0.5 : 1
  return Math.max(0.25, Math.round(b / s) * s)
}
const q = (x: number, s: number) => Math.max(s, Math.round(x / s) * s)

function newCanvas(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    return c
  }
  return new OffscreenCanvas(w, h)
}

// bake: draw(g) paints the shape in sprite-local DEVICE px; it lands only as its shadow
function sprite(key: string, w: number, h: number, blur: number, color: string, draw: (g: G2D) => void): Sprite {
  const hit = cache.get(key)
  if (hit) return hit
  if (cache.size >= MAX) cache.clear()
  const W = Math.max(1, Math.ceil(w)), H = Math.max(1, Math.ceil(h))
  const c = newCanvas(W, H)
  const g = (c as HTMLCanvasElement).getContext('2d', glowMode.soft ? { willReadFrequently: true } : undefined) as G2D
  const OFF = W + 64
  g.setTransform(1, 0, 0, 1, -OFF, 0)
  g.shadowOffsetX = OFF
  g.shadowOffsetY = 0
  g.shadowBlur = blur
  g.shadowColor = color
  g.lineCap = 'round'
  g.lineJoin = 'round'
  draw(g)
  const s = { c, w: W, h: H }
  cache.set(key, s)
  glowStats.bakes++
  return s
}

// one axis of a sliced stamp. Sprite core spans [pad, pad+S] (device), sprite length 2pad+S.
// Target core length D (device). Returns [srcStart, srcLen, dstStart(rel. core start), dstLen].
export function sliceAxis(D: number, pad: number, S: number): [number, number, number, number][] {
  const half = pad + S / 2
  if (D >= S) {
    const out: [number, number, number, number][] = [[0, half, -pad, half]]
    if (D - S > 0.01) out.push([half - 0.5, 1, S / 2, D - S])
    out.push([half, half, D - S / 2, half])
    return out
  }
  const k = pad + D / 2
  return [[0, k, -pad, k], [2 * pad + S - k, k, D / 2, k]]
}

type Ctx = CanvasRenderingContext2D

/** the glow of seg(x0,y0 → x1,y1) at lineWidth lw (logical), round caps */
export function haloSeg(ctx: Ctx, dpr: number, x0: number, y0: number, x1: number, y1: number, lw: number, blur: number, color: string, stroke: string) {
  const B = glowMode.off ? 0 : qBlur(blur)
  if (!B) return
  const lwD = q(lw * dpr, 0.5)
  const pad = Math.ceil(B * 1.5 + lwD / 2 + 2)
  const S = 2 * pad
  const sp = sprite(`s|${color}|${stroke}|${lwD}|${B}`, 2 * pad + S, 2 * pad, B, color, (g) => {
    g.strokeStyle = stroke; g.lineWidth = lwD
    g.beginPath(); g.moveTo(pad, pad); g.lineTo(pad + S, pad); g.stroke()
  })
  const L = Math.hypot(x1 - x0, y1 - y0) * dpr
  ctx.save()
  ctx.translate(x0, y0)
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0))
  for (const [s0, sl, d0, dl] of sliceAxis(L, pad, S)) ctx.drawImage(sp.c, s0, 0, sl, sp.h, d0 / dpr, -pad / dpr, dl / dpr, sp.h / dpr)
  ctx.restore()
  glowStats.stamps++
}

/** the glow of strokeRect(x, y, w, h) at lineWidth lw (logical) */
export function haloRect(ctx: Ctx, dpr: number, x: number, y: number, w: number, h: number, lw: number, blur: number, color: string, stroke: string) {
  const B = glowMode.off ? 0 : qBlur(blur)
  if (!B) return
  const lwD = q(lw * dpr, 0.5)
  const pad = Math.ceil(B * 1.5 + lwD / 2 + 2)
  const S = 2 * pad
  const sp = sprite(`r|${color}|${stroke}|${lwD}|${B}`, 2 * pad + S, 2 * pad + S, B, color, (g) => {
    g.strokeStyle = stroke; g.lineWidth = lwD
    g.strokeRect(pad, pad, S, S)
  })
  const xs = sliceAxis(Math.max(0, w) * dpr, pad, S), ys = sliceAxis(Math.max(0, h) * dpr, pad, S)
  for (const [sx, sw, dx, dw] of xs) for (const [sy, sh, dy, dh] of ys) {
    ctx.drawImage(sp.c, sx, sy, sw, sh, x + dx / dpr, y + dy / dpr, dw / dpr, dh / dpr)
  }
  glowStats.stamps++
}

/** the glow of a filled disc (dot) of radius r */
export function haloDot(ctx: Ctx, dpr: number, x: number, y: number, r: number, blur: number, color: string, fill: string) {
  const B = glowMode.off ? 0 : qBlur(blur)
  if (!B) return
  const rD = q(Math.max(0.5, r) * dpr, 0.25)
  const pad = Math.ceil(B * 1.5 + 2)
  const half = Math.ceil(rD + pad)
  const sp = sprite(`d|${color}|${fill}|${rD}|${B}`, 2 * half, 2 * half, B, color, (g) => {
    g.fillStyle = fill
    g.beginPath(); g.arc(half, half, rD, 0, Math.PI * 2); g.fill()
  })
  ctx.drawImage(sp.c, x - half / dpr, y - half / dpr, sp.w / dpr, sp.h / dpr)
  glowStats.stamps++
}

/** the glow of a stroked circle (ring) */
export function haloRing(ctx: Ctx, dpr: number, x: number, y: number, r: number, lw: number, blur: number, color: string, stroke: string) {
  const B = glowMode.off ? 0 : qBlur(blur)
  if (!B) return
  const rD = q(r * dpr, 1)
  const lwD = q(lw * dpr, 0.5)
  const pad = Math.ceil(B * 1.5 + lwD / 2 + 2)
  const half = Math.ceil(rD + pad)
  const sp = sprite(`o|${color}|${stroke}|${rD}|${lwD}|${B}`, 2 * half, 2 * half, B, color, (g) => {
    g.strokeStyle = stroke; g.lineWidth = lwD
    g.beginPath(); g.arc(half, half, rD, 0, Math.PI * 2); g.stroke()
  })
  ctx.drawImage(sp.c, x - half / dpr, y - half / dpr, sp.w / dpr, sp.h / dpr)
  glowStats.stamps++
}

/** the glow of fillText(text, x, y) with textAlign centre, alphabetic baseline; px = font size (logical) */
export function haloText(ctx: Ctx, dpr: number, text: string, x: number, y: number, px: number, font: (sizePx: number) => string, blur: number, color: string, fill: string) {
  const B = glowMode.off ? 0 : qBlur(blur)
  if (!B) return
  const pad = Math.ceil(B * 1.5 + 2)
  const fD = px * dpr
  const half = Math.ceil(fD * text.length * 0.5 + pad) // generous: a monospace glyph is ~0.6em
  const hh = Math.ceil(fD + pad)
  const sp = sprite(`t|${color}|${fill}|${text}|${fD}|${B}`, 2 * half, 2 * hh, B, color, (g) => {
    g.fillStyle = fill; g.font = font(fD); g.textAlign = 'center'; g.textBaseline = 'alphabetic'
    g.fillText(text, half, hh)
  })
  ctx.drawImage(sp.c, x - half / dpr, y - hh / dpr, sp.w / dpr, sp.h / dpr)
  glowStats.stamps++
}
