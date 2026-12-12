// VORANYX life game (M544 s4): how the ONE SHARED WHEEL is laid out as the floor cut, and what state each node reads in.
// Pure (no React), so the layout and the state rules are unit-tested (wheel-view.test.ts).
// Layout: the serpent's own spoke points UP (its niche at the top of the hub), the other spokes follow clockwise in
// ELEMENTS order. Spoke nodes on rays, ring nodes on arcs at the shed-2 (inner) / shed-4 (outer) radius, coils just off
// their shed on the clockwise side.
import { ELEMENTS, type Element } from './voranyx'
import {
  NODES, SHEDS, coilId, skinId, forageId, isLocked, junctionId, levelOf, maxLevel, nicheId, quote, shedId,
  PAIRS, type BuyRefusal, type WheelNode, type WheelState,
} from './wheel'
import { levelLine } from './lines'

export const R_NICHE = 62
export const R_STEP = 56
export const shedR = (t: number) => R_NICHE + t * R_STEP // 118 174 230 286 342
export const R_INNER = shedR(2)
export const R_OUTER = shedR(4)
export const R_RIM = shedR(SHEDS) + 30 // the cut's outer lip
export const NODE_R = 12
export const SKIN_DA = 16 // degrees clockwise of its spoke (s2: out of the shed-4 / deep-coil crush at 9 deg)
export const SKIN_R = shedR(4) - 48 // s2: open floor inside the outer ring, clear of coil 1 / shed 3 / the outer feed; the only
// spot of a 7x7 sweep (12..36 deg, -60..+48) where all four on-wheel names (feed, coil, deep coil, spare skin) place at fs 15..28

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
    m.set(skinId(el), at(a + SKIN_DA, SKIN_R)) // M557: inside the outer ring, between shed 3/4 and its clockwise feed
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

// the level line for the picked node: lark 12-11h SIGNED `level 1 of 3` (full `level 3 of 3`, no arrow: the price shows the next buy)
export const levelText = (lvl: number, ml: number) => levelLine(lvl, ml)

// the share of a node still to buy, drawn as a dark wedge over a bought cup (0 = full, no wedge)
export const unboughtFrac = (lvl: number, ml: number) => (ml <= 0 ? 0 : Math.max(0, Math.min(1, (ml - lvl) / ml)))

// every node gets a transparent hit disc this big (svg units): <= half the closest two hollows (2 * NODE_R + 4) so discs never overlap
export const HIT_R = NODE_R + 2
export const MIN_TAP_PX = 24
// M544 s7b: the wheel always opens WHOLE (zoom 1: root niche + outer rim in the cut, phone included; s4d's phone zoom on the
// own spoke cut the root off at 390x700). Taps stay reachable instead: a tap that misses every hit disc picks the NEAREST
// node within TAP_REACH_PX on screen, so a node's tap target is its whole share of the floor up to a 24 px disc.
export const TAP_REACH_PX = MIN_TAP_PX / 2
export function nearestNode(L: Map<string, { x: number; y: number }>, x: number, y: number, reach: number): string | null {
  let best: string | null = null, bd = reach
  for (const [id, p] of L) { const d = Math.hypot(p.x - x, p.y - y); if (d <= bd) { bd = d; best = id } }
  return best
}

// the nodes named on the wheel itself, once each: the own inner feed (clockwise of the own spoke) + both own coils
export function labelIds(niche: Element): string[] {
  const i = ELEMENTS.indexOf(niche)
  return [forageId('feed', 'inner', niche, PAIRS[i]), coilId(niche, 1), coilId(niche, 2), skinId(niche)] // M557 s2: + spare skin
}

