// M544 home screen STYLE look proto (12-11, not wired). Helpers copied from ../m544-home-2026-12-11/entry.ts (layout A).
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

// ---- 12-11 style pass: R carved stone / G glass with depth / D diegetic in-world, all on layout A (top-down pool) ----
type Sty = 'R' | 'G' | 'D'
type SView = 'nest' | 'memorial' | 'close' | 'wheel'
const NEST = { x: 0, y: 0, R: 260 }
const AWAKE: Coil = { x: 0, y: -20, el: 'water', R: 46, rb: 9, turns: 1.9, rot: 0.3, awake: true }
const SLEEP_A: Coil = { x: -110, y: -175, el: 'storm', R: 34, rb: 7, turns: 1.7, rot: 2.1, cracks: true, dir: -1 }
const SLEEP_B: Coil = { x: 115, y: -150, el: 'earth', R: 30, rb: 6.2, turns: 1.6, rot: 4.0 }
const FALLEN: Coil = { x: -105, y: 120, el: 'mana', R: 30, rb: 6, turns: 1.6, rot: 1.0 }
// the memorial stones (5 fallen, rank order) at the nest's near edge, bottom right
const STONES: [number, number, Element][] = [[112, 300, 'storm'], [78, 322, 'mana'], [148, 324, 'earth'], [56, 296, 'water'], [168, 292, 'mana']]
// D only: the dive pool and the wheel etching at the near edge
const POOL = { x: 0, y: 225, R: 52 }
const WHEEL_ETCH = { x: -118, y: 306, R: 34 }

const sx = (x: number, cam: Cam) => x - cam.x + W / 2
const sy = (y: number, cam: Cam) => (y - cam.y) * cam.tilt + H / 2

function pool(ctx: CanvasRenderingContext2D, cam: Cam) {
  const x = sx(POOL.x, cam), y = sy(POOL.y, cam), R = POOL.R
  const col = ELEM_COLOR.water
  ctx.save()
  // the rim: a lip of pale silt lit from inside
  const rim = ctx.createRadialGradient(x, y, R * 0.7, x, y, R * 1.5)
  rim.addColorStop(0, col + '88'); rim.addColorStop(0.35, col + '22'); rim.addColorStop(1, col + '00')
  ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(x, y, R * 1.5, 0, 7); ctx.fill()
  // the opening: deep, darker toward the middle, light caught on the far wall
  const g = ctx.createRadialGradient(x - R * 0.15, y - R * 0.2, 2, x, y, R)
  g.addColorStop(0, '#000004'); g.addColorStop(0.55, '#06142a'); g.addColorStop(0.9, '#1c4a8a'); g.addColorStop(1, '#8fd8ff')
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill()
  // ripples (one frame of the slow pull inward)
  ctx.strokeStyle = lighten(col, 0.5); ctx.shadowBlur = 10; ctx.shadowColor = col
  for (const [k, a] of [[0.82, 0.55], [0.6, 0.35], [0.38, 0.22]] as const) { ctx.globalAlpha = a; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x, y + R * 0.04, R * k, R * k * 0.96, 0, 0, 7); ctx.stroke() }
  // motes sinking in
  ctx.globalAlpha = 0.9; ctx.fillStyle = '#e8feff'
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = R * (0.2 + (i % 3) * 0.22); dotAt(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, 1.3) }
  ctx.restore()
}
function dotAt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill() }

