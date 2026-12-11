// M544 caverns: the in-run arena look of the life game (?lives=1 only; the arcade keeps its black + specks).
// Take C (Alex 12-11, docs/looks/m544-caverns-2026-12-11): the Voranyx Caverns floor, amber, scored with graze
// grooves that hold dross light, PRE-RENDERED into two repeating tiles (soft cloud masses + grooves/grains) and laid
// with one pattern fill each per frame. The EDGE is one sleeping Ancient coiled round the hollow, per the RULED brief
// athernyx CANON/design-briefs/voranyx-ancient.md: translucent light + mana thread (no scales, no plates), bands of
// every element worn soft, its first colour only at the crest, a stacked crest (the radiant head grown huge, rims of a
// thousand sheds), a long jaw, eyes shut, a slow light pulse down the body, and one eye that cracks open while a
// serpent's head is near its head. Its inner flank lies exactly on w.radius (the kill line, unchanged in the sim), so
// the body tightens with the ring as it closes.
import { ELEM_COLOR, lighten } from './serpent'
import { ARENA_R0, type Element } from './voranyx'

export const FLOOR_C = {
  base: '#35210f', puffs: ['rgba(255,170,80,0.10)', 'rgba(255,210,140,0.07)', 'rgba(20,10,4,0.28)'],
  groove: 'rgba(12,6,2,0.24)', lip: 'rgba(255,200,120,0.15)', seam: '#ff9d3a',
  wall: '#140a04', wallLit: '#8a5524', specks: '#ffd8a0',
}
export const ANCIENT_BR = 120 // world units: the Ancient's body radius (the concept's 78, LARGER per Alex 12-11)
export const HEAD_ANG = -0.32 // world angle its head rests at
export const HEAD_OFF = 1.35 // head centre this many body radii outside the kill line
export const HEAD_HALF_IN = 1.3 // the head's (and crest's) furthest reach toward the hollow, in body radii
export const PEEK_D = 900 // a serpent's head this close to its head: one eye cracks open
export const BODY_CORE = '#2b2236'
const FIRST: Element = 'mana' // its first colour (palette call, Jin's; canon only says "shows only at the crest")
const BAND_A = (5 * ANCIENT_BR) / ARENA_R0 // one worn colour band per ~5 body radii, anchored to the angle
const ELS: Element[] = ['mana', 'storm', 'earth', 'water']

// ── pure geometry (tested) ──────────────────────────────────────────────────────
// the inner turn's centre line, the outer turn's, and the head centre, for a ring of this radius
export function ancientGeom(radius: number) {
  const B = ANCIENT_BR
  return { inner: radius, centre: radius + B, outer: radius + 3.1 * B, head: radius + HEAD_OFF * B, headInner: radius + (HEAD_OFF - HEAD_HALF_IN) * B }
}
// the half-angle of the ring circle (radius rr, centred at the origin) within distance D of the camera at (cx, cy);
// 0 = none of it is near, PI = all of it
export function visibleHalfSpan(rr: number, cx: number, cy: number, D: number): number {
  const c = Math.hypot(cx, cy)
  if (c < 1e-6) return rr <= D ? Math.PI : (Math.abs(rr - c) <= D ? Math.PI : 0)
  const cos = (rr * rr + c * c - D * D) / (2 * rr * c)
  if (cos <= -1) return Math.PI
  if (cos > 1) return 0
  return Math.acos(cos)
}
export function bandElement(a: number): Element {
  const i = Math.floor(a / BAND_A)
  const h = Math.sin(i * 127.1 + 3.7) * 43758.5453
  return ELS[Math.floor((h - Math.floor(h)) * 4) % 4]
}
// eye opening eases toward 1 while a head is within PEEK_D of the Ancient's head, back to 0 after
export function easeEye(open: number, near: boolean, dt: number): number {
  const target = near ? 1 : 0
  const k = Math.min(1, dt * (near ? 1.6 : 2.4))
  return open + (target - open) * k
}

