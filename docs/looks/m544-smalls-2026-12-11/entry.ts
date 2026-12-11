// M544 ancient pass 3 (12-11): the WIRED draw code (lib/caverns-draw.ts: the player's serpent drawn huge) standalone
// for the look sheet: the head asleep / peeking (close), the rim at play zoom 0.64 with no head in frame (full + closed
// ring), and a player serpent (drawSerpentPose, the run's own draw) beside its body and beside its head.
import { drawCavernsFloor, drawAncient, ancientGeom, HEAD_ANG } from '../../../src/app/voranyx/lib/caverns-draw'
import { drawSerpentPose } from '../../../src/app/voranyx/lib/serpent-draw'
import { previewLook } from '../../../src/app/voranyx/lib/stage-looks'
import { ARENA_R0, ARENA_RMIN } from '../../../src/app/voranyx/lib/voranyx'

type P = { x: number; y: number; ang: number } | null
function frame(el: HTMLCanvasElement, radius: number, zoom: number, cx: number, cy: number, near: boolean, t: number, pl: P) {
  const w = +el.dataset.w!, h = +el.dataset.h!
  el.width = w; el.height = h
  const ctx = el.getContext('2d')!
  const toX = (x: number) => (x - cx) * zoom + w / 2, toY = (y: number) => (y - cy) * zoom + h / 2
  const g = ancientGeom(radius)
  const hx = Math.cos(HEAD_ANG) * g.head, hy = Math.sin(HEAD_ANG) * g.head
  const head = near ? { x: hx - Math.cos(HEAD_ANG) * 500, y: hy - Math.sin(HEAD_ANG) * 500 } : null
  for (let i = 0; i < (near ? 40 : 1); i++) drawAncient(ctx, radius, toX, toY, zoom, t + i * 0.05, w, h, { x: cx, y: cy }, head)
  drawCavernsFloor(ctx, toX(0), toY(0), zoom, w, h, radius)
  drawAncient(ctx, radius, toX, toY, zoom, t + 2, w, h, { x: cx, y: cy }, head)
  // a player serpent (stage 3, water) at run size: neck radius 15 world units x zoom, beads at the run's 0.55 spacing
  if (pl) drawSerpentPose(ctx, { hx: toX(pl.x), hy: toY(pl.y), angle: pl.ang, r: 15 * zoom, beads: 70, step: 0.55, element: 'water', look: previewLook('water', 3), t, cw: w, ch: h })
}
for (const el of Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas[data-v]'))) {
  const v = el.dataset.v!, R = v.includes('closed') ? ARENA_RMIN : ARENA_R0
  const g = ancientGeom(R)
  const hx = Math.cos(HEAD_ANG) * g.head, hy = Math.sin(HEAD_ANG) * g.head
  const out = (a: number, d: number) => ({ x: Math.cos(a) * d, y: Math.sin(a) * d })
  if (v.startsWith('head')) { const c = out(HEAD_ANG - 0.03, g.head - 60); frame(el, R, 0.42, c.x, c.y, v.includes('peek'), 1.2, null) }
  else if (v === 'near-head') { const c = out(HEAD_ANG + 0.04, R - 330), p = out(HEAD_ANG + 0.07, R - 260); frame(el, R, 0.64, c.x, c.y, true, 1.2, { ...p, ang: HEAD_ANG + 0.07 - Math.PI / 2 - 0.6 }) }
  else if (v === 'near-body') { const a = HEAD_ANG + 1.6, c = out(a, R - 160), p = out(a + 0.03, R - 120); frame(el, R, 0.64, c.x, c.y, false, 1.2, { ...p, ang: a + Math.PI / 2 + 0.25 }) }
  else { const a = HEAD_ANG + 2.4; const c = out(a, R - 60); frame(el, R, 0.64, c.x, c.y, false, 1.2, null) }
}
;(window as unknown as { __done: boolean }).__done = true
