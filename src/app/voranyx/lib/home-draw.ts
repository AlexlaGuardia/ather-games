// VORANYX home screen drawing (M544 home): the T2 warm amber den, lit only from the dross in the seams and floor cracks
// (canon: the Silt is the lightless underlayer, no sky light). Ported from the locked look proto
// docs/looks/m544-final-2026-12-11/entry.ts (Alex picked 12-11: mood T2, Dive = tunnel 1 BORE with tunnel 3's DRAUGHT
// as its idle motion, Memorial v1 five stones, element marks v1 light glyph in a seed diamond, shed badges v2 curled coil,
// gear = the pressed-silt pebble). Every function draws in logical units; the caller sets the transform.
// Element glyphs are placeholders, NOT canon sigils.
import { drawSerpent } from './serpent-draw'
import { skinById, ELEM_COLOR, BLANK, lighten, SKELETON } from './serpent'
import { ELEMENTS, type Element } from './voranyx'
import type { LifeLook } from './stage-looks'

type C2D = CanvasRenderingContext2D
export const TILT = 0.78
const skin = skinById('default')
export const AMBER = {
  void: '#0a0503', wall: ['#5a3a2c', '#4a2e25', '#3d251f', '#33201b', '#2a1a17', '#221513', '#1b110f', '#150d0c'],
  floor: ['#24150f', '#0e0806'] as const, lumpHi: 'rgba(255,190,120,0.07)', lumpLo: 'rgba(0,0,0,0.4)', vein: '#ffb050',
  fresh: '#ffd9a0', mote: '#ffc070', hollow: 'rgba(8,3,1,0.6)', rim: 'rgba(255,170,90,0.25)', ui: '#ffc070',
}
const A = AMBER

let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

function billows(ctx: C2D, W: number, y: number, r: number, col: string, hi: string, jitter: number) {
  for (let x = -r; x < W + r; x += r * (0.9 + rnd() * 0.5)) {
    const yy = y + (rnd() - 0.5) * jitter, rr = r * (0.7 + rnd() * 0.6)
    const g = ctx.createRadialGradient(x - rr * 0.2, yy - rr * 0.45, rr * 0.1, x, yy, rr)
    g.addColorStop(0, hi); g.addColorStop(0.55, col); g.addColorStop(1, col)
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, yy, rr * 1.25, rr, 0, 0, Math.PI * 2); ctx.fill()
  }
}