// the wheel cut into the floor (D's Wheel tab, and the D Wheel view at a bigger radius)
function wheelEtch(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, lit: boolean, sty: Sty | 'floor') {
  const els: Element[] = ['mana', 'storm', 'earth', 'water']
  ctx.save()
  if (sty === 'R') {
    // a carved stone disc: bevel lit from top-left, dark lip bottom-right, element light in the grooves
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.filter = 'blur(6px)'; dotAt(ctx, cx + 8, cy + 12, R * 1.12); ctx.filter = 'none'
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R * 1.1); g.addColorStop(0, '#3a3940'); g.addColorStop(1, '#141318')
    ctx.fillStyle = g; dotAt(ctx, cx, cy, R * 1.1)
    const b = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R); b.addColorStop(0, 'rgba(255,255,255,0.22)'); b.addColorStop(0.5, 'rgba(255,255,255,0)'); b.addColorStop(1, 'rgba(0,0,0,0.7)')
    ctx.strokeStyle = b; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R * 1.1 - 3, 0, 7); ctx.stroke()
  } else if (sty === 'G') {
    // a thick glass disc tipped toward you: the edge band shows its depth
    ctx.translate(cx, cy); ctx.scale(1, 0.86); ctx.translate(-cx, -cy)
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.filter = 'blur(14px)'; dotAt(ctx, cx, cy + 34, R * 1.1); ctx.filter = 'none'
    ctx.fillStyle = 'rgba(120,200,255,0.18)'; dotAt(ctx, cx, cy + 12, R * 1.12)
    ctx.fillStyle = 'rgba(200,235,255,0.10)'; dotAt(ctx, cx, cy, R * 1.12)
    ctx.strokeStyle = 'rgba(230,250,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke()
    ctx.strokeStyle = 'rgba(230,250,255,0.25)'; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, 7); ctx.stroke()
  }
  ctx.strokeStyle = sty === 'floor' ? 'rgba(159,214,224,0.35)' : 'rgba(159,214,224,0.25)'; ctx.lineWidth = 1
  for (const rr of [0.42, 0.9]) { ctx.beginPath(); ctx.arc(cx, cy, R * rr, 0, 7); ctx.stroke() }
  els.forEach((e, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 2 - Math.PI / 4
    ctx.strokeStyle = ELEM_COLOR[e] + (lit ? 'cc' : '77'); ctx.lineWidth = sty === 'floor' ? 2 : 1.2
    if (lit) { ctx.shadowBlur = 8; ctx.shadowColor = ELEM_COLOR[e] }
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 0.11, cy + Math.sin(a) * R * 0.11); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke(); ctx.shadowBlur = 0
    for (let k = 0; k < 6; k++) {
      const rr = R * (0.11 + k * 0.178), on = e === 'water' && k <= 3
      ctx.fillStyle = on ? ELEM_COLOR[e] : (sty === 'G' ? 'rgba(10,20,34,0.7)' : '#0b1018'); ctx.strokeStyle = ELEM_COLOR[e]; ctx.shadowBlur = on ? 10 : 0; ctx.shadowColor = ELEM_COLOR[e]
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, Math.max(1.6, R * (k === 0 ? 0.047 : 0.035)), 0, 7); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0
    }
  })
  ctx.restore()
}

// D: a fallen stone seen from above at any size, its rank light on top
function dStone(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, el: Element, open: boolean, glow: number) {
  const col = ELEM_COLOR[el]
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.filter = 'blur(3px)'; ctx.beginPath(); ctx.ellipse(x + s * 0.35, y + s * 0.4, s * 0.62, s * 0.42, 0.5, 0, 7); ctx.fill(); ctx.filter = 'none'
  const g = ctx.createRadialGradient(x - s * 0.2, y - s * 0.22, 1, x, y, s * 0.7); g.addColorStop(0, '#727a88'); g.addColorStop(1, '#1d2028')
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, s * 0.55, s * 0.42, -0.2, 0, 7); ctx.fill()
  ctx.strokeStyle = open ? col : 'rgba(255,255,255,0.16)'; ctx.lineWidth = open ? 2 : 1; if (open) { ctx.shadowBlur = 18; ctx.shadowColor = col } ctx.stroke(); ctx.shadowBlur = 0
  ctx.fillStyle = col; ctx.globalAlpha = glow; ctx.shadowBlur = 10; ctx.shadowColor = col
  ctx.translate(x, y); ctx.rotate(Math.PI / 4); const d = Math.max(2.5, s * 0.09); ctx.fillRect(-d, -d, 2 * d, 2 * d)
  ctx.restore()
}

