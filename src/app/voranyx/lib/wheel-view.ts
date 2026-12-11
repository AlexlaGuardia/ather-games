// VORANYX life game (M544 s4): how the ONE SHARED WHEEL is laid out as the floor cut, and what state each node reads in.
// Pure (no React), so the layout and the state rules are unit-tested (wheel-view.test.ts).
// Layout: the serpent's own spoke points UP (its niche at the top of the hub), the other spokes follow clockwise in
// ELEMENTS order. Spoke nodes on rays, ring nodes on arcs at the shed-2 (inner) / shed-4 (outer) radius, coils just off
// their shed on the clockwise side.
import { ELEMENTS, type Element } from './voranyx'
import {
  NODES, SHEDS, coilId, forageId, isLocked, junctionId, levelOf, maxLevel, nicheId, quote, shedId,
  PAIRS, type BuyRefusal, type WheelNode, type WheelState,
} from './wheel'

export const R_NICHE = 62
export const R_STEP = 56
export const shedR = (t: number) => R_NICHE + t * R_STEP // 118 174 230 286 342
export const R_INNER = shedR(2)
export const R_OUTER = shedR(4)
export const R_RIM = shedR(SHEDS) + 30 // the cut's outer lip
export const NODE_R = 12

export interface Pt { x: number; y: number; a: number; r: number } // a = screen degrees (0 = right, clockwise), r = radius

// spoke angle of an element, with the niche's spoke at -90 (up)
export const spokeAngle = (el: Element, niche: Element) =>
  -90 + 90 * (ELEMENTS.indexOf(el) - ELEMENTS.indexOf(niche))
const at = (a: number, r: number): Pt => ({ x: r * Math.cos((a * Math.PI) / 180), y: r * Math.sin((a * Math.PI) / 180), a, r })

const ARC_FRAC = [1, 2, 3, 4, 5].map((k) => k / 6) // feed a, perk a, junction, perk b, feed b

export function layout(niche: Element): Map<string, Pt> {
  const m = new Map<string, Pt>()
  for (const el of ELEMENTS) {
    const a = spokeAngle(el, niche)
    m.set(nicheId(el), at(a, R_NICHE))
    for (let t = 1; t <= SHEDS; t++) m.set(shedId(el, t), at(a, shedR(t)))
    m.set(coilId(el, 1), at(a + 10, (shedR(2) + shedR(3)) / 2))
    m.set(coilId(el, 2), at(a + 7, (shedR(4) + shedR(5)) / 2))
  }
  ELEMENTS.forEach((el, i) => {
    const b = ELEMENTS[(i + 1) % 4]
    const p = PAIRS[i]
    const a0 = spokeAngle(el, niche)
    for (const ring of ['inner', 'outer'] as const) {
      const r = ring === 'inner' ? R_INNER : R_OUTER
      const ids = [
        forageId('feed', ring, el, p), forageId('perk', ring, el, p), junctionId(ring, p),
        forageId('perk', ring, b, p), forageId('feed', ring, b, p),
      ]
      ids.forEach((id, k) => m.set(id, at(a0 + 90 * ARC_FRAC[k], r)))
    }
  })
  return m
}

// what a node reads as for THIS serpent
//   owned   bought, more levels to buy · max  every level bought · open  buyable now
//   short   reachable, not enough points (or legacy can't pay a shed) · gated  reachable, a rule holds it (shed order,
//   seeds, sheds done, inner second color first) · far  no owned neighbour yet · locked  never this life (a bridge)
export type NodeState = 'niche' | 'owned' | 'max' | 'open' | 'short' | 'gated' | 'far' | 'locked'

export function nodeState(w: WheelState, id: string): NodeState {
  const n = NODES.get(id)!
  if (n.kind === 'niche') return n.el === w.niche ? 'niche' : 'locked'
  if (isLocked(w, n)) return 'locked'
  const lvl = levelOf(w, id)
  if (lvl >= maxLevel(n)) return 'max'
  const q = quote(w, id)
  if (q.ok) return lvl > 0 ? 'owned' : 'open'
  if (q.why === 'points') return lvl > 0 ? 'owned' : 'short'
  if (q.why === 'unreachable') return 'far'
  return lvl > 0 ? 'owned' : 'gated'
}

// the next level's price, or null (max / locked / the niche)
export function nextCost(w: WheelState, n: WheelNode): number | null {
  if (n.kind === 'niche' || isLocked(w, n)) return null
  const l = levelOf(w, n.id)
  return l < maxLevel(n) ? n.cost[l] : null
}

// a refusal that is about legacy: a shed this serpent could pay for with its legacy, if legacy could buy sheds
export const legacyRefused = (w: WheelState, n: WheelNode, why: BuyRefusal | undefined) =>
  why === 'points' && n.kind === 'shed' && (nextCost(w, n) ?? 0) <= w.points + w.legacy
