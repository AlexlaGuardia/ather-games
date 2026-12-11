// M544 home screen LOOK PROTO (not wired). Draws every frame's scene with the game's own serpent (serpent-draw.ts).
import { drawSerpent } from '../../../src/app/voranyx/lib/serpent-draw'
import { skinById, ELEM_COLOR, lighten, SKELETON } from '../../../src/app/voranyx/lib/serpent'
import type { Element } from '../../../src/app/voranyx/lib/voranyx'

type Opt = 'A' | 'B' | 'C'
type View = 'nest' | 'hatch' | 'memorial' | 'wheel'
const W = 390, H = 844
const skin = skinById('default')

// seeded rng so every option shares one Silt
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

interface Cam { x: number; y: number; tilt: number } // tilt: y squash (1 = top-down)
interface Coil { x: number; y: number; el: Element; R: number; rb: number; turns: number; rot: number; awake?: boolean; cracks?: boolean; ghost?: boolean; dir?: 1 | -1 }

// a coiled spine, head-first ([x, y, r] world space). Head at the outer end, tail tucked in the middle.
function coilSpine(c: Coil): number[] {
  const out: number[] = []
  const Rin = c.R * 0.18, th = c.turns * Math.PI * 2, sp = c.rb * 0.72, dir = c.dir ?? 1
  let t = 0, i = 0
  const total: [number, number][] = []
  while (t < th && i < 900) {
    const rr = c.R - (c.R - Rin) * (t / th)
    total.push([c.x + Math.cos(c.rot + dir * t) * rr, c.y + Math.sin(c.rot + dir * t) * rr])
    t += sp / Math.max(rr, 4); i++
  }
  const n = total.length
  for (let k = 0; k < n; k++) out.push(total[k][0], total[k][1], c.rb * (1 - 0.62 * Math.pow(k / n, 1.6)))
  return out
}

function project(pts: number[], cam: Cam, lift: (k: number) => number = () => 0, scale: (k: number) => number = () => 1): number[] {
  const o: number[] = []
  for (let k = 0; k < pts.length; k += 3) {
    const i = k / 3
    const s = scale(i)
    o.push(pts[k] - cam.x + W / 2, (pts[k + 1] - cam.y) * cam.tilt + H / 2 - lift(i), pts[k + 2] * s)
  }
  return o
}