function scene(cv: HTMLCanvasElement, sty: Sty, view: SView) {
  cv.width = W; cv.height = H
  const ctx = cv.getContext('2d')!
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const t = 1.3
  if (sty === 'D' && view === 'memorial') { dMemorial(ctx); return }
  if (sty === 'D' && view === 'wheel') { dWheel(ctx); return }
  let cam: Cam = { x: 0, y: 40, tilt: 1 }
  if (view === 'memorial') cam = { x: 112, y: 40, tilt: 1 }
  floor(ctx, cam, 'A', NEST)
  drawCoil(ctx, { ...FALLEN, ghost: true }, cam, t)
  hatchSpot(ctx, FALLEN.x, FALLEN.y, cam, FALLEN.R * 1.35)
  drawCoil(ctx, SLEEP_A, cam, t); drawCoil(ctx, SLEEP_B, cam, t); drawCoil(ctx, AWAKE, cam, t)
  if (sty === 'D') {
    pool(ctx, cam)
    wheelEtch(ctx, sx(WHEEL_ETCH.x, cam), sy(WHEEL_ETCH.y, cam), WHEEL_ETCH.R, false, 'floor')
    STONES.forEach(([x, y, e], i) => dStone(ctx, sx(x, cam), sy(y, cam), 26 - i * 2.5, e, false, 0.55))
  } else {
    STONES.forEach(([x, y, e], i) => stone(ctx, x, y, cam, 62 - i * 5, e, view === 'memorial' && i === 1, 'A'))
    if (view === 'memorial') {
      // the board's light rising out of the stones
      const gx = sx(112, cam), gy = sy(312, cam), g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 120)
      g.addColorStop(0, 'rgba(55,230,255,0.20)'); g.addColorStop(1, 'rgba(55,230,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
    }
  }
  if (view === 'wheel') {
    ctx.fillStyle = 'rgba(4,4,10,0.7)'; ctx.fillRect(0, 0, W, H)
    wheelEtch(ctx, W / 2, H / 2 - 10, 150, true, sty)
  }
}

// D memorial: the camera has turned to the stones at the nest edge and come close. Five stones in rank order, the
// tallest light first; each stone's line is written on the floor beside it; the open one lights and spills its card.
function dMemorial(ctx: CanvasRenderingContext2D) {
  const cam: Cam = { x: 120, y: 520, tilt: 1 }
  floor(ctx, cam, 'A', NEST)
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H)
  // the path of stones down the edge (screen space: the camera is close)
  const w = window as unknown as { __rows: { el: Element }[]; __rowY: number[] }
  w.__rows.forEach((r, i) => dStone(ctx, 64 + (i % 2) * 8, w.__rowY[i], 58 - i * 6, r.el, i === 1, 1 - i * 0.14))
}

function dWheel(ctx: CanvasRenderingContext2D) {
  const cam: Cam = { x: -118, y: 306, tilt: 1 }
  floor(ctx, cam, 'A', NEST)
  // the camera has turned to the wheel cut in the floor and come close: the cut fills the screen
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(W / 2, H / 2 - 10, 178, 0, 7); ctx.fill(); ctx.restore()
  wheelEtch(ctx, W / 2, H / 2 - 10, 160, true, 'floor')
  // the nest's edge still in shot at the top: the sleepers' glow
  const g = ctx.createRadialGradient(W, 0, 10, W, 0, 260); g.addColorStop(0, 'rgba(84,255,174,0.10)'); g.addColorStop(1, 'rgba(84,255,174,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
}

for (const cv of Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas[data-sty]'))) scene(cv, cv.dataset.sty as Sty, cv.dataset.view as SView)
;(window as unknown as { __done: boolean }).__done = true
