// BETA M512 (magi lane, 2026-12-09): the shiny card's BORDER, Pitch 1: Filigree (Alex picked it 12-09; default since s3).
// Scrollwork corners that overhang the card; Gleam adds the element's medallion on the left, right and bottom edges.
// Tier steps up: Shimmer = the simple corner bracket + curls, Gleam = the full scrollwork + medallions. Element motifs are
// plain shapes keyed to the four elements already in the data (Mana / Storm / Earth / Water): a four-point spark, a bolt,
// a leaf, a wave. No new names.
// Cost: each card's ornament is two static SVG data-URLs (a dark groove + the lit metal used as a MASK); the sweep that
// catches the ornament is the same CSS keyframe (ms-glint) on the card's own --per/--del timer. No per-frame React.

import type { Element } from './data'

export type Tier = 'shimmer' | 'gleam'

/** the ornament is drawn in md-card units (96 x 132) with this overhang on every side */
export const FRAME_OVERHANG = 4
const W = 96, H = 132, O = FRAME_OVERHANG
const r = (n: number) => Math.round(n * 100) / 100

/** mirror a top-left corner piece into all four corners */
function corners(g: string): string {
  return [
    `<g>${g}</g>`,
    `<g transform="translate(${W} 0) scale(-1 1)">${g}</g>`,
    `<g transform="translate(0 ${H}) scale(1 -1)">${g}</g>`,
    `<g transform="translate(${W} ${H}) scale(-1 -1)">${g}</g>`,
  ].join('')
}

/** an element motif centred on (0,0), about 9 units across, upright */
export function motif(el: Element): string {
  switch (el) {
    case 'Mana':   // four-point spark + a centre dot
      return '<path d="M0 -4.6 L1.1 -1.1 L4.6 0 L1.1 1.1 L0 4.6 L-1.1 1.1 L-4.6 0 L-1.1 -1.1 Z" stroke="none"/>'
    case 'Storm':  // a bolt
      return '<path d="M1.4 -4.8 L-2.2 0.4 L0.2 0.4 L-1.4 4.8 L2.4 -0.8 L0 -0.8 Z" stroke="none"/>'
    case 'Earth':  // a leaf with its midrib
      return '<path d="M0 -4.8 Q3.8 0 0 4.8 Q-3.8 0 0 -4.8 Z M0 -3.2 L0 4.2" fill="none" stroke-width=".85"/>'
    case 'Water':  // two stacked waves
      return '<path d="M-4.4 -1 Q-2.2 -3.4 0 -1 T4.4 -1" fill="none" stroke-width="1.1"/><path d="M-4.4 2.2 Q-2.2 -0.2 0 2.2 T4.4 2.2" fill="none" stroke-width="1.1"/>'
  }
}

/** top-left corner piece; the card corner is (0,0), the frame band runs 0..6 */
function filigreeCorner(tier: Tier): string {
  if (tier === 'shimmer') {
    // a bracket on the rim and one small curl along each edge
    return [
      '<path d="M-1.8 22 L-1.8 3.2 Q-1.8 -1.8 3.2 -1.8 L22 -1.8" fill="none" stroke-width="1.4"/>',
      '<path d="M7 -1.8 C9.5 2.6 14 2.6 14.6 -0.2 C15 -1.9 13.4 -2.6 12.6 -1.4" fill="none" stroke-width="1.15"/>',
      '<path d="M-1.8 7 C2.6 9.5 2.6 14 -0.2 14.6 C-1.9 15 -2.6 13.4 -1.4 12.6" fill="none" stroke-width="1.15"/>',
      '<circle cx="-0.6" cy="-0.6" r="2.3" stroke="none"/>',
    ].join('')
  }
  return [
    // outer rim bracket + an inner fine line on the band's inside edge
    '<path d="M-2.4 36 L-2.4 4 Q-2.4 -2.4 4 -2.4 L36 -2.4" fill="none" stroke-width="1.3"/>',
    '<path d="M5 26 L5 5 L26 5" fill="none" stroke-width=".55"/>',
    // two scrolls along each edge (hook back on themselves), a leaf wave and a bead at the tendril's end
    '<path d="M6 -2.4 C9 3.4 15.5 3.6 16.6 0 C17.3 -2.2 15.2 -3.4 14 -1.8" fill="none" stroke-width=".95"/>',
    '<path d="M17.5 1.2 C21 4.2 26 3.8 28.5 0.6 Q31.5 -2.6 35 0.4" fill="none" stroke-width=".8"/>',
    '<circle cx="37.6" cy="-2.4" r="1.05" stroke="none"/>',
    '<path d="M-2.4 6 C3.4 9 3.6 15.5 0 16.6 C-2.2 17.3 -3.4 15.2 -1.8 14" fill="none" stroke-width=".95"/>',
    '<path d="M1.2 17.5 C4.2 21 3.8 26 0.6 28.5 Q-2.6 31.5 0.4 35" fill="none" stroke-width=".8"/>',
    '<circle cx="-2.4" cy="37.6" r="1.05" stroke="none"/>',
    // the corner jewel: a ring with a stone
    '<circle cx="0" cy="0" r="3.4" fill="none" stroke-width=".9"/>',
    '<circle cx="0" cy="0" r="1.9" stroke="none"/>',
    // an inward curl in the corner (clear of the rune badge, which sits from ~6 inward)
    '<path d="M3 3 C6.5 3.4 6.2 6.2 4.6 5.6" fill="none" stroke-width=".7"/>',
  ].join('')
}

