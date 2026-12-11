// M556 s1: the size-tier look sheet + the prod probe's fixed-pose draw (off the game, the prod draw code).
import { drawSerpentPose } from './serpent-draw'
import { sizeTier } from './size-tiers'
import { bodyRadius, zoomFor, type Element } from './voranyx'
import { previewLook } from './stage-looks'

const BG = '#05070d'

// the same serpent at each length, side by side at PLAY zoom (its real on-screen radius: bodyRadius x zoomFor)
export function drawTierSheet(c: HTMLCanvasElement, masses: number[] = [500, 1000, 2000, 3000, 4000, 5000], el: Element = 'storm', stage = 3, width = 1400) {
  const rowH = 270, top = 50
  c.width = width; c.height = top + masses.length * rowH + 10
  const ctx = c.getContext('2d')!
  ctx.fillStyle = BG; ctx.fillRect(0, 0, c.width, c.height)
  ctx.textBaseline = 'middle'; ctx.fillStyle = '#e8feff'; ctx.font = '600 20px monospace'
  ctx.fillText(`M556 s5  voranyx size tiers at play zoom (${el}, shed ${stage}; life cap 5000)`, 20, 24)
  const feats: string[][] = []
  masses.forEach((m, i) => {
    const y = top + i * rowH, r = bodyRadius(m) * zoomFor(m)
    ctx.save(); ctx.beginPath(); ctx.rect(0, y, width, rowH - 4); ctx.clip()
    ctx.fillStyle = i % 2 ? '#070a12' : BG; ctx.fillRect(0, y, width, rowH - 4)
    const f: string[] = []
    drawSerpentPose(ctx, { hx: width - 170, hy: y + rowH / 2, angle: 0, r, beads: Math.floor((width - 260) / (r * 0.55)), step: 0.55, wave: 0.12, element: el, look: previewLook(el, stage), t: 0.8, size: sizeTier(m), feats: f, softHalo: true, cw: width, ch: c.height })
    ctx.restore()
    feats.push(f)
    // s2: the labels on a dark plate (a big worm's body ran under them and they overlapped at 3k/4k)
    const txt = f.length ? f.join(' ') : '(no tier)'
    ctx.font = '13px monospace'; const tw = Math.max(70, ctx.measureText(txt).width)
    ctx.fillStyle = 'rgba(5,7,13,0.85)'; ctx.fillRect(8, y + 8, tw + 18, 48)
    ctx.fillStyle = '#e8feff'; ctx.font = '600 18px monospace'; ctx.fillText(`${m}`, 16, y + 22)
    ctx.font = '13px monospace'; ctx.fillStyle = '#9fb8c8'; ctx.fillText(txt, 16, y + 44)
  })
  return feats
}

// one fixed pose (fixed radius, so only the TIER changes with the mass): what it drew + a hash of its pixels
export function tierProbe(mass: number): { feats: string[]; hash: number; lit: number; light: number } {
  const c = document.createElement('canvas'); c.width = 480; c.height = 220
  const ctx = c.getContext('2d')!
  ctx.fillStyle = BG; ctx.fillRect(0, 0, c.width, c.height)
  const feats: string[] = []
  drawSerpentPose(ctx, { hx: 400, hy: 110, angle: 0, r: 12, beads: 60, step: 0.55, element: 'storm', look: null, t: 0.8, size: sizeTier(mass), feats, softHalo: true, cw: c.width, ch: c.height })
  const d = ctx.getImageData(0, 0, c.width, c.height).data
  let hash = 0, lit = 0, light = 0
  for (let i = 0; i < d.length; i += 4) { hash = (hash * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) >>> 0; if (d[i] + d[i + 1] + d[i + 2] > 60) lit++; light += d[i] + d[i + 1] + d[i + 2] }
  return { feats, hash, lit, light: Math.round(light / 255) }
}
