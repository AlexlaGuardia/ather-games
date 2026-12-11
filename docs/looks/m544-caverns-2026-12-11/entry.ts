// M544 Voranyx in-run arena = the VORANYX CAVERNS (12-11, LOOK PROTO ONLY, nothing wired).
// Canon: world/voranyx.md Habitat (e31d110 / f203378 / dca7de4 / e61eb3c): matches happen in the hollow UPPER Silt
// (compacted mana cloud) behind the sealed Silt door, hollowed by the Voranyx themselves (walls carved / grazed, not
// rock), seeds fresher up here than in the deep amber nest. The arena edge is a sleeping giant (silt.ts header).
// Everything that is GAMEPLAY is drawn by the game's own code: drawSilt (grey patch + sleeping giant, giantCoil
// layout), drawSerpent (+ previewLook shed looks), seeds/dross as page.tsx draws them. Only the FLOOR is new here.
import { drawSerpent } from '../../../src/app/voranyx/lib/serpent-draw'
import { skinById, ELEM_COLOR } from '../../../src/app/voranyx/lib/serpent'
import { previewLook } from '../../../src/app/voranyx/lib/stage-looks'
import { drawSilt } from '../../../src/app/voranyx/lib/silt-draw'
import { giantCoil } from '../../../src/app/voranyx/lib/silt'
import { bodyRadius, zoomFor, ARENA_R0, type Element, type Silt } from '../../../src/app/voranyx/lib/voranyx'

const skin = skinById('default')
const T = 3.2 // one frozen moment
const ZOOM = zoomFor(70) // play zoom of a mid life (mass 70 -> 0.636)
const BLANK = '#cfd6e6'
const ATHER = '#37e6ff'

const rng = (s0: number) => { let s = s0; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }

// ---- palettes ----
interface Pal {
  id: string
  base: string // floor fill
  puffs: string[] // soft cloud masses (rgba, low alpha)
  groove: string; lip: string // graze grooves: the cut, and the lit lip on its far side
  strata?: string[] // drifting cloud strata bands
  seam?: string // glowing seams (dross light in the cracks)
  wall: string; wallLit: string // the cloud wall beyond the edge
  specks: string // tiny suspended mana grains (background, never food-sized)
}
export const PALS: Record<string, Pal> = {
  A: { id: 'A', base: '#1f3550', puffs: ['rgba(120,170,215,0.17)', 'rgba(160,205,240,0.13)', 'rgba(30,55,90,0.20)'],
    groove: 'rgba(8,20,36,0.20)', lip: 'rgba(190,228,252,0.15)', wall: '#0a1422', wallLit: '#3d6688', specks: '#bfe4ff' },
  B: { id: 'B', base: '#1a1530', puffs: ['rgba(60,150,160,0.12)', 'rgba(130,90,190,0.13)', 'rgba(14,10,30,0.25)'],
    groove: 'rgba(8,5,18,0.20)', lip: 'rgba(150,220,220,0.11)',
    strata: ['rgba(70,170,175,0.10)', 'rgba(150,110,210,0.10)', 'rgba(40,110,130,0.12)', 'rgba(110,80,170,0.09)'],
    wall: '#0c0919', wallLit: '#3f6f78', specks: '#a8f0ee' },
  C: { id: 'C', base: '#35210f', puffs: ['rgba(255,170,80,0.10)', 'rgba(255,210,140,0.07)', 'rgba(20,10,4,0.28)'],
    groove: 'rgba(12,6,2,0.24)', lip: 'rgba(255,200,120,0.15)', seam: '#ff9d3a',
    wall: '#140a04', wallLit: '#8a5524', specks: '#ffd8a0' },
}

interface View { cx: number; cy: number; zoom: number; w: number; h: number }
const mk = (v: View) => ({ X: (x: number) => (x - v.cx) * v.zoom + v.w / 2, Y: (y: number) => (y - v.cy) * v.zoom + v.h / 2 })