/** a medallion at (x,y): a ring holding the element's motif, flanked by two short scrolls along the edge (vertical edge) */
function medallion(el: Element, x: number, y: number, vertical: boolean): string {
  const flank = vertical
    ? `<path d="M0 -6.2 C-2.6 -9 -2.6 -12 0 -13.6" fill="none" stroke-width=".8"/><path d="M0 6.2 C-2.6 9 -2.6 12 0 13.6" fill="none" stroke-width=".8"/>`
    : `<path d="M-6.2 0 C-9 -2.6 -12 -2.6 -13.6 0" fill="none" stroke-width=".8"/><path d="M6.2 0 C9 -2.6 12 -2.6 13.6 0" fill="none" stroke-width=".8"/>`
  return `<g transform="translate(${x} ${y})"><circle r="5.6" fill="none" stroke-width=".9"/>${flank}<g transform="scale(.82)">${motif(el)}</g></g>`
}

export function filigreeSvgBody(tier: Tier, el: Element): string {
  const c = corners(filigreeCorner(tier))
  if (tier === 'shimmer') return c
  // gleam: the element's medallion on the left, right and bottom edges (the top centre carries the finish plate)
  return c + medallion(el, 2.6, H / 2, true) + medallion(el, W - 2.6, H / 2, true) + medallion(el, W / 2, H - 2.6, false)
}

/** the whole SVG document, one colour (`ink`), stretched to its box (the box is the card plus the overhang) */
export function frameSvg(tier: Tier, el: Element, ink: string, dx = 0, dy = 0): string {
  const body = filigreeSvgBody(tier, el)
  const g = dx || dy ? `<g transform="translate(${dx} ${dy})">${body}</g>` : body
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-O} ${-O} ${W + 2 * O} ${H + 2 * O}" preserveAspectRatio="none" fill="${ink}" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${g}</svg>`
}

const cache = new Map<string, { groove: string; lit: string }>()
/** the two CSS url()s for a card's ornament: the dark groove (offset a hair down-right) and the lit-metal mask */
export function frameUrls(tier: Tier, el: Element): { groove: string; lit: string } {
  const k = `${tier}|${el}`
  let v = cache.get(k)
  if (!v) {
    const u = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`
    v = { groove: u(frameSvg(tier, el, 'rgba(10,6,2,.78)', 0.45, 0.55)), lit: u(frameSvg(tier, el, '#000')) }
    cache.set(k, v)
  }
  return v
}

export const FRAME_CSS = `
.mframe { position: absolute; inset: calc(var(--mo, 4px) * -1); pointer-events: none; z-index: 3; }
.mframe-groove { background: var(--mf-groove) 0 0 / 100% 100% no-repeat; }
.mframe-lit { overflow: hidden; -webkit-mask: var(--mf-lit) 0 0 / 100% 100% no-repeat; mask: var(--mf-lit) 0 0 / 100% 100% no-repeat; }
.mshine-gleam > .mframe-lit { background: linear-gradient(135deg, #fff2c8 0%, #f2c14e 35%, #fff4d2 55%, #d9a43a 80%, #ffe9a8 100%); }
.mshine-shimmer > .mframe-lit { background: linear-gradient(135deg, color-mix(in srgb, var(--el) 35%, white), color-mix(in srgb, var(--el) 70%, white) 50%, color-mix(in srgb, var(--el) 30%, white)); }
/* the sweep CATCHES the ornament: the same glint keyframe on the card's own timer, seen only through the ornament mask */
.mframe-lit::before { content: ''; position: absolute; top: -30%; bottom: -30%; left: 0; width: 45%;
  background: linear-gradient(90deg, transparent, #fff 50%, transparent);
  transform: translateX(-160%) skewX(-22deg); will-change: transform;
  animation: ms-glint var(--per, 6s) cubic-bezier(.45,.05,.55,.95) var(--del, 0s) infinite; }
/* the band under the ornate border steps back a little so the engraving reads */
.mshine > .ms-edge.ms-ring { opacity: .62; }
@media (prefers-reduced-motion: reduce) { .mframe-lit::before { animation: none !important; opacity: 0 } }
`