// ── the floor tiles (built once, client only) ──────────────────────────────────
const P_PUFF = 2600, S_PUFF = 0.12 // world period, px per world unit
const P_GROOVE = 1800, S_GROOVE = 0.62
type Tile = { c: HTMLCanvasElement; pat: CanvasPattern | null; scale: number }
let puffTile: Tile | null = null, grooveTile: Tile | null = null
const rng = (s0: number) => { let s = s0; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }
function wrapDraw(P: number, x: number, y: number, R: number, f: (x: number, y: number) => void) {
  for (const dx of [-P, 0, P]) for (const dy of [-P, 0, P]) {
    const xx = x + dx, yy = y + dy
    if (xx + R < 0 || xx - R > P || yy + R < 0 || yy - R > P) continue
    f(xx, yy)
  }
}
function buildTiles() {
  const F = FLOOR_C
  // soft cloud masses (low res: they are all gradient)
  {
    const n = Math.round(P_PUFF * S_PUFF), c = document.createElement('canvas'); c.width = c.height = n
    const g = c.getContext('2d')!; g.scale(S_PUFF, S_PUFF)
    const r = rng(91)
    for (let i = 0; i < 36; i++) {
      const x = r() * P_PUFF, y = r() * P_PUFF, R = 160 + r() * 520, col = F.puffs[i % 3]
      wrapDraw(P_PUFF, x, y, R, (xx, yy) => {
        const gr = g.createRadialGradient(xx, yy, 0, xx, yy, R)
        gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = gr; g.beginPath(); g.arc(xx, yy, R, 0, Math.PI * 2); g.fill()
      })
    }
    puffTile = { c, pat: null, scale: S_PUFF }
  }
  // graze grooves (a dark cut + a lit lip, some with dross light in the bottom) + suspended mana grains
  {
    const n = Math.round(P_GROOVE * S_GROOVE), c = document.createElement('canvas'); c.width = c.height = n
    const g = c.getContext('2d')!; g.scale(S_GROOVE, S_GROOVE); g.lineCap = 'round'
    const r = rng(17)
    for (let s = 0; s < 16; s++) {
      const cx = r() * P_GROOVE, cy = r() * P_GROOVE, R = 260 + r() * 900, a0 = r() * Math.PI * 2
      const len = 0.25 + r() * 0.4, lanes = 3 + Math.floor(r() * 4), gap = 26 + r() * 10, wdt = 12 + r() * 6
      const seams: [number, number][] = []
      for (let l = 0; l < lanes; l++) seams.push(r() < 0.35 ? [0.2, 0.4 + r() * 0.5] : [0, 0])
      wrapDraw(P_GROOVE, cx, cy, R + lanes * gap + 20, (bx, by) => {
        for (let l = 0; l < lanes; l++) {
          const rr = R + l * gap
          g.strokeStyle = F.groove; g.lineWidth = wdt
          g.beginPath(); g.arc(bx, by, rr, a0, a0 + len); g.stroke()
          g.strokeStyle = F.lip; g.lineWidth = 2.2
          g.beginPath(); g.arc(bx, by, rr + wdt * 0.55, a0 + 0.02, a0 + len - 0.02); g.stroke()
          const [s0, s1] = seams[l]
          if (s1 > 0) {
            g.save(); g.strokeStyle = F.seam; g.globalAlpha = 0.28; g.lineWidth = 1.6; g.shadowBlur = 8 * S_GROOVE; g.shadowColor = F.seam
            g.beginPath(); g.arc(bx, by, rr, a0 + len * s0, a0 + len * s1); g.stroke(); g.restore()
          }
        }
      })
    }
    const sp = rng(5)
    g.fillStyle = F.specks
    for (let i = 0; i < 160; i++) { const x = sp() * P_GROOVE, y = sp() * P_GROOVE; g.globalAlpha = 0.05 + 0.1 * sp(); g.fillRect(x, y, 1.6, 1.6) }
    g.globalAlpha = 1
    grooveTile = { c, pat: null, scale: S_GROOVE }
  }
}
function layTile(ctx: CanvasRenderingContext2D, tile: Tile, ox: number, oy: number, zoom: number, cw: number, ch: number) {
  if (!tile.pat) tile.pat = ctx.createPattern(tile.c, 'repeat')
  if (!tile.pat) return
  const k = zoom / tile.scale
  tile.pat.setTransform(new DOMMatrix([k, 0, 0, k, ox, oy]))
  ctx.fillStyle = tile.pat; ctx.fillRect(0, 0, cw, ch)
}

