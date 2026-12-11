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

// ---- M544 s4b: first-time-player clarity. Each state reads by SHAPE + fill, not brightness alone. ----
//   owned/max  a filled cup in the element color · open  a bright thick ring + a soft pulse (the next buys)
//   short      a solid ring, no pulse, its cost dimmer · gated  a dashed ring · far  a thin hollow ring, no fill
//   locked     a small dark cup with a cut across it
export interface NodeFace {
  r: number          // cup radius (svg units)
  fill: 'element' | 'dark' | 'none'
  stroke: string
  width: number
  dash: string | null
  pulse: boolean
  cut: boolean       // the locked slash
  costTone: 'bright' | 'dim' | 'faint' | null // null: no cost shown
}
export const FACE: Record<Exclude<NodeState, 'niche'>, NodeFace> = {
  owned: { r: NODE_R, fill: 'element', stroke: '#ffa94a', width: 2.2, dash: null, pulse: false, cut: false, costTone: 'bright' },
  max: { r: NODE_R, fill: 'element', stroke: '#fff1d8', width: 2.2, dash: null, pulse: false, cut: false, costTone: null },
  open: { r: NODE_R, fill: 'dark', stroke: '#fff1d8', width: 3.4, dash: null, pulse: true, cut: false, costTone: 'bright' },
  short: { r: NODE_R, fill: 'dark', stroke: '#c48a4a', width: 2, dash: null, pulse: false, cut: false, costTone: 'dim' },
  gated: { r: NODE_R, fill: 'dark', stroke: '#b07a48', width: 1.8, dash: '4 3', pulse: false, cut: false, costTone: 'faint' },
  far: { r: NODE_R - 1, fill: 'none', stroke: '#7a5434', width: 1.2, dash: null, pulse: false, cut: false, costTone: null },
  locked: { r: 7, fill: 'dark', stroke: '#3e2814', width: 1.2, dash: null, pulse: false, cut: true, costTone: null },
}
export const faceKey = (f: NodeFace) => [f.r, f.fill, f.stroke, f.width, f.dash ?? '-', f.pulse, f.cut].join('|')

// the refusal lines for a picked node, most useful first. Points short is never hidden behind another refusal:
//   a shed that legacy could pay  -> points, then legacy ; a rule refusal while points are short too -> the rule, then points
export type WhyCode = BuyRefusal | 'legacy'
export function refusalCodes(w: WheelState, n: WheelNode): WhyCode[] {
  const q = quote(w, n.id)
  if (q.ok) return []
  if (q.why === 'points') return legacyRefused(w, n, q.why) ? ['points', 'legacy'] : ['points']
  const RULES: BuyRefusal[] = ['shed-order', 'seeds', 'junction-inner', 'sheds-done']
  if (RULES.includes(q.why!)) {
    const cost = nextCost(w, n) ?? 0
    const can = n.kind === 'shed' ? w.points : w.points + w.legacy
    return cost > can ? [q.why!, 'points'] : [q.why!]
  }
  return [q.why!]
}

// ---- M544 s4d (2nd review): money, levels, phone reach ----
// who pays the next level of a node that can be bought now: 'points' (points alone), 'legacy' (legacy pays some or all), or
// null (can't buy now). An 'open' node with 0 points is legitimate ONLY when legacy pays it: the wheel marks those costs.
export function payWith(w: WheelState, id: string): 'points' | 'legacy' | null {
  const q = quote(w, id)
  if (!q.ok) return null
  return q.fromLegacy > 0 ? 'legacy' : 'points'
}

// the level line for the picked node: `L1 / 3 → L2` (bought, of max, the next) or `L3 / 3` when full
export const levelText = (lvl: number, ml: number) => (lvl >= ml ? `L${lvl} / ${ml}` : `L${lvl} / ${ml} → L${lvl + 1}`)

// the share of a node still to buy, drawn as a dark wedge over a bought cup (0 = full, no wedge)
export const unboughtFrac = (lvl: number, ml: number) => (ml <= 0 ? 0 : Math.max(0, Math.min(1, (ml - lvl) / ml)))

// every node gets a transparent hit disc this big (svg units): <= half the closest two hollows (2 * NODE_R + 4) so discs never overlap
export const HIT_R = NODE_R + 2
export const MIN_TAP_PX = 24
// the opening view: zoom 1 when a node's hit disc is already >= MIN_TAP_PX on screen; else zoom in on the OWN spoke (up) so it is.
// k = screen px per svg unit at zoom 1. View = translate(x y) scale(z), in svg units.
export const SPOKE_MID = 200
export const PHONE_K = 0.6 // below this the cut is phone-sized (< ~456 px); a desktop cut (mouse, wheel zoom) stays whole
export function autoView(k: number): { z: number; x: number; y: number } {
  if (!(k > 0) || k >= PHONE_K || 2 * HIT_R * k >= MIN_TAP_PX) return { z: 1, x: 0, y: 0 }
  const z = Math.min(3, (MIN_TAP_PX + 2) / (2 * HIT_R * k))
  return { z, x: 0, y: SPOKE_MID * z }
}

// the nodes named on the wheel itself, once each: the own inner feed (clockwise of the own spoke) + both own coils
export function labelIds(niche: Element): string[] {
  const i = ELEMENTS.indexOf(niche)
  return [forageId('feed', 'inner', niche, PAIRS[i]), coilId(niche, 1), coilId(niche, 2)]
}

// the legend chips: lark 12-11g, SIGNED ALL MAIN (athernyx ac3e66c), kept inline (no lines.ts rows); `short` reuses the
// signed refusal voranyx.why.points. wheel-view.test diffs these against the canon file.
export const LEGEND_WORDS = { owned: 'bought', open: 'can buy', gated: 'not yet', far: 'not reached', locked: 'closed' } as const
