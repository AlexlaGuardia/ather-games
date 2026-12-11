// M544 caverns: the Ancient rim's pure geometry + its draw (pass 3: the player's serpent drawn huge).
// Run: npx tsx src/app/voranyx/lib/caverns-draw.test.ts
import * as C from './caverns-draw'
import { ARENA_R0, ARENA_RMIN } from './voranyx'
import { ELEM_COLOR, HOT, SKELETON } from './serpent'
import { STAGE_LOOKS } from './stage-looks'
import { drawSerpent } from './serpent-draw'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }
const B = C.ANCIENT_BR

// the body: the inner turn's inner flank IS the kill line at every ring radius, the ring is closed at every angle,
// nothing of the body lies inside the kill line, and the body tightens with the ring
for (const R of [ARENA_R0, 2800, ARENA_RMIN]) {
  const g = C.ancientGeom(R), b = C.ancientBody(R)
  ok(`inner flank on the kill line at ${R}`, g.centre - B === R && g.inner === R)
  const flank = b.c.map((c, i) => c - b.r[i])
  ok(`no bead lies inside the kill line at ${R}`, Math.min(...flank) >= R - 1e-6)
  // every angle round the hollow has a full-size bead whose inner flank is on the kill line, a bead step apart at most
  const onLine = b.phi.filter((_, i) => Math.abs(flank[i] - R) < 1e-6 && b.r[i] === B).map((p) => ((p % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).sort((x, y) => x - y)
  let gap = onLine[0] + 2 * Math.PI - onLine[onLine.length - 1]
  for (let i = 1; i < onLine.length; i++) gap = Math.max(gap, onLine[i] - onLine[i - 1])
  ok(`the ring is closed at ${R} (largest gap ${(gap * (R + B)).toFixed(1)}u < 0.75 body radius: the beads overlap)`, gap * (R + B) < 0.75 * B)
  ok(`the head rests up on its coils at ${R}`, Math.abs(b.c[0] - g.head) < 1e-6 && b.r[0] === B)
  ok(`head + crest never poke inside the kill line at ${R}`, g.headInner >= R)
  const outer = b.c.map((c, i) => (b.phi[i] > 2 * Math.PI + 0.9 ? c - b.r[i] : Infinity))
  ok(`the outer turn lies outside the inner at ${R}`, Math.min(...outer) >= R + 2 * B - 1)
  ok(`it tapers to a tail at ${R}`, b.r[b.r.length - 1] < 0.5 * B && b.r[b.r.length - 1] > 0.3 * B)
  ok(`body length runs head to tail at ${R}`, b.s[0] === 0 && b.s.every((s, i) => !i || s > b.s[i - 1]))
}
ok('body follows the ring (centre moves 1:1 with the radius)', C.ancientGeom(3000).centre - C.ancientGeom(2500).centre === 500)
ok('larger than the concept (78)', B > 78)
ok('the head reach is the radiant crest at head scale', Math.abs(C.HEAD_HALF_IN - (0.9 + 0.55 * STAGE_LOOKS.mana[4].crestLen) * SKELETON.headScale) < 1e-9)

// it IS the player's serpent at the radiant stage
ok('radiant stage look (5: halo + flecks)', C.ANCIENT_LOOK.stage === 5 && C.ANCIENT_LOOK.niche === C.FIRST && STAGE_LOOKS[C.FIRST][4].halo > 0)

// visible windows
ok('visibleRuns: two windows', JSON.stringify(C.visibleRuns([false, true, true, false, true])) === '[[1,2],[4,4]]')
ok('visibleRuns: none', C.visibleRuns([false, false]).length === 0)
ok('visibleRuns: all', JSON.stringify(C.visibleRuns([true, true, true])) === '[[0,2]]')

// visible span of the ring from a camera
ok('camera at the centre, ring in reach: all of it', C.visibleHalfSpan(2200, 0, 0, 2400) === Math.PI)
ok('camera at the centre, ring out of reach: none', C.visibleHalfSpan(3200, 0, 0, 1500) === 0)
ok('camera near the rim: a partial span', (() => { const h = C.visibleHalfSpan(3320, 2800, 0, 1300); return h > 0.1 && h < 1 })())

// bands: deterministic, every second colour appears down the body, the first never does
{
  const seen = new Set<string>()
  for (let b = 0; b < 200; b++) seen.add(C.bandElement(b))
  ok('every second colour bands the body', C.BAND_ELS.every((e) => seen.has(e)) && C.BAND_ELS.length === 3)
  ok('its first colour never bands the body (only the crest)', !seen.has(C.FIRST) && !C.BAND_ELS.includes(C.FIRST))
  ok('bands are stable', C.bandElement(17) === C.bandElement(17))
  let lo = 1, hi = 0
  for (let i = -40; i < 40; i++) { lo = Math.min(lo, C.bandWear(i)); hi = Math.max(hi, C.bandWear(i)) }
  ok('band wear varies and stays in 0.45..1', lo >= 0.45 && hi <= 1 && hi - lo > 0.3)
  const cs = Array.from({ length: 400 }, (_, i) => C.bandColorAt(i * 37))
  ok('band colours are hex (the stage banding darkens them)', cs.every((c) => /^#[0-9a-f]{6}$/.test(c)))
  ok('bands fade softly (no jump bigger than 40 per channel between beads 37u apart)', cs.every((c, i) => !i || [1, 3, 5].every((k) => Math.abs(parseInt(c.slice(k, k + 2), 16) - parseInt(cs[i - 1].slice(k, k + 2), 16)) <= 40)))
}
// the breath: a pulse runs down the body from the head; any one stretch brightens every PULSE_L / PULSE_V s
{
  const T = C.PULSE_L / C.PULSE_V
  ok('pulse period is a few seconds (4..7)', T >= 4 && T <= 7)
  ok('a pulse sits at the head at t=0', C.pulseAt(0, 0) > 0.99)
  ok('it has moved down the body a second later', C.pulseAt(C.PULSE_V, 1) > 0.99 && C.pulseAt(0, 1) < 0.3)
  ok('between pulses the body rests (dim)', C.pulseAt(C.PULSE_L / 2, 0) < 0.01)
}
// the eye peeks: opens while near, closes after
{
  let e = 0
  for (let i = 0; i < 60; i++) e = C.easeEye(e, true, 0.05)
  ok('eye opens while a head is near', e > 0.9 && e <= 1)
  for (let i = 0; i < 60; i++) e = C.easeEye(e, false, 0.05)
  ok('eye closes after', e < 0.05 && e >= 0)
}

// the draw: a recording canvas (every fill/stroke colour) of the Ancient at play zoom
function recCtx() {
  const used: string[] = []
  let fill = '', stroke = ''
  const grad = { addColorStop: (_o: number, c: string) => used.push(`stop:${c}`) }
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(_t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad
      if (k === 'fill') return () => used.push(`fill:${fill}`)
      if (k === 'stroke') return () => used.push(`stroke:${stroke}`)
      return () => undefined
    },
    set(_t, k, v) { if (k === 'fillStyle') fill = String(v); if (k === 'strokeStyle') stroke = String(v); return true },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, used }
}
// a colour that reads as its first colour (mana): within 30 (RGB distance) of mana itself or any lightened or darkened
// mana (the shades the shared draw makes of a colour: serpent.ts lighten / darken)
function rgbOf(c: string): number[] | null {
  if (/^#[0-9a-f]{6}$/i.test(c)) return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/); return m ? m.slice(1, 4).map(Number) : null
}
const MANA = rgbOf(ELEM_COLOR[C.FIRST])!
const MANA_SHADES: number[][] = []
for (let k = 0; k <= 0.6; k += 0.02) { MANA_SHADES.push(MANA.map((v) => v + (255 - v) * k)); MANA_SHADES.push(MANA.map((v) => v * (1 - k))) } // paler than 0.6 every colour converges on white
const isFirst = (u: string) => {
  const col = u.slice(u.indexOf(':') + 1)
  if (col === HOT) return false // every serpent's light (radiant flecks, the surge): not an element colour
  const c = rgbOf(col); if (!c) return false
  return MANA_SHADES.some((m) => Math.hypot(m[0] - c[0], m[1] - c[1], m[2] - c[2]) < 30)
}
{
  const R = ARENA_R0, z = 0.64, cw = 1280, ch = 800
  const g = C.ancientGeom(R)
  // a camera on the rim far from the head: the body only
  const a = C.HEAD_ANG + 2.2, cam = { x: Math.cos(a) * (R - 200), y: Math.sin(a) * (R - 200) }
  const toX = (x: number) => (x - cam.x) * z + cw / 2, toY = (y: number) => (y - cam.y) * z + ch / 2
  const { ctx, used } = recCtx()
  const f = C.drawAncient(ctx, R, toX, toY, z, 1.3, cw, ch, cam, null)
  ok(`body drawn as beads along the rim (${f.pts})`, f.pts > 20 && !f.headOnScreen)
  ok('the body is solid: many opaque bead fills', used.filter((u) => u.startsWith('fill:')).length > 60)
  ok(`its first colour shows nowhere on the body (${used.filter(isFirst).slice(0, 2)})`, !used.some(isFirst))
  // at its head: the crest carries the first colour, the eye peeks when near
  const hx = Math.cos(C.HEAD_ANG) * g.head, hy = Math.sin(C.HEAD_ANG) * g.head
  const cam2 = { x: hx - Math.cos(C.HEAD_ANG) * 400, y: hy - Math.sin(C.HEAD_ANG) * 400 }
  const toX2 = (x: number) => (x - cam2.x) * z + cw / 2, toY2 = (y: number) => (y - cam2.y) * z + ch / 2
  const r2 = recCtx()
  let h = C.drawAncient(r2.ctx, R, toX2, toY2, z, 10, cw, ch, cam2, null)
  ok('head on screen at its head', h.headOnScreen && h.eye < 0.05)
  ok(`asleep: its brow dots burn dim (${h.brow})`, h.brow === C.BROW_SLEEP && C.BROW_SLEEP <= 0.2)
  const firstFills = r2.used.filter((u) => u.startsWith('fill:') && isFirst(u)).length
  ok(`its first colour shows at the crest: every stacked shed (${firstFills} fills)`, firstFills >= 2 * C.CREST_SHEDS)
  for (let i = 1; i <= 40; i++) h = C.drawAncient(recCtx().ctx, R, toX2, toY2, z, 10 + i * 0.05, cw, ch, cam2, cam2)
  ok(`a serpent near its head: the eye cracks open (${h.eye})`, h.eye > 0.6)
  ok(`peeking: the open side's brow dot brightens with its eye (${h.brow})`, h.brow > 0.6 && Math.abs(h.brow - C.browAlpha(h.eye)) < 2e-3)
  for (let i = 1; i <= 60; i++) h = C.drawAncient(recCtx().ctx, R, toX2, toY2, z, 12 + i * 0.05, cw, ch, cam2, null)
  ok(`gone again: it closes (${h.eye})`, h.eye < 0.1)
}
// M544 smalls: tint.brow dims ONLY the mana marking's two dots over the eyes (both passes: dark under-dot + colour dot);
// every other fill of the head is the same colour at the same alpha
{
  const recA = () => {
    const used: string[] = []
    let fill = '', alpha = 1
    const grad = { addColorStop: () => undefined }
    const ctx = new Proxy({} as Record<string, unknown>, {
      get(_t, k) {
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad
        if (k === 'fill') return () => used.push(`${fill}@${alpha.toFixed(4)}`)
        if (k === 'globalAlpha') return alpha
        return () => undefined
      },
      set(_t, k, v) { if (k === 'fillStyle') fill = String(v); if (k === 'globalAlpha') alpha = Number(v); return true },
    })
    return { ctx: ctx as unknown as CanvasRenderingContext2D, used }
  }
  const tint = { bead: () => '#8090a0', glow: '#ffffff', head: ['#ddd', '#bbb'] as [string, string], crest: ELEM_COLOR.mana, eyes: [0, 0] as [number, number] }
  const base = { pts: [400, 300, 40], angle: 0, element: 'mana' as const, skin: { body: 'element', head: 'element', accent: 'element', bandLen: 1 } as never, isPlayer: true, hot: false, t: 1, cw: 800, ch: 600, head: true, tail: false }
  const a = recA(), b = recA()
  drawSerpent(a.ctx, { ...base, tint })
  drawSerpent(b.ctx, { ...base, tint: { ...tint, brow: [0.15, 0.15] } })
  const diff = a.used.map((u, i) => [u, b.used[i]]).filter(([x, y]) => x !== y)
  const ratioOk = diff.every(([x, y]) => x.split('@')[0] === y.split('@')[0] && Math.abs(Number(y.split('@')[1]) / Number(x.split('@')[1]) - 0.15) < 1e-3)
  ok(`brow dims exactly the 4 brow-dot fills, nothing else (${diff.length} changed, same length ${a.used.length === b.used.length})`, a.used.length === b.used.length && diff.length === 4 && ratioOk)
  const c = recA(); drawSerpent(c.ctx, { ...base, tint: { ...tint, brow: [1, 1] } })
  ok('brow [1, 1] = no brow', JSON.stringify(c.used) === JSON.stringify(a.used))
}
// the shared draw's default path is untouched by the tint options: the same calls with and without an empty tint-free call
{
  const pts: number[] = []; for (let i = 0; i < 30; i++) pts.push(400 - i * 7, 300, 8)
  const a = recCtx(), b = recCtx()
  drawSerpent(a.ctx, { pts, angle: 0, element: 'water', skin: { body: 'element', head: 'element', accent: 'element', bandLen: 1 } as never, isPlayer: true, hot: false, t: 1, cw: 800, ch: 600 })
  drawSerpent(b.ctx, { pts, angle: 0, element: 'water', skin: { body: 'element', head: 'element', accent: 'element', bandLen: 1 } as never, isPlayer: true, hot: false, t: 1, cw: 800, ch: 600, head: true, tail: true })
  ok('explicit head/tail true = the default draw', JSON.stringify(a.used) === JSON.stringify(b.used) && a.used.some((u) => u.includes(ELEM_COLOR.water)))
}

console.log(`caverns-draw: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