// the den: pressed cloud strata on the far wall down to wallBot (dross glowing in the seams), then the packed floor with
// its plates and the cracks the dross light leaks up through
export function silt(ctx: C2D, W: number, H: number, wallBot: number) {
  ctx.fillStyle = A.void; ctx.fillRect(0, 0, W, H)
  seed = 31
  const bands = A.wall.length
  let y = -10
  for (let i = 0; i < bands; i++) {
    const th = 62 - i * 6.5, r = 30 - i * 3.1
    const col = A.wall[i], next = A.wall[Math.min(bands - 1, i + 1)]
    const g = ctx.createLinearGradient(0, y, 0, y + th + r); g.addColorStop(0, col); g.addColorStop(1, next)
    ctx.fillStyle = g; ctx.fillRect(0, y, W, th + r * 2)
    billows(ctx, W, y, Math.max(6, r), col, lighten(col, i < 2 ? 0.35 : 0.15), 6 + r * 0.3)
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.beginPath()
    for (let x = 0; x <= W; x += 6) ctx.lineTo(x, y + th + Math.sin(x * 0.04 + i) * 2.5)
    ctx.stroke()
    if (i > 1) {
      ctx.save(); ctx.strokeStyle = A.vein; ctx.globalAlpha = 0.25 + i * 0.06; ctx.lineWidth = 1.3; ctx.shadowBlur = 10; ctx.shadowColor = A.vein; ctx.beginPath()
      for (let x = 0; x <= W; x += 6) ctx.lineTo(x, y + th + 1 + Math.sin(x * 0.05 + i * 2) * 2.2)
      ctx.stroke(); ctx.restore()
    }
    y += th
    if (y > wallBot) break
  }
  const fg = ctx.createLinearGradient(0, wallBot - 20, 0, H); fg.addColorStop(0, A.floor[0]); fg.addColorStop(1, A.floor[1])
  ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(0, wallBot + 10)
  for (let x = 0; x <= W; x += 10) ctx.lineTo(x, wallBot + Math.sin(x * 0.03) * 8 + 4)
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill()
  seed = 47
  const lumps = Math.round(260 * (W * (H - wallBot)) / (390 * 632))
  for (let i = 0; i < lumps; i++) {
    const x = rnd() * W, yy = wallBot + rnd() * (H - wallBot), s = 8 + rnd() * 26 * (0.5 + (yy - wallBot) / (H - wallBot))
    ctx.fillStyle = A.lumpLo; ctx.beginPath(); ctx.ellipse(x + 2, yy + 2, s, s * 0.35, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = A.lumpHi; ctx.beginPath(); ctx.ellipse(x, yy, s, s * 0.32, 0, Math.PI, Math.PI * 2); ctx.fill()
  }
  seed = 59; ctx.save(); ctx.strokeStyle = A.vein; ctx.shadowColor = A.vein; ctx.shadowBlur = 12; ctx.lineCap = 'round'
  const cracks = Math.round(16 * W / 390)
  for (let i = 0; i < cracks; i++) {
    let x = rnd() * W, yy = wallBot + 30 + rnd() * (H - wallBot - 60); ctx.globalAlpha = 0.25 + rnd() * 0.35; ctx.lineWidth = 0.8 + rnd() * 1.4
    ctx.beginPath(); ctx.moveTo(x, yy); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 40; yy += (rnd() - 0.3) * 12; ctx.lineTo(x, yy) }
    ctx.stroke()
  }
  ctx.restore()
  const hz = ctx.createLinearGradient(0, wallBot - 50, 0, wallBot + 60); hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(0.5, A.wall[bands - 2] + '66'); hz.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = hz; ctx.fillRect(0, wallBot - 50, W, 110)
}

// the Caverns hinted above the top edge: a faint warm seam with seeds glinting in it, fine silt drifting down
export function overhead(ctx: C2D, W: number, H: number) {
  const g = ctx.createLinearGradient(0, 0, 0, 70); g.addColorStop(0, A.fresh + '30'); g.addColorStop(1, A.fresh + '00')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 70)
  seed = 71
  for (let i = 0; i < Math.round(14 * W / 390); i++) {
    const x = rnd() * W, y = 4 + rnd() * 34, e = ELEMENTS[i % 4]
    ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = ELEM_COLOR[e]; ctx.shadowBlur = 10; ctx.shadowColor = ELEM_COLOR[e]
    ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.2, -2.2, 4.4, 4.4); ctx.restore()
  }
  seed = 97
  for (let i = 0; i < Math.round(90 * W / 390); i++) { const x = rnd() * W, y = rnd() * H, s = 0.5 + rnd() * 1.3; ctx.globalAlpha = 0.08 + rnd() * 0.25 * (1 - y / H); ctx.fillStyle = A.mote; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill() }
  ctx.globalAlpha = 1
}

