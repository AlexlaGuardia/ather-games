// VORANYX life game (M544 s5): draw the Silt's two hazards under the food and the serpents.
// Grey patch = the outer grey seeping in (a dull, drained fog, flecks drifting in from the rim).
// Sleeping giant = an Ancient's still coil: a broad dim body, slow banding, a breath of glow, a closed eye.
// Names are the signed lark 12-11d E words (lines.ts), drawn small beside each.
import type { Silt } from './voranyx'
import { LINES } from './lines'

export function drawSilt(
  ctx: CanvasRenderingContext2D, silt: Silt, toX: (x: number) => number, toY: (y: number) => number,
  zoom: number, t: number, cw: number, ch: number,
) {
  const off = (x: number, y: number, r: number) => x + r < 0 || x - r > cw || y + r < 0 || y - r > ch
  ctx.save()
  ctx.shadowBlur = 0
  ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif'
  ctx.textAlign = 'center'

  for (const g of silt.grey) {
    const x = toX(g.x), y = toY(g.y), r = g.r * zoom
    if (off(x, y, r + 20)) continue
    const gr = ctx.createRadialGradient(x, y, r * 0.1, x, y, r)
    gr.addColorStop(0, 'rgba(150,150,158,0.30)')
    gr.addColorStop(0.7, 'rgba(120,120,128,0.20)')
    gr.addColorStop(1, 'rgba(110,110,118,0)')
    ctx.globalAlpha = 1
    ctx.fillStyle = gr
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    // a ragged rim, breathing
    ctx.strokeStyle = 'rgba(170,170,176,0.28)'
    ctx.lineWidth = 1.2
    ctx.setLineDash([6, 9])
    ctx.lineDashOffset = -t * 6
    ctx.beginPath()
    for (let k = 0; k <= 48; k++) {
      const a = (k / 48) * Math.PI * 2
      const rr = r * (0.94 + 0.05 * Math.sin(a * 5 + t * 0.7 + g.x) + 0.03 * Math.sin(a * 11 - t))
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr
      if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py)
    }
    ctx.stroke()
    ctx.setLineDash([])
    // grey flecks drifting inward from the rim
    ctx.fillStyle = 'rgba(200,200,206,0.5)'
    for (let k = 0; k < 14; k++) {
      const ph = (t * 0.06 + k / 14) % 1
      const a = k * 2.399 + g.y * 0.01
      const rr = r * (1 - ph) * 0.95
      ctx.globalAlpha = 0.25 + 0.5 * ph
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 1.4, 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 0.6
    ctx.fillStyle = '#c9c9cf'
    ctx.fillText(LINES['voranyx.hazard.grey'], x, y - r - 6)
  }

  for (const g of silt.giants) {
    const x = toX(g.cx), y = toY(g.cy), ext = g.ext * zoom
    if (off(x, y, ext + 30)) continue
    const n = g.trail.length
    const w = g.r * 2 * zoom
    const path = () => {
      ctx.beginPath()
      ctx.moveTo(toX(g.trail[0]), toY(g.trail[1]))
      for (let i = 2; i < n; i += 2) ctx.lineTo(toX(g.trail[i]), toY(g.trail[i + 1]))
    }
    const breath = 0.5 + 0.5 * Math.sin(t * 0.45 + g.cx * 0.001)
    // the outer glow: a slow breath of dull violet
    ctx.globalAlpha = 0.18 + 0.12 * breath
    ctx.strokeStyle = '#6b4f8f'
    ctx.lineWidth = w + 10 * zoom
    ctx.shadowBlur = 20; ctx.shadowColor = '#6b4f8f'
    path(); ctx.stroke()
    ctx.shadowBlur = 0
    // the body: still, stone-dark
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#2b2236'
    ctx.lineWidth = w
    path(); ctx.stroke()
    // the back: a paler ridge line
    ctx.strokeStyle = '#4a3c5e'
    ctx.lineWidth = w * 0.42
    path(); ctx.stroke()
    // banding across the body
    ctx.strokeStyle = 'rgba(140,110,170,0.35)'
    ctx.lineWidth = Math.max(1, 2.2 * zoom)
    for (let i = 8; i < n - 2; i += 8) {
      const px = g.trail[i], py = g.trail[i + 1]
      const a = Math.atan2(g.trail[i + 3] - py, g.trail[i + 2] - px) + Math.PI / 2
      const h = g.r * 0.85
      ctx.beginPath()
      ctx.moveTo(toX(px + Math.cos(a) * h), toY(py + Math.sin(a) * h))
      ctx.lineTo(toX(px - Math.cos(a) * h), toY(py - Math.sin(a) * h))
      ctx.stroke()
    }
    // the head (outer end), its eye shut
    const hx = g.trail[0], hy = g.trail[1]
    const ha = Math.atan2(hy - g.trail[3], hx - g.trail[2])
    ctx.fillStyle = '#2b2236'
    ctx.strokeStyle = '#4a3c5e'
    ctx.lineWidth = Math.max(1, 2 * zoom)
    ctx.beginPath()
    ctx.ellipse(toX(hx + Math.cos(ha) * g.r * 0.5), toY(hy + Math.sin(ha) * g.r * 0.5), g.r * 1.35 * zoom, g.r * 1.05 * zoom, ha, 0, Math.PI * 2)
    ctx.fill(); ctx.stroke()
    for (const side of [1, -1]) {
      const ex = hx + Math.cos(ha) * g.r * 0.9 + Math.cos(ha + side * Math.PI / 2) * g.r * 0.55
      const ey = hy + Math.sin(ha) * g.r * 0.9 + Math.sin(ha + side * Math.PI / 2) * g.r * 0.55
      ctx.strokeStyle = `rgba(190,160,220,${0.35 + 0.25 * breath})`
      ctx.lineWidth = Math.max(1, 1.8 * zoom)
      ctx.beginPath()
      ctx.arc(toX(ex), toY(ey), g.r * 0.28 * zoom, ha + 0.4, ha + Math.PI - 0.4)
      ctx.stroke()
    }
    ctx.globalAlpha = 0.6
    ctx.fillStyle = '#b9a6d6'
    ctx.fillText(LINES['voranyx.hazard.giant'], x, y - ext - 8)
    ctx.globalAlpha = 1
  }
  ctx.restore()
}
