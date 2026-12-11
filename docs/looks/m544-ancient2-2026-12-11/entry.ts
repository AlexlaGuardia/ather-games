// M544 ancient pass 2 (12-11): the WIRED draw code (lib/caverns-draw.ts) rendered standalone for the look sheet:
// the Ancient's head close-up (eye shut / eye peeking) + the rim at play zoom at the full and the closed ring.
import { cavernsContrast, drawCavernsFloor, drawAncient, ancientGeom, HEAD_ANG } from '../../../src/app/voranyx/lib/caverns-draw'
import { ARENA_R0, ARENA_RMIN } from '../../../src/app/voranyx/lib/voranyx'

function frame(el: HTMLCanvasElement, radius: number, zoom: number, cx: number, cy: number, near: boolean, t: number) {
  const w = +el.dataset.w!, h = +el.dataset.h!
  el.width = w; el.height = h
  const ctx = el.getContext('2d')!
  const toX = (x: number) => (x - cx) * zoom + w / 2, toY = (y: number) => (y - cy) * zoom + h / 2
  drawCavernsFloor(ctx, toX(0), toY(0), zoom, w, h, radius)
  const g = ancientGeom(radius)
  const hx = Math.cos(HEAD_ANG) * g.head, hy = Math.sin(HEAD_ANG) * g.head
  const head = near ? { x: hx - Math.cos(HEAD_ANG) * 500, y: hy - Math.sin(HEAD_ANG) * 500 } : null
  // ease the eye: a few frames of the same moment
  for (let i = 0; i < (near ? 40 : 1); i++) drawAncient(ctx, radius, toX, toY, zoom, t + i * 0.05, w, h, { x: cx, y: cy }, head)
  drawCavernsFloor(ctx, toX(0), toY(0), zoom, w, h, radius)
  drawAncient(ctx, radius, toX, toY, zoom, t + 2, w, h, { x: cx, y: cy }, head)
}
for (const el of Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas[data-v]'))) {
  const v = el.dataset.v!, R = v.includes('closed') ? ARENA_RMIN : ARENA_R0
  const g = ancientGeom(R)
  const hx = Math.cos(HEAD_ANG) * g.head, hy = Math.sin(HEAD_ANG) * g.head
  if (v.startsWith('rimhead')) frame(el, R, 0.64, hx - Math.cos(HEAD_ANG) * 520, hy - Math.sin(HEAD_ANG) * 520, true, 1.2)
  else if (v.startsWith('head')) frame(el, R, 0.42, hx + Math.cos(HEAD_ANG - Math.PI / 2) * 200 - Math.cos(HEAD_ANG) * 120, hy + Math.sin(HEAD_ANG - Math.PI / 2) * 200 - Math.sin(HEAD_ANG) * 120, v.includes('peek'), 1.2)
  else { const a = HEAD_ANG + 0.45; frame(el, R, 0.64, Math.cos(a) * (R - 250), Math.sin(a) * (R - 250), false, 1.2) }
}
;(window as unknown as { __ct: unknown }).__ct = cavernsContrast(0.636)
;(window as unknown as { __done: boolean }).__done = true