export function vignette(ctx: C2D, W: number, H: number, a = 0.7) {
  const r = Math.max(W, H)
  const vg = ctx.createRadialGradient(W / 2, H * 0.55, r * 0.28, W / 2, H * 0.55, r * 0.78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${a})`)
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
}

// a silt hollow a serpent sleeps in (near rim lit, pressed layer lines on the inner wall)
export function hollow(ctx: C2D, x: number, y: number, rx: number, glow?: string) {
  const ry = rx * TILT * 0.62
  ctx.save()
  const g = ctx.createRadialGradient(x, y + ry * 0.2, 2, x, y, rx)
  g.addColorStop(0, A.hollow); g.addColorStop(0.75, A.hollow); g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill()
  if (glow) { const gg = ctx.createRadialGradient(x, y, 2, x, y, rx * 0.9); gg.addColorStop(0, glow + '30'); gg.addColorStop(1, glow + '00'); ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill() }
  ctx.strokeStyle = A.rim; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, rx * 0.92, ry * 0.92, 0, 0.15, Math.PI - 0.15); ctx.stroke()
  ctx.globalAlpha = 0.35; ctx.lineWidth = 1
  for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.ellipse(x, y - k * 3, rx * (0.92 - k * 0.06), ry * (0.9 - k * 0.07), 0, Math.PI + 0.25, Math.PI * 2 - 0.25); ctx.stroke() }
  ctx.restore()
}

// ── a coiled serpent (screen space): head at the outer end, tail tucked in the middle ───────────────────────────
export interface Coil { x: number; y: number; el: Element | null; R: number; rb: number; turns: number; rot: number; awake?: boolean; dir?: 1 | -1; look?: LifeLook | null }
function coilPts(c: Coil, lift: (i: number) => number, scale: (i: number) => number): number[] {
  const Rin = c.R * 0.18, th = c.turns * Math.PI * 2, sp = c.rb * 0.72, dir = c.dir ?? 1
  const raw: [number, number][] = []
  let t = 0
  while (t < th && raw.length < 900) {
    const rr = c.R - (c.R - Rin) * (t / th)
    raw.push([c.x + Math.cos(c.rot + dir * t) * rr, c.y + Math.sin(c.rot + dir * t) * rr * TILT])
    t += sp / Math.max(rr, 4)
  }
  const out: number[] = [], n = raw.length
  for (let k = 0; k < n; k++) out.push(raw[k][0], raw[k][1] - lift(k), c.rb * (1 - 0.62 * Math.pow(k / n, 1.6)) * scale(k))
  return out
}
function eyelids(ctx: C2D, x: number, y: number, ang: number, r0: number, col: string) {
  const r = r0 * SKELETON.headScale, e = SKELETON.eye
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
  for (let sd = -1; sd <= 1; sd += 2) {
    ctx.fillStyle = lighten(col, 0.55); ctx.beginPath(); ctx.arc(e.x * r, sd * e.y * r, e.r * r * 1.2, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(4,4,10,0.85)'; ctx.lineWidth = Math.max(0.8, r * 0.09)
    ctx.beginPath(); ctx.moveTo(e.x * r - e.r * r, sd * e.y * r); ctx.quadraticCurveTo(e.x * r, sd * e.y * r + sd * e.r * r * 0.6, e.x * r + e.r * r, sd * e.y * r); ctx.stroke()
  }
  ctx.restore()
}
const NECK = 16
export function drawCoil(ctx: C2D, c: Coil, W: number, H: number) {
  const col = c.el ? ELEM_COLOR[c.el] : BLANK
  const lift = c.awake ? (i: number) => (i < NECK ? 44 * Math.pow(1 - i / NECK, 1.4) : 0) : () => 0
  const scale = c.awake ? (i: number) => (i < NECK ? 1 + 0.3 * Math.pow(1 - i / NECK, 1.2) : 1) : () => 1
  const p = coilPts(c, lift, scale)
  const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, c.R * 1.7)
  g.addColorStop(0, col + (c.awake ? '55' : '1c')); g.addColorStop(1, col + '00')
  ctx.save(); ctx.fillStyle = g; ctx.translate(c.x, c.y); ctx.scale(1, TILT); ctx.beginPath(); ctx.arc(0, 0, c.R * 1.7, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  if (c.awake) {
    const sp = coilPts(c, () => 0, () => 1)
    ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#000'; ctx.lineCap = 'round'; ctx.lineWidth = c.rb * 1.8; ctx.filter = 'blur(3px)'; ctx.beginPath()
    ctx.moveTo(sp[0] + 8, sp[1] + 8); for (let i = 1; i < NECK && i * 3 < sp.length; i++) ctx.lineTo(sp[i * 3] + 8 * (1 - i / NECK), sp[i * 3 + 1] + 8 * (1 - i / NECK))
    ctx.stroke(); ctx.restore()
  }
  const ang = Math.atan2(p[1] - p[4], p[0] - p[3])
  ctx.save()
  if (!c.awake) ctx.filter = 'saturate(0.8) brightness(0.72)'
  drawSerpent(ctx, { pts: p, angle: ang, element: c.el, skin, isPlayer: !!c.awake, hot: false, t: 0, cw: W, ch: H, look: c.look })
  ctx.restore()
  if (!c.awake) eyelids(ctx, p[0], p[1], ang, Math.max(2.2, p[2]), col)
}
// the awake serpent's slow breathing ring (live layer)
export function breathRing(ctx: C2D, x: number, y: number, R: number, el: Element | null, t: number) {
  const col = el ? ELEM_COLOR[el] : BLANK, b = 0.5 + 0.5 * Math.sin(t * 1.6)
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.shadowBlur = 12; ctx.shadowColor = col
  ctx.globalAlpha = 0.25 + 0.3 * b; ctx.beginPath(); ctx.ellipse(x, y, R * (1.4 + 0.06 * b), R * (1.4 + 0.06 * b) * TILT, 0, 0, Math.PI * 2); ctx.stroke()
  ctx.globalAlpha = 0.1 + 0.12 * b; ctx.beginPath(); ctx.ellipse(x, y, R * 1.75, R * 1.75 * TILT, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
}

// ── the DIVE: a round bore the Voranyx carved down through the packed floor (tunnel 1 BORE) ────────────────────
const TN = 9
export function tunnel(ctx: C2D, x: number, y: number, rx: number) {
  const ry = rx * 0.6
  ctx.save()
  // carve marks on the floor round the mouth: the spiral the boring left, winding in
  ctx.lineCap = 'round'
  for (let a0 = 0; a0 < 6.28; a0 += 6.28 / 7) {
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2.4; ctx.beginPath()
    for (let t = 0; t < 1.6; t += 0.05) { const r = 1.42 - t * 0.22; ctx.lineTo(x + Math.cos(a0 + t) * rx * r, y + Math.sin(a0 + t) * ry * r) }
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,190,120,0.18)'; ctx.lineWidth = 0.8; ctx.beginPath()
    for (let t = 0; t < 1.6; t += 0.05) { const r = 1.42 - t * 0.22; ctx.lineTo(x + Math.cos(a0 + t) * rx * r, y + Math.sin(a0 + t) * ry * r + 1.6) }
    ctx.stroke()
  }
  // the lip: packed cloud pushed up round the bore
  seed = 211
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * 6.28, r = 1.08 + rnd() * 0.06, px = x + Math.cos(a) * rx * r, py = y + Math.sin(a) * ry * r, s = rx * (0.14 + rnd() * 0.06)
    const g = ctx.createRadialGradient(px, py - s * 0.4, 1, px, py, s * 1.3); g.addColorStop(0, '#6a4532'); g.addColorStop(1, '#2a1a14'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, s * 1.3, s * 0.7, 0, 0, 7); ctx.fill()
  }
  ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.clip()
  ctx.fillStyle = '#050201'; ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2)
  for (let k = 0; k < TN; k++) {
    const s = 1 - k * 0.1, dy = k * ry * 0.13, l = Math.max(0, 0.75 - k * 0.11)
    ctx.fillStyle = `rgba(${Math.round(110 * l)},${Math.round(66 * l)},${Math.round(40 * l)},1)`; ctx.beginPath(); ctx.ellipse(x, y + dy, rx * s, ry * s, 0, 0, 7); ctx.fill()
    ctx.fillStyle = k === TN - 1 ? '#000' : `rgba(0,0,0,${0.35 + k * 0.05})`; ctx.beginPath(); ctx.ellipse(x, y + dy + ry * 0.08, rx * (s - 0.06), ry * (s - 0.07), 0, 0, 7); ctx.fill()
  }
  const dg = ctx.createRadialGradient(x, y + ry * 0.95, 1, x, y + ry * 0.95, rx * 0.35); dg.addColorStop(0, 'rgba(255,170,80,0.35)'); dg.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = dg; ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2)
  for (let gI = 0; gI < 3; gI++) {
    for (const [col, w, off] of [['rgba(0,0,0,0.7)', 3, 0], ['rgba(255,200,140,0.32)', 0.9, -1.4]] as const) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); let first = true
      for (let t = 0; t < 1; t += 0.006) {
        const k = t * (TN - 1), s = 1 - k * 0.1 - 0.02, dy = k * ry * 0.13, a = gI * 6.28 / 3 + t * 6.28 * 2.2
        if (Math.sin(a) > 0.15) { first = true; continue }
        const px = x + Math.cos(a) * rx * s, py = y + dy + Math.sin(a) * ry * s + off
        if (first) { ctx.moveTo(px, py); first = false } else ctx.lineTo(px, py)
      }
      ctx.stroke()
    }
  }
  ctx.restore()
  ctx.strokeStyle = A.vein; ctx.shadowBlur = 12; ctx.shadowColor = A.vein; ctx.lineWidth = 2; ctx.globalAlpha = 0.85
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI + 0.1, Math.PI * 2 - 0.1); ctx.stroke()
  ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0.2, Math.PI - 0.2); ctx.stroke()
  seed = 233; ctx.lineWidth = 1; ctx.globalAlpha = 0.5
  for (let i = 0; i < 8; i++) { const a = rnd() * 6.28; let px = x + Math.cos(a) * rx * 1.12, py = y + Math.sin(a) * ry * 1.12; ctx.beginPath(); ctx.moveTo(px, py); for (let k = 0; k < 3; k++) { px += Math.cos(a) * (8 + rnd() * 8) + (rnd() - 0.5) * 6; py += Math.sin(a) * (5 + rnd() * 5); ctx.lineTo(px, py) } ctx.stroke() }
  ctx.restore()
}
// live layer: the breathing tap halo + the DRAUGHT (seed motes pulled off the floor in a slow spiral, down the throat)
const frac = (v: number) => v - Math.floor(v)
export function tunnelLive(ctx: C2D, x: number, y: number, rx: number, t: number, hot = false) {
  const ry = rx * 0.6, b = 0.5 + 0.5 * Math.sin(t * 1.9)
  ctx.save()
  for (const [k, a] of [[1.32 + 0.05 * b, 0.32 + 0.3 * b], [1.58 + 0.08 * b, 0.12 + 0.14 * b]] as const) {
    ctx.strokeStyle = A.ui; ctx.globalAlpha = Math.min(1, a * (hot ? 1.5 : 1)); ctx.lineWidth = 1.4; ctx.shadowBlur = 14; ctx.shadowColor = A.vein
    ctx.beginPath(); ctx.ellipse(x, y, rx * k, ry * k, 0, 0, 7); ctx.stroke()
  }
  ctx.shadowBlur = 0
  // the current: two faint warm ribbons spiralling in
  for (let r0 = 0; r0 < 2; r0++) {
    ctx.strokeStyle = A.fresh; ctx.globalAlpha = 0.1; ctx.lineWidth = 7; ctx.filter = 'blur(3px)'; ctx.beginPath()
    for (let u = 0; u < 1; u += 0.02) { const a = r0 * Math.PI + 1.2 - t * 0.35 + u * 5.2, r = 2.4 - u * 1.55; ctx.lineTo(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r) }
    ctx.stroke()
  }
  ctx.filter = 'none'
  // motes riding the spiral in: each one's progress loops with time
  seed = 241
  for (let i = 0; i < 26; i++) {
    const e = ELEMENTS[i % 4], u0 = rnd(), lane = rnd() * 6.28, sp = 0.07 + rnd() * 0.05, u = frac(u0 + t * sp)
    const a = lane + u * 4.6, r = 2.7 - u * 1.85, col = i % 3 === 0 ? A.mote : ELEM_COLOR[e]
    const fade = Math.min(1, u * 6) * Math.min(1, (1 - u) * 5)
    ctx.strokeStyle = col; ctx.globalAlpha = 0.3 * fade; ctx.lineWidth = 1.1; ctx.beginPath()
    for (let q = 0; q < 6; q++) { const uu = Math.max(0, u - q * 0.025), aa = lane + uu * 4.6, rr = 2.7 - uu * 1.85; ctx.lineTo(x + Math.cos(aa) * rx * rr, y + Math.sin(aa) * ry * rr) }
    ctx.stroke()
    ctx.save(); ctx.globalAlpha = 0.95 * fade; ctx.fillStyle = col; ctx.shadowBlur = 8; ctx.shadowColor = col; ctx.translate(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r); ctx.rotate(Math.PI / 4)
    const d = 1.4 + (1 - u) * 1.5; ctx.fillRect(-d, -d, 2 * d, 2 * d); ctx.restore()
  }
  // motes carried on down the bore, shrinking with depth
  ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.clip()
  for (let i = 0; i < 12; i++) {
    const u = frac(rnd() + t * 0.18), k = u * (TN - 1), s = 1 - k * 0.1, a = Math.PI + rnd() * Math.PI, e = ELEMENTS[i % 4]
    ctx.save(); ctx.globalAlpha = Math.max(0, 0.9 - k * 0.1); ctx.fillStyle = ELEM_COLOR[e]; ctx.shadowBlur = 6; ctx.shadowColor = ELEM_COLOR[e]
    ctx.translate(x + Math.cos(a) * rx * s * 0.7, y + k * ry * 0.13 + Math.sin(a) * ry * s * 0.7); ctx.rotate(Math.PI / 4); const d = 2.2 * s; ctx.fillRect(-d, -d, 2 * d, 2 * d); ctx.restore()
  }
  ctx.restore()
  ctx.restore()
}

// the name written in light on the floor: cut first (dark), then the dross light fills the cut; squashed into the floor plane
export function floorName(ctx: C2D, name: string, x: number, y: number, px = 40) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.64)
  ctx.font = `600 ${px}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ;(ctx as unknown as { letterSpacing: string }).letterSpacing = `${Math.round(px / 5)}px`
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillText(name, 2, 4)
  ctx.shadowColor = A.vein; ctx.shadowBlur = 26; ctx.fillStyle = '#ffcf8a'; ctx.fillText(name, 0, 0)
  ctx.shadowBlur = 8; ctx.fillStyle = '#fff1d6'; ctx.fillText(name, 0, 0)
  ctx.restore()
}
// lay a mark in the floor plane
export function flat(ctx: C2D, x: number, y: number, f: () => void) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.72); f(); ctx.restore() }

