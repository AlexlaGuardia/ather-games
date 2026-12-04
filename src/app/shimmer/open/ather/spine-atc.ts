// ── THE SPINE'S ACT 7: THE TRADING CO. AT LINGSTON (BETA M402 s7; behind ?spine=1) ───────────────────────────────────────
// Act 6 closes in the garden (spine-fold.ts) and act 7 begins: the places list opens FRIENDS and LINGSTON together (M403's strict
// order puts friends before Lingston; the act-4 tour does not open friends yet, so act 7 opens both: when the tour slice opens
// friends earlier this stays a no-op for it), the HUD says 'Map updated. Lingston.' once and keeps the quest line up.
// The map's Lingston stop travels (spine only) to the ATC's Green; the marker stands at Wend's counter. E at Wend in act 7 plays
// wend.t7.greet.1-3 (12-03k 7.2, the scene box first); the last answer opens the Exchange (trade introduced, once) and the spine
// is FINISHED (advance(s, 7): done, marker off). After it, E at Wend greets with wend.t7.bark (spine keepers only).
// ★ PURE. Without the flag none of this is read: the hall's talk, the map's place row and the Exchange are untouched.
import type { TalkNode } from '../shared/npc-talk'
import { ANSWERS } from './greg-talk'
import { HALL_TALK } from './exchange-hall-lines'
import { advance, sceneFor, type Spine } from '../shared/spine'
import { openMapPlace } from './map-unlock'
import type { Tut } from './glade-tutorial'
import { ATC, ATC_GREEN, COUNTER, WEND, WEND_X, atcWorld, toWorld } from './lingston'
import { GREET_SCRIPT, WEND_LINES, WEND_SCENE } from '../shared/spine-atc-lines'

/** act 7 is under way (not finished) */
export const inAtc = (s: Spine | null): s is Spine => !!s && !s.done && s.act === 7

/** act 7's start on the map: friends + Lingston open (in that order; idempotent: the SAME Tut when both are open already) */
export const openAtcMap = (t: Tut): Tut => openMapPlace(openMapPlace(t, 'friends'), 'lingston')

/** the marker's spot (Wilds world coords): just in front of Wend, on the keeper's side of the counter */
export const WEND_FRONT = toWorld(WEND_X, COUNTER.z + 1.4)

/** the map's Lingston stop sets the keeper down on the ATC's Green landing, facing the hall (forward = (-sin yaw, -cos yaw)) */
export function atcLanding(): { x: number; z: number; yaw: number } {
  const p = atcWorld(0, ATC_GREEN.landing)
  return { x: p.x, z: p.z, yaw: Math.atan2(p.x - WEND_FRONT.x, p.z - WEND_FRONT.z) }
}
export const ATC_CENTRE = { x: ATC.x, z: ATC.z }

/** E at counter spot `i`: the act-7 greeting starts (line 0) only at Wend, only in act 7 */
export const wendT7Start = (s: Spine | null, i: number): number | null => (inAtc(s) && i === WEND ? 0 : null)

/** the hall's greeting line for counter spot `i`: Wend after the spine is finished = his repeat bark; else the hall's own */
export const hallHello = (s: Spine | null, i: number): string => (s?.done && i === WEND ? WEND_LINES['wend.t7.bark'] : HALL_TALK.hello)

export interface WendActs {
  go: (step: number | null) => void
  /** the last answer: the Exchange opens and the spine finishes */
  trade: () => void
}
/** the greeting at line `step` (clamped); the scene box rides the first line; the last line's answer = the Exchange */
export function wendT7Node(step: number, act: WendActs, name?: string | null): TalkNode {
  const k = Math.max(0, Math.min(step, GREET_SCRIPT.length - 1)), line = WEND_LINES[GREET_SCRIPT[k]]
  const scene = k === 0 ? sceneFor(WEND_SCENE, name) : undefined
  if (k === GREET_SCRIPT.length - 1) return { line, scene, options: [{ label: HALL_TALK.offers, pick: () => act.trade() }] }
  return { line, scene, options: [{ label: ANSWERS.more, pick: () => act.go(k + 1) }] }
}

/** trade introduced: act 7 closes and the spine is FINISHED (done; no marker). Only in act 7. */
export const finishAtc = (s: Spine): Spine => (s.act === 7 ? advance(s, 7) : s)

/** BETA M402 s7b: a sale closed at the Exchange (exchange-sale.ts). The keeper's FIRST sale once act 7 is reached (finished or not)
 *  plays wend.t7.sale ONCE: the spine marks it heard (persisted with the spine). Null = nothing to say (no spine, before act 7, or
 *  heard already); without the flag getSpine() is null, so nothing shows. */
export function wendSale(s: Spine | null): { spine: Spine; line: string } | null {
  if (!s || s.act !== 7 || s.sold) return null
  return { spine: { ...s, sold: true }, line: WEND_LINES['wend.t7.sale'] }
}