// ---- the floor (world-space, so it scrolls with the camera) ----
function drawFloor(ctx: CanvasRenderingContext2D, pal: Pal, v: View) {
  const { X, Y } = mk(v), z = v.zoom
  ctx.fillStyle = pal.base; ctx.fillRect(0, 0, v.w, v.h)
  // the hollow reads lit from its own heart: a broad lift toward the arena centre
  const hx = X(0), hy = Y(0)
  const lift = ctx.createRadialGradient(hx, hy, 0, hx, hy, ARENA_R0 * z)
  lift.addColorStop(0, pal.puffs[1]); lift.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = lift; ctx.fillRect(0, 0, v.w, v.h)
  // cloud masses: compacted mana cloud, soft, big
  const r = rng(91)
  for (let i = 0; i < 260; i++) {
    const wx = (r() - 0.5) * 7200, wy = (r() - 0.5) * 7200, rr = 160 + r() * 520, c = pal.puffs[i % 3]
    const x = X(wx), y = Y(wy), R = rr * z
    if (x + R < 0 || x - R > v.w || y + R < 0 || y - R > v.h) continue
    const g = ctx.createRadialGradient(x, y, 0, x, y, R)
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill()
  }
  // strata (B): long cloud bands drifting across, wavy edges
  if (pal.strata) {
    for (let k = -14; k <= 14; k++) {
      const wy0 = k * 230
      const y0 = Y(wy0)
      if (y0 < -200 || y0 > v.h + 200) continue
      ctx.fillStyle = pal.strata[(k + 28) % pal.strata.length]
      ctx.beginPath()
      const th = (60 + 40 * Math.sin(k * 1.7)) * z
      for (let x = -20; x <= v.w + 20; x += 16) {
        const wx = (x - v.w / 2) / z + v.cx
        ctx.lineTo(x, y0 + Math.sin(wx * 0.0021 + k + T * 0.12) * 46 * z + Math.sin(wx * 0.0057 - k) * 14 * z)
      }
      for (let x = v.w + 20; x >= -20; x -= 16) {
        const wx = (x - v.w / 2) / z + v.cx
        ctx.lineTo(x, y0 + th + Math.sin(wx * 0.0019 + k * 2 + T * 0.1) * 40 * z)
      }
      ctx.closePath(); ctx.fill()
    }
  }
  // graze grooves: where the Voranyx fed the cavern hollow, the cloud is scored in sweeping sets of parallel
  // channels (a body's width apart), like a grazing path: a dark cut + a faint lit lip on the far side
  const g = rng(pal.id === 'B' ? 333 : 17)
  for (let s = 0; s < 230; s++) {
    const cx = (g() - 0.5) * 7000, cy = (g() - 0.5) * 7000, R = 260 + g() * 900, a0 = g() * Math.PI * 2
    const len = 0.25 + g() * 0.4, lanes = 3 + Math.floor(g() * 4), gap = 26 + g() * 10, wdt = 12 + g() * 6
    const bx = X(cx), by = Y(cy), BR = (R + lanes * gap) * z
    if (bx + BR < -50 || bx - BR > v.w + 50 || by + BR < -50 || by - BR > v.h + 50) continue
    for (let l = 0; l < lanes; l++) {
      const rr = (R + l * gap) * z
      ctx.lineCap = 'round'
      ctx.strokeStyle = pal.groove; ctx.lineWidth = wdt * z
      ctx.beginPath(); ctx.arc(bx, by, rr, a0, a0 + len); ctx.stroke()
      ctx.strokeStyle = pal.lip; ctx.lineWidth = Math.max(1, 2.2 * z)
      ctx.beginPath(); ctx.arc(bx, by, rr + wdt * z * 0.55, a0 + 0.02, a0 + len - 0.02); ctx.stroke()
      if (pal.seam && g() < 0.35) { // C: dross light caught in the bottom of a groove
        ctx.save(); ctx.strokeStyle = pal.seam; ctx.globalAlpha = 0.28; ctx.lineWidth = Math.max(1, 1.6 * z)
        ctx.shadowBlur = 8; ctx.shadowColor = pal.seam
        ctx.beginPath(); ctx.arc(bx, by, rr, a0 + len * 0.2, a0 + len * (0.4 + g() * 0.5)); ctx.stroke(); ctx.restore()
      }
    }
  }
  // suspended grains of mana in the cloud: far smaller and dimmer than a seed (a seed is a 4 px glowing diamond)
  const sp = rng(5)
  ctx.fillStyle = pal.specks
  for (let i = 0; i < 2400; i++) {
    const x = X((sp() - 0.5) * 7000), y = Y((sp() - 0.5) * 7000), a = sp()
    if (x < 0 || x > v.w || y < 0 || y > v.h) continue
    ctx.globalAlpha = 0.05 + 0.10 * a
    ctx.fillRect(x, y, 1, 1)
  }
  ctx.globalAlpha = 1
}