function eyelids(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, r0: number, col: string) {
  const r = r0 * SKELETON.headScale, e = SKELETON.eye
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
  for (let sd = -1; sd <= 1; sd += 2) {
    ctx.fillStyle = lighten(col, 0.55); ctx.beginPath(); ctx.arc(e.x * r, sd * e.y * r, e.r * r * 1.2, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(4,4,10,0.85)'; ctx.lineWidth = Math.max(0.8, r * 0.09)
    ctx.beginPath(); ctx.moveTo(e.x * r - e.r * r, sd * e.y * r); ctx.quadraticCurveTo(e.x * r, sd * e.y * r + sd * e.r * r * 0.6, e.x * r + e.r * r, sd * e.y * r); ctx.stroke()
  }
  ctx.restore()
}

function drawCoil(ctx: CanvasRenderingContext2D, c: Coil, cam: Cam, t: number) {
  const raw = coilSpine(c)
  const n = raw.length / 3
  const col = ELEM_COLOR[c.el]
  if (c.ghost) {
    // the dimmed spot where a serpent last lay: a faint scorch of its coil
    const p = project(raw, cam)
    ctx.save(); ctx.globalAlpha = 0.09; ctx.strokeStyle = col; ctx.lineWidth = c.rb * 1.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let k = 3; k < p.length; k += 3) ctx.lineTo(p[k], p[k + 1]); ctx.stroke(); ctx.restore()
    return
  }
  const NECK = 16
  let lift = (_: number) => 0, scale = (_: number) => 1
  if (c.awake) {
    // head raised off the coil: the neck beads climb toward the viewer (top-down = bigger + shadow) or up the screen (tilted)
    const top = cam.tilt < 1 ? 70 : 46
    lift = (i: number) => (i < NECK ? top * Math.pow(1 - i / NECK, 1.4) : 0)
    scale = (i: number) => (i < NECK ? 1 + (cam.tilt < 1 ? 0.3 : 0.45) * Math.pow(1 - i / NECK, 1.2) : 1)
  }
  const p = project(raw, cam, lift, scale)
  // under-glow of the coil on the ground
  const cx = c.x - cam.x + W / 2, cy = (c.y - cam.y) * cam.tilt + H / 2
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, c.R * 1.7)
  g.addColorStop(0, col + (c.awake ? '55' : '1c')); g.addColorStop(1, col + '00')
  ctx.fillStyle = g; ctx.save(); ctx.translate(cx, cy); ctx.scale(1, cam.tilt); ctx.translate(-cx, -cy)
  ctx.beginPath(); ctx.arc(cx, cy, c.R * 1.7, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  if (c.awake) {
    // ground shadow under the raised neck
    const sp = project(raw, cam)
    ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#000'; ctx.lineCap = 'round'; ctx.lineWidth = c.rb * 1.8
    ctx.filter = 'blur(3px)'; ctx.beginPath()
    const off = cam.tilt < 1 ? 8 : 10
    ctx.moveTo(sp[0] + off, sp[1] + off); for (let i = 1; i < NECK; i++) ctx.lineTo(sp[i * 3] + off * (1 - i / NECK), sp[i * 3 + 1] + off * (1 - i / NECK)); ctx.stroke(); ctx.restore()
  }
  const ang = Math.atan2(p[1] - p[4], p[0] - p[3])
  ctx.save()
  if (!c.awake) { ctx.globalAlpha = 1; ctx.filter = 'saturate(0.8) brightness(0.72)' }
  drawSerpent(ctx, { pts: p, angle: ang, element: c.el, skin, isPlayer: !!c.awake, hot: false, t, cw: W, ch: H })
  ctx.restore()
  if (!c.awake) eyelids(ctx, p[0], p[1], ang, Math.max(2.2, p[2]), col)
  if (c.cracks) {
    // hairline light-cracks: near its next shed
    ctx.save(); ctx.strokeStyle = lighten(col, 0.7); ctx.lineWidth = 1.2; ctx.shadowBlur = 8; ctx.shadowColor = col; ctx.globalAlpha = 0.9
    for (let i = 4; i < n * 0.85; i += 3) {
      const x = p[i * 3], y = p[i * 3 + 1], r = p[i * 3 + 2]
      ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.3); ctx.lineTo(x - r * 0.1, y + r * 0.2); ctx.lineTo(x + r * 0.2, y - r * 0.25); ctx.lineTo(x + r * 0.65, y + r * 0.15); ctx.stroke()
    }
    ctx.restore()
  }
  if (c.awake) {
    // breathing ring (one frame of the slow pulse)
    const hx = p[0], hy = p[1]
    ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.2; ctx.shadowBlur = 12; ctx.shadowColor = col
    ctx.beginPath(); ctx.ellipse(cx, cy, c.R * 1.45, c.R * 1.45 * cam.tilt, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.ellipse(cx, cy, c.R * 1.75, c.R * 1.75 * cam.tilt, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
    void hx; void hy
  }
}

function hatchSpot(ctx: CanvasRenderingContext2D, x: number, y: number, cam: Cam, R: number) {
  const sx = x - cam.x + W / 2, sy = (y - cam.y) * cam.tilt + H / 2
  ctx.save(); ctx.translate(sx, sy); ctx.scale(1, cam.tilt)
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill()
  ctx.setLineDash([5, 6]); ctx.strokeStyle = '#37e6ff'; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([])
  // four faint seed motes waiting at the spot, one per element
  const els: Element[] = ['mana', 'storm', 'earth', 'water']
  els.forEach((e, i) => { const a = i * Math.PI / 2 + 0.4; ctx.globalAlpha = 0.7; ctx.fillStyle = ELEM_COLOR[e]; ctx.shadowBlur = 8; ctx.shadowColor = ELEM_COLOR[e]
    ctx.save(); ctx.translate(Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.5, -2.5, 5, 5); ctx.restore() })
  ctx.restore()
}

function stone(ctx: CanvasRenderingContext2D, x: number, y: number, cam: Cam, h: number, el: Element, open: boolean, style: Opt) {
  const sx = x - cam.x + W / 2, sy = (y - cam.y) * cam.tilt + H / 2
  const col = ELEM_COLOR[el]
  ctx.save()
  if (style === 'B') {
    // tilted: an upright slab with height
    const w = h * 0.42
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(sx, sy, w * 0.9, w * 0.32, 0, 0, Math.PI * 2); ctx.fill()
    const g = ctx.createLinearGradient(sx - w / 2, 0, sx + w / 2, 0); g.addColorStop(0, '#5b6370'); g.addColorStop(1, '#262a33')
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx - w / 2, sy); ctx.lineTo(sx - w / 2, sy - h + w * 0.35); ctx.quadraticCurveTo(sx, sy - h - w * 0.2, sx + w / 2, sy - h + w * 0.35); ctx.lineTo(sx + w / 2, sy); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = open ? col : 'rgba(255,255,255,0.15)'; ctx.lineWidth = open ? 1.6 : 1; if (open) { ctx.shadowBlur = 14; ctx.shadowColor = col } ctx.stroke(); ctx.shadowBlur = 0
    ctx.fillStyle = col; ctx.globalAlpha = open ? 0.95 : 0.55; ctx.shadowBlur = 8; ctx.shadowColor = col
    ctx.save(); ctx.translate(sx, sy - h * 0.6); ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -3, 6, 6); ctx.restore()
  } else {
    // top-down: a rounded slab seen from above, long shadow to the lower right
    const w = h * 0.55, d = h * 0.3
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.filter = 'blur(2px)'; ctx.beginPath(); ctx.ellipse(sx + d * 0.9, sy + d * 0.9, w * 0.6, d * 0.7, 0.6, 0, Math.PI * 2); ctx.fill(); ctx.filter = 'none'
    const g = ctx.createRadialGradient(sx - w * 0.2, sy - d * 0.3, 1, sx, sy, w); g.addColorStop(0, '#6a7280'); g.addColorStop(1, '#22262e')
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx, sy, w * 0.5, d * 0.55, -0.2, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = open ? col : 'rgba(255,255,255,0.18)'; ctx.lineWidth = open ? 1.6 : 1; if (open) { ctx.shadowBlur = 14; ctx.shadowColor = col } ctx.stroke(); ctx.shadowBlur = 0
    ctx.fillStyle = col; ctx.globalAlpha = open ? 0.95 : 0.55; ctx.shadowBlur = 8; ctx.shadowColor = col
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.5, -2.5, 5, 5); ctx.restore()
  }
  ctx.restore()
}

