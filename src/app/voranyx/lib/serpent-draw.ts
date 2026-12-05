// VORANYX serpent drawing: the ONE crested skeleton (serpent.ts) on a canvas, for any skin. Used for the player
// and every rival. Input = the waved, screen-space spine from page.tsx slitherPoints ([x, y, r] head-first).
import type { Element } from './voranyx'
import {
  SKELETON, HOT, ELEM_COLOR, elementColor, markingFor, beadColor, accentColor, hasSideFin, hasSpeckle,
  lighten, darken, headStops, eyeColor, type Skin, type Marking,
} from './serpent'

export interface SerpentDraw {
  pts: number[] // [x, y, r, ...] screen space, head-first
  angle: number // heading (rad)
  element: Element | null
  skin: Skin
  isPlayer: boolean
  hot: boolean // surging
  t: number // seconds (for the surge pulse)
  cw: number
  ch: number
}

const LONG_BODY = 120 // beads: past this the glows are plain strokes, not blurs
function spinePath(ctx: CanvasRenderingContext2D, pts: number[]) {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1])
  for (let i = 3; i < pts.length; i += 3) ctx.lineTo(pts[i], pts[i + 1])
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.fill()
}

// draws one serpent; returns the marking it drew on the head (the probe reads it)
export function drawSerpent(ctx: CanvasRenderingContext2D, d: SerpentDraw): Marking {
  const { pts, skin, cw, ch } = d
  const n = pts.length / 3
  const elemCol = elementColor(d.element)
  const acc = accentColor(skin, elemCol)
  const r0 = pts[2] // neck radius in px (the bead at the head)
  const bw = r0 * 2
  // tail first (under the body): the fan of fin rays
  if (n >= 4) {
    const tx = pts[(n - 1) * 3], ty = pts[(n - 1) * 3 + 1]
    if (tx > -bw * 3 && tx < cw + bw * 3 && ty > -bw * 3 && ty < ch + bw * 3) {
      const qx = pts[(n - 4) * 3], qy = pts[(n - 4) * 3 + 1]
      drawTail(ctx, tx, ty, Math.atan2(ty - qy, tx - qx), Math.max(1.2, r0 * 0.3 * 1.6), acc, d.isPlayer)
    }
  }
  // the glow through the waved spine. A canvas shadow blurs the path's whole bounding box, so on a long body
  // (a giant coils across the screen) it is the frame's main cost: past LONG_BODY beads the halo is two
  // plain strokes (a wide faint one under the glow) instead of a blur.
  const long = n > LONG_BODY
  ctx.strokeStyle = acc
  spinePath(ctx, pts)
  if (long) { ctx.globalAlpha = 0.14; ctx.lineWidth = Math.max(4, bw * 1.7); ctx.stroke() }
  ctx.globalAlpha = d.isPlayer ? 0.55 : 0.4
  ctx.lineWidth = Math.max(2, bw)
  if (!long) { ctx.shadowBlur = d.isPlayer ? 14 : 9; ctx.shadowColor = acc }
  ctx.stroke()
  ctx.shadowBlur = 0
  // the segments: overlapping beads tail->head so each scale sits on the one behind it, lit from the upper-left;
  // side fins every 4th bead (the skeleton's), skin colour/bands/speckles per bead
  const alpha = d.isPlayer ? 0.95 : 0.8
  const finCol = lighten(acc, 0.35)
  for (let i = n - 1; i >= 1; i--) {
    const x = pts[i * 3], y = pts[i * 3 + 1], r = pts[i * 3 + 2]
    if (x < -bw * 2 || x > cw + bw * 2 || y < -bw * 2 || y > ch + bw * 2) continue
    const bi = i - 1 // bead index behind the head
    if (hasSideFin(bi, n, r)) {
      const qx = pts[(i - 1) * 3], qy = pts[(i - 1) * 3 + 1]
      const a = Math.atan2(qy - y, qx - x) // toward the head
      const ca = Math.cos(a), sa = Math.sin(a)
      ctx.globalAlpha = 0.55 * alpha; ctx.fillStyle = finCol
      for (let sd = -1; sd <= 1; sd += 2) {
        const nx = -sa * sd, ny = ca * sd
        ctx.beginPath()
        ctx.moveTo(x + nx * r * 0.8, y + ny * r * 0.8)
        ctx.lineTo(x + nx * r * 1.75 - ca * r * 1.1, y + ny * r * 1.75 - sa * r * 1.1)
        ctx.lineTo(x + nx * r * 0.7 - ca * r * 0.9, y + ny * r * 0.7 - sa * r * 0.9)
        ctx.closePath(); ctx.fill()
      }
    }
    ctx.globalAlpha = alpha
    ctx.fillStyle = beadColor(skin, elemCol, bi); dot(ctx, x, y, r)
    // a dark rim is what separates one scale from the one it overlaps
    ctx.strokeStyle = 'rgba(4,4,10,0.4)'; ctx.lineWidth = Math.max(0.8, r * 0.14); ctx.stroke()
    ctx.fillStyle = d.hot ? HOT : 'rgba(255,255,255,0.3)'; dot(ctx, x - r * 0.3, y - r * 0.3, r * 0.38)
    if (hasSpeckle(skin, bi)) {
      ctx.fillStyle = skin.speckle!.color
      dot(ctx, x + Math.sin(bi * 3.1) * r * 0.5, y + Math.cos(bi * 2.3) * r * 0.5, Math.max(0.6, r * skin.speckle!.size))
    }
  }
  // surging: a hot core down the spine (the light is INSIDE the worm) with a brighter glow
  if (d.hot) {
    ctx.strokeStyle = HOT; ctx.globalAlpha = 0.5 + 0.12 * Math.sin(d.t * 14); ctx.lineWidth = Math.max(1, bw * 0.3)
    if (!long) { ctx.shadowBlur = 16; ctx.shadowColor = HOT }
    spinePath(ctx, pts)
    ctx.stroke()
    ctx.shadowBlur = 0
  }
  ctx.globalAlpha = 1
  const hx = pts[0], hy = pts[1]
  const m = markingFor(d.element)
  if (hx < -bw * 4 || hx > cw + bw * 4 || hy < -bw * 4 || hy > ch + bw * 4) return m
  drawHead(ctx, hx, hy, d.angle, Math.max(2.2, r0), d.element, skin, acc, d.isPlayer)
  return m
}

