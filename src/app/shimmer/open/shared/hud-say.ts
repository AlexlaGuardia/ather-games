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
export interface Line { id: number; text: string; kind: SayKind; at: number; ttl: number; hold?: boolean; /** M532: said inside a scope (planning) */ scope?: string }

export const TTL: Record<SayKind, number> = { zone: 4.5, item: 1.8, info: 4, chat: 10, morel: 4, caption: 8 }
export const MAX_LINES = 5

/** M155: run before a Morel line goes up (morel-intro.ts); true = it put a caption above it, so the line stays as long */
let introFirst: (() => boolean) | null = null
export const beforeMorel = (f: (() => boolean) | null) => { introFirst = f }

let lines: Line[] = []
let nextId = 1
const subs = new Set<() => void>()
/** M532 s2 (the ROOT of the 50 s toasts): the store is time-dependent (a line ends at at+ttl) but used to notify only when a line
 *  was SAID, so nothing told the HUD a line had ended; the HUD hook ran its own expiry interval inside its subscribe function,
 *  and that function was a fresh closure every render: React re-subscribed on every HUD redraw (the HUD redraws with the pose,
 *  every frame or so), which cleared the interval and the timeout before either could fire. The line stayed until the next line.
 *  Now the STORE keeps the snapshot (`sayLines`, one array per state, so useSyncExternalStore sees a change by reference) and its
 *  OWN timer at the next line's end, which re-reads and notifies. No React lifetime can cancel it. */
let shown: Line[] = []
let expiry: ReturnType<typeof setTimeout> | null = null
const sigOf = (ls: readonly Line[]) => ls.map(l => `${l.id}@${l.at}${l.hold ? 'h' : ''}`).join(',')
function schedule(t: number) {
  if (expiry !== null) { clearTimeout(expiry); expiry = null }
  let end = Infinity
  for (const l of lines) if (!(l.hold && readyAt === null) && l.at + l.ttl > t) end = Math.min(end, l.at + l.ttl)
  if (end === Infinity) return
  expiry = setTimeout(() => { expiry = null; emit() }, Math.max(0, (end - t) * 1000) + 20)
  ;(expiry as unknown as { unref?: () => void }).unref?.()   // node tests: never hold the process open
}
/** re-read the lines showing now, tell the subscribers, arm the next expiry */
function emit() {
  const t = now(), n = linesAt(t)   // one clock for both: a line that ends between them would be shown and never timed
  if (sigOf(n) !== sigOf(shown)) shown = n
  subs.forEach(f => f())
  schedule(t)
}
/** The lines showing, as ONE array per state (the HUD's useSyncExternalStore snapshot: same reference until something changes). */
export const sayLines = (): Line[] => shown
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000

/** BETA M493 s9: a page-level gate on the message line (the Crucible drops Ather place toasts, ather/crucible-zone.ts sayAllowed).
 *  Setting one also drops the lines already up that it would refuse (a 'The Wilds' said before the Crucible came up). null = off. */
let gate: ((text: string, kind: SayKind) => boolean) | null = null
export function setSayGate(f: ((text: string, kind: SayKind) => boolean) | null) {
  gate = f
  if (f) { const n = lines.length; lines = lines.filter(l => f(l.text, l.kind)); if (lines.length !== n) emit() }
}
/** BETA M532 (12-10, M526 tester): a SCOPE for the message line (planning, set by build-mode enterBuild / exitBuild). Inside it,
 *  a toast (an info line) lives SCOPE_TTL at most and REPLACES the scope's last one (one at a time: two toasts ran together and
 *  a stale one answered the next action); leaving the scope takes its lines down (they followed the keeper out of planning).
 *  Zone, item, Morel, chat and caption lines are not toasts and keep their own rules. */
export const SCOPE_TTL = 3.5
let scope: string | null = null
export const sayScope = () => scope
export function setSayScope(s: string | null) {
  if (s === scope) return
  const was = scope; scope = s
  if (was) { const n = lines.length; lines = lines.filter(l => l.scope !== was); if (lines.length !== n) emit() }
}
/** M532: where the line sits while a page bar covers its usual place (planning: under the plan bar, centred). null = the HUD's own. */
export type SayPlace = { top: number }
let place: SayPlace | null = null
export const sayPlace = () => place
export function setSayPlace(p: SayPlace | null) {
  if (p === place || (p && place && p.top === place.top)) return
  place = p; emit()
}
export function hudSay(text: string, kind: SayKind = 'info', ttl = TTL[kind], at = now()) {
  if (!text) return
  if (gate && !gate(text, kind)) return
  if (kind === 'morel' && introFirst?.()) ttl = Math.max(ttl, TTL.caption)
  const sc = kind === 'info' && scope ? scope : undefined
  if (sc) ttl = Math.min(ttl, SCOPE_TTL)
  // an item line replaces the last one; the same text twice in a row refreshes instead of stacking; a scoped toast replaces
  // the scope's last toast, and every toast said before the scope began (M532)
  let next = kind === 'item' ? lines.filter(l => l.kind !== 'item') : lines.filter(l => !(l.text === text && l.kind === kind))
  if (sc) next = next.filter(l => l.kind !== 'info')
  next = [...next, { id: nextId++, text, kind, at, ttl, ...(sc ? { scope: sc } : {}) }]
  lines = next.slice(-MAX_LINES)
  emit()
}
/** M510 walk 9 N7: take a line back before its time (a transient hint whose reason is gone: the door 'E to go in' once the keeper
 *  leaves the door or the talk it opened is up). Only lines of `kind` with exactly `text`; nothing else moves. */
export function hudUnsay(text: string, kind: SayKind = 'item') {
  const next = lines.filter(l => !(l.text === text && l.kind === kind))
  if (next.length === lines.length) return
  lines = next
  emit()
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
  emit()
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
  emit()
}
/** Lines still showing at time t (seconds). A held line (said before the page was interactive) never ages until it is. */
export const linesAt = (t = now()) => lines.filter(l => (l.hold && readyAt === null) || t - l.at < l.ttl)
/** M532: the line FADES itself out at the end of its life (a CSS animation, run by the compositor): the M526 tester saw a line
 *  stay on screen ~50 s after the store had let it go (the HUD redraws on a timer that did not come). Seconds from t until the fade
 *  starts; null = no fade yet (a held line before the page is interactive). */
export const SAY_FADE = 0.3
export function fadeDelay(l: Pick<Line, 'at' | 'ttl' | 'hold'>, t = now()): number | null {
  if (l.hold && readyAt === null) return null
  return Math.max(0, l.at + l.ttl - t - SAY_FADE)
}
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
export function _resetSay() { lines = []; nextId = 1; readyAt = null; armed = false; scope = null; place = null; shown = []; if (expiry !== null) clearTimeout(expiry); expiry = null }
