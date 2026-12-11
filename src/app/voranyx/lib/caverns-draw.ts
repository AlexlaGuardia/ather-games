// M544 caverns: the in-run arena look of the life game (?lives=1 only; the arcade keeps its black + specks).
// Take C (Alex 12-11, docs/looks/m544-caverns-2026-12-11): the Voranyx Caverns floor, amber, scored with graze
// grooves that hold dross light, PRE-RENDERED into one repeating opaque tile laid with one pattern fill per frame.
// The EDGE is one sleeping Ancient coiled round the hollow. Pass 3 (Alex 12-11 in seat, athernyx 6da3832,
// world/voranyx.md:21 + design-briefs/voranyx-ancient.md): a Voranyx is SOLID and OPAQUE and glows from within, and
// the Ancient is THE PLAYER'S SERPENT DRAWN HUGE: the same drawSerpent (body beads, side fins, ridge, marks, head,
// crest, marking) at the radiant stage, one bead = ANCIENT_BR. Kept from the brief: a stacked crest (older crests
// laid behind the head like the rims of sheds), its first colour only at the crest, the other three elements as worn
// soft bands down the body, a slow light pulse travelling down it, eyes shut, one eye that cracks open and glows
// while a serpent's head is near its head. Its inner turn's inner flank lies exactly on w.radius (the kill line,
// unchanged in the sim), so the body tightens with the ring as it closes.
import { ELEM_COLOR, SKELETON, SKINS, type Skin } from './serpent'
import { drawSerpent, crestFinPath, type SerpentTint } from './serpent-draw'
import { previewLook, STAGE_LOOKS } from './stage-looks'
import { ARENA_R0, type Element } from './voranyx'

export const FLOOR_C = {
  base: '#35210f', puffs: ['rgba(255,170,80,0.10)', 'rgba(255,210,140,0.07)', 'rgba(20,10,4,0.28)'],
  groove: 'rgba(12,6,2,0.30)', seam: '#ff9d3a',
  wall: '#140a04', wallLit: '#8a5524', specks: '#ffd8a0',
}
export const ANCIENT_BR = 120 // world units: the Ancient's body (bead) radius (the concept's 78, LARGER per Alex 12-11)
export const HEAD_ANG = -0.32 // world angle its head rests at
export const HEAD_OFF = 2.2 // head (neck point) this many body radii outside the kill line: it rests up on its coils
export const PEEK_D = 900 // a serpent's head this close to its head: one eye cracks open
// M544 smalls (review: its mana marking's two cyan dots over the eyes read as OPEN EYES on a sleeper): asleep they burn
// at this alpha; the peeking side's dot brightens with its eye
export const BROW_SLEEP = 0.15
export const browAlpha = (eye: number): number => BROW_SLEEP + (1 - BROW_SLEEP) * Math.max(0, Math.min(1, eye))
export const BODY_CORE = '#2b2236' // (contrast table key kept: the old dark core, for the sheet's comparison)
export const FIRST: Element = 'mana' // its first colour (palette call, Jin's; canon only says "shows only at the crest")
export const ANCIENT_STAGE = 5 // radiant
export const ANCIENT_LOOK = previewLook(FIRST, ANCIENT_STAGE)
const ELS: Element[] = ['mana', 'storm', 'earth', 'water']
// the body's bands are SECOND colours only: the first colour shows nowhere but the crest (canon)
export const BAND_ELS: Element[] = ELS.filter((e) => e !== FIRST)
export const BAND_S = 5 * ANCIENT_BR // one worn colour band per ~5 body radii of body length
export const WORN = '#b4aacb' // old pale light the bands have worn toward
export const GLOW = '#b9a6d6' // the light it gives off (the edge cue's colour)
export const HEAD_STOPS: [string, string] = ['#f1ebff', '#9a8cc0']
// the breath: a light pulse travels down the body from the head, one every PULSE_L world units at PULSE_V,
// so any one stretch of body brightens every PULSE_L / PULSE_V seconds
export const PULSE_L = 1600, PULSE_V = 320, PULSE_W = 260
// its stacked crest: this many older crests laid behind the youngest (the head's own), each a size larger
export const CREST_SHEDS = 6, CREST_STEP = 0.07, CREST_BACK = 0.32 // per older shed: larger by STEP, set back BACK head radii
const BEAD_STEP = 0.55 // body radii between beads (a run's spacing, page.tsx)
const NECK = 6 * ANCIENT_BR // body length over which the neck rises from the inner turn to the head
const TURN_OUT = 0.4 // rad: where the body steps out from its inner turn to its outer turn
const OUTER = 1.4 * Math.PI // rad of outer turn before the tail
export const OUTER_GAP = 2.1 // the outer turn's inner flank, in body radii outside the kill line