function drawTail(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, R: number, col: string, isPlayer: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a)
  ctx.fillStyle = lighten(col, 0.3); ctx.globalAlpha = isPlayer ? 0.6 : 0.5
  const k0 = (SKELETON.tailRays - 1) / 2, sp = SKELETON.tailSpread
  ctx.beginPath(); ctx.moveTo(-R * 0.2, 0)
  for (let k = -k0; k <= k0; k++) { const aa = k * sp; ctx.lineTo(Math.cos(aa) * R * 2.3, Math.sin(aa) * R * 2.3); ctx.lineTo(Math.cos(aa + sp / 2) * R * 1.7, Math.sin(aa + sp / 2) * R * 1.7) }
  ctx.closePath(); ctx.fill()
  if (R > 2) {
    ctx.strokeStyle = HOT; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(0.5, R * 0.06)
    ctx.beginPath()
    for (let k = -k0; k <= k0; k++) { const aa = k * sp; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(aa) * R * 2.2, Math.sin(aa) * R * 2.2) }
    ctx.stroke()
  }
  ctx.restore()
}

// head outline (local units, x forward, r = head radius): long jaw, rounded snout, brow wider than the jaw
function headPath(ctx: CanvasRenderingContext2D, r: number) {
  const sn = SKELETON.snout
  ctx.beginPath()
  ctx.moveTo(sn * r, 0)
  ctx.bezierCurveTo(sn * r, 0.55 * r, 1.4 * r, 0.7 * r, 0.9 * r, 0.98 * r)
  ctx.quadraticCurveTo(0.2 * r, 1.25 * r, -0.5 * r, 0.82 * r)
  ctx.lineTo(-0.5 * r, -0.82 * r)
  ctx.quadraticCurveTo(0.2 * r, -1.25 * r, 0.9 * r, -0.98 * r)
  ctx.bezierCurveTo(1.4 * r, -0.7 * r, sn * r, -0.55 * r, sn * r, 0)
  ctx.closePath()
}