// the floor + the cloud wall beyond the rim (world-space: o = the world origin on screen)
export function drawCavernsFloor(ctx: CanvasRenderingContext2D, ox: number, oy: number, zoom: number, cw: number, ch: number, radius: number) {
  if (!puffTile) buildTiles()
  const F = FLOOR_C
  ctx.fillStyle = F.base; ctx.fillRect(0, 0, cw, ch)
  const lift = ctx.createRadialGradient(ox, oy, 0, ox, oy, ARENA_R0 * zoom)
  lift.addColorStop(0, F.puffs[1]); lift.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = lift; ctx.fillRect(0, 0, cw, ch)
  layTile(ctx, puffTile!, ox, oy, zoom, cw, ch)
  layTile(ctx, grooveTile!, ox, oy, zoom, cw, ch)
  // the packed cloud wall beyond the Ancient: unhollowed, lit faintly on its carved face
  const B = ANCIENT_BR, r0 = (radius + B * 0.4) * zoom
  ctx.save()
  ctx.beginPath(); ctx.rect(0, 0, cw, ch); ctx.arc(ox, oy, r0, 0, Math.PI * 2, true)
  const wg = ctx.createRadialGradient(ox, oy, (radius + B) * zoom, ox, oy, (radius + B + 900) * zoom)
  wg.addColorStop(0, F.wallLit); wg.addColorStop(0.12, F.wall); wg.addColorStop(1, '#000000')
  ctx.fillStyle = wg; ctx.fill('evenodd')
  ctx.restore()
}

// ── the Ancient ──────────────────────────────────────────────────────────────
export interface CavernsFrame { radius: number; inner: number; centre: number; span: number; pts: number; headOnScreen: boolean; eye: number; headX: number; headY: number }
let eyeOpen = 0, lastT = -1
export let lastCaverns: CavernsFrame | null = null