// ── pure geometry (tested) ──────────────────────────────────────────────────────
// how far the head (with its crest) reaches toward the hollow from the neck point, in body radii: the radiant
// crest fin's tip (crestFinPath: 0.9 + 0.55 x crestLen head radii out) at the head's scale. The stacked older crests
// lie flat on that side (only lengthened), so this bounds the whole head.
export const HEAD_HALF_IN = (0.9 + 0.55 * STAGE_LOOKS[FIRST][ANCIENT_STAGE - 1].crestLen) * SKELETON.headScale
// the inner turn's centre line, the outer turn's, and the head (neck point), for a ring of this radius
export function ancientGeom(radius: number) {
  const B = ANCIENT_BR
  return { inner: radius, centre: radius + B, outer: radius + (OUTER_GAP + 1) * B, head: radius + HEAD_OFF * B, headInner: radius + (HEAD_OFF - HEAD_HALF_IN) * B }
}
const smooth = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c) }
export interface AncientBody { x: number[]; y: number[]; r: number[]; s: number[]; phi: number[]; c: number[] }
// the whole body, head first, as beads in world space: the neck rises off the inner turn to the head; the inner turn
// runs once round the hollow (inner flank on the kill line) and on past the neck, so the ring is closed at every
// angle; then the body steps out to an outer turn that tapers to the tail. s = body length from the head.
export function ancientBody(radius: number): AncientBody {
  const B = ANCIENT_BR, rcIn = radius + B
  const phiN = NECK / rcIn, phi1 = 2 * Math.PI + phiN, phi2 = phi1 + TURN_OUT, phiEnd = phi2 + OUTER, phiT = phi2 + 0.3 * OUTER
  const o: AncientBody = { x: [], y: [], r: [], s: [], phi: [], c: [] }
  let phi = 0, s = 0
  while (phi <= phiEnd) {
    const r = phi < phiT ? B : B * (1 - 0.6 * ((phi - phiT) / (phiEnd - phiT)) ** 1.5)
    const lift = (HEAD_OFF - 1) * B * (1 - smooth(phi / phiN))
    const out = phi < phi1 ? 0 : smooth((phi - phi1) / TURN_OUT)
    const c = radius + r + lift + out * OUTER_GAP * B
    const a = HEAD_ANG + phi
    o.x.push(Math.cos(a) * c); o.y.push(Math.sin(a) * c); o.r.push(r); o.s.push(s); o.phi.push(phi); o.c.push(c)
    const step = BEAD_STEP * r
    phi += step / c; s += step
  }
  return o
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
// the element of band b (bands run down the body from the head, BAND_S long each)
export function bandElement(b: number): Element {
  return BAND_ELS[Math.floor(hash(Math.floor(b)) * BAND_ELS.length) % BAND_ELS.length]
}
// how worn band i is (its colour's strength), 0.45..1
export const bandWear = (i: number) => 0.45 + 0.55 * hash(i * 3.1 + 11)
function hexRGB(h: string): [number, number, number] { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number] }
const toHex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const mix = (a: number[], b: number[], w: number) => a.map((v, i) => v + (b[i] - v) * w)
// a band's worn colour: its element's colour worn toward old pale light
function bandRGB(b: number): number[] { return mix(hexRGB(WORN), hexRGB(ELEM_COLOR[bandElement(b)]), 0.25 + 0.5 * bandWear(b)) }
// the body's base colour (HEX: the stage banding darkens it) at body length s: its band's worn colour, fading softly
// into the next band over the last half of each band, through the worn pale between (two colours never blend into a
// third: earth into water would read as its first colour)
export function bandColorAt(s: number): string {
  const f = s / BAND_S, b = Math.floor(f), k = smooth((f - b - 0.5) / 0.5)
  return toHex(mix(mix(bandRGB(b), bandRGB(b + 1), k), hexRGB(WORN), 0.65 * Math.sin(Math.PI * k)))
}
// the colour a band's marks (ridge, motif) are tinted from: its element's own colour, unworn (HEX)
export function bandMarkAt(s: number): string { return ELEM_COLOR[bandElement(Math.floor(s / BAND_S + 0.25))] }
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
// runs of consecutive indices where vis[i] holds (the body windows a camera sees)
export function visibleRuns(vis: boolean[]): [number, number][] {
  const out: [number, number][] = []
  let i0 = -1
  for (let i = 0; i <= vis.length; i++) {
    if (i < vis.length && vis[i]) { if (i0 < 0) i0 = i } else if (i0 >= 0) { out.push([i0, i - 1]); i0 = -1 }
  }
  return out
}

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
export interface CavernsFrame { radius: number; inner: number; centre: number; span: number; pts: number; headOnScreen: boolean; eye: number; brow: number; headX: number; headY: number }
let eyeOpen = 0, lastT = -1
export let lastCaverns: CavernsFrame | null = null
let bodyMemo: { radius: number; b: AncientBody } | null = null
const SKIN = SKINS.default as Skin