// element mark v1: a flat light glyph inside a seed diamond (placeholder glyphs: mana spark / storm fork / earth mound / water wave)
export function elementMark(ctx: C2D, s: number, e: Element) {
  const c = ELEM_COLOR[e], r = s * 0.22, d = s * 0.38
  ctx.save()
  ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.shadowBlur = 10; ctx.shadowColor = c
  ctx.beginPath(); ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0); ctx.closePath(); ctx.stroke()
  ctx.beginPath()
  if (e === 'mana') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.28 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) } ctx.closePath() }
  if (e === 'storm') { ctx.moveTo(r * 0.25, -r); ctx.lineTo(-r * 0.4, r * 0.05); ctx.lineTo(r * 0.1, r * 0.05); ctx.lineTo(-r * 0.25, r) }
  if (e === 'earth') { ctx.moveTo(-r, r * 0.6); ctx.lineTo(-r * 0.25, -r * 0.5); ctx.lineTo(r * 0.1, 0); ctx.lineTo(r * 0.4, -r * 0.25); ctx.lineTo(r, r * 0.6); ctx.closePath() }
  if (e === 'water') { for (let k = 0; k < 2; k++) { const y = (k - 0.5) * r * 0.8; ctx.moveTo(-r, y); ctx.bezierCurveTo(-r * 0.5, y - r * 0.5, 0, y + r * 0.5, r * 0.5, y); ctx.quadraticCurveTo(r * 0.75, y - r * 0.25, r, y) } }
  if (e === 'mana' || e === 'earth') { ctx.fillStyle = c; ctx.fill() } else { ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke() }
  ctx.restore()
}
// shed badge v2: a little curled serpent segment that bulks up and lights up each shed (stage 1..5)
export function shedBadge(ctx: C2D, s: number, stage: number, el: Element) {
  const c = ELEM_COLOR[el], thick = s * (0.04 + stage * 0.014)
  ctx.save()
  if (stage >= 4) { ctx.shadowBlur = stage === 5 ? 20 : 10; ctx.shadowColor = c }
  ctx.strokeStyle = stage === 1 ? BLANK : c; ctx.lineCap = 'round'; ctx.lineWidth = thick
  ctx.beginPath(); for (let t = 0; t < 8.5; t += 0.12) { const rr = s * 0.04 + t * s * 0.03; ctx.lineTo(Math.cos(t) * rr, Math.sin(t) * rr) }
  ctx.stroke(); ctx.shadowBlur = 0
  if (stage >= 2) { ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; for (let t = 2; t < 8.5; t += 0.55) { const rr = s * 0.04 + t * s * 0.03, nx = Math.cos(t), ny = Math.sin(t); ctx.beginPath(); ctx.moveTo(nx * (rr - thick / 2), ny * (rr - thick / 2)); ctx.lineTo(nx * (rr + thick / 2), ny * (rr + thick / 2)); ctx.stroke() } }
  if (stage >= 3) { ctx.fillStyle = lighten(c, 0.75); for (let t = 3; t < 8.5; t += 1.1) { const rr = s * 0.04 + t * s * 0.03; ctx.beginPath(); ctx.arc(Math.cos(t) * rr, Math.sin(t) * rr, thick * 0.18, 0, 7); ctx.fill() } }
  if (stage === 5) { ctx.globalAlpha = 0.35; const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.48); g.addColorStop(0, lighten(c, 0.6)); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 0.48, 0, 7); ctx.fill() }
  ctx.restore()
}