export function drawAncient(
  ctx: CanvasRenderingContext2D, radius: number, toX: (x: number) => number, toY: (y: number) => number,
  zoom: number, t: number, cw: number, ch: number, cam: { x: number; y: number }, head: { x: number; y: number } | null,
): CavernsFrame {
  const B = ANCIENT_BR, G = ancientGeom(radius), z = zoom
  const D = Math.hypot(cw, ch) / 2 / zoom + B * 5
  const ac = Math.atan2(cam.y, cam.x)
  const dt = lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - lastT)); lastT = t
  let npts = 0
  ctx.save()
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowBlur = 0
  // one turn of the body: centre line at rc, half-width bw; wob = how much it lies loose (the inner turn lies true)
  const turn = (rc: number, bw: number, wob: number, dim: number) => {
    const half = visibleHalfSpan(rc, cam.x, cam.y, D)
    if (half <= 0) return 0
    const a0 = half >= Math.PI ? -Math.PI : ac - half, a1 = half >= Math.PI ? Math.PI : ac + half
    const da = 24 / rc
    const A: number[] = [], X: number[] = [], Y: number[] = []
    for (let a = a0; a <= a1 + da * 0.5; a += da) {
      const rr = rc + (wob ? Math.sin(a * 23) * wob + Math.sin(a * 61) * wob * 0.33 : 0)
      A.push(a); X.push(toX(Math.cos(a) * rr)); Y.push(toY(Math.sin(a) * rr))
    }
    const n = A.length
    const path = (i0 = 0, i1 = n - 1) => { ctx.beginPath(); ctx.moveTo(X[i0], Y[i0]); for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(X[i], Y[i]) }
    // glow it gives off (wide, faint strokes, no shadow blur), then the translucent core
    ctx.strokeStyle = '#6b4f8f'
    ctx.globalAlpha = 0.07 * dim; ctx.lineWidth = (bw * 2 + 70) * z; path(); ctx.stroke()
    ctx.globalAlpha = 0.13 * dim; ctx.lineWidth = (bw * 2 + 26) * z; path(); ctx.stroke()
    ctx.globalAlpha = dim < 1 ? 0.85 : 0.92; ctx.strokeStyle = dim < 1 ? '#1d1726' : BODY_CORE; ctx.lineWidth = bw * 2 * z; path(); ctx.stroke()
    // bands of every element, worn soft (ages of second colours)
    ctx.lineWidth = bw * 1.7 * z; ctx.globalAlpha = 0.12 * dim; ctx.lineCap = 'butt' // butt: round caps stack into discs at band joins
    let i0 = 0
    for (let i = 1; i <= n; i++) {
      if (i === n || Math.floor(A[i] / BAND_A) !== Math.floor(A[i0] / BAND_A)) {
        ctx.strokeStyle = ELEM_COLOR[bandElement(A[i0])]; path(i0, Math.min(n - 1, i)); ctx.stroke(); i0 = i
      }
    }
    ctx.lineCap = 'round'
    // light + mana thread, braided along its length (no scales)
    const nx = (i: number) => Math.cos(A[i]), ny = (i: number) => Math.sin(A[i])
    for (let k = 0; k < 4; k++) {
      ctx.strokeStyle = k % 2 ? '#d9c8ff' : lighten(ELEM_COLOR[ELS[k]], 0.5)
      ctx.globalAlpha = (0.26 + 0.08 * (k % 2)) * dim; ctx.lineWidth = Math.max(1, (k % 2 ? 4 : 3) * z)
      ctx.beginPath()
      for (let i = 0; i < n; i++) {
        const off = bw * 0.72 * Math.sin((A[i] * ARENA_R0) / (B * 1.6) + (k * Math.PI) / 2)
        const x = X[i] + nx(i) * off * z, y = Y[i] + ny(i) * off * z
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
      }
      ctx.stroke()
    }
    // the breathing pulse: a soft brightening that runs down the body from the head every 5 s (butt caps: a smooth swell)
    const ph = (t % 5) / 5, ap = HEAD_ANG - ph * Math.PI * 2, idx = (aa: number) => {
      for (const wrap of [0, Math.PI * 2, -Math.PI * 2]) { const x = aa + wrap; if (x >= A[0] && x <= A[n - 1]) return Math.round((x - A[0]) / da) }
      return -1
    }
    ctx.strokeStyle = '#f0e6ff'; ctx.lineWidth = bw * 1.3 * z; ctx.lineCap = 'butt'
    const PS = 0.025
    for (let s = -10; s < 10; s++) {
      const j0 = idx(ap + s * PS), j1 = idx(ap + (s + 1) * PS)
      if (j0 < 0 || j1 < 0 || j1 <= j0) continue
      ctx.globalAlpha = 0.2 * dim * Math.exp(-((s + 0.5) * (s + 0.5)) / 18); path(j0, j1); ctx.stroke()
    }
    ctx.lineCap = 'round'
    // drifting motes of the woven light
    ctx.fillStyle = '#efe4ff'
    const cell = 0.02
    for (let c = Math.ceil(A[0] / cell); c * cell <= A[n - 1]; c++) {
      const h = Math.sin(c * 91.7) * 43758.5453, f = h - Math.floor(h)
      const a = c * cell, off = (f * 2 - 1) * bw * 0.85
      const x = toX(Math.cos(a) * (rc + off)), y = toY(Math.sin(a) * (rc + off))
      if (x < -4 || x > cw + 4 || y < -4 || y > ch + 4) continue
      ctx.globalAlpha = (0.15 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.3 + f * 40))) * dim
      const s = Math.max(1.2, 2.6 * z); ctx.fillRect(x - s / 2, y - s / 2, s, s)
    }
    ctx.globalAlpha = 1
    return n
  }
  npts += turn(G.outer, B * 0.95, 22, 0.55) // the outer turn, half in the cloud wall
  npts += turn(G.centre, B, 0, 1) // the inner turn: its inner flank IS the kill line

  // the head, resting on its coils, nose along the rim
  const hx = Math.cos(HEAD_ANG) * G.head, hy = Math.sin(HEAD_ANG) * G.head
  const near = !!head && Math.hypot(head.x - hx, head.y - hy) < PEEK_D
  eyeOpen = easeEye(eyeOpen, near, dt)
  const sx = toX(hx), sy = toY(hy), reach = 6 * B * z
  const onScreen = !(sx + reach < 0 || sx - reach > cw || sy + reach < 0 || sy - reach > ch)
  if (onScreen) drawAncientHead(ctx, sx, sy, HEAD_ANG - Math.PI / 2, B * z, t, eyeOpen)
  ctx.restore()
  lastCaverns = { radius, inner: G.inner, centre: G.centre, span: npts, pts: npts, headOnScreen: onScreen, eye: +eyeOpen.toFixed(3), headX: hx, headY: hy }
  return lastCaverns
}