export function drawAncient(
  ctx: CanvasRenderingContext2D, radius: number, toX: (x: number) => number, toY: (y: number) => number,
  zoom: number, t: number, cw: number, ch: number, cam: { x: number; y: number }, head: { x: number; y: number } | null,
): CavernsFrame {
  const B = ANCIENT_BR, G = ancientGeom(radius), z = zoom
  const dt = lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - lastT)); lastT = t
  if (!bodyMemo || bodyMemo.radius !== radius) bodyMemo = { radius, b: ancientBody(radius) }
  const body = bodyMemo.b, N = body.x.length
  // the beads a camera can see (plus a margin for fins + glow)
  const D = Math.hypot(cw, ch) / 2 / zoom + 2.6 * B
  const vis = body.x.map((x, i) => Math.hypot(x - cam.x, body.y[i] - cam.y) < D)
  const runs = visibleRuns(vis)
  // the peek: one eye (the hollow side) eases open while a serpent's head is near its head
  const hx = body.x[0], hy = body.y[0]
  const near = !!head && Math.hypot(head.x - hx, head.y - hy) < PEEK_D
  eyeOpen = easeEye(eyeOpen, near, dt)
  const brow: [number, number] = [browAlpha(eyeOpen), browAlpha(0)] // the peeking (hollow) side's dot brightens with its eye
  const cols = new Map<number, string>()
  // bead bi (drawSerpent's index: 0 = the bead behind the head = body index 1)
  const tint: SerpentTint = {
    bead: (bi) => { let c = cols.get(bi); if (!c) { c = bandColorAt(body.s[Math.min(N - 1, bi + 1)]); cols.set(bi, c) } return c },
    mark: (bi) => bandMarkAt(body.s[Math.min(N - 1, bi + 1)]),
    glow: GLOW, head: HEAD_STOPS, crest: ELEM_COLOR[FIRST], eyes: [eyeOpen, 0], brow,
  }
  const base = { angle: 0, element: FIRST, skin: SKIN, isPlayer: true, hot: false, t, cw, ch, look: ANCIENT_LOOK, tint, nAll: N }
  let drawn = 0
  ctx.save()
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowBlur = 0
  // the body, tail-most window first so the head end lies on top (the outer turn under, the neck over its coils)
  for (let k = runs.length - 1; k >= 0; k--) {
    const [i0, i1] = runs[k]
    const pts: number[] = []
    for (let i = i0; i <= i1; i++) pts.push(toX(body.x[i]), toY(body.y[i]), body.r[i] * z)
    drawSerpent(ctx, { ...base, pts, bi0: i0, head: false, tail: i1 === N - 1 })
    drawn += i1 - i0 + 1
    // the breath: a soft swell of light travelling down the body from the head (pulseAt), over the finished beads
    ctx.fillStyle = '#f4eeff'
    for (let i = i1; i >= i0; i--) {
      const p = pulseAt(body.s[i], t)
      if (p < 0.03) continue
      ctx.globalAlpha = 0.16 * p
      ctx.beginPath(); ctx.arc(toX(body.x[i]), toY(body.y[i]), body.r[i] * z * 0.9, 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  // the head: the stacked crest behind it, then the player's own head (drawSerpent, one bead) on top
  const sx = toX(hx), sy = toY(hy), reach = 7 * B * z
  const onScreen = !(sx + reach < 0 || sx - reach > cw || sy + reach < 0 || sy - reach > ch)
  if (onScreen) {
    const ang = Math.atan2(body.y[0] - body.y[1], body.x[0] - body.x[1])
    drawStackedCrest(ctx, sx, sy, ang, B * z, t)
    drawSerpent(ctx, { ...base, pts: [sx, sy, B * z], angle: ang, head: true, tail: false })
  }
  ctx.restore()
  lastCaverns = { radius, inner: G.inner, centre: G.centre, span: runs.length, pts: drawn, headOnScreen: onScreen, eye: +eyeOpen.toFixed(3), brow: +brow[0].toFixed(3), headX: hx, headY: hy }
  return lastCaverns
}

// the stacked crest: the radiant's crest fins (crestFinPath, the one every serpent wears) laid again and again behind
// the head's own, each older shed set further back down the neck and a size larger, so their edges stack like the
// rims of a thousand sheds; all in its first colour, the only place it shows. On the hollow side the sheds only run
// back (never reach further in), so the head never pokes past the kill line.
export function drawStackedCrest(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, r0: number, t: number) {
  const L = STAGE_LOOKS[FIRST][ANCIENT_STAGE - 1], r = r0 * SKELETON.headScale, first = ELEM_COLOR[FIRST]
  const brow = 0.75 * r, breath = 0.5 + 0.5 * Math.sin(t * (Math.PI * 2 / (PULSE_L / PULSE_V)))
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
  ctx.lineJoin = 'round'
  for (let k = CREST_SHEDS; k >= 1; k--) {
    const s = 1 + CREST_STEP * k, age = k / CREST_SHEDS // 1 = the oldest, furthest back
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.translate(brow - CREST_BACK * k * r, 0); ctx.scale(s, sd > 0 ? s : 1); ctx.translate(-brow, 0)
      crestFinPath(ctx, r, L.crestFins, L.crestLen, [sd])
      ctx.fillStyle = first; ctx.globalAlpha = 0.85 - 0.5 * age; ctx.fill()
      ctx.strokeStyle = 'rgba(4,4,10,0.6)'; ctx.lineWidth = Math.max(0.8, r * 0.08) / s; ctx.stroke()
      // each shed's rim catches the breath
      ctx.strokeStyle = '#d8fbff'; ctx.globalAlpha = (0.2 + 0.35 * breath) * (1 - 0.6 * age); ctx.lineWidth = Math.max(0.6, r * 0.035) / s; ctx.stroke()
      ctx.restore()
    }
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
