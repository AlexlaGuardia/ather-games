// M544 Voranyx home FINAL frames (12-11, LOOK PROTO ONLY, nothing wired). Base = the concepts entry (m544-concepts-2026-12-11), mood T2 amber,
// plus the DIVE = a self-carved cloud tunnel (3 variants), assembled home frames + the memorial board.
import { drawSerpent } from '../../../src/app/voranyx/lib/serpent-draw'
import { skinById, ELEM_COLOR, lighten, SKELETON } from '../../../src/app/voranyx/lib/serpent'
import type { Element } from '../../../src/app/voranyx/lib/voranyx'

const W = 390, H = 844
const skin = skinById('default')

// seeded rng so every option shares one Silt
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

interface Cam { x: number; y: number; tilt: number } // tilt: y squash (1 = top-down)
interface Coil { x: number; y: number; el: Element; R: number; rb: number; turns: number; rot: number; awake?: boolean; cracks?: boolean; ghost?: boolean; dir?: 1 | -1; reach?: { x: number; y: number } }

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
  if (c.reach) {
    const [hx, hy] = total[0], dx = hx - c.reach.x, dy = hy - c.reach.y, d = Math.hypot(dx, dy), K = Math.floor(d / sp)
    const neck: [number, number][] = []
    for (let j = 0; j < K; j++) { const u = j / K, w = Math.sin(u * Math.PI) * c.rb * 1.4; neck.push([c.reach.x + dx * u + (-dy / d) * w, c.reach.y + dy * u + (dx / d) * w]) }
    total.unshift(...neck)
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
  if (c.reach) {
    // neck stretched along the floor to the tunnel lip, head just lifted, pointing in
    lift = (i: number) => (i < NECK ? 16 * Math.pow(1 - i / NECK, 1.2) : 0)
    scale = (i: number) => (i < NECK ? 1 + 0.18 * Math.pow(1 - i / NECK, 1.2) : 1)
  } else if (c.awake) {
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


// ════════ 12-11 CONCEPTS pass: the nest deep in compacted mana-cloud Silt (3 moods) + diegetic icon concepts ════════
type Mood = 'T' | 'A' | 'B' // T deep teal-violet (light from far above) / A warm amber (lit from the dross itself) / B cold blue-white
interface Pal { void: string; wall: string[]; floor: [string, string]; lumpHi: string; lumpLo: string; shaft: string | null; shaftA: number; vein: string | null; fresh: string; mote: string; hollow: string; rim: string; ui: string }
const PAL: Record<Mood, Pal> = {
  T: { void: '#05040f', wall: ['#7f9fd8', '#5a63b0', '#463f8c', '#382f70', '#2b2459', '#221c47', '#1a1638', '#14112c'], floor: ['#1c1a3f', '#0d0c22'], lumpHi: 'rgba(150,170,255,0.10)', lumpLo: 'rgba(0,0,8,0.35)', shaft: '#8fe9ff', shaftA: 0.11, vein: null, fresh: '#bff4ff', mote: '#bff4ff', hollow: 'rgba(3,2,12,0.62)', rim: 'rgba(140,200,255,0.22)', ui: '#37e6ff' },
  A: { void: '#0a0503', wall: ['#5a3a2c', '#4a2e25', '#3d251f', '#33201b', '#2a1a17', '#221513', '#1b110f', '#150d0c'], floor: ['#24150f', '#0e0806'], lumpHi: 'rgba(255,190,120,0.07)', lumpLo: 'rgba(0,0,0,0.4)', shaft: null, shaftA: 0, vein: '#ffb050', fresh: '#ffd9a0', mote: '#ffc070', hollow: 'rgba(8,3,1,0.6)', rim: 'rgba(255,170,90,0.25)', ui: '#ffc070' },
  B: { void: '#0b1018', wall: ['#e8f2ff', '#c3d5ea', '#9fb5cf', '#7e95b2', '#647b98', '#4e637e', '#3c4f68', '#2e3e54'], floor: ['#33445b', '#171f2c'], lumpHi: 'rgba(230,242,255,0.13)', lumpLo: 'rgba(0,4,12,0.3)', shaft: '#ffffff', shaftA: 0.16, vein: null, fresh: '#ffffff', mote: '#ffffff', hollow: 'rgba(6,10,18,0.55)', rim: 'rgba(235,245,255,0.35)', ui: '#dff4ff' },
}
const TILT = 0.78
const CAM: Cam = { x: 0, y: 0, tilt: TILT }
const wx = (px: number) => px - W / 2, wy = (py: number) => (py - H / 2) / TILT
let WALL_BOT = 300 // the hollow's far wall: strata from the top of the frame down to here, then the nest floor

function billows(ctx: CanvasRenderingContext2D, y: number, r: number, col: string, hi: string, jitter: number) {
  // one stratum's top edge: a row of pressed cloud puffs, lit from above
  for (let x = -r; x < W + r; x += r * (0.9 + rnd() * 0.5)) {
    const yy = y + (rnd() - 0.5) * jitter, rr = r * (0.7 + rnd() * 0.6)
    const g = ctx.createRadialGradient(x - rr * 0.2, yy - rr * 0.45, rr * 0.1, x, yy, rr)
    g.addColorStop(0, hi); g.addColorStop(0.55, col); g.addColorStop(1, col)
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, yy, rr * 1.25, rr, 0, 0, Math.PI * 2); ctx.fill()
  }
}

function silt(ctx: CanvasRenderingContext2D, m: Mood) {
  const P = PAL[m]
  ctx.fillStyle = P.void; ctx.fillRect(0, 0, W, H)
  seed = 31
  // far wall: fresh, fat billows up top, pressed thinner + denser + darker going down (the column compacts)
  const bands = P.wall.length
  let y = -10
  for (let i = 0; i < bands; i++) {
    const th = 62 - i * 6.5, r = 30 - i * 3.1
    const col = P.wall[i], next = P.wall[Math.min(bands - 1, i + 1)]
    const g = ctx.createLinearGradient(0, y, 0, y + th + r); g.addColorStop(0, col); g.addColorStop(1, next)
    ctx.fillStyle = g; ctx.fillRect(0, y, W, th + r * 2)
    billows(ctx, y, Math.max(6, r), col, lighten(col.length === 7 ? col : '#888888', i < 2 ? 0.35 : 0.15), 6 + r * 0.3)
    // pressed seam under each stratum
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.beginPath()
    for (let x = 0; x <= W; x += 6) ctx.lineTo(x, y + th + Math.sin(x * 0.04 + i) * 2.5); ctx.stroke()
    if (P.vein && i > 1) { // amber: the dross glows in the seams
      ctx.save(); ctx.strokeStyle = P.vein; ctx.globalAlpha = 0.25 + i * 0.06; ctx.lineWidth = 1.3; ctx.shadowBlur = 10; ctx.shadowColor = P.vein; ctx.beginPath()
      for (let x = 0; x <= W; x += 6) ctx.lineTo(x, y + th + 1 + Math.sin(x * 0.05 + i * 2) * 2.2); ctx.stroke(); ctx.restore()
    }
    y += th
    if (y > WALL_BOT) break
  }
  // the nest floor: compacted silt, pressed puffs flattened into plates
  const fg = ctx.createLinearGradient(0, WALL_BOT - 20, 0, H); fg.addColorStop(0, P.floor[0]); fg.addColorStop(1, P.floor[1])
  ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(0, WALL_BOT + 10)
  for (let x = 0; x <= W; x += 10) ctx.lineTo(x, WALL_BOT + Math.sin(x * 0.03) * 8 + 4)
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill()
  seed = 47
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W, yy = WALL_BOT + rnd() * (H - WALL_BOT), s = 8 + rnd() * 26 * (0.5 + (yy - WALL_BOT) / (H - WALL_BOT))
    ctx.fillStyle = P.lumpLo; ctx.beginPath(); ctx.ellipse(x + 2, yy + 2, s, s * 0.35, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = P.lumpHi; ctx.beginPath(); ctx.ellipse(x, yy, s, s * 0.32, 0, Math.PI, Math.PI * 2); ctx.fill()
  }
  if (P.vein) { // amber: cracks in the floor where dross light leaks up
    seed = 59; ctx.save(); ctx.strokeStyle = P.vein; ctx.shadowColor = P.vein; ctx.shadowBlur = 12; ctx.lineCap = 'round'
    for (let i = 0; i < 16; i++) {
      let x = rnd() * W, yy = WALL_BOT + 30 + rnd() * (H - WALL_BOT - 60); ctx.globalAlpha = 0.25 + rnd() * 0.35; ctx.lineWidth = 0.8 + rnd() * 1.4
      ctx.beginPath(); ctx.moveTo(x, yy); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 40; yy += (rnd() - 0.3) * 12; ctx.lineTo(x, yy) } ctx.stroke()
    }
    ctx.restore()
  }
  // haze where wall meets floor
  const hz = ctx.createLinearGradient(0, WALL_BOT - 50, 0, WALL_BOT + 60); hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(0.5, P.wall[bands - 2] + '66'); hz.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = hz; ctx.fillRect(0, WALL_BOT - 50, W, 110)
}