// today's in-run floor (page.tsx): black + violet specks
function drawToday(ctx: CanvasRenderingContext2D, v: View) {
  const { X, Y } = mk(v)
  ctx.fillStyle = '#04040a'; ctx.fillRect(0, 0, v.w, v.h)
  const r = rng(0x511)
  for (let i = 0; i < 300; i++) {
    const x = X((r() - 0.5) * 6800), y = Y((r() - 0.5) * 6800), s = 0.5 + r() * 1.3, p = r() * 6.28
    ctx.globalAlpha = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(T * 1.1 + p)); ctx.fillStyle = '#7b6fa6'
    ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill()
  }
  ctx.globalAlpha = 1
}

// ---- the scene: one shared Silt moment ----
const silt: Silt = {
  grey: [{ x: 300, y: -400, r: 210 }],
  giants: [giantCoil(-430, 480, 0.8, 1)],
} as unknown as Silt
const FOOD = (() => {
  const r = rng(42), out: { x: number; y: number; k: 'seed' | 'dross'; el: Element | null }[] = []
  const els: (Element | null)[] = ['mana', 'storm', 'earth', 'water', null]
  while (out.length < 230) {
    const x = (r() - 0.5) * 2400, y = (r() - 0.5) * 2000
    if (silt.grey.some((g) => Math.hypot(g.x - x, g.y - y) < g.r)) continue
    if (silt.giants.some((g) => { for (let i = 0; i < g.trail.length; i += 2) if (Math.hypot(g.trail[i] - x, g.trail[i + 1] - y) < g.r + 10) return true; return false })) continue
    out.push({ x, y, k: r() < 0.7 ? 'seed' : 'dross', el: els[Math.floor(r() * 5)] })
  }
  return out
})()

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill()
}
function drawFood(ctx: CanvasRenderingContext2D, v: View) {
  const { X, Y } = mk(v)
  for (const f of FOOD) {
    const x = X(f.x), y = Y(f.y)
    if (x < -8 || x > v.w + 8 || y < -8 || y > v.h + 8) continue
    if (f.k === 'seed') {
      const c = f.el ? ELEM_COLOR[f.el] : BLANK
      ctx.fillStyle = c; ctx.shadowBlur = 10; ctx.shadowColor = c
      diamond(ctx, x, y, 4 + 0.6 * Math.sin(T * 4 + f.x))
    } else {
      ctx.fillStyle = '#9fb6c8'; ctx.shadowBlur = 5; ctx.shadowColor = '#9fb6c8'
      ctx.beginPath(); ctx.arc(x, y, 1.7, 0, Math.PI * 2); ctx.fill()
    }
  }
  ctx.shadowBlur = 0
}