// ---- M544 s4f: the on-wheel names sit OFF the nodes, in the nearest clear floor, with a short leader back to their node ----
// Every cup (+ its level pips) and every possible price (all non-niche nodes, any state, so the layout never jumps when a
// state changes) is an obstacle; names are placed one by one and become obstacles too. fs = the price font (svg units).
export interface Box { x0: number; y0: number; x1: number; y1: number }
export interface LabelSpot { id: string; text: string; fl: number; x: number; y: number; box: Box; lead: [number, number, number, number] }
const hits = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
export const LABEL_PAD = 3
export const labelFont = (fs: number) => fs * 0.82
export const labelWidth = (text: string, fl: number) => text.length * fl * 0.55
// the floor a node occupies: its cup + the level pips under it
export function cupBox(n: WheelNode, p: Pt): Box {
  if (n.kind === 'niche') return { x0: p.x - 23, y0: p.y - 23, x1: p.x + 23, y1: p.y + 23 }
  const hw = Math.max(NODE_R + 3, maxLevel(n) * 5 + 4)
  return { x0: p.x - hw, y0: p.y - NODE_R - 3, x1: p.x + hw, y1: p.y + NODE_R + 12 }
}
// M544 smalls: the picked node's corner brackets (WheelScreen SelMark): half-size SEL_HALF round a non-niche cup; with
// level pips showing, the lower pair drops to SEL_PIP_Y (below the pips: a 7 px diamond centred at NODE_R + 7.5 reaches
// ~NODE_R + 13). Stroke 3 (half SEL_STROKE).
export const SEL_HALF = NODE_R + 8, SEL_PIP_Y = NODE_R + 18, SEL_STROKE = 1.5
// how far out (node-local, along the radius) the PICKED node's price sits: its usual spot, or further out until its box
// (costBox's shape: 1.6 fs left of centre, 0.7 fs right, 0.55 fs up, 0.5 fs down) clears the brackets by 2 units on the
// side it leaves through (review s4f: a price sat on a bracket corner)
export function selCostDist(p: Pt, fs: number, pips: boolean): number {
  const d0 = NODE_R + 9 + fs * 0.55, L = Math.max(1, p.r), ux = p.x / L, uy = p.y / L, g = SEL_STROKE + 2
  const top = SEL_HALF + g, bot = (pips ? SEL_PIP_Y : SEL_HALF) + g, side = SEL_HALF + g
  const need = (u: number, ext: number) => (u > 1e-3 ? ext / u : Infinity)
  const d = Math.min(
    ux > 0 ? need(ux, side + 1.6 * fs) : need(-ux, side + 0.7 * fs),
    need(uy, bot + 0.55 * fs), need(-uy, top + 0.5 * fs),
  )
  return Math.max(d0, d)
}
// where a node's price can sit (Node draws it outward along the radius; a legacy diamond may sit to its left)
export function costBox(p: Pt, fs: number): Box {
  const out = (NODE_R + 9 + fs * 0.55) / Math.max(1, p.r), cx = p.x + p.x * out, cy = p.y + p.y * out // Node draws it node-local
  return { x0: cx - fs * 1.6, y0: cy - fs * 0.55, x1: cx + fs * 0.7, y1: cy + fs * 0.5 }
}
export function obstacles(niche: Element, fs: number): Box[] {
  const L = layout(niche), out: Box[] = []
  for (const n of NODES.values()) { const p = L.get(n.id)!; out.push(cupBox(n, p)); if (n.kind !== 'niche') out.push(costBox(p, fs)) }
  return out
}
export function labelSpots(niche: Element, fs: number, names: (id: string) => string): LabelSpot[] {
  const L = layout(niche), obs = obstacles(niche, fs), fl = labelFont(fs), res: LabelSpot[] = []
  for (const id of labelIds(niche)) {
    const p = L.get(id)!, text = names(id), w = labelWidth(text, fl), h = fl * 1.15
    let best: { d: number; box: Box } | null = null
    for (let da = -40; da <= 40; da += 2) for (let dr = -70; dr <= 70; dr += 3) {
      const a = ((p.a + da) * Math.PI) / 180, r = p.r + dr, cx = r * Math.cos(a), cy = r * Math.sin(a)
      const box = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 }
      const pad = { x0: box.x0 - LABEL_PAD, y0: box.y0 - LABEL_PAD, x1: box.x1 + LABEL_PAD, y1: box.y1 + LABEL_PAD }
      if ([[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]].some(([x, y]) => Math.hypot(x, y) > R_RIM - 10)) continue
      if (obs.some((o) => hits(pad, o))) continue
      const d = Math.hypot(cx - p.x, cy - p.y)
      if (!best || d < best.d) best = { d, box }
    }
    if (!best) continue // no clear floor: the name stays in the node's tooltip + the panel
    const b = best.box, bx = Math.max(b.x0, Math.min(p.x, b.x1)), by = Math.max(b.y0, Math.min(p.y, b.y1))
    const dl = Math.hypot(bx - p.x, by - p.y) || 1, e = NODE_R + 3
    res.push({ id, text, fl, x: (b.x0 + b.x1) / 2, y: b.y1 - fl * 0.3, box: b, lead: [p.x + ((bx - p.x) / dl) * e, p.y + ((by - p.y) / dl) * e, bx, by] })
    obs.push(b)
  }
  return res
}

// the legend chips: lark 12-11g, SIGNED ALL MAIN (athernyx ac3e66c), kept inline (no lines.ts rows); `short` reuses the
// signed refusal voranyx.why.points. wheel-view.test diffs these against the canon file.
export const LEGEND_WORDS = { owned: 'bought', open: 'can buy', gated: 'not yet', far: 'not reached', locked: 'closed' } as const