function overhead(ctx: CanvasRenderingContext2D, m: Mood) {
  const P = PAL[m]
  // the fresher layer, hinted above the top edge: a bright seam with seeds glinting in it (where the matches are)
  const g = ctx.createLinearGradient(0, 0, 0, 70); g.addColorStop(0, P.fresh + (m === 'A' ? '30' : '70')); g.addColorStop(1, P.fresh + '00')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 70)
  seed = 71
  const els: Element[] = ['mana', 'storm', 'earth', 'water']
  for (let i = 0; i < 14; i++) {
    const x = rnd() * W, y = 4 + rnd() * 34, e = els[i % 4]
    ctx.save(); ctx.globalAlpha = m === 'A' ? 0.5 : 0.85; ctx.fillStyle = ELEM_COLOR[e]; ctx.shadowBlur = 10; ctx.shadowColor = ELEM_COLOR[e]
    ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.2, -2.2, 4.4, 4.4); ctx.restore()
  }
  if (P.shaft) {
    // light filtering down through the strata (canon flag: the Silt is 'lightless' in voranyx.md)
    ctx.save(); ctx.globalCompositeOperation = 'screen'
    seed = 83
    for (let i = 0; i < 5; i++) {
      const x0 = 30 + rnd() * (W - 60), w0 = 14 + rnd() * 26, sk = 40 + rnd() * 50, len = 380 + rnd() * 260
      const sg = ctx.createLinearGradient(0, 0, 0, len); sg.addColorStop(0, P.shaft + '00'); sg.addColorStop(0.15, P.shaft); sg.addColorStop(1, P.shaft + '00')
      ctx.globalAlpha = P.shaftA * (0.6 + rnd() * 0.7); ctx.fillStyle = sg; ctx.filter = 'blur(6px)'
      ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 + w0, 0); ctx.lineTo(x0 + w0 * 2.6 + sk, len); ctx.lineTo(x0 + sk, len); ctx.closePath(); ctx.fill()
    }
    ctx.filter = 'none'; ctx.restore()
  }
  // drifting motes (fine silt falling from the fresher layer)
  seed = 97
  for (let i = 0; i < 90; i++) { const x = rnd() * W, y = rnd() * H, s = 0.5 + rnd() * 1.3; ctx.globalAlpha = 0.08 + rnd() * 0.25 * (1 - y / H); ctx.fillStyle = P.mote; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill() }
  ctx.globalAlpha = 1
}

function hollow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, m: Mood, glow?: string) {
  const P = PAL[m], ry = rx * TILT * 0.62
  ctx.save()
  const g = ctx.createRadialGradient(x, y + ry * 0.2, 2, x, y, rx)
  g.addColorStop(0, P.hollow); g.addColorStop(0.75, P.hollow); g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill()
  if (glow) { const gg = ctx.createRadialGradient(x, y, 2, x, y, rx * 0.9); gg.addColorStop(0, glow + '30'); gg.addColorStop(1, glow + '00'); ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill() }
  // the near rim catches the light (far rim in shadow), plus pressed layer lines on the inner wall
  ctx.strokeStyle = P.rim; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, rx * 0.92, ry * 0.92, 0, 0.15, Math.PI - 0.15); ctx.stroke()
  ctx.globalAlpha = 0.35; ctx.lineWidth = 1
  for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.ellipse(x, y - k * 3, rx * (0.92 - k * 0.06), ry * (0.9 - k * 0.07), 0, Math.PI + 0.25, Math.PI * 2 - 0.25); ctx.stroke() }
  ctx.restore()
}