// the Silt floor: specks, faint seeds, a slice of the void edge, the lit nest clearing
function floor(ctx: CanvasRenderingContext2D, cam: Cam, opt: Opt, nest: { x: number; y: number; R: number }) {
  ctx.fillStyle = '#04040a'; ctx.fillRect(0, 0, W, H)
  seed = 11
  for (let i = 0; i < 420; i++) {
    const x = (rnd() - 0.5) * 1400, y = (rnd() - 0.5) * 2200, s = 0.6 + rnd() * 1.4
    const sx = x - cam.x + W / 2, sy = (y - cam.y) * cam.tilt + H / 2
    if (sx < -5 || sx > W + 5 || sy < -5 || sy > H + 5) continue
    ctx.globalAlpha = 0.1 + rnd() * 0.15; ctx.fillStyle = '#7b6fa6'; ctx.beginPath(); ctx.arc(sx, sy, s, 0, 7); ctx.fill()
  }
  ctx.globalAlpha = 1
  const nx = nest.x - cam.x + W / 2, ny = (nest.y - cam.y) * cam.tilt + H / 2
  ctx.save(); ctx.translate(nx, ny); ctx.scale(1, cam.tilt)
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, nest.R)
  if (opt === 'C') { g.addColorStop(0, 'rgba(40,52,70,0.55)'); g.addColorStop(0.8, 'rgba(24,26,44,0.35)'); g.addColorStop(1, 'rgba(10,8,20,0)') }
  else { g.addColorStop(0, 'rgba(55,230,255,0.10)'); g.addColorStop(0.75, 'rgba(55,230,255,0.04)'); g.addColorStop(1, 'rgba(55,230,255,0)') }
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, nest.R, 0, Math.PI * 2); ctx.fill()
  if (opt === 'B') { ctx.strokeStyle = 'rgba(159,214,224,0.12)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, nest.R * 0.85, 0, Math.PI * 2); ctx.stroke() }
  ctx.restore()
  // dross + a few seeds lying about
  seed = 23
  for (let i = 0; i < 70; i++) {
    const x = (rnd() - 0.5) * 1200, y = (rnd() - 0.5) * 2000, k = rnd()
    const sx = x - cam.x + W / 2, sy = (y - cam.y) * cam.tilt + H / 2
    if (sx < 0 || sx > W || sy < 0 || sy > H) continue
    if (k < 0.18) { const e = (['mana', 'storm', 'earth', 'water'] as Element[])[i % 4]; ctx.fillStyle = ELEM_COLOR[e]; ctx.shadowBlur = 8; ctx.shadowColor = ELEM_COLOR[e]; ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.6, -2.6, 5.2, 5.2); ctx.restore() }
    else { ctx.fillStyle = '#9fb6c8'; ctx.globalAlpha = 0.6; ctx.shadowBlur = 4; ctx.shadowColor = '#9fb6c8'; ctx.beginPath(); ctx.arc(sx, sy, 1.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1 }
  }
  ctx.shadowBlur = 0
  // a slice of the void edge (the Silt's ring) across one corner
  const vx = 900 - cam.x + W / 2, vy = (-900 - cam.y) * cam.tilt + H / 2
  ctx.save(); ctx.translate(vx, vy); ctx.scale(1, cam.tilt)
  ctx.strokeStyle = '#c86bff'; ctx.globalAlpha = 0.5; ctx.lineWidth = 2.5; ctx.shadowBlur = 18; ctx.shadowColor = '#c86bff'
  ctx.beginPath(); ctx.arc(0, 0, 820, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.translate(vx, vy); ctx.scale(1, cam.tilt); ctx.arc(0, 0, 820, 0, Math.PI * 2, true); ctx.restore()
  ctx.save(); ctx.fillStyle = 'rgba(10,4,18,0.0)'; ctx.restore()
}

// one option's world layout
function layout(opt: Opt) {
  const nest = { x: 0, y: 0, R: opt === 'B' ? 300 : 260 }
  if (opt === 'A') return { nest,
    awake: { x: 0, y: -10, el: 'water' as Element, R: 46, rb: 9, turns: 1.9, rot: 0.3, awake: true },
    a: { x: -105, y: -165, el: 'storm' as Element, R: 34, rb: 7, turns: 1.7, rot: 2.1, cracks: true, dir: -1 as const },
    b: { x: 110, y: 150, el: 'earth' as Element, R: 30, rb: 6.2, turns: 1.6, rot: 4.0 },
    stones: [[110, 330], [215, 300], [95, 355]] as [number, number][] }
  if (opt === 'B') return { nest,
    awake: { x: 0, y: 60, el: 'water' as Element, R: 50, rb: 9.5, turns: 1.9, rot: 0.3, awake: true },
    a: { x: -120, y: -110, el: 'storm' as Element, R: 36, rb: 7.2, turns: 1.7, rot: 2.1, cracks: true, dir: -1 as const },
    b: { x: 125, y: -40, el: 'earth' as Element, R: 32, rb: 6.4, turns: 1.6, rot: 4.0 },
    stones: [[-90, -370], [-20, -395], [60, -380]] as [number, number][] }
  return { nest,
    awake: { x: 0, y: 90, el: 'water' as Element, R: 46, rb: 9, turns: 1.9, rot: 0.3, awake: true },
    a: { x: -112, y: -95, el: 'storm' as Element, R: 34, rb: 7, turns: 1.7, rot: 2.1, cracks: true, dir: -1 as const },
    b: { x: 112, y: -95, el: 'earth' as Element, R: 32, rb: 6.4, turns: 1.6, rot: 4.0 },
    stones: [[-245, 175], [-255, 40], [-245, 240]] as [number, number][] }
}

function draw(cv: HTMLCanvasElement, opt: Opt, view: View) {
  cv.width = W; cv.height = H
  const ctx = cv.getContext('2d')!
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const L = layout(opt)
  const tilt = opt === 'B' ? 0.55 : 1
  let cam: Cam = { x: 0, y: opt === 'B' ? 40 : 30, tilt }
  if (view === 'memorial') {
    const s = L.stones[0]
    const mx = (L.stones[0][0] + L.stones[1][0]) / 2, my = (L.stones[0][1] + L.stones[1][1]) / 2
    cam = opt === 'B' ? { x: 0, y: -300, tilt } : opt === 'A' ? { x: mx - 40, y: my + 60, tilt } : { x: mx + 110, y: my + 40, tilt }
  }
  if (view === 'wheel') cam = { ...cam }
  floor(ctx, cam, opt, L.nest)
  if (opt === 'C') {
    // C: each slot is its own hollow in the nest; the awake one's hollow lit in its element
    for (const c of [L.awake, L.a, L.b]) {
      const sx = c.x - cam.x + W / 2, sy = (c.y - cam.y) * tilt + H / 2
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.beginPath(); ctx.arc(sx, sy, c.R * 1.55, 0, 7); ctx.fill()
      ctx.strokeStyle = 'rgba(159,214,224,0.10)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore()
    }
  }
  // the stones first when they stand behind the nest (B), else after
  const fallen: Element[] = ['mana', 'earth']
  const drawStones = () => L.stones.slice(0, 2).forEach((s, i) => stone(ctx, s[0], s[1], cam, opt === 'B' ? 84 : 78, fallen[i], view === 'memorial' && i === 0, opt))
  if (opt === 'B') drawStones()
  const t = 1.3
  if (view === 'hatch') {
    drawCoil(ctx, { ...L.b, ghost: true }, cam, t)
    hatchSpot(ctx, L.b.x, L.b.y, cam, L.b.R * 1.35)
    drawCoil(ctx, L.a, cam, t)
  } else { drawCoil(ctx, L.a, cam, t); drawCoil(ctx, L.b, cam, t) }
  drawCoil(ctx, L.awake, cam, t)
  if (opt !== 'B') drawStones()
  if (view === 'wheel') {
    // the wheel tab placeholder: the nest dims under a wheel sketch (4 spokes x 5 shed nodes, the ring between)
    ctx.fillStyle = 'rgba(4,4,10,0.72)'; ctx.fillRect(0, 0, W, H)
    const cx = W / 2, cy = H / 2 + 10, els: Element[] = ['mana', 'storm', 'earth', 'water']
    ctx.strokeStyle = 'rgba(159,214,224,0.25)'; ctx.lineWidth = 1
    for (const rr of [70, 150]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.stroke() }
    els.forEach((e, i) => {
      const a = -Math.PI / 2 + i * Math.PI / 2 - Math.PI / 4
      ctx.strokeStyle = ELEM_COLOR[e] + '88'; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18); ctx.lineTo(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168); ctx.stroke()
      for (let k = 0; k < 6; k++) {
        const rr = 18 + k * 30, on = e === 'water' && k <= 3
        ctx.fillStyle = on ? ELEM_COLOR[e] : '#0b1018'; ctx.strokeStyle = ELEM_COLOR[e]; ctx.shadowBlur = on ? 10 : 0; ctx.shadowColor = ELEM_COLOR[e]
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, k === 0 ? 8 : 6, 0, 7); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0
      }
    })
  }
}

for (const cv of Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas[data-opt]'))) draw(cv, cv.dataset.opt as Opt, cv.dataset.view as View)
;(window as unknown as { __done: boolean }).__done = true
