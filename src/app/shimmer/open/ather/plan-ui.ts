// BETA M532 (12-10, the M526 planning tester): the planner's small layout rules, PURE so a node test reads them.
//   the Catalog card's line WRAPS (it held the cost and was cut to '198 / 6 Stone B…')
//   the Catalog's tabs + Floor toggle stay PINNED at the top of its scrolling list (Homes = 48 cards; they scrolled away)
//   the plan card's header fits ONE line on the 340 px card ('PLAN · 30 M OF WALL · 2 ROOMS · / MATERIALS' wrapped)
import type { CSSProperties } from 'react'

/** a Catalog card's second line (its colour comes from the page's ink) */
export const CAT_SUB: CSSProperties = { display: 'block', fontSize: 10.5, lineHeight: 1.25, opacity: 0.75, whiteSpace: 'normal', overflowWrap: 'anywhere' }
/** the Catalog's tab row + Floor toggle: sticky inside the panel (its padding is 10, so it pins flush with the panel's top) */
export const CAT_PAD = 10
/** the pinned row's height + a little: the panel's scroll-padding, so a card brought into view lands below it, not under it */
export const CAT_HEAD_H = 52
export const CAT_HEAD: CSSProperties = {
  display: 'flex', alignItems: 'flex-end', gap: 10, minWidth: 0, position: 'sticky', top: -CAT_PAD, zIndex: 2,
  margin: `-${CAT_PAD}px -${CAT_PAD}px 0`, padding: `${CAT_PAD}px ${CAT_PAD}px 2px`, background: 'rgb(253,249,238)', borderRadius: '14px 14px 0 0',
}

/** what the plan holds: '30 m of wall' (long) or '30 m', and its set pieces */
export const planHead = (b: { pieces: number; set: { n: number }[] }, long: boolean) => {
  const n = b.set.reduce((t, c) => t + c.n, 0), m = `${b.pieces} m${long ? ' of wall' : ''}`, s = `${n} piece${n === 1 ? '' : 's'}`
  return !n ? m : b.pieces ? `${m} · ${s}` : s
}
/** the most characters the header holds on one line of the 340 px card at PLAN_HEAD_STYLE (measured ~7.4 px a capital) */
export const PLAN_HEAD_FIT = 40
/** M531: how many Pads the plan holds */
export const padTotal = (b: { pads?: { n: number }[] }) => (b.pads ?? []).reduce((t, c) => t + c.n, 0)
const padBit = (b: { pads?: { n: number }[] }) => { const n = padTotal(b); return n ? ` · ${n} pad${n > 1 ? 's' : ''}` : '' }   // placeholder words, @lark
const headWith = (b: { pieces: number; set: { n: number }[]; rooms: number; pads?: { n: number }[] }, long: boolean, tail = true) =>
  `Plan${!b.pieces && !b.set.length && padTotal(b) ? '' : ` · ${planHead(b, long)}`}${b.rooms ? ` · ${b.rooms} room${b.rooms > 1 ? 's' : ''}` : ''}${padBit(b)}${tail ? ' · materials' : ''}`
/** the plan card's header: the long form when it fits on one line, else the short one ('30 m' for '30 m of wall'), and for a
 *  very big plan the short one without its ' · materials' tail */
export function planCardHead(b: { pieces: number; set: { n: number }[]; rooms: number; pads?: { n: number }[] }): string {
  for (const h of [headWith(b, true), headWith(b, false)]) if (h.length <= PLAN_HEAD_FIT) return h
  return headWith(b, false, false)
}
export const PLAN_HEAD_STYLE: CSSProperties = {
  font: '700 10.5px system-ui', letterSpacing: '.05em', textTransform: 'uppercase', opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
}