// ── the objects (icons) ─ every one is drawn centred at (0,0) at size s, so the frames and the icon tiles share them
type Draw = (ctx: CanvasRenderingContext2D, s: number, m: Mood, v: 1 | 2) => void
const OBJ: Record<string, Draw> = {
  dive(ctx, s, m, v) {
    const P = PAL[m], fr = P.fresh
    if (v === 1) {
      // a well opening UP: a hole in the silt with the fresher layer's light pouring back down it, rings of pressed layers
      for (let k = 4; k >= 0; k--) { ctx.fillStyle = k % 2 ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.ellipse(0, 0, s * (0.5 + k * 0.1), s * (0.5 + k * 0.1) * 0.62, 0, 0, Math.PI * 2); ctx.fill() }
      const g = ctx.createRadialGradient(0, -s * 0.05, 1, 0, 0, s * 0.5); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, fr); g.addColorStop(1, PAL[m].ui + '00')
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.5, s * 0.31, 0, 0, Math.PI * 2); ctx.fill()
      // the beam climbing out of it
      const bg = ctx.createLinearGradient(0, 0, 0, -s * 2.2); bg.addColorStop(0, fr + 'aa'); bg.addColorStop(1, fr + '00')
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = bg; ctx.filter = 'blur(4px)'
      ctx.beginPath(); ctx.moveTo(-s * 0.32, 0); ctx.lineTo(s * 0.32, 0); ctx.lineTo(s * 0.18, -s * 2.2); ctx.lineTo(-s * 0.18, -s * 2.2); ctx.closePath(); ctx.fill(); ctx.restore()
      seed = 5; ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { ctx.globalAlpha = 0.5 + rnd() * 0.5; ctx.beginPath(); ctx.arc((rnd() - 0.5) * s * 0.4, -rnd() * s * 1.6, 1 + rnd(), 0, 7); ctx.fill() } ctx.globalAlpha = 1
    } else {
      // a pool of fresh, unpressed cloud welling up through the floor: soft billows, ripple rings, seeds rising off it
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 0.62); g.addColorStop(0, fr); g.addColorStop(0.6, fr + '66'); g.addColorStop(1, fr + '00')
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.62, s * 0.4, 0, 0, Math.PI * 2); ctx.fill()
      seed = 9; for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, d = rnd() * s * 0.3; ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d * 0.6, s * 0.12, s * 0.07, 0, 0, 7); ctx.fill() }
      ctx.strokeStyle = fr; for (let k = 1; k <= 3; k++) { ctx.globalAlpha = 0.6 / k; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, 0, s * (0.45 + k * 0.12), s * (0.45 + k * 0.12) * 0.62, 0, 0, 7); ctx.stroke() }
      ctx.globalAlpha = 1; const els: Element[] = ['mana', 'storm', 'earth', 'water']
      els.forEach((e, i) => { ctx.save(); ctx.fillStyle = ELEM_COLOR[e]; ctx.shadowBlur = 8; ctx.shadowColor = ELEM_COLOR[e]; ctx.translate((i - 1.5) * s * 0.2, -s * (0.35 + (i % 2) * 0.25)); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.5, -2.5, 5, 5); ctx.restore() })
    }
  },
  wheel(ctx, s, m, v) {
    const els: Element[] = ['mana', 'storm', 'earth', 'water']
    ctx.save(); ctx.scale(1, 0.7)
    if (v === 1) {
      // a groove cut into the compacted floor: dark channel, element light pooled in each spoke
      ctx.lineCap = 'round'
      const groove = (path: () => void, w: number) => { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = w + 3; path(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.save(); ctx.translate(0, w * 0.5); path(); ctx.stroke(); ctx.restore() }
      groove(() => { ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 7) }, 4); groove(() => { ctx.beginPath(); ctx.arc(0, 0, s * 0.2, 0, 7) }, 3)
      els.forEach((e, i) => { const a = Math.PI / 4 + i * Math.PI / 2; ctx.strokeStyle = ELEM_COLOR[e]; ctx.shadowBlur = 10; ctx.shadowColor = ELEM_COLOR[e]; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.1, Math.sin(a) * s * 0.1); ctx.lineTo(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5); ctx.stroke(); ctx.shadowBlur = 0 })
    } else {
      // a ring of grazed hollows: four element hollows on the rim joined by trails, the niche start at the centre
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, 7); ctx.stroke(); ctx.setLineDash([])
      els.forEach((e, i) => { const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a) * s * 0.42, y = Math.sin(a) * s * 0.42
        ctx.strokeStyle = ELEM_COLOR[e] + '88'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke()
        const g = ctx.createRadialGradient(x, y, 1, x, y, s * 0.13); g.addColorStop(0, ELEM_COLOR[e]); g.addColorStop(1, ELEM_COLOR[e] + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s * 0.13, 0, 7); ctx.fill()
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(x, y, s * 0.05, 0, 7); ctx.fill() })
      ctx.fillStyle = '#dfe8f0'; ctx.shadowBlur = 10; ctx.shadowColor = '#dfe8f0'; ctx.beginPath(); ctx.arc(0, 0, s * 0.05, 0, 7); ctx.fill()
    }
    ctx.restore()
  },
  memorial(ctx, s, m, v) {
    const els: Element[] = ['storm', 'mana', 'earth', 'water', 'mana']
    if (v === 1) {
      // five stones of pressed silt (you can see the layers in them), each lit at its seam in its serpent's colour
      const at: [number, number, number][] = [[0, -0.12, 0.3], [-0.3, 0.02, 0.24], [0.3, 0.04, 0.25], [-0.17, 0.2, 0.2], [0.18, 0.22, 0.19]]
      at.sort((a, b) => a[1] - b[1]).forEach(([x, y, h], i) => {
        const X = x * s, Y = y * s, w = h * s * 0.75, hh = h * s
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(X + 3, Y + 2, w * 0.7, hh * 0.22, 0, 0, 7); ctx.fill()
        const g = ctx.createLinearGradient(X - w / 2, 0, X + w / 2, 0); g.addColorStop(0, PAL[m].wall[2]); g.addColorStop(1, PAL[m].wall[6])
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X - w / 2, Y); ctx.lineTo(X - w * 0.42, Y - hh * 0.8); ctx.quadraticCurveTo(X, Y - hh * 1.15, X + w * 0.42, Y - hh * 0.8); ctx.lineTo(X + w / 2, Y); ctx.closePath(); ctx.fill()
        ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(X - w * 0.45, Y - hh * 0.2 * k); ctx.lineTo(X + w * 0.45, Y - hh * 0.2 * k + 1); ctx.stroke() }
        const c = ELEM_COLOR[els[i]]; ctx.strokeStyle = c; ctx.shadowBlur = 8; ctx.shadowColor = c; ctx.lineWidth = 1.4
        ctx.beginPath(); ctx.moveTo(X - w * 0.3, Y - hh * 0.42); ctx.lineTo(X + w * 0.3, Y - hh * 0.42); ctx.stroke(); ctx.shadowBlur = 0
      })
    } else {
      // a cairn: the five stacked, biggest (best peak) at the bottom, each layer a fallen serpent's light
      for (let i = 0; i < 5; i++) {
        const w = s * (0.62 - i * 0.09), y = s * (0.3 - i * 0.15), c = ELEM_COLOR[els[i]]
        const g = ctx.createLinearGradient(0, y - s * 0.08, 0, y + s * 0.06); g.addColorStop(0, PAL[m].wall[2]); g.addColorStop(1, PAL[m].wall[7])
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, y, w / 2, s * 0.075, 0, 0, 7); ctx.fill()
        ctx.strokeStyle = c; ctx.globalAlpha = 0.8; ctx.shadowBlur = 8; ctx.shadowColor = c; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(0, y + 1, w / 2 - 2, s * 0.06, 0, 0.2, Math.PI - 0.2); ctx.stroke(); ctx.shadowBlur = 0; ctx.globalAlpha = 1
      }
    }
  },
  hatch(ctx, s, m, v) {
    const P = PAL[m]
    ctx.save(); ctx.scale(1, 0.66)
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.5); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 7); ctx.fill()
    ctx.strokeStyle = P.rim; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0.2, Math.PI - 0.2); ctx.stroke()
    if (v === 1) {
      // an empty cup in the silt with four seed motes settled in it: one of each colour, waiting for the first bite
      const els: Element[] = ['mana', 'storm', 'earth', 'water']
      els.forEach((e, i) => { const a = i * Math.PI / 2 + 0.5; ctx.save(); ctx.fillStyle = ELEM_COLOR[e]; ctx.shadowBlur = 10; ctx.shadowColor = ELEM_COLOR[e]; ctx.translate(Math.cos(a) * s * 0.2, Math.sin(a) * s * 0.2); ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -3, 6, 6); ctx.restore() })
    } else {
      // the blank thread itself, curled small and pale in the cup (elementless until it eats)
      ctx.strokeStyle = '#dfe8f0'; ctx.shadowBlur = 10; ctx.shadowColor = '#dfe8f0'; ctx.lineCap = 'round'; ctx.lineWidth = s * 0.05
      ctx.beginPath(); for (let t = 0; t < 9; t += 0.15) { const r = s * 0.03 + t * s * 0.025; ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r) } ctx.stroke()
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(Math.cos(9) * s * 0.255, Math.sin(9) * s * 0.255, s * 0.045, 0, 7); ctx.fill()
    }
    ctx.restore()
  },
  settings(ctx, s, m, v) {
    const P = PAL[m]
    if (v === 1) {
      // a flat pebble of pressed silt with a cog pressed into its face
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(3, 4, s * 0.42, s * 0.3, 0, 0, 7); ctx.fill()
      const g = ctx.createRadialGradient(-s * 0.12, -s * 0.12, 1, 0, 0, s * 0.45); g.addColorStop(0, P.wall[2]); g.addColorStop(1, P.wall[6]); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.3, 0, 0, 7); ctx.fill()
      ctx.save(); ctx.scale(1, 0.72); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = s * 0.05
      ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? s * 0.2 : s * 0.26; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.closePath(); ctx.stroke()
      ctx.beginPath(); ctx.arc(0, 0, s * 0.08, 0, 7); ctx.stroke()
      ctx.strokeStyle = P.ui; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.shadowBlur = 6; ctx.shadowColor = P.ui; ctx.beginPath(); ctx.arc(0, 0, s * 0.08, 0, 7); ctx.stroke(); ctx.restore()
    } else {
      // six dross pebbles set in a ring around a lit mote: a cog made of the floor's own leftovers
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a) * s * 0.28, y = Math.sin(a) * s * 0.2
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 2, s * 0.1, s * 0.07, a, 0, 7); ctx.fill()
        const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, s * 0.11); g.addColorStop(0, P.wall[1]); g.addColorStop(1, P.wall[5]); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, s * 0.1, s * 0.07, a, 0, 7); ctx.fill() }
      ctx.fillStyle = P.ui; ctx.shadowBlur = 12; ctx.shadowColor = P.ui; ctx.beginPath(); ctx.arc(0, 0, s * 0.06, 0, 7); ctx.fill()
    }
  },
  points(ctx, s, m, v) {
    const P = PAL[m], c = v === 1 ? '#e8feff' : P.ui
    if (v === 1) {
      // a faceted seed crystal: the diamond every seed already is, cut and lit
      const d = s * 0.36; ctx.shadowBlur = 16; ctx.shadowColor = P.ui
      const faces: [number, number][][] = [[[0, -d], [-d * 0.7, 0], [0, 0]], [[0, -d], [d * 0.7, 0], [0, 0]], [[-d * 0.7, 0], [0, d], [0, 0]], [[d * 0.7, 0], [0, d], [0, 0]]]
      const sh = [0.85, 0.55, 0.35, 0.2]
      faces.forEach((f, i) => { ctx.fillStyle = lighten(P.ui.length === 7 ? P.ui : '#37e6ff', sh[i]); ctx.globalAlpha = 0.95; ctx.beginPath(); f.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill() })
      ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -d); ctx.lineTo(d * 0.7, 0); ctx.lineTo(0, d); ctx.lineTo(-d * 0.7, 0); ctx.closePath(); ctx.stroke()
    } else {
      // a mote pressed into a diamond of silt: the outline holds layers, the light sits in the middle
      const d = s * 0.36; ctx.fillStyle = P.wall[4]; ctx.beginPath(); ctx.moveTo(0, -d); ctx.lineTo(d * 0.75, 0); ctx.lineTo(0, d); ctx.lineTo(-d * 0.75, 0); ctx.closePath(); ctx.fill()
      ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(-d, k * d * 0.25); ctx.lineTo(d, k * d * 0.25 + 2); ctx.stroke() } ctx.restore()
      ctx.strokeStyle = c; ctx.lineWidth = 1.3; ctx.shadowBlur = 8; ctx.shadowColor = c; ctx.stroke()
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, s * 0.06, 0, 7); ctx.fill()
    }
  },
}
// element marks (placeholder glyphs, NOT canon sigils): mana spark / storm fork / earth mound / water wave
function elementMark(ctx: CanvasRenderingContext2D, s: number, e: Element, v: 1 | 2, m: Mood) {
  const c = ELEM_COLOR[e], r = s * 0.22
  const glyph = () => {
    ctx.beginPath()
    if (e === 'mana') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.28 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) } ctx.closePath() }
    if (e === 'storm') { ctx.moveTo(r * 0.25, -r); ctx.lineTo(-r * 0.4, r * 0.05); ctx.lineTo(r * 0.1, r * 0.05); ctx.lineTo(-r * 0.25, r) }
    if (e === 'earth') { ctx.moveTo(-r, r * 0.6); ctx.lineTo(-r * 0.25, -r * 0.5); ctx.lineTo(r * 0.1, 0); ctx.lineTo(r * 0.4, -r * 0.25); ctx.lineTo(r, r * 0.6); ctx.closePath() }
    if (e === 'water') { for (let k = 0; k < 2; k++) { const y = (k - 0.5) * r * 0.8; ctx.moveTo(-r, y); ctx.bezierCurveTo(-r * 0.5, y - r * 0.5, 0, y + r * 0.5, r * 0.5, y); ctx.quadraticCurveTo(r * 0.75, y - r * 0.25, r, y) } }
  }
  const filled = e === 'mana' || e === 'earth'
  if (v === 1) {
    // flat light glyph inside a seed diamond
    const d = s * 0.38; ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.shadowBlur = 10; ctx.shadowColor = c
    ctx.beginPath(); ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0); ctx.closePath(); ctx.stroke()
    glyph(); if (filled) { ctx.fillStyle = c; ctx.fill() } else { ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke() }
  } else {
    // pressed into a silt disc: the glyph is a cut, the colour glows up from inside the cut
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(2, 3, s * 0.38, s * 0.3, 0, 0, 7); ctx.fill()
    const g = ctx.createRadialGradient(-s * 0.1, -s * 0.1, 1, 0, 0, s * 0.4); g.addColorStop(0, PAL[m].wall[2]); g.addColorStop(1, PAL[m].wall[6]); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.38, s * 0.3, 0, 0, 7); ctx.fill()
    ctx.save(); ctx.scale(1, 0.8); glyph(); ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke()
    ctx.strokeStyle = c; ctx.lineWidth = 1.6; ctx.shadowBlur = 8; ctx.shadowColor = c; ctx.stroke(); ctx.restore()
  }
  ctx.shadowBlur = 0
}
// shed-stage badges: hatchling / ridged / marked / glowing / radiant (signed words), one escalating ornament per stage
function shedBadge(ctx: CanvasRenderingContext2D, s: number, stage: number, v: 1 | 2, el: Element = 'water') {
  const c = ELEM_COLOR[el], r = s * 0.3
  if (v === 1) {
    // a diamond plate that gains a layer each shed
    const plate = (k: number, a: number) => { const d = r * (1 - k * 0.2); ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0); ctx.closePath() }
    if (stage >= 4) { ctx.shadowBlur = stage === 5 ? 22 : 12; ctx.shadowColor = c }
    plate(0, 1); ctx.fillStyle = '#10182a'; ctx.fill(); ctx.strokeStyle = stage === 1 ? '#dfe8f0' : c; ctx.lineWidth = 1.5; ctx.stroke(); ctx.shadowBlur = 0
    if (stage >= 2) for (let k = 1; k <= 2; k++) { plate(k, 0.9); ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.stroke() } // ridges
    if (stage >= 3) { ctx.globalAlpha = 1; ctx.fillStyle = lighten(c, 0.5); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 2, 0, 7); ctx.fill() } } // markings
    if (stage >= 4) { plate(2.2, 1); ctx.fillStyle = lighten(c, 0.3); ctx.shadowBlur = 10; ctx.shadowColor = c; ctx.fill(); ctx.shadowBlur = 0 } // glow core
    if (stage === 5) { ctx.globalAlpha = 0.8; ctx.strokeStyle = lighten(c, 0.6); ctx.lineWidth = 1.2; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05); ctx.lineTo(Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45); ctx.stroke() } }
    ctx.globalAlpha = 1
  } else {
    // a little curled serpent segment that bulks up and lights up each shed
    const thick = s * (0.04 + stage * 0.014)
    if (stage >= 4) { ctx.shadowBlur = stage === 5 ? 20 : 10; ctx.shadowColor = c }
    ctx.strokeStyle = stage === 1 ? '#dfe8f0' : c; ctx.lineCap = 'round'; ctx.lineWidth = thick
    ctx.beginPath(); for (let t = 0; t < 8.5; t += 0.12) { const rr = s * 0.04 + t * s * 0.03; ctx.lineTo(Math.cos(t) * rr, Math.sin(t) * rr) } ctx.stroke(); ctx.shadowBlur = 0
    if (stage >= 2) { ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; for (let t = 2; t < 8.5; t += 0.55) { const rr = s * 0.04 + t * s * 0.03, nx = Math.cos(t), ny = Math.sin(t); ctx.beginPath(); ctx.moveTo(nx * (rr - thick / 2), ny * (rr - thick / 2)); ctx.lineTo(nx * (rr + thick / 2), ny * (rr + thick / 2)); ctx.stroke() } }
    if (stage >= 3) { ctx.fillStyle = lighten(c, 0.75); for (let t = 3; t < 8.5; t += 1.1) { const rr = s * 0.04 + t * s * 0.03; ctx.beginPath(); ctx.arc(Math.cos(t) * rr, Math.sin(t) * rr, thick * 0.18, 0, 7); ctx.fill() } }
    if (stage === 5) { ctx.globalAlpha = 0.35; const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.48); g.addColorStop(0, lighten(c, 0.6)); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 0.48, 0, 7); ctx.fill(); ctx.globalAlpha = 1 }
  }
}