// a slithering spine, head-first [x,y,r] in screen px
function spine(v: View, hx: number, hy: number, a: number, mass: number, beads: number, amp: number, ph: number): number[] {
  const { X, Y } = mk(v), br = bodyRadius(mass), sp = br * 0.62, out: number[] = []
  for (let i = 0; i < beads; i++) {
    const d = i * sp, off = Math.sin(d * 0.012 + ph) * amp * Math.min(1, i / 10)
    const wx = hx - Math.cos(a) * d - Math.sin(a) * off, wy = hy - Math.sin(a) * d + Math.cos(a) * off
    out.push(X(wx), Y(wy), br * v.zoom * (1 - 0.55 * Math.pow(i / beads, 1.8)))
  }
  return out
}
const SERPS = [
  { hx: 150, hy: 20, a: 0.12, mass: 70, beads: 100, amp: 45, ph: 0.4, el: 'water' as Element, you: true, look: previewLook('water', 4) },
  { hx: -470, hy: -250, a: 0.9, mass: 120, beads: 150, amp: 70, ph: 2.1, el: 'storm' as Element, you: false, look: null },
  { hx: 560, hy: 260, a: 2.7, mass: 40, beads: 90, amp: 50, ph: 1.0, el: 'earth' as Element, you: false, look: null },
]
function drawSerps(ctx: CanvasRenderingContext2D, v: View) {
  for (const s of SERPS) {
    const pts = spine(v, s.hx, s.hy, s.a, s.mass, s.beads, s.amp, s.ph)
    drawSerpent(ctx, { pts, angle: s.a, element: s.el, skin, isPlayer: s.you, hot: false, t: T, cw: v.w, ch: v.h, look: s.look })
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0
}

export function drawArena(ctx: CanvasRenderingContext2D, palId: string, w: number, h: number) {
  const v: View = { cx: 60, cy: -10, zoom: ZOOM, w, h }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (palId === 'today') drawToday(ctx, v); else drawFloor(ctx, PALS[palId], v)
  const { X, Y } = mk(v)
  drawSilt(ctx, silt, X, Y, v.zoom, T, w, h)
  drawFood(ctx, v)
  drawSerps(ctx, v)
}

// ---- the EDGE: the whole cavern's rim is one Ancient asleep, coiled round the hollow ----
// Its body lies along the ring (two turns, the outer one half-buried in the cloud wall), banded and ridged like a
// sleeping giant in the open, with one head resting on its own coils and its eye shut. The fall line = its inner flank.
export function drawEdge(ctx: CanvasRenderingContext2D, palId: string, w: number, h: number) {
  const pal = PALS[palId], R = ARENA_R0
  const ang0 = -0.32 // camera looks at the rim here
  const v: View = { cx: Math.cos(ang0) * (R - 380), cy: Math.sin(ang0) * (R - 380), zoom: ZOOM, w, h }
  const { X, Y } = mk(v), z = v.zoom
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  drawFloor(ctx, pal, v)
  const BR = 78 // the Ancient's body radius (world): ~2.6x a giant in the open, it is the biggest thing in the Silt
  // beyond the rim: the cloud wall (packed, unhollowed), darker, its own carved face toward the hollow
  ctx.save()
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.arc(X(0), Y(0), (R + BR * 0.4) * z, 0, Math.PI * 2, true)
  const wg = ctx.createRadialGradient(X(0), Y(0), (R + BR) * z, X(0), Y(0), (R + 900) * z)
  wg.addColorStop(0, pal.wallLit); wg.addColorStop(0.12, pal.wall); wg.addColorStop(1, '#000000')
  ctx.fillStyle = wg; ctx.fill('evenodd')
  ctx.restore()
  // the body path along the ring: radius wobbles a little so it reads as a laid-down body, not a pipe
  const ring = (rOff: number, ph: number) => {
    const pts: [number, number][] = []
    for (let a = ang0 - 0.7; a <= ang0 + 0.7; a += 0.004) {
      const rr = R + rOff + Math.sin(a * 23 + ph) * 18 + Math.sin(a * 61 + ph * 2) * 6
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr])
    }
    return pts
  }
  const strand = (pts: [number, number][], bw: number, dark: string, ridge: string, band: string, glow: number) => {
    const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))) }
    ctx.save()
    ctx.globalAlpha = glow; ctx.strokeStyle = '#6b4f8f'; ctx.shadowBlur = 26; ctx.shadowColor = '#6b4f8f'
    ctx.lineWidth = (bw * 2 + 22) * z; path(); ctx.stroke()
    ctx.shadowBlur = 0; ctx.globalAlpha = 1
    ctx.strokeStyle = dark; ctx.lineWidth = bw * 2 * z; path(); ctx.stroke()
    ctx.strokeStyle = ridge; ctx.lineWidth = bw * 0.8 * z; path(); ctx.stroke()
    // scales: banding across, every ~0.7 body widths
    ctx.strokeStyle = band; ctx.lineWidth = Math.max(1, 3 * z)
    for (let i = 4; i < pts.length - 4; i += 9) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]
      const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, hh = bw * 0.9
      ctx.beginPath(); ctx.moveTo(X(x0 + Math.cos(a) * hh), Y(y0 + Math.sin(a) * hh)); ctx.lineTo(X(x0 - Math.cos(a) * hh), Y(y0 - Math.sin(a) * hh)); ctx.stroke()
    }
    ctx.restore()
  }
  const breath = 0.6
  // outer turn (half in the wall), then the inner turn: the one you can strike
  strand(ring(BR * 2.3, 2), BR * 0.95, '#1d1726', '#2f2640', 'rgba(140,110,170,0.22)', 0.12)
  strand(ring(0, 0), BR, '#2b2236', '#4a3c5e', 'rgba(140,110,170,0.35)', 0.18 + 0.12 * breath)
  // the head: resting on the inner turn, nose along the rim, eye shut (same shut-eye arc as drawSilt's giants)
  const ha = ang0 - 0.07, hx = Math.cos(ha) * (R - BR * 0.3), hy = Math.sin(ha) * (R - BR * 0.3)
  const dirA = ha - Math.PI / 2 // facing along the rim
  ctx.fillStyle = '#2b2236'; ctx.strokeStyle = '#4a3c5e'; ctx.lineWidth = Math.max(1, 3 * z)
  ctx.beginPath(); ctx.ellipse(X(hx), Y(hy), BR * 1.5 * z, BR * 1.1 * z, dirA, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = 'rgba(190,160,220,0.55)'; ctx.lineWidth = Math.max(1.5, 3 * z)
  for (const side of [1, -1]) {
    const ex = hx + Math.cos(dirA) * BR * 0.6 + Math.cos(dirA + side * Math.PI / 2) * BR * 0.55
    const ey = hy + Math.sin(dirA) * BR * 0.6 + Math.sin(dirA + side * Math.PI / 2) * BR * 0.55
    ctx.beginPath(); ctx.arc(X(ex), Y(ey), BR * 0.26 * z, dirA + 0.4, dirA + Math.PI - 0.4); ctx.stroke()
  }
  // a breath: three faint motes drifting off the nostrils
  ctx.fillStyle = '#b9a6d6'
  for (let i = 0; i < 3; i++) {
    const d = BR * (1.9 + i * 0.5)
    ctx.globalAlpha = 0.35 - i * 0.1
    ctx.beginPath(); ctx.arc(X(hx + Math.cos(dirA) * d), Y(hy + Math.sin(dirA) * d - i * 14), (3 - i * 0.6) * z * 2, 0, Math.PI * 2); ctx.fill()
  }
  ctx.globalAlpha = 1
  // the game around it: seeds thin toward the rim, a serpent near the flank, the existing void-edge cue
  const r = rng(77)
  for (let i = 0; i < 60; i++) {
    const a = ang0 + (r() - 0.5) * 0.5, rr = R - BR * 1.3 - r() * 900
    const x = X(Math.cos(a) * rr), y = Y(Math.sin(a) * rr)
    if (x < 0 || x > w || y < 0 || y > h) continue
    const els: Element[] = ['mana', 'storm', 'earth', 'water'], c = ELEM_COLOR[els[i % 4]]
    ctx.fillStyle = c; ctx.shadowBlur = 10; ctx.shadowColor = c; diamond(ctx, x, y, 4.3)
  }
  ctx.shadowBlur = 0
  const px = Math.cos(ang0 + 0.05) * (R - 520), py = Math.sin(ang0 + 0.05) * (R - 520)
  const pts = spine(v, px, py, ang0 + 0.05, 70, 120, 60, 0.3)
  drawSerpent(ctx, { pts, angle: ang0 + 0.05, element: 'water', skin, isPlayer: true, hot: false, t: T, cw: w, ch: h, look: previewLook('water', 4) })
  ctx.globalAlpha = 1; ctx.shadowBlur = 0
  // the existing edge cue (page.tsx), recoloured to the giant's breath violet
  const k = 0.7, Rr = Math.min(w, h) * 0.46, hxs = X(px), hys = Y(py)
  ctx.strokeStyle = '#b9a6d6'; ctx.shadowBlur = 14 + 10 * k; ctx.shadowColor = '#6b4f8f'
  ctx.globalAlpha = 0.18 + 0.55 * k; ctx.lineWidth = 2 + 2 * k; ctx.setLineDash([6, 8])
  ctx.beginPath(); ctx.arc(hxs, hys, Rr, ang0 - 0.5 - 0.4 * k, ang0 + 0.5 + 0.4 * k); ctx.stroke()
  ctx.setLineDash([]); ctx.shadowBlur = 0; ctx.globalAlpha = 1
}

