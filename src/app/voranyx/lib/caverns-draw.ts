// M544 caverns: the in-run arena look of the life game (?lives=1 only; the arcade keeps its black + specks).
// Take C (Alex 12-11, docs/looks/m544-caverns-2026-12-11): the Voranyx Caverns floor, amber, scored with graze
// grooves that hold dross light, PRE-RENDERED into one repeating opaque tile laid with one pattern fill per frame.
// The EDGE is one sleeping Ancient coiled round the hollow, per the RULED brief
// athernyx CANON/design-briefs/voranyx-ancient.md: translucent light + mana thread (no scales, no plates), bands of
// every element worn soft, its first colour only at the crest, a stacked crest (the radiant head grown huge, rims of a
// thousand sheds), a long jaw, eyes shut, a slow light pulse down the body, and one eye that cracks open while a
// serpent's head is near its head. Its inner flank lies exactly on w.radius (the kill line, unchanged in the sim), so
// the body tightens with the ring as it closes.
// Pass 2 (12-11 review): the crest = nested rims (one silhouette, many shed copies), a long jaw, a translucent head;
// the body = a rounded tube with soft gradient bands (second colours only), a fin ridge + shed rims along it, and
// travelling breath pulses you can see at play zoom; the peek eye glows; the floor's grooves glow from below.
import { ELEM_COLOR, lighten } from './serpent'
import { ARENA_R0, type Element } from './voranyx'

export const FLOOR_C = {
  base: '#35210f', puffs: ['rgba(255,170,80,0.10)', 'rgba(255,210,140,0.07)', 'rgba(20,10,4,0.28)'],
  groove: 'rgba(12,6,2,0.30)', seam: '#ff9d3a',
  wall: '#140a04', wallLit: '#8a5524', specks: '#ffd8a0',
}
export const ANCIENT_BR = 120 // world units: the Ancient's body radius (the concept's 78, LARGER per Alex 12-11)
export const HEAD_ANG = -0.32 // world angle its head rests at
export const HEAD_OFF = 1.35 // head centre this many body radii outside the kill line
export const HEAD_HALF_IN = 1.3 // the head's (and crest's) furthest reach toward the hollow, in body radii
export const PEEK_D = 900 // a serpent's head this close to its head: one eye cracks open
export const BODY_CORE = '#2b2236'
export const FIRST: Element = 'mana' // its first colour (palette call, Jin's; canon only says "shows only at the crest")
const BAND_A = (5 * ANCIENT_BR) / ARENA_R0 // one worn colour band per ~5 body radii, anchored to the angle
const ELS: Element[] = ['mana', 'storm', 'earth', 'water']
// the body's bands are SECOND colours only: the first colour shows nowhere but the crest (canon)
export const BAND_ELS: Element[] = ELS.filter((e) => e !== FIRST)
// the breath: a light pulse travels down the body from the head, one every PULSE_L world units at PULSE_V,
// so any one stretch of body brightens every PULSE_L / PULSE_V seconds
export const PULSE_L = 1600, PULSE_V = 320, PULSE_W = 260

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
const hash = (i: number) => { const h = Math.sin(i * 127.1 + 3.7) * 43758.5453; return h - Math.floor(h) }
export function bandElement(a: number): Element {
  return BAND_ELS[Math.floor(hash(Math.floor(a / BAND_A)) * BAND_ELS.length) % BAND_ELS.length]
}
// how worn band i is (its colour's strength), 0.45..1
export const bandWear = (i: number) => 0.45 + 0.55 * hash(i * 3.1 + 11)
// the breath pulse's strength 0..1 at arc distance s (world units down the body from the head) at time t
export function pulseAt(s: number, t: number): number {
  let d = (s - PULSE_V * t) % PULSE_L
  if (d < 0) d += PULSE_L
  if (d > PULSE_L / 2) d -= PULSE_L
  return Math.exp(-(d * d) / (PULSE_W * PULSE_W))
}
// eye opening eases toward 1 while a head is within PEEK_D of the Ancient's head, back to 0 after
export function easeEye(open: number, near: boolean, dt: number): number {
  const target = near ? 1 : 0
  const k = Math.min(1, dt * (near ? 1.6 : 2.4))
  return open + (target - open) * k
}
// the crest's outline (local head frame, units of body radius, x forward, +y outward), one side, front to back:
// four swept-back fins, the radiant's crest grown huge. Each shed lays a smaller copy of it, scaled about CREST_ANCHOR.
export const CREST_PTS: [number, number][] = [[1.0, 1.0], [-0.6, 2.9], [-0.5, 1.5], [-2.3, 3.5], [-2.0, 1.4], [-4.1, 3.0], [-3.5, 1.0], [-6.0, 1.8], [-5.0, 0]]
export const CREST_ANCHOR: [number, number] = [0.6, 0]
export const CREST_HOLLOW_LAT = 0.35 // the hollow side lies flatter (keeps it off the kill line)
export const CREST_LAYERS = 16
// the head outline's half-width at its widest (units of body radius)
export const HEAD_HALF_W = 1.26 // a bezier control: the outline itself stays inside it
const mixRGB = (a: string, b: string, w: number) => {
  const pa = hexRGB(a), pb = hexRGB(b)
  return [0, 1, 2].map((i) => Math.round(pa[i] + (pb[i] - pa[i]) * w)) as [number, number, number]
}
const rgba = (c: [number, number, number], al: number) => `rgba(${c[0]},${c[1]},${c[2]},${al.toFixed(3)})`
function hexRGB(h: string): [number, number, number] { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number] }