// ════════ 12-11 FINAL pass: amber den (T2), Dive = a cloud tunnel the Voranyx bored themselves (3 variants) ════════
type TV = 1 | 2 | 3 // 1 BORE (spiral-carved mouth) / 2 GAZE (the awake serpent's head points in) / 3 DRAUGHT (seed motes drawn into it)
const AM = PAL.A
const ELS: Element[] = ['mana', 'storm', 'earth', 'water']

// the tunnel mouth seen from the nest camera: a round bore in the packed floor. Deeper rings sit lower on screen
// (the near lip hides them), spiral carve grooves wind down the far wall, dross light at the lip, dark at depth.
function tunnel(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, v: TV) {
  const ry = rx * 0.6
  ctx.save()
  // tap halo: a slow breathing ring round the lip (one frame), the 'this is a button' cue
  for (const [k, a] of [[1.32, 0.5], [1.55, 0.22]] as const) { ctx.strokeStyle = AM.ui; ctx.globalAlpha = a; ctx.lineWidth = 1.4; ctx.shadowBlur = 14; ctx.shadowColor = AM.vein!; ctx.beginPath(); ctx.ellipse(x, y, rx * k, ry * k, 0, 0, 7); ctx.stroke() }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0
  if (v === 1) {
    // carve marks on the floor round the mouth: the spiral the boring left, winding in
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineCap = 'round'
    for (let a0 = 0; a0 < 6.28; a0 += 6.28 / 7) { ctx.lineWidth = 2.4; ctx.beginPath(); for (let t = 0; t < 1.6; t += 0.05) { const r = 1.42 - t * 0.22; ctx.lineTo(x + Math.cos(a0 + t) * rx * r, y + Math.sin(a0 + t) * ry * r) } ctx.stroke()
      ctx.strokeStyle = 'rgba(255,190,120,0.18)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let t = 0; t < 1.6; t += 0.05) { const r = 1.42 - t * 0.22; ctx.lineTo(x + Math.cos(a0 + t) * rx * r, y + Math.sin(a0 + t) * ry * r + 1.6) } ctx.stroke(); ctx.strokeStyle = 'rgba(0,0,0,0.55)' }
  }
  // the lip: packed cloud pushed up round the bore, lit from the dross
  seed = 211
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28, r = 1.08 + rnd() * 0.06, px = x + Math.cos(a) * rx * r, py = y + Math.sin(a) * ry * r, s = rx * (0.14 + rnd() * 0.06)
    const g = ctx.createRadialGradient(px, py - s * 0.4, 1, px, py, s * 1.3); g.addColorStop(0, '#6a4532'); g.addColorStop(1, '#2a1a14'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, s * 1.3, s * 0.7, 0, 0, 7); ctx.fill() }
  // the bore itself
  ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.clip()
  ctx.fillStyle = '#050201'; ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2)
  const N = 9
  for (let k = 0; k < N; k++) { const s = 1 - k * 0.1, dy = k * ry * 0.13, l = Math.max(0, 0.75 - k * 0.11)
    ctx.fillStyle = `rgba(${Math.round(110 * l)},${Math.round(66 * l)},${Math.round(40 * l)},1)`; ctx.beginPath(); ctx.ellipse(x, y + dy, rx * s, ry * s, 0, 0, 7); ctx.fill()
    ctx.fillStyle = k === N - 1 ? '#000' : `rgba(0,0,0,${0.35 + k * 0.05})`; ctx.beginPath(); ctx.ellipse(x, y + dy + ry * 0.08, rx * (s - 0.06), ry * (s - 0.07), 0, 0, 7); ctx.fill() }
  // the deep end: a faint warm glint far down (it leads somewhere), plus the strata showing in the far wall
  const dg = ctx.createRadialGradient(x, y + ry * 0.95, 1, x, y + ry * 0.95, rx * 0.35); dg.addColorStop(0, 'rgba(255,170,80,0.35)'); dg.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = dg; ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2)
  // spiral carve grooves down the far wall (helix): a ring at depth d, angle advancing with depth
  const grooves = v === 2 ? 2 : 3
  for (let gI = 0; gI < grooves; gI++) {
    ctx.lineCap = 'round'
    for (const [col, w, off] of [['rgba(0,0,0,0.7)', v === 1 ? 3 : 2, 0], ['rgba(255,200,140,0.32)', 0.9, -1.4]] as const) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); let first = true
      for (let t = 0; t < 1; t += 0.006) { const k = t * (N - 1), s = 1 - k * 0.1 - 0.02, dy = k * ry * 0.13, a = gI * 6.28 / grooves + t * 6.28 * 2.2
        if (Math.sin(a) > 0.15) { first = true; continue } // only the far wall (upper arc) is in view
        const px = x + Math.cos(a) * rx * s, py = y + dy + Math.sin(a) * ry * s + off
        if (first) { ctx.moveTo(px, py); first = false } else ctx.lineTo(px, py) }
      ctx.stroke() }
  }
  if (v === 3) {
    // motes carried on down the bore by the draught, shrinking with depth
    seed = 223; for (let i = 0; i < 16; i++) { const k = rnd() * (N - 1), s = 1 - k * 0.1, a = Math.PI + rnd() * Math.PI, e = ELS[i % 4]
      ctx.save(); ctx.globalAlpha = 0.9 - k * 0.09; ctx.fillStyle = ELEM_COLOR[e]; ctx.shadowBlur = 6; ctx.shadowColor = ELEM_COLOR[e]; ctx.translate(x + Math.cos(a) * rx * s * 0.7, y + k * ry * 0.13 + Math.sin(a) * ry * s * 0.7); ctx.rotate(Math.PI / 4); const d = 2.4 * s; ctx.fillRect(-d, -d, 2 * d, 2 * d); ctx.restore() }
  }
  ctx.restore()
  // lit inner rim (far side catches the dross, near side in shadow) + hairline dross cracks running off the lip
  ctx.strokeStyle = AM.vein!; ctx.shadowBlur = 12; ctx.shadowColor = AM.vein!; ctx.lineWidth = 2; ctx.globalAlpha = 0.85
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI + 0.1, Math.PI * 2 - 0.1); ctx.stroke()
  ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0.2, Math.PI - 0.2); ctx.stroke()
  seed = 233; ctx.lineWidth = 1; ctx.globalAlpha = 0.5
  for (let i = 0; i < 8; i++) { const a = rnd() * 6.28; let px = x + Math.cos(a) * rx * 1.12, py = y + Math.sin(a) * ry * 1.12; ctx.beginPath(); ctx.moveTo(px, py); for (let k = 0; k < 3; k++) { px += Math.cos(a) * (8 + rnd() * 8) + (rnd() - 0.5) * 6; py += Math.sin(a) * (5 + rnd() * 5); ctx.lineTo(px, py) } ctx.stroke() }
  ctx.restore()
  if (v === 3) draught(ctx, x, y, rx, ry)
}
// a draught pulling seed motes off the den floor in a slow spiral and down into the bore
function draught(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.save()
  // the current itself: two faint warm ribbons spiralling in
  for (let r0 = 0; r0 < 2; r0++) { ctx.strokeStyle = AM.fresh; ctx.globalAlpha = 0.13; ctx.lineWidth = 7; ctx.filter = 'blur(3px)'; ctx.beginPath()
    for (let t = 0; t < 1; t += 0.01) { const a = r0 * Math.PI + 1.2 + t * 5.2, r = 2.6 - t * 1.75; ctx.lineTo(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r) } ctx.stroke() }
  ctx.filter = 'none'
  seed = 241
  for (let i = 0; i < 34; i++) { const e = ELS[i % 4], t = rnd(), lane = rnd() * 6.28, a = lane + t * 4.6, r = 2.9 - t * 2.0
    const px = x + Math.cos(a) * rx * r, py = y + Math.sin(a) * ry * r, col = i % 3 === 0 ? AM.mote : ELEM_COLOR[e]
    // a short tail back along the spiral
    ctx.strokeStyle = col; ctx.globalAlpha = 0.35; ctx.lineWidth = 1.1; ctx.beginPath(); for (let q = 0; q < 6; q++) { const tt = t - q * 0.025, aa = lane + tt * 4.6, rr = 2.9 - tt * 2.0; ctx.lineTo(x + Math.cos(aa) * rx * rr, y + Math.sin(aa) * ry * rr) } ctx.stroke()
    ctx.save(); ctx.globalAlpha = 0.95; ctx.fillStyle = col; ctx.shadowBlur = 8; ctx.shadowColor = col; ctx.translate(px, py); ctx.rotate(Math.PI / 4); const d = 1.6 + (1 - t) * 1.6; ctx.fillRect(-d, -d, 2 * d, 2 * d); ctx.restore() }
  ctx.restore()
}