// the wheel cut v1: a groove cut in the compacted floor, element light pooled in each spoke
export function wheelCut(ctx: C2D, s: number) {
  ctx.save(); ctx.scale(1, 0.7); ctx.lineCap = 'round'
  const groove = (path: () => void, w: number) => { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = w + 3; path(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.save(); ctx.translate(0, w * 0.5); path(); ctx.stroke(); ctx.restore() }
  groove(() => { ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 7) }, 4); groove(() => { ctx.beginPath(); ctx.arc(0, 0, s * 0.2, 0, 7) }, 3)
  ELEMENTS.forEach((e, i) => { const a = Math.PI / 4 + i * Math.PI / 2; ctx.strokeStyle = ELEM_COLOR[e]; ctx.shadowBlur = 10; ctx.shadowColor = ELEM_COLOR[e]; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.1, Math.sin(a) * s * 0.1); ctx.lineTo(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5); ctx.stroke(); ctx.shadowBlur = 0 })
  ctx.restore()
}
// memorial v1: five stones of pressed silt, each seam lit in a fallen serpent's colour (unlit = no one there yet)
export function memorialStones(ctx: C2D, s: number, els: (Element | null)[]) {
  const at: [number, number, number][] = [[0, -0.12, 0.3], [-0.3, 0.02, 0.24], [0.3, 0.04, 0.25], [-0.17, 0.2, 0.2], [0.18, 0.22, 0.19]]
  at.map((v, i) => [...v, i] as const).sort((a, b) => a[1] - b[1]).forEach(([x, y, h, i]) => {
    const X = x * s, Y = y * s, w = h * s * 0.75, hh = h * s
    ctx.save()
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(X + 3, Y + 2, w * 0.7, hh * 0.22, 0, 0, 7); ctx.fill()
    const g = ctx.createLinearGradient(X - w / 2, 0, X + w / 2, 0); g.addColorStop(0, A.wall[2]); g.addColorStop(1, A.wall[6])
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X - w / 2, Y); ctx.lineTo(X - w * 0.42, Y - hh * 0.8); ctx.quadraticCurveTo(X, Y - hh * 1.15, X + w * 0.42, Y - hh * 0.8); ctx.lineTo(X + w / 2, Y); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(X - w * 0.45, Y - hh * 0.2 * k); ctx.lineTo(X + w * 0.45, Y - hh * 0.2 * k + 1); ctx.stroke() }
    const el = els[i]
    const c = el ? ELEM_COLOR[el] : 'rgba(255,176,80,0.25)'
    ctx.strokeStyle = c; ctx.shadowBlur = el ? 8 : 0; ctx.shadowColor = c; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(X - w * 0.3, Y - hh * 0.42); ctx.lineTo(X + w * 0.3, Y - hh * 0.42); ctx.stroke()
    ctx.restore()
  })
}
// the gear: a flat pebble of pressed silt with a cog pressed into its face
export function gearPebble(ctx: C2D, s: number) {
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(3, 4, s * 0.42, s * 0.3, 0, 0, 7); ctx.fill()
  const g = ctx.createRadialGradient(-s * 0.12, -s * 0.12, 1, 0, 0, s * 0.45); g.addColorStop(0, A.wall[2]); g.addColorStop(1, A.wall[6]); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.3, 0, 0, 7); ctx.fill()
  ctx.scale(1, 0.72); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = s * 0.05
  ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? s * 0.2 : s * 0.26; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.closePath(); ctx.stroke()
  ctx.beginPath(); ctx.arc(0, 0, s * 0.08, 0, 7); ctx.stroke()
  ctx.strokeStyle = A.ui; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.shadowBlur = 6; ctx.shadowColor = A.ui; ctx.beginPath(); ctx.arc(0, 0, s * 0.08, 0, 7); ctx.stroke()
  // M544 s4f: the gear GLINTS so a first-timer finds it: lit amber teeth + hub, and one bright catch-light on the upper rim
  ctx.globalAlpha = 1; ctx.strokeStyle = A.fresh; ctx.lineWidth = Math.max(1.6, s * 0.05); ctx.shadowBlur = 12
  ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? s * 0.2 : s * 0.26; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.closePath(); ctx.stroke()
  ctx.beginPath(); ctx.arc(0, 0, s * 0.08, 0, 7); ctx.stroke()
  ctx.restore()
  ctx.save()
  const gl = ctx.createRadialGradient(-s * 0.16, -s * 0.13, 0, -s * 0.16, -s * 0.13, s * 0.17); gl.addColorStop(0, 'rgba(255,250,236,1)'); gl.addColorStop(0.35, 'rgba(255,226,180,0.7)'); gl.addColorStop(1, 'rgba(255,200,130,0)')
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(-s * 0.16, -s * 0.13, s * 0.17, 0, 7); ctx.fill()
  ctx.restore()
}
// the hatch spot v1: an empty cup in the silt with four seed motes settled in it, waiting for the first bite
export function hatchCup(ctx: C2D, s: number) {
  ctx.save(); ctx.scale(1, 0.66)
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.5); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 7); ctx.fill()
  ctx.strokeStyle = A.rim; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0.2, Math.PI - 0.2); ctx.stroke()
  ELEMENTS.forEach((e, i) => { const a = i * Math.PI / 2 + 0.5; ctx.save(); ctx.fillStyle = ELEM_COLOR[e]; ctx.shadowBlur = 10; ctx.shadowColor = ELEM_COLOR[e]; ctx.translate(Math.cos(a) * s * 0.2, Math.sin(a) * s * 0.2); ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -3, 6, 6); ctx.restore() })
  ctx.restore()
}
// one memorial board stone (the camera has come close): seam lit in its serpent's colour, brighter when its card is open
export function memStone(ctx: C2D, X: number, Y: number, hh: number, el: Element, open: boolean, glow = true) {
  const w = hh * 0.75, c = ELEM_COLOR[el]
  ctx.save()
  if (open && glow) { const g = ctx.createRadialGradient(X, Y - hh * 0.5, 2, X, Y - hh * 0.5, hh * 1.6); g.addColorStop(0, c + '40'); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y - hh * 0.5, hh * 1.6, 0, 7); ctx.fill() }
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(X + 5, Y + 2, w * 0.75, hh * 0.18, 0, 0, 7); ctx.fill()
  const g = ctx.createLinearGradient(X - w / 2, 0, X + w / 2, 0); g.addColorStop(0, A.wall[1]); g.addColorStop(1, A.wall[6])
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X - w / 2, Y); ctx.lineTo(X - w * 0.42, Y - hh * 0.8); ctx.quadraticCurveTo(X, Y - hh * 1.15, X + w * 0.42, Y - hh * 0.8); ctx.lineTo(X + w / 2, Y); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(X - w * 0.45, Y - hh * 0.17 * k); ctx.lineTo(X + w * 0.45, Y - hh * 0.17 * k + 1.5); ctx.stroke() }
  ctx.strokeStyle = c; ctx.shadowBlur = open ? 16 : 8; ctx.shadowColor = c; ctx.lineWidth = open ? 2.4 : 1.6
  ctx.beginPath(); ctx.moveTo(X - w * 0.32, Y - hh * 0.45); ctx.lineTo(X + w * 0.32, Y - hh * 0.45); ctx.stroke()
  ctx.restore()
}