// local frame: x forward (the nose), +y outward (away from the hollow); u = body radius in px.
// Everything toward the hollow (-y) stays within HEAD_HALF_IN u, so the head never pokes past the kill line.
export function drawAncientHead(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number, u: number, t: number, eye: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(dir)
  const first = ELEM_COLOR[FIRST], firstLt = lighten(first, 0.45)
  // a radiant's halo, grown old and faint (light, not body)
  ctx.strokeStyle = firstLt; ctx.lineWidth = Math.max(1, u * 0.05)
  ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 0.8); ctx.beginPath(); ctx.ellipse(0.9 * u, 0.25 * u, 3.0 * u, 1.55 * u, 0, 0, Math.PI * 2); ctx.stroke()
  ctx.globalAlpha = 0.08; ctx.beginPath(); ctx.ellipse(0.9 * u, 0.35 * u, 3.5 * u, 1.85 * u, 0, 0, Math.PI * 2); ctx.stroke()
  // the stacked crest: layer on layer of swept-back fins, the rims of a thousand sheds; outermost oldest + faintest,
  // the youngest (innermost) in its first colour, the only place that colour shows
  const LAYERS = 12
  const fin = (sd: number, s: number) => {
    const lat = sd > 0 ? 1 : 0.45 // the hollow side lies flatter (keeps it off the kill line)
    ctx.beginPath()
    ctx.moveTo(1.3 * u, sd * 0.85 * u * lat)
    ctx.bezierCurveTo(0.2 * u, sd * 2.6 * u * s * lat, -2.2 * u * s, sd * 3.0 * u * s * lat, -4.6 * u * s, sd * 2.5 * u * s * lat)
    ctx.bezierCurveTo(-3.0 * u * s, sd * 1.6 * u * s * lat, -1.8 * u * s, sd * 0.9 * u * s * lat, -0.8 * u, sd * 0.35 * u * lat)
    ctx.closePath()
  }
  const ridge = (s: number) => {
    ctx.beginPath(); ctx.moveTo(1.6 * u, 0)
    ctx.bezierCurveTo(0 * u, 0.7 * u * s, -3 * u * s, 0.5 * u * s, -5.4 * u * s, 0.1 * u)
    ctx.bezierCurveTo(-3 * u * s, -0.35 * u * s, 0 * u, -0.45 * u * s, 1.6 * u, 0)
  }
  for (let k = 0; k < LAYERS; k++) {
    const s = 1 - k * 0.055, young = k >= LAYERS - 3
    const rim = young ? firstLt : lighten(ELEM_COLOR[ELS[k % 4]], 0.4)
    for (const sd of [1, -1]) {
      fin(sd, s)
      ctx.fillStyle = young ? first : '#2b2236'; ctx.globalAlpha = young ? 0.3 : 0.22; ctx.fill()
      ctx.strokeStyle = rim; ctx.globalAlpha = young ? 0.95 : 0.22 + 0.035 * k; ctx.lineWidth = Math.max(1, u * (young ? 0.045 : 0.03)); ctx.stroke()
    }
    ridge(s)
    ctx.fillStyle = young ? first : '#2b2236'; ctx.globalAlpha = young ? 0.35 : 0.2; ctx.fill()
    ctx.strokeStyle = rim; ctx.globalAlpha = young ? 0.95 : 0.2 + 0.035 * k; ctx.lineWidth = Math.max(1, u * 0.03); ctx.stroke()
  }
  ctx.globalAlpha = 1
  // the head: the player's radiant head grown huge: broad brow, a long jaw, a rounded snout; no horns, no plates
  const head = () => {
    ctx.beginPath()
    ctx.moveTo(4.2 * u, 0)
    ctx.bezierCurveTo(4.2 * u, 0.55 * u, 3.6 * u, 0.72 * u, 2.6 * u, 0.85 * u)
    ctx.quadraticCurveTo(1.2 * u, 1.25 * u, 0.1 * u, 1.18 * u)
    ctx.quadraticCurveTo(-0.9 * u, 1.0 * u, -0.9 * u, 0)
    ctx.quadraticCurveTo(-0.9 * u, -1.0 * u, 0.1 * u, -1.18 * u)
    ctx.quadraticCurveTo(1.2 * u, -1.25 * u, 2.6 * u, -0.85 * u)
    ctx.bezierCurveTo(3.6 * u, -0.72 * u, 4.2 * u, -0.55 * u, 4.2 * u, 0)
    ctx.closePath()
  }
  const g = ctx.createLinearGradient(-u, 0, 4.2 * u, 0)
  g.addColorStop(0, '#2a2138'); g.addColorStop(0.5, '#3a2e4f'); g.addColorStop(1, '#2e2440')
  head(); ctx.fillStyle = g; ctx.globalAlpha = 0.93; ctx.fill()
  ctx.globalAlpha = 0.6; ctx.strokeStyle = '#c9b6e6'; ctx.lineWidth = Math.max(1, u * 0.045); ctx.stroke()
  // light + mana thread woven through the head (it glows from inside), the jaw seam, nostrils, brow ridges
  ctx.save(); head(); ctx.clip()
  for (let k = -3; k <= 3; k++) {
    ctx.strokeStyle = k % 2 ? '#d9c8ff' : lighten(ELEM_COLOR[ELS[(k + 4) % 4]], 0.5)
    ctx.globalAlpha = 0.2; ctx.lineWidth = Math.max(1, u * 0.028)
    ctx.beginPath(); ctx.moveTo(-0.9 * u, k * 0.32 * u)
    ctx.bezierCurveTo(0.8 * u, k * 0.4 * u + Math.sin(t * 0.4 + k) * 0.05 * u, 2.6 * u, k * 0.22 * u, 4.2 * u, k * 0.08 * u); ctx.stroke()
  }
  const glow = ctx.createRadialGradient(1.2 * u, 0, 0, 1.2 * u, 0, 1.6 * u)
  glow.addColorStop(0, 'rgba(217,200,255,0.16)'); glow.addColorStop(1, 'rgba(217,200,255,0)')
  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 1.25); ctx.fillStyle = glow; ctx.fillRect(-u, -1.3 * u, 5.4 * u, 2.6 * u)
  ctx.restore()
  ctx.strokeStyle = 'rgba(8,4,14,0.55)'; ctx.globalAlpha = 1; ctx.lineWidth = Math.max(1, u * 0.04)
  ctx.beginPath()
  for (const sd of [1, -1]) { ctx.moveTo(3.95 * u, 0); ctx.quadraticCurveTo(3.0 * u, sd * 0.62 * u, 1.7 * u, sd * 1.0 * u) }
  ctx.stroke()
  ctx.strokeStyle = 'rgba(217,200,255,0.4)'; ctx.lineWidth = Math.max(1, u * 0.035)
  ctx.beginPath()
  ctx.moveTo(2.7 * u, 0); ctx.lineTo(-0.7 * u, 0)
  ctx.stroke()
  ctx.fillStyle = 'rgba(8,4,14,0.7)'
  for (const sd of [1, -1]) { ctx.beginPath(); ctx.ellipse(3.75 * u, sd * 0.2 * u, 0.1 * u, 0.055 * u, 0, 0, Math.PI * 2); ctx.fill() }
  // eyes: shut (a lid line); the hollow-side eye cracks open and glows while a serpent is near its head
  for (const sd of [1, -1]) {
    const ex = 1.3 * u, ey = sd * 0.62 * u, ew = 0.34 * u
    const open = sd < 0 ? eye : 0
    if (open > 0.04) {
      const eh = 0.16 * u * open
      ctx.save()
      ctx.shadowBlur = u * 0.7 * open; ctx.shadowColor = first
      ctx.fillStyle = firstLt; ctx.globalAlpha = 0.95
      ctx.beginPath(); ctx.moveTo(ex - ew, ey); ctx.quadraticCurveTo(ex, ey - eh * 2, ex + ew, ey); ctx.quadraticCurveTo(ex, ey + eh * 2, ex - ew, ey); ctx.fill()
      ctx.shadowBlur = 0; ctx.fillStyle = '#0a0612'
      ctx.beginPath(); ctx.ellipse(ex + ew * 0.15, ey, ew * 0.11, eh * 0.9, 0, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }
    ctx.strokeStyle = 'rgba(217,200,255,0.75)'; ctx.globalAlpha = 1; ctx.lineWidth = Math.max(1.2, u * 0.05)
    ctx.beginPath(); ctx.moveTo(ex - ew, ey); ctx.quadraticCurveTo(ex, ey + sd * 0.12 * u * (1 - open), ex + ew, ey); ctx.stroke()
  }
  // a breath: three faint motes drifting off the snout, slow
  ctx.fillStyle = '#d9c8ff'
  for (let i = 0; i < 3; i++) {
    const ph = ((t * 0.25 + i / 3) % 1)
    ctx.globalAlpha = 0.4 * (1 - ph)
    ctx.beginPath(); ctx.arc((4.5 + ph * 2.2) * u, (0.5 * ph) * u, Math.max(1.5, 0.12 * u * (1 - ph * 0.5)), 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

// readability: WCAG contrast of what must read against the mean floor under a mid-arena view (take C's sheet table)
function lum(r: number, g: number, b: number) {
  const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
export function cavernsContrast(zoom: number): Record<string, number> {
  const c = document.createElement('canvas'); c.width = 640; c.height = 400
  const ctx = c.getContext('2d')!
  drawCavernsFloor(ctx, 320 - 60 * zoom, 200 + 10 * zoom, zoom, 640, 400, ARENA_R0)
  const d = ctx.getImageData(0, 0, 640, 400).data
  let r = 0, g = 0, b = 0, n = 0
  for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
  const L0 = lum(r / n, g / n, b / n)
  const cr = (col: string) => { const L1 = lum(...hex(col)); return +((Math.max(L0, L1) + 0.05) / (Math.min(L0, L1) + 0.05)).toFixed(2) }
  return { mana: cr(ELEM_COLOR.mana), storm: cr(ELEM_COLOR.storm), earth: cr(ELEM_COLOR.earth), water: cr(ELEM_COLOR.water), blank: cr('#cfd6e6'), grey: cr('#969698'), giant: cr('#2b2236'), ancient: cr(BODY_CORE) }
}