function drawHead(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, r0: number, element: Element | null, skin: Skin, acc: string, isPlayer: boolean) {
  const r = r0 * SKELETON.headScale
  const e = SKELETON.eye
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
  // crest fins swept back from the brow (under the head)
  ctx.fillStyle = lighten(acc, 0.35); ctx.globalAlpha = 0.7
  ctx.beginPath()
  for (let sd = -1; sd <= 1; sd += 2) for (let k = 0; k < SKELETON.crestFins; k++) {
    const bx = (0.75 - k * 0.45) * r, by = sd * (0.9 - k * 0.05) * r
    ctx.moveTo(bx, by); ctx.lineTo(bx - 0.75 * r, by + sd * 0.55 * r); ctx.lineTo(bx - 0.4 * r, by - sd * 0.05 * r); ctx.closePath()
  }
  ctx.fill()
  ctx.globalAlpha = 1
  // the head: a solid, lit wedge
  const [g0, g1] = headStops(skin, element)
  headPath(ctx, r)
  ctx.shadowBlur = isPlayer ? Math.max(6, r * 1.1) : Math.max(4, r * 0.7)
  ctx.shadowColor = skin.head === 'element' ? elementColor(element) : lighten(skin.head, 0.5)
  const g = ctx.createLinearGradient(-r, -r, r, r)
  g.addColorStop(0, g0); g.addColorStop(1, g1)
  ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(4,4,10,0.55)'; ctx.lineWidth = Math.max(0.7, r * 0.1); ctx.stroke()
  if (r >= 4) {
    // jaw seam + nostrils, brow ridges + the crest ridge (detail that is noise below ~4 px)
    const sn = SKELETON.snout
    ctx.strokeStyle = 'rgba(4,4,10,0.45)'; ctx.lineWidth = Math.max(0.5, r * 0.06)
    ctx.beginPath()
    for (let sd = -1; sd <= 1; sd += 2) { ctx.moveTo(sn * r * 0.92, 0); ctx.quadraticCurveTo(sn * r * 0.55, sd * 0.75 * r, sn * r * 0.05, sd * 0.98 * r) }
    ctx.stroke()
    ctx.fillStyle = 'rgba(4,4,10,0.6)'; dot(ctx, sn * r * 0.78, 0.16 * r, Math.max(0.4, r * 0.06)); dot(ctx, sn * r * 0.78, -0.16 * r, Math.max(0.4, r * 0.06))
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(0.5, r * 0.08)
    ctx.beginPath(); ctx.arc(e.x * r, e.y * r, e.r * r * 1.55, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke()
    ctx.beginPath(); ctx.arc(e.x * r, -e.y * r, e.r * r * 1.55, Math.PI * 0.25, Math.PI * 0.95); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(1.3 * r, 0); ctx.lineTo(-0.45 * r, 0); ctx.stroke()
  }
  drawMarking(ctx, r, element)
  // eyes: to the sides, a slit pupil looking forward; the eye takes the element colour
  const eyeCol = eyeColor(element)
  for (let sd = -1; sd <= 1; sd += 2) {
    ctx.fillStyle = 'rgba(4,4,10,0.85)'; dot(ctx, e.x * r, sd * e.y * r, e.r * r * 1.15)
    ctx.fillStyle = eyeCol; dot(ctx, e.x * r, sd * e.y * r, e.r * r)
    if (r >= 4) {
      ctx.fillStyle = '#05060c'
      ctx.beginPath(); ctx.ellipse(e.x * r + e.r * r * 0.15, sd * e.y * r, e.r * r * 0.55, e.r * r * 0.2, 0, 0, Math.PI * 2); ctx.fill()
    }
  }
  ctx.restore()
}

// the first-node marking on the crown: dark under-stroke first, then the element colour (so it reads on a pale head)
function drawMarking(ctx: CanvasRenderingContext2D, r: number, element: Element | null) {
  if (!element) return
  const m = markingFor(element)
  const e = SKELETON.eye
  const midX = SKELETON.markMidX
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (let pass = 0; pass < 2; pass++) {
    const c = pass ? ELEM_COLOR[element] : darken(ELEM_COLOR[element], 0.7)
    ctx.fillStyle = c; ctx.strokeStyle = c
    const lw = Math.max(0.7, r * 0.13) * (pass ? 1 : 1.9)
    ctx.beginPath()
    if (m === 'diamond') {
      const s = r * 0.32
      ctx.moveTo((midX + 0.42) * r, 0); ctx.lineTo(midX * r, s); ctx.lineTo((midX - 0.42) * r, 0); ctx.lineTo(midX * r, -s); ctx.closePath()
      if (!pass) { ctx.lineWidth = lw * 0.6; ctx.stroke() }
      ctx.fill()
      for (let sd = -1; sd <= 1; sd += 2) dot(ctx, (e.x - 0.42) * r, sd * (e.y + 0.08) * r, r * 0.1 * (pass ? 1 : 1.5))
    } else if (m === 'bolts') {
      ctx.lineWidth = lw
      for (let sd = -1; sd <= 1; sd += 2) {
        ctx.moveTo((e.x - 0.2) * r, sd * (e.y - 0.25) * r)
        ctx.lineTo((e.x - 0.55) * r, sd * (e.y - 0.48) * r); ctx.lineTo((e.x - 0.72) * r, sd * (e.y - 0.25) * r); ctx.lineTo((e.x - 1.1) * r, sd * (e.y - 0.5) * r)
      }
      ctx.stroke()
    } else if (m === 'chevrons') {
      ctx.lineWidth = lw * 1.3
      for (let k = 0; k < 3; k++) {
        const x0 = (midX + 0.45 - k * 0.42) * r
        ctx.moveTo(x0 - 0.28 * r, 0.42 * r); ctx.lineTo(x0, 0); ctx.lineTo(x0 - 0.28 * r, -0.42 * r)
      }
      ctx.stroke()
    } else if (m === 'crescents') {
      ctx.lineWidth = lw
      for (let sd = -1; sd <= 1; sd += 2) {
        ctx.moveTo((e.x - 0.15) * r, sd * (e.y - 0.3) * r)
        ctx.quadraticCurveTo((e.x - 0.65) * r, sd * (e.y - 0.75) * r, (e.x - 1.2) * r, sd * (e.y - 0.2) * r)
        ctx.moveTo((e.x - 0.55) * r, sd * (e.y - 0.12) * r)
        ctx.quadraticCurveTo((e.x - 0.85) * r, sd * (e.y - 0.4) * r, (e.x - 1.25) * r, sd * (e.y + 0.05) * r)
      }
      ctx.stroke()
    }
  }
}