// the name written in light on the floor: cut first (dark), then the dross light fills the cut; squashed into the floor's plane
function floorName(ctx: CanvasRenderingContext2D, name: string, x: number, y: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.64)
  ctx.font = '600 40px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; (ctx as unknown as { letterSpacing: string }).letterSpacing = '8px'
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillText(name, 2, 4)
  ctx.shadowColor = AM.vein!; ctx.shadowBlur = 26; ctx.fillStyle = '#ffcf8a'; ctx.fillText(name, 0, 0)
  ctx.shadowBlur = 8; ctx.fillStyle = '#fff1d6'; ctx.fillText(name, 0, 0)
  ctx.restore()
}
// a mark lying in the floor's plane (glyph, badge)
function flat(ctx: CanvasRenderingContext2D, x: number, y: number, f: () => void) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.72); f(); ctx.restore() }

// layout of the final home frame (390x844 portrait)
const HOME = { name: 252, sleeper: { x: 92, y: 400 }, hatch: { x: 300, y: 404 }, awake: { x: 195, y: 500 }, dive: { x: 195, y: 656 }, wheel: { x: 66, y: 772 }, mem: { x: 322, y: 776 }, gear: { x: 352, y: 72 } }
function homeFrame(cv: HTMLCanvasElement, v: TV) {
  cv.width = W * 2; cv.height = H * 2; cv.style.width = W + 'px'; cv.style.height = H + 'px'
  const ctx = cv.getContext('2d')!; ctx.scale(2, 2)
  WALL_BOT = 212
  silt(ctx, 'A')
  const m: Mood = 'A'
  const { sleeper: SA, hatch: HS, awake: AW, dive: DV } = HOME
  hollow(ctx, AW.x, AW.y, 92, m, ELEM_COLOR.water); hollow(ctx, SA.x, SA.y, 66, m); hollow(ctx, HS.x, HS.y, 50, m)
  const rx = v === 2 ? 52 : v === 3 ? 58 : 64
  tunnel(ctx, DV.x, DV.y, rx, v)
  const C = (p: { x: number; y: number }, c: Omit<Coil, 'x' | 'y'>): Coil => ({ ...c, x: wx(p.x), y: wy(p.y) })
  drawCoil(ctx, C(SA, { el: 'storm', R: 34, rb: 7, turns: 1.7, rot: 2.1, cracks: true, dir: -1 }), CAM, 0)
  const awake = C(AW, { el: 'water', R: 46, rb: 9, turns: 1.9, rot: v === 2 ? Math.PI * 0.62 : 0.3, awake: true })
  if (v === 2) awake.reach = { x: wx(DV.x + 4), y: wy(DV.y - rx * 0.6 * 0.35) }
  drawCoil(ctx, awake, CAM, 0)
  ctx.save(); ctx.translate(HS.x, HS.y); OBJ.hatch(ctx, 74, m, 1); ctx.restore()
  // marks by each slot: element glyph (v1) + coil badge (v2) lying in the floor at the hollow's near rim
  flat(ctx, SA.x - 18, SA.y + 44, () => elementMark(ctx, 30, 'storm', 1, m)); flat(ctx, SA.x + 16, SA.y + 44, () => shedBadge(ctx, 30, 4, 2, 'storm'))
  // the name in light on the floor, flanked by Ossel's mark + coil badge
  floorName(ctx, 'Ossel', 195, HOME.name)
  flat(ctx, 72, HOME.name, () => elementMark(ctx, 46, 'water', 1, m)); flat(ctx, 318, HOME.name, () => shedBadge(ctx, 46, 3, 2, 'water'))
  ctx.save(); ctx.translate(HOME.wheel.x, HOME.wheel.y); OBJ.wheel(ctx, 78, m, 1); ctx.restore()
  ctx.save(); ctx.translate(HOME.mem.x, HOME.mem.y); OBJ.memorial(ctx, 98, m, 1); ctx.restore()
  ctx.save(); ctx.translate(HOME.gear.x, HOME.gear.y); OBJ.settings(ctx, 44, m, 1); ctx.restore()
  overhead(ctx, m)
  const vg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.25, W / 2, H * 0.55, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.7)')
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
}
// close-up tile of one tunnel variant (concept view, bigger)
function tunnelTile(cv: HTMLCanvasElement, v: TV) {
  const S = 290; cv.width = S * 2; cv.height = S * 2; cv.style.width = S + 'px'; cv.style.height = S + 'px'
  const ctx = cv.getContext('2d')!; ctx.scale(2, 2)
  ctx.save(); ctx.translate(-50, -(HOME.dive.y - S / 2 - 10)) // crop the same den around the dive
  WALL_BOT = 212; silt(ctx, 'A')
  ctx.restore()
  ctx.save(); ctx.translate(S / 2, S / 2 + 18); ctx.scale(1.55, 1.55)
  if (v === 2) {
    // the awake head reaching in from above
    const cam: Cam = { x: 0, y: 0, tilt: TILT }
    ctx.translate(-W / 2, -H / 2)
    const c: Coil = { x: 0, y: -156 / TILT, el: 'water', R: 46, rb: 9, turns: 1.9, rot: Math.PI * 0.62, awake: true, reach: { x: 4, y: -52 * 0.6 * 0.35 / TILT } }
    tunnel(ctx, W / 2, H / 2, 52, 2); drawCoil(ctx, c, cam, 0)
  } else tunnel(ctx, 0, 0, v === 3 ? 58 : 64, v)
  ctx.restore()
  const vg = ctx.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.75)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, S, S)
}