// ── the floor tile (built once, client only) ───────────────────────────────────
// ONE opaque tile (base + cloud masses + graze grooves + grains), laid with one pattern fill per frame: the floor
// costs the same as the arcade's single clear (the box's software canvas measured 2 tiles + a lift at ~half the fps).
// Lit from BELOW: the dross glows in the bottom of the grooves and bleeds up their walls; nothing is lit from above.
const P_TILE = 1800, S_TILE = 0.62 // world period, px per world unit
type Tile = { c: HTMLCanvasElement; pat: CanvasPattern | null; scale: number }
let floorTile: Tile | null = null
const rng = (s0: number) => { let s = s0; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }
function wrapDraw(P: number, x: number, y: number, R: number, f: (x: number, y: number) => void) {
  for (const dx of [-P, 0, P]) for (const dy of [-P, 0, P]) {
    const xx = x + dx, yy = y + dy
    if (xx + R < 0 || xx - R > P || yy + R < 0 || yy - R > P) continue
    f(xx, yy)
  }
}
function buildTile() {
  const F = FLOOR_C, P = P_TILE
  const n = Math.round(P * S_TILE), c = document.createElement('canvas'); c.width = c.height = n
  const g = c.getContext('2d')!; g.scale(S_TILE, S_TILE); g.lineCap = 'round'
  g.fillStyle = F.base; g.fillRect(0, 0, P, P)
  // soft cloud masses of packed mana cloud
  const r = rng(91)
  for (let i = 0; i < 18; i++) {
    const x = r() * P, y = r() * P, R = 160 + r() * 520, col = F.puffs[i % 3]
    wrapDraw(P, x, y, R, (xx, yy) => {
      const gr = g.createRadialGradient(xx, yy, 0, xx, yy, R)
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr; g.beginPath(); g.arc(xx, yy, R, 0, Math.PI * 2); g.fill()
    })
  }
  // graze grooves: a dark cut with dross light in the bottom (most lanes), bleeding up the walls
  const q = rng(17)
  for (let s = 0; s < 16; s++) {
    const cx = q() * P, cy = q() * P, R = 260 + q() * 900, a0 = q() * Math.PI * 2
    const len = 0.25 + q() * 0.4, lanes = 3 + Math.floor(q() * 4), gap = 26 + q() * 10, wdt = 12 + q() * 6
    const seams: [number, number, number][] = []
    for (let l = 0; l < lanes; l++) seams.push(q() < 0.7 ? [0.05 + q() * 0.25, 0.55 + q() * 0.42, 0.45 + q() * 0.5] : [0, 0, 0])
    wrapDraw(P, cx, cy, R + lanes * gap + 20, (bx, by) => {
      for (let l = 0; l < lanes; l++) {
        const rr = R + l * gap
        g.strokeStyle = F.groove; g.lineWidth = wdt
        g.beginPath(); g.arc(bx, by, rr, a0, a0 + len); g.stroke()
        const [s0, s1, k] = seams[l]
        if (s1 > 0) {
          const aa = a0 + len * s0, ab = a0 + len * s1
          g.save(); g.strokeStyle = F.seam
          g.globalAlpha = 0.1 * k; g.lineWidth = wdt * 1.1 // the glow bleeding up the groove's walls
          g.beginPath(); g.arc(bx, by, rr, aa, ab); g.stroke()
          g.globalAlpha = 0.55 * k; g.lineWidth = 2.4; g.shadowBlur = 16 * S_TILE; g.shadowColor = F.seam // the dross line
          g.beginPath(); g.arc(bx, by, rr, aa, ab); g.stroke()
          g.globalAlpha = 0.5 * k; g.strokeStyle = '#ffe0a8'; g.lineWidth = 1; g.shadowBlur = 0
          g.beginPath(); g.arc(bx, by, rr, aa + len * 0.04, ab - len * 0.04); g.stroke()
          g.restore()
        }
      }
    })
  }
  // suspended grains of mana: far smaller and dimmer than a seed
  const sp = rng(5)
  g.fillStyle = F.specks
  for (let i = 0; i < 160; i++) { const x = sp() * P, y = sp() * P; g.globalAlpha = 0.05 + 0.1 * sp(); g.fillRect(x, y, 1.6, 1.6) }
  g.globalAlpha = 1
  floorTile = { c, pat: null, scale: S_TILE }
}
// the floor + the cloud wall beyond the rim (world-space: o = the world origin on screen)
export function drawCavernsFloor(ctx: CanvasRenderingContext2D, ox: number, oy: number, zoom: number, cw: number, ch: number, radius: number) {
  if (!floorTile) buildTile()
  const t = floorTile!
  if (!t.pat) t.pat = ctx.createPattern(t.c, 'repeat')
  if (t.pat) {
    const k = zoom / t.scale
    t.pat.setTransform(new DOMMatrix([k, 0, 0, k, ox, oy]))
    ctx.fillStyle = t.pat
  } else ctx.fillStyle = FLOOR_C.base
  ctx.fillRect(0, 0, cw, ch)
  // the packed cloud wall beyond the Ancient: unhollowed, lit faintly on its carved face (skipped when off screen)
  const F = FLOOR_C, B = ANCIENT_BR, r0 = (radius + B * 0.4) * zoom
  const far = Math.max(Math.hypot(ox, oy), Math.hypot(cw - ox, oy), Math.hypot(ox, ch - oy), Math.hypot(cw - ox, ch - oy))
  if (far <= r0) return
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
  const turn = (rc: number, bw: number, wob: number, dim: number, ridge: boolean) => {
    const half = visibleHalfSpan(rc, cam.x, cam.y, D)
    if (half <= 0) return 0
    const a0 = half >= Math.PI ? -Math.PI : ac - half, a1 = half >= Math.PI ? Math.PI : ac + half
    const da = 24 / rc
    const rAt = (a: number) => rc + (wob ? Math.sin(a * 23) * wob + Math.sin(a * 61) * wob * 0.33 : 0)
    const A: number[] = [], X: number[] = [], Y: number[] = []
    for (let a = a0; a <= a1 + da * 0.5; a += da) { const rr = rAt(a); A.push(a); X.push(toX(Math.cos(a) * rr)); Y.push(toY(Math.sin(a) * rr)) }
    const n = A.length
    if (n < 2) return 0
    const path = (i0 = 0, i1 = n - 1, off = 0) => {
      ctx.beginPath()
      for (let i = i0; i <= i1; i++) {
        const x = X[i] + Math.cos(A[i]) * off * z, y = Y[i] + Math.sin(A[i]) * off * z
        if (i === i0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
      }
    }
    const idxOf = (aa: number) => { for (const w of [0, Math.PI * 2, -Math.PI * 2]) { const x = aa + w; if (x >= A[0] - da && x <= A[n - 1] + da) return Math.max(0, Math.min(n - 1, Math.round((x - A[0]) / da))) } return -1 }
    const at = (a: number, off = 0) => { const rr = rAt(a) + off; return [toX(Math.cos(a) * rr), toY(Math.sin(a) * rr)] as const }
    // the glow it gives off (one wide faint stroke, no shadow blur)
    ctx.strokeStyle = '#6b4f8f'; ctx.globalAlpha = 0.1 * dim; ctx.lineWidth = (bw * 2 + 50) * z; path(); ctx.stroke()
    // a rounded tube: a dark rim, the core, a lit back (light from inside, strongest along the spine)
    ctx.lineCap = 'butt'
    ctx.globalAlpha = 0.94; ctx.strokeStyle = dim < 1 ? '#17121f' : '#1b1526'; ctx.lineWidth = bw * 2 * z; path(); ctx.stroke()
    ctx.globalAlpha = 0.9; ctx.strokeStyle = dim < 1 ? '#221b2e' : BODY_CORE; ctx.lineWidth = bw * 1.55 * z; path(); ctx.stroke()
    ctx.globalAlpha = 0.35 * dim; ctx.strokeStyle = '#4a3c63'; ctx.lineWidth = bw * 0.8 * z; path(); ctx.stroke()
    // bands of every second colour, worn soft: each band one gradient stroke that fades into its neighbours along
    // the body, laid twice (wide + faint, narrow + stronger) so it also fades toward the flanks
    const b0 = Math.floor(A[0] / BAND_A), b1 = Math.floor(A[n - 1] / BAND_A)
    for (const [wd, al] of [[1.75, 0.2], [0.95, 0.24]] as const) {
      ctx.lineWidth = bw * wd * z
      for (let b = b0; b <= b1; b++) {
        const i0 = Math.max(0, idxOf(Math.max(A[0], b * BAND_A))), i1 = Math.min(n - 1, idxOf(Math.min(A[n - 1], (b + 1) * BAND_A)))
        if (i0 < 0 || i1 <= i0) continue
        const cPrev = ELEM_COLOR[bandElement((b - 0.5) * BAND_A)], cCur = ELEM_COLOR[bandElement((b + 0.5) * BAND_A)], cNext = ELEM_COLOR[bandElement((b + 1.5) * BAND_A)]
        const wP = bandWear(b - 1), wC = bandWear(b), wN = bandWear(b + 1)
        const [sx, sy] = at(b * BAND_A), [ex, ey] = at((b + 1) * BAND_A)
        const gr = ctx.createLinearGradient(sx, sy, ex, ey)
        const a = al * dim
        gr.addColorStop(0, rgba(mixRGB(cPrev, cCur, 0.5), a * (wP + wC) / 2))
        gr.addColorStop(0.32, rgba(hexRGB(cCur), a * wC))
        gr.addColorStop(0.68, rgba(hexRGB(cCur), a * wC))
        gr.addColorStop(1, rgba(mixRGB(cCur, cNext, 0.5), a * (wC + wN) / 2))
        ctx.strokeStyle = gr; ctx.globalAlpha = 1; path(i0, i1); ctx.stroke()
      }
    }
    // light + mana thread, a braided lattice along its length (no scales)
    ctx.lineCap = 'round'
    for (let k = 0; k < 4; k++) {
      ctx.strokeStyle = k % 2 ? '#d9c8ff' : lighten(ELEM_COLOR[BAND_ELS[(k / 2) % BAND_ELS.length]], 0.55)
      ctx.globalAlpha = (0.22 + 0.08 * (k % 2)) * dim; ctx.lineWidth = Math.max(1, (k % 2 ? 3.4 : 2.6) * z)
      ctx.beginPath()
      for (let i = 0; i < n; i++) {
        const off = bw * 0.78 * Math.sin((A[i] * ARENA_R0) / (B * 1.6) + (k * Math.PI) / 2)
        const x = X[i] + Math.cos(A[i]) * off * z, y = Y[i] + Math.sin(A[i]) * off * z
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
      }
      ctx.stroke()
    }
    // shed rims: faint double rings round the body every few body radii, bowed toward the head (the edges of old sheds)
    const RS = (2.2 * B) / rc
    ctx.strokeStyle = '#e6dcff'; ctx.globalAlpha = 0.2 * dim; ctx.lineWidth = Math.max(1, 2.2 * z)
    ctx.beginPath()
    for (let c = Math.ceil(A[0] / RS); c * RS <= A[n - 1]; c++) {
      for (const d of [0, 0.16 * B / rc]) {
        const a = c * RS + d, tb = -0.75 * bw / rc // toward the head (lower angle)
        const [ox, oy] = at(a, -0.92 * bw), [qx, qy] = at(a + tb, 0), [px, py] = at(a, 0.92 * bw)
        ctx.moveTo(ox, oy); ctx.quadraticCurveTo(2 * qx - (ox + px) / 2, 2 * qy - (oy + py) / 2, px, py)
      }
    }
    ctx.stroke()
    // the flanks: a thin rim of light on both edges, so the body reads round, not a strip
    ctx.strokeStyle = '#cdb8f0'; ctx.globalAlpha = 0.42 * dim; ctx.lineWidth = Math.max(1, 2.4 * z)
    path(0, n - 1, -0.95 * bw); ctx.stroke(); path(0, n - 1, 0.95 * bw); ctx.stroke()
    // the fin ridge down its back: the radiant's tail rays grown into a feathered spine, swept back from the head
    if (ridge) {
      ctx.strokeStyle = '#e2d6ff'; ctx.globalAlpha = 0.34 * dim; ctx.lineWidth = Math.max(1, 0.09 * bw * z)
      path(); ctx.stroke()
      const FS = (0.42 * B) / rc
      ctx.globalAlpha = 0.24 * dim; ctx.lineWidth = Math.max(1, 0.045 * bw * z)
      ctx.beginPath()
      for (let c = Math.ceil(A[0] / FS); c * FS <= A[n - 1]; c++) {
        const a = c * FS, len = 0.5 + 0.12 * Math.sin(c * 1.7)
        const [x0, y0] = at(a, 0)
        for (const sd of [1, -1]) { const [x1, y1] = at(a + (0.38 * bw) / rc, sd * len * bw); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1) }
      }
      ctx.stroke()
    }
    // the breathing pulses: soft swells of light travelling down the body from the head (pulseAt), visible at play zoom
    ctx.lineCap = 'butt'
    const cS = PULSE_V * t
    const circ = Math.PI * 2 * rc, s0 = ((cS % PULSE_L) + PULSE_L) % PULSE_L
    for (let s = s0 - PULSE_L; s < circ + PULSE_L; s += PULSE_L) {
      const ap = HEAD_ANG + s / rc
      const da2 = (2.2 * PULSE_W) / rc
      const w = [0, Math.PI * 2, -Math.PI * 2, -Math.PI * 4].find((w) => ap + w + da2 >= A[0] && ap + w - da2 <= A[n - 1])
      if (w === undefined) continue
      const ix = (aa: number) => Math.max(0, Math.min(n - 1, Math.round((aa + w - A[0]) / da)))
      const i0 = ix(ap - da2), i1 = ix(ap + da2)
      if (i1 <= i0) continue
      const [sx, sy] = at(ap - da2), [ex, ey] = at(ap + da2)
      for (const [wd, al] of [[1.85, 0.16], [0.9, 0.24]] as const) {
        const gr = ctx.createLinearGradient(sx, sy, ex, ey)
        gr.addColorStop(0, 'rgba(240,230,255,0)'); gr.addColorStop(0.5, `rgba(240,230,255,${(al * dim).toFixed(3)})`); gr.addColorStop(1, 'rgba(240,230,255,0)')
        ctx.strokeStyle = gr; ctx.globalAlpha = 1; ctx.lineWidth = bw * wd * z; path(i0, i1); ctx.stroke()
      }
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
  npts += turn(G.outer, B * 0.95, 22, 0.55, false) // the outer turn, half in the cloud wall
  npts += turn(G.centre, B, 0, 1, true) // the inner turn: its inner flank IS the kill line

  // the head, resting on its coils, nose along the rim
  const hx = Math.cos(HEAD_ANG) * G.head, hy = Math.sin(HEAD_ANG) * G.head
  const near = !!head && Math.hypot(head.x - hx, head.y - hy) < PEEK_D
  eyeOpen = easeEye(eyeOpen, near, dt)
  const sx = toX(hx), sy = toY(hy), reach = 7 * B * z
  const onScreen = !(sx + reach < 0 || sx - reach > cw || sy + reach < 0 || sy - reach > ch)
  if (onScreen) drawAncientHead(ctx, sx, sy, HEAD_ANG - Math.PI / 2, B * z, t, eyeOpen)
  ctx.restore()
  lastCaverns = { radius, inner: G.inner, centre: G.centre, span: npts, pts: npts, headOnScreen: onScreen, eye: +eyeOpen.toFixed(3), headX: hx, headY: hy }
  return lastCaverns
}

// local frame: x forward (the nose), +y outward (away from the hollow); u = body radius in px.
// Everything toward the hollow (-y) stays within HEAD_HALF_IN u, so the head never pokes past the kill line.
// the head outline: the player's headPath grown long: a broad brow, a pinch at the cheek, a LONG jaw, a rounded snout
export const SNOUT = 5.6
function headPath(ctx: CanvasRenderingContext2D, u: number, k = 1) {
  const cx = 2.2 * u, P = (x: number, y: number) => [cx + (x * u - cx) * k, y * u * k] as const
  ctx.beginPath()
  ctx.moveTo(...P(SNOUT, 0))
  for (const sd of [1, -1]) {
    if (sd < 0) ctx.moveTo(...P(SNOUT, 0))
    ctx.bezierCurveTo(...P(SNOUT, 0.52 * sd), ...P(5.3, 0.72 * sd), ...P(4.6, 0.74 * sd))
    ctx.bezierCurveTo(...P(3.8, 0.76 * sd), ...P(3.0, 0.7 * sd), ...P(2.4, 0.88 * sd))
    ctx.bezierCurveTo(...P(1.8, HEAD_HALF_W * sd), ...P(0.6, HEAD_HALF_W * sd), ...P(-0.2, 1.08 * sd))
    ctx.quadraticCurveTo(...P(-0.8, 0.95 * sd), ...P(-0.8, 0))
  }
}
function crestPath(ctx: CanvasRenderingContext2D, u: number, s: number) {
  const [ax, ay] = CREST_ANCHOR
  const P = (x: number, y: number) => [(ax + (x - ax) * s) * u, (ay + (y - ay) * s) * u] as const
  ctx.beginPath()
  for (const sd of [1, -1]) {
    const lat = sd > 0 ? 1 : CREST_HOLLOW_LAT
    const pt = (i: number) => P(CREST_PTS[i][0], sd * CREST_PTS[i][1] * lat)
    ctx.moveTo(...pt(0))
    for (let i = 1; i < CREST_PTS.length; i++) {
      const [x0, y0] = pt(i - 1), [x1, y1] = pt(i)
      // up to a tip: rise then sweep back; down to a valley: a soft hollow curve
      const tip = i % 2 === 1
      if (tip) ctx.quadraticCurveTo(x0 - 0.15 * (x0 - x1), y1, x1, y1)
      else ctx.quadraticCurveTo(x1 - 0.35 * u * s, (y0 + y1) / 2, x1, y1)
    }
  }
}
export function drawAncientHead(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number, u: number, t: number, eye: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(dir)
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  const first = ELEM_COLOR[FIRST], firstLt = lighten(first, 0.45)
  // a radiant's halo, grown old and faint (light, not body)
  ctx.strokeStyle = firstLt; ctx.lineWidth = Math.max(1, u * 0.04)
  ctx.globalAlpha = 0.14 + 0.05 * Math.sin(t * 0.8); ctx.beginPath(); ctx.ellipse(1.6 * u, 0.3 * u, 3.6 * u, 1.65 * u, 0, 0, Math.PI * 2); ctx.stroke()
  // the stacked crest: ONE crest silhouette laid again and again, each shed a smaller copy inside the last, so the
  // edges nest like the rims of a thousand sheds. Oldest (outermost) faint in worn second colours; the youngest rims
  // in its first colour, the only place that colour shows. Lines of light, not plates: a breath of fill only.
  for (let k = 0; k < CREST_LAYERS; k++) {
    const s = 1 - k * (0.6 / CREST_LAYERS), young = k >= CREST_LAYERS - 3
    const el = BAND_ELS[k % BAND_ELS.length]
    crestPath(ctx, u, s)
    if (k === 0) { ctx.fillStyle = '#100a1a'; ctx.globalAlpha = 0.55; ctx.fill() } // a dark backing so the rims read over its pale coils
    ctx.fillStyle = young ? first : lighten(ELEM_COLOR[el], 0.3); ctx.globalAlpha = young ? 0.06 : 0.035; ctx.fill()
    ctx.strokeStyle = young ? firstLt : lighten(ELEM_COLOR[el], 0.45)
    ctx.globalAlpha = young ? 0.85 + 0.15 * Math.sin(t * 1.1 + k) : 0.16 + 0.3 * (k / CREST_LAYERS)
    ctx.lineWidth = Math.max(1, u * (young ? 0.04 : 0.024))
    if (young) { ctx.shadowBlur = u * 0.25; ctx.shadowColor = first }
    ctx.stroke(); ctx.shadowBlur = 0
  }
  // fin rays through the crest (the radiant's swept fins), faint
  ctx.strokeStyle = '#e2d6ff'; ctx.globalAlpha = 0.18; ctx.lineWidth = Math.max(1, u * 0.02)
  ctx.beginPath()
  for (const sd of [1, -1]) {
    const lat = sd > 0 ? 1 : CREST_HOLLOW_LAT
    for (const i of [1, 3, 5, 7]) { ctx.moveTo(CREST_ANCHOR[0] * u, sd * 0.5 * lat * u); ctx.lineTo(CREST_PTS[i][0] * u * 0.96, sd * CREST_PTS[i][1] * lat * 0.96 * u) }
  }
  ctx.stroke()
  // the head: translucent light (you see the coil through it), a lit rim, and the same nested shed edges inside
  const g = ctx.createRadialGradient(1.8 * u, 0, 0.2 * u, 1.8 * u, 0, 3.6 * u)
  g.addColorStop(0, 'rgba(200,182,240,0.3)'); g.addColorStop(0.5, 'rgba(104,82,156,0.45)'); g.addColorStop(1, 'rgba(48,34,80,0.78)')
  headPath(ctx, u); ctx.strokeStyle = '#0c0814'; ctx.globalAlpha = 0.5; ctx.lineWidth = u * 0.3; ctx.stroke() // a soft dark edge: the head lifts off its coils
  ctx.fillStyle = g; ctx.globalAlpha = 1; ctx.fill()
  ctx.strokeStyle = '#d8c8f4'; ctx.globalAlpha = 0.85; ctx.lineWidth = Math.max(1.2, u * 0.045); ctx.stroke()
  for (const [k, al] of [[0.86, 0.32], [0.72, 0.24], [0.58, 0.16]] as const) { headPath(ctx, u, k); ctx.globalAlpha = al; ctx.lineWidth = Math.max(1, u * 0.022); ctx.stroke() }
  // light + mana thread woven through the head (it glows from inside), breathing with the body
  ctx.save(); headPath(ctx, u); ctx.clip()
  for (let k = -4; k <= 4; k++) {
    ctx.strokeStyle = k % 2 ? '#e4d8ff' : lighten(ELEM_COLOR[BAND_ELS[(k + 6) % BAND_ELS.length]], 0.55)
    ctx.globalAlpha = 0.28; ctx.lineWidth = Math.max(1, u * 0.026)
    ctx.beginPath(); ctx.moveTo(-1.2 * u, k * 0.3 * u)
    ctx.bezierCurveTo(0.8 * u, k * 0.36 * u + Math.sin(t * 0.4 + k) * 0.06 * u, 3.0 * u, k * 0.16 * u, SNOUT * u, k * 0.05 * u); ctx.stroke()
  }
  const glow = ctx.createRadialGradient(1.4 * u, 0, 0, 1.4 * u, 0, 2.2 * u)
  glow.addColorStop(0, 'rgba(230,218,255,0.3)'); glow.addColorStop(1, 'rgba(230,218,255,0)')
  ctx.globalAlpha = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(t * (Math.PI * 2 / (PULSE_L / PULSE_V)))); ctx.fillStyle = glow; ctx.fillRect(-1.3 * u, -1.3 * u, 7 * u, 2.6 * u)
  ctx.restore()
  // the long jaw: its seams run from the snout far back past the eyes; the mouth line closed; nostrils at the tip
  ctx.strokeStyle = 'rgba(14,8,24,0.6)'; ctx.globalAlpha = 1; ctx.lineWidth = Math.max(1, u * 0.04)
  ctx.beginPath()
  for (const sd of [1, -1]) { ctx.moveTo((SNOUT - 0.25) * u, sd * 0.1 * u); ctx.bezierCurveTo(4.4 * u, sd * 0.5 * u, 2.6 * u, sd * 0.62 * u, 0.5 * u, sd * 0.98 * u) }
  ctx.stroke()
  ctx.strokeStyle = 'rgba(226,214,255,0.45)'; ctx.lineWidth = Math.max(1, u * 0.03)
  ctx.beginPath(); ctx.moveTo((SNOUT - 0.6) * u, 0); ctx.lineTo(-0.9 * u, 0); ctx.stroke()
  ctx.fillStyle = 'rgba(14,8,24,0.75)'
  for (const sd of [1, -1]) { ctx.beginPath(); ctx.ellipse((SNOUT - 0.35) * u, sd * 0.2 * u, 0.11 * u, 0.055 * u, 0, 0, Math.PI * 2); ctx.fill() }
  // eyes: shut (a lid line under a brow ridge); the hollow-side eye cracks open and glows while a serpent is near
  for (const sd of [1, -1]) {
    const ex = 1.15 * u, ey = sd * 0.72 * u, ew = 0.46 * u
    const open = sd < 0 ? eye : 0
    if (open > 0.04) {
      // its glow spills over the brow so the peek reads at play zoom
      const gl = ctx.createRadialGradient(ex, ey, 0, ex, ey, 1.6 * u)
      gl.addColorStop(0, rgba(mixRGB(first, '#ffffff', 0.45), 0.55 * open)); gl.addColorStop(1, rgba(hexRGB(first), 0))
      ctx.fillStyle = gl; ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(ex, ey, 1.6 * u, 0, Math.PI * 2); ctx.fill()
      const eh = 0.26 * u * open
      ctx.save()
      ctx.shadowBlur = u * 0.8 * open; ctx.shadowColor = first
      ctx.fillStyle = firstLt; ctx.globalAlpha = 0.97
      ctx.beginPath(); ctx.moveTo(ex - ew, ey); ctx.quadraticCurveTo(ex, ey - eh * 2, ex + ew, ey); ctx.quadraticCurveTo(ex, ey + eh * 2, ex - ew, ey); ctx.fill()
      ctx.shadowBlur = 0; ctx.fillStyle = '#0a0612'
      ctx.beginPath(); ctx.ellipse(ex + ew * 0.2, ey, ew * 0.12, eh * 0.9, 0, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }
    ctx.strokeStyle = 'rgba(230,220,255,0.85)'; ctx.globalAlpha = 1; ctx.lineWidth = Math.max(1.2, u * 0.05)
    ctx.beginPath(); ctx.moveTo(ex - ew, ey); ctx.quadraticCurveTo(ex, ey + sd * 0.14 * u * (1 - open), ex + ew, ey); ctx.stroke()
    ctx.strokeStyle = 'rgba(230,220,255,0.35)'; ctx.lineWidth = Math.max(1, u * 0.03)
    ctx.beginPath(); ctx.arc(ex, ey - sd * 0.05 * u, ew * 1.35, sd > 0 ? Math.PI * 1.1 : Math.PI * 0.2, sd > 0 ? Math.PI * 1.8 : Math.PI * 0.9); ctx.stroke()
  }
  // a breath: three faint motes drifting off the snout, slow
  ctx.fillStyle = '#d9c8ff'
  for (let i = 0; i < 3; i++) {
    const ph = ((t * 0.25 + i / 3) % 1)
    ctx.globalAlpha = 0.4 * (1 - ph)
    ctx.beginPath(); ctx.arc((SNOUT + 0.3 + ph * 2.2) * u, (0.5 * ph) * u, Math.max(1.5, 0.12 * u * (1 - ph * 0.5)), 0, Math.PI * 2); ctx.fill()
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