// readability: WCAG contrast of each thing that must read, against the mean floor colour under the play area
function lum(r: number, g: number, b: number) {
  const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
function contrast(palId: string): Record<string, number> {
  const c = document.createElement('canvas'); c.width = 640; c.height = 400
  const ctx = c.getContext('2d')!
  const v: View = { cx: 60, cy: -10, zoom: ZOOM, w: 640, h: 400 }
  if (palId === 'today') drawToday(ctx, v); else drawFloor(ctx, PALS[palId], v)
  const d = ctx.getImageData(0, 0, 640, 400).data
  let r = 0, g = 0, b = 0, n = 0
  for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
  const L0 = lum(r / n, g / n, b / n)
  const cr = (col: string) => { const L1 = lum(...hex(col)); return +((Math.max(L0, L1) + 0.05) / (Math.min(L0, L1) + 0.05)).toFixed(2) }
  return { mana: cr(ELEM_COLOR.mana), storm: cr(ELEM_COLOR.storm), earth: cr(ELEM_COLOR.earth), water: cr(ELEM_COLOR.water), blank: cr(BLANK), grey: cr('#969698'), giant: cr('#2b2236') }
}

// ---- mount ----
for (const el of Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas[data-arena]'))) {
  const w = +el.dataset.w!, h = +el.dataset.h!
  el.width = w; el.height = h; el.style.width = `${el.dataset.dw ?? w}px`
  drawArena(el.getContext('2d')!, el.dataset.arena!, w, h)
}
for (const el of Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas[data-edge]'))) {
  const w = +el.dataset.w!, h = +el.dataset.h!
  el.width = w; el.height = h; el.style.width = `${el.dataset.dw ?? w}px`
  drawEdge(el.getContext('2d')!, el.dataset.edge!, w, h)
}
;(window as unknown as { __contrast: unknown }).__contrast = Object.fromEntries(['today', 'A', 'B', 'C'].map((p) => [p, contrast(p)]))
;(window as unknown as { __done: boolean }).__done = true
void ATHER