// memorial board, amber: the camera has turned to the five stones and come close; names written in light beside them
function memStone(ctx: CanvasRenderingContext2D, X: number, Y: number, hh: number, el: Element, open: boolean) {
  const w = hh * 0.75, c = ELEM_COLOR[el]
  ctx.save()
  if (open) { const g = ctx.createRadialGradient(X, Y - hh * 0.5, 2, X, Y - hh * 0.5, hh * 1.6); g.addColorStop(0, c + '40'); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y - hh * 0.5, hh * 1.6, 0, 7); ctx.fill() }
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(X + 5, Y + 2, w * 0.75, hh * 0.18, 0, 0, 7); ctx.fill()
  const g = ctx.createLinearGradient(X - w / 2, 0, X + w / 2, 0); g.addColorStop(0, AM.wall[1]); g.addColorStop(1, AM.wall[6])
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X - w / 2, Y); ctx.lineTo(X - w * 0.42, Y - hh * 0.8); ctx.quadraticCurveTo(X, Y - hh * 1.15, X + w * 0.42, Y - hh * 0.8); ctx.lineTo(X + w / 2, Y); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(X - w * 0.45, Y - hh * 0.17 * k); ctx.lineTo(X + w * 0.45, Y - hh * 0.17 * k + 1.5); ctx.stroke() }
  ctx.strokeStyle = c; ctx.shadowBlur = open ? 16 : 8; ctx.shadowColor = c; ctx.lineWidth = open ? 2.4 : 1.6
  ctx.beginPath(); ctx.moveTo(X - w * 0.32, Y - hh * 0.45); ctx.lineTo(X + w * 0.32, Y - hh * 0.45); ctx.stroke()
  ctx.restore()
}
function memFrame(cv: HTMLCanvasElement) {
  cv.width = W * 2; cv.height = H * 2; cv.style.width = W + 'px'; cv.style.height = H + 'px'
  const ctx = cv.getContext('2d')!; ctx.scale(2, 2)
  WALL_BOT = 96; silt(ctx, 'A'); overhead(ctx, 'A')
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, 0, W, H)
  const w = window as unknown as { __rows: { el: Element; sh: number }[]; __rowY: number[] }
  w.__rows.forEach((r, i) => {
    const y = w.__rowY[i]
    memStone(ctx, 52 + (i % 2) * 8, y + 26, 66 - i * 6, r.el, i === 1)
    flat(ctx, 344, y + 2, () => { if (r.sh >= 1) shedBadge(ctx, 38, r.sh, 2, r.el) })
    flat(ctx, 112, y - 3, () => elementMark(ctx, 26, r.el, 1, 'A'))
  })
  const vg = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.5, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
}
document.querySelectorAll<HTMLCanvasElement>('canvas[data-home]').forEach(cv => homeFrame(cv, Number(cv.dataset.home) as TV))
document.querySelectorAll<HTMLCanvasElement>('canvas[data-tun]').forEach(cv => tunnelTile(cv, Number(cv.dataset.tun) as TV))
document.querySelectorAll<HTMLCanvasElement>('canvas[data-mem]').forEach(memFrame)
;(window as unknown as { __done: boolean }).__done = true
