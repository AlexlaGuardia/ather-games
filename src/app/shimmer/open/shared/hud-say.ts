// THE MESSAGE LINE — what the HUD says, under the hotbar (Alex 11-15: "under the hot bar is a good area for text to
// appear or chat display as needed like entering a new zone or the name on a highlighted item when scrolling").
//
// Any page or system calls `hudSay(text, kind)`; the template (game-hud.tsx) draws the lines. One store, so a fight,
// a menu, a zone change and (one day) chat all speak in the same place and the same voice.
//   zone — a place you just entered: the display face, larger, longer
//   item — the slot you just selected: REPLACES the last item line (scrolling the bar must not stack names)
//   info — a toast: something happened (ground bought, a waymark bound)
//   chat — a line from a person (multiplayer, later)
//   caption — a word to the PLAYER, on a plate (BETA M155: who Morel is, once)
//   morel — the glove's gem speaking (BETA M33, shared/morel.ts decides WHEN): drawn 'Morel:' in the gem's colour
//
// ★ PURE (no React here): the hook lives in game-hud.tsx. Node tests drive this file directly.

export type SayKind = 'zone' | 'item' | 'info' | 'chat' | 'morel' | 'caption'
export interface Line { id: number; text: string; kind: SayKind; at: number; ttl: number; hold?: boolean }

export const TTL: Record<SayKind, number> = { zone: 4.5, item: 1.8, info: 4, chat: 10, morel: 4, caption: 8 }
export const MAX_LINES = 5

/** M155: run before a Morel line goes up (morel-intro.ts); true = it put a caption above it, so the line stays as long */
let introFirst: (() => boolean) | null = null
export const beforeMorel = (f: (() => boolean) | null) => { introFirst = f }

let lines: Line[] = []
let nextId = 1
const subs = new Set<() => void>()
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000

/** BETA M493 s9: a page-level gate on the message line (the Crucible drops Ather place toasts, ather/crucible-zone.ts sayAllowed).
 *  Setting one also drops the lines already up that it would refuse (a 'The Wilds' said before the Crucible came up). null = off. */
let gate: ((text: string, kind: SayKind) => boolean) | null = null
export function setSayGate(f: ((text: string, kind: SayKind) => boolean) | null) {
  gate = f
  if (f) { const n = lines.length; lines = lines.filter(l => f(l.text, l.kind)); if (lines.length !== n) subs.forEach(s => s()) }
}
export function hudSay(text: string, kind: SayKind = 'info', ttl = TTL[kind], at = now()) {
  if (!text) return
  if (gate && !gate(text, kind)) return
  if (kind === 'morel' && introFirst?.()) ttl = Math.max(ttl, TTL.caption)
  // an item line replaces the last one; the same text twice in a row refreshes instead of stacking
  let next = kind === 'item' ? lines.filter(l => l.kind !== 'item') : lines.filter(l => !(l.text === text && l.kind === kind))
  next = [...next, { id: nextId++, text, kind, at, ttl }]
  lines = next.slice(-MAX_LINES)
  subs.forEach(f => f())
}
/** BETA M402 s8: a line said while the page is still loading (an act's start, said at mount) is lost: it fades under the
 *  "Click to play" card before the keeper can read it. `hudSayHeld` keeps such a line up, its clock stopped, until the page is
 *  INTERACTIVE (the keeper's first click or key on it, `sayReady`); then it lives its usual ttl. Plain `hudSay` is unchanged. */
let readyAt: number | null = null
let armed = false
export function sayReady(at = now()) {
  if (readyAt !== null) return
  readyAt = at
  lines = lines.map(l => (l.hold ? { ...l, at: Math.max(l.at, at) } : l))
  subs.forEach(f => f())
}
export const sayIsReady = () => readyAt !== null
export function hudSayHeld(text: string, kind: SayKind = 'info', ttl = TTL[kind]) {
  if (!text) return
  if (readyAt !== null) { hudSay(text, kind, ttl); return }
  if (!armed && typeof window !== 'undefined') {
    armed = true
    const go = () => { sayReady(); window.removeEventListener('pointerdown', go, true); window.removeEventListener('keydown', go, true) }
    window.addEventListener('pointerdown', go, true); window.addEventListener('keydown', go, true)
  }
  hudSay(text, kind, ttl)
  lines = lines.map(l => (l.text === text && l.kind === kind && l.id === nextId - 1 ? { ...l, hold: true } : l))
}
/** Lines still showing at time t (seconds). A held line (said before the page was interactive) never ages until it is. */
export const linesAt = (t = now()) => lines.filter(l => (l.hold && readyAt === null) || t - l.at < l.ttl)
/** M521 s2: is this exact line still up at t? (the yard holds T6's prompt while T5's one narrator box shows) */
export const sayShowing = (text: string, t = now()) => linesAt(t).some(l => l.text === text)
export function subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f) } }
/** M339: the UI sound a NEW line makes (game-hud.tsx plays it once per line): Morel's chime, the bag-full knock for
 *  'Your bag is full' (every place that says it), the toast blip for any other info line. Items, zones, chat, captions: none. */
export const BAG_FULL_RE = /^your bag is full/i
export function saySound(l: Pick<Line, 'kind' | 'text'>): 'morel-chime' | 'bag-full' | 'toast' | null {
  if (l.kind === 'morel') return 'morel-chime'
  if (l.kind === 'info') return BAG_FULL_RE.test(l.text) ? 'bag-full' : 'toast'
  return null
}
/** Tests only. */
export function _resetSay() { lines = []; nextId = 1; readyAt = null; armed = false }
